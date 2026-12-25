#!/usr/bin/env python3
"""Collect candidate recruitment notices from configured official portals.

Every discovered item is inserted as status=draft. This script never publishes jobs.
"""
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urljoin, urlparse, urlunparse
from urllib.request import Request, urlopen

SOURCES = [
    {"name":"Telangana Public Service Commission (TGPSC)","url":"https://www.tgpsc.gov.in/","category":"Telangana Government","location":"Telangana","hosts":["tgpsc.gov.in","cgg.gov.in"]},
    {"name":"Telangana State Level Police Recruitment Board","url":"https://www.tgprb.in/","category":"Telangana Government","location":"Telangana","hosts":["tgprb.in"]},
    {"name":"Telangana High Court","url":"https://tshc.gov.in/","category":"Telangana Government","location":"Telangana","hosts":["tshc.gov.in"]},
    {"name":"Telangana Medical & Health Services Recruitment Board","url":"https://mhsrb.telangana.gov.in/","category":"Telangana Government","location":"Telangana","hosts":["mhsrb.telangana.gov.in","telangana.gov.in"]},
    {"name":"Telangana Residential Educational Institutions Recruitment Board","url":"https://treirb.telangana.gov.in/","category":"Telangana Government","location":"Telangana","hosts":["treirb.telangana.gov.in","telangana.gov.in"]},
    {"name":"Union Public Service Commission (UPSC)","url":"https://upsc.gov.in/recruitment/recruitment-advertisement","category":"Central Government","location":"All India","hosts":["upsc.gov.in","upsconline.nic.in"]},
    {"name":"Staff Selection Commission (SSC)","url":"https://ssc.gov.in/","category":"Central Government","location":"All India","hosts":["ssc.gov.in"]},
    {"name":"Institute of Banking Personnel Selection (IBPS)","url":"https://www.ibps.in/index.php/recruitment/","category":"Central Government","location":"All India","hosts":["ibps.in"]},
    {"name":"State Bank of India Careers","url":"https://sbi.bank.in/web/careers/current-openings","category":"Central Government","location":"All India","hosts":["sbi.bank.in","sbi.co.in"]},
    {"name":"Railway Recruitment Applications","url":"https://www.rrbapply.gov.in/","category":"Central Government","location":"All India","hosts":["rrbapply.gov.in","indianrailways.gov.in"]},
    {"name":"Reserve Bank of India Opportunities","url":"https://opportunities.rbi.org.in/","category":"Central Government","location":"All India","hosts":["rbi.org.in"]},
    {"name":"NABARD Careers","url":"https://www.nabard.org/careers-notices1.aspx","category":"Central Government","location":"All India","hosts":["nabard.org"]},
    {"name":"SEBI Careers","url":"https://www.sebi.gov.in/sebiweb/about/AboutAction.do?doVacancies=yes","category":"Central Government","location":"All India","hosts":["sebi.gov.in"]},
]

KEYWORDS = re.compile(r"recruitment|notification|advertisement|vacanc|application invited|apply online|corrigendum|engagement|apprentice|direct recruitment|job opening", re.I)
GENERIC = {"notification","recruitment","click here","read more","view more","download","apply","here","details","know more"}
USER_AGENT = "CrackModeOfficialJobCollector/1.0 (+https://crackmode-website-ucyb.vercel.app/)"

class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            attrs = dict(attrs)
            self.current = {"href": attrs.get("href", ""), "text": []}
    def handle_data(self, data):
        if self.current is not None:
            self.current["text"].append(data)
    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.current is not None:
            self.links.append(self.current)
            self.current = None

def fetch(url):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"})
    with urlopen(request, timeout=25) as response:
        content_type = response.headers.get("Content-Type", "")
        raw = response.read(3_000_000)
        charset = response.headers.get_content_charset() or "utf-8"
        if "html" not in content_type.lower() and not raw.lstrip().lower().startswith((b"<!doctype html", b"<html")):
            return ""
        return raw.decode(charset, errors="replace")

def normalized_link(base, href):
    absolute = urljoin(base, href.strip())
    parsed = urlparse(absolute)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return ""
    return urlunparse((parsed.scheme, parsed.netloc.lower(), parsed.path, parsed.params, parsed.query, ""))

def allowed_host(host, allowed):
    host = (host or "").lower().split(":")[0]
    return any(host == item or host.endswith("." + item) for item in allowed)

def collect_candidates(source, html):
    parser = LinkParser()
    parser.feed(html)
    found = {}
    for item in parser.links:
        title = re.sub(r"\s+", " ", " ".join(item["text"])).strip(" \t\r\n-:|")
        if len(title) < 12 or title.lower() in GENERIC or not KEYWORDS.search(title):
            continue
        link = normalized_link(source["url"], item["href"])
        if not link:
            continue
        if not allowed_host(urlparse(link).hostname, source["hosts"]):
            continue
        if len(title) > 180:
            title = title[:177].rstrip() + "..."
        found[link] = title
    return found

def api_request(method, path, payload=None):
    base = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {"apikey": key, "Authorization": "Bearer " + key, "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
        headers["Prefer"] = "return=minimal"
    request = Request(base + "/rest/v1/" + path, data=body, headers=headers, method=method)
    with urlopen(request, timeout=25) as response:
        return response.status, response.read()

def already_exists(source_url):
    path = "crackmode_jobs?select=id&source_url=eq." + quote(source_url, safe="")
    _, body = api_request("GET", path)
    return bool(json.loads(body.decode("utf-8") or "[]"))

def save_candidate(source, title, source_url):
    record = {
        "title": title,
        "organization": source["name"],
        "location": source["location"],
        "category": source["category"],
        "description": "Automatically collected candidate. Review the official source and complete eligibility, vacancy, fee and date details before publishing.",
        "notification_url": source_url,
        "application_url": "",
        "status": "draft",
        "source_url": source_url,
        "source_name": source["name"],
        "discovered_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        api_request("POST", "crackmode_jobs", record)
        return "inserted"
    except HTTPError as error:
        if error.code == 409:
            return "duplicate"
        raise

def main():
    if not os.environ.get("SUPABASE_URL") or not os.environ.get("SUPABASE_SERVICE_ROLE_KEY"):
        raise RuntimeError("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY GitHub Actions secret.")
    totals = {"sources_ok": 0, "sources_failed": 0, "candidates": 0, "inserted": 0, "duplicates": 0}
    for source in SOURCES:
        try:
            html = fetch(source["url"])
            totals["sources_ok"] += 1
            candidates = collect_candidates(source, html)
            totals["candidates"] += len(candidates)
            for link, title in candidates.items():
                if already_exists(link):
                    totals["duplicates"] += 1
                    continue
                result = save_candidate(source, title, link)
                totals[result] += 1
                time.sleep(0.15)
            print(f"[OK] {source['name']}: {len(candidates)} matching links")
        except Exception as error:
            totals["sources_failed"] += 1
            print(f"[WARN] {source['name']}: {type(error).__name__}: {error}", file=sys.stderr)
    print("Collection summary: " + json.dumps(totals, sort_keys=True))
    if totals["sources_ok"] == 0:
        raise RuntimeError("All official recruitment sources failed. No collection run completed.")

if __name__ == "__main__":
    main()
