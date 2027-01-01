#!/usr/bin/env python3
"""Collect candidate recruitment notices from configured official portals.

Every discovered item is inserted as status=draft. This script never publishes jobs.
"""
import hashlib
from io import BytesIO
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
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

class DocumentTextParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.hidden_depth = 0
    def handle_starttag(self, tag, attrs):
        if tag.lower() in ("script", "style", "noscript"):
            self.hidden_depth += 1
        elif tag.lower() in ("p", "div", "br", "tr", "li", "h1", "h2", "h3", "h4"):
            self.parts.append("\n")
    def handle_endtag(self, tag):
        if tag.lower() in ("script", "style", "noscript") and self.hidden_depth:
            self.hidden_depth -= 1
        elif tag.lower() in ("p", "div", "tr", "li", "h1", "h2", "h3", "h4"):
            self.parts.append("\n")
    def handle_data(self, data):
        if not self.hidden_depth:
            self.parts.append(data)

def fetch(url):
    """Fetch the raw HTML of an official recruitment index page for link discovery."""
    request = Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,*/*",
        },
    )
    with urlopen(request, timeout=25) as response:
        raw = response.read(8_000_000)
        charset = response.headers.get_content_charset() or "utf-8"
        return raw.decode(charset, errors="replace")


def fetch_document(url):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,application/pdf,*/*"})
    with urlopen(request, timeout=25) as response:
        content_type = response.headers.get("Content-Type", "").lower()
        raw = response.read(8_000_000)
        if "pdf" in content_type or raw.startswith(b"%PDF"):
            try:
                from pypdf import PdfReader
                reader = PdfReader(BytesIO(raw))
                return "\n".join(page.extract_text() or "" for page in reader.pages[:80])
            except Exception as error:
                print(f"[WARN] PDF text extraction failed for {url}: {error}", file=sys.stderr)
                return ""
        charset = response.headers.get_content_charset() or "utf-8"
        html = raw.decode(charset, errors="replace")
        parser = DocumentTextParser()
        parser.feed(html)
        return re.sub(r"[ \t]+", " ", "".join(parser.parts)).replace("\r", "")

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

def expire_closed_jobs():
    """Hide jobs after their final application date while retaining rows for deduplication."""
    today_ist = datetime.now(ZoneInfo("Asia/Kolkata")).date().isoformat()
    filters = "crackmode_jobs?status=in.(draft,upcoming,published)&last_date=lt." + today_ist
    try:
        api_request("PATCH", filters, {"status": "expired"})
        print(f"[OK] Expired jobs with application deadlines before {today_ist} (Asia/Kolkata).")
    except Exception as error:
        # The one-time SQL migration adds 'expired' to the database status constraint.
        print(f"[WARN] Could not expire closed jobs. Apply supabase/expire-closed-jobs.sql in Supabase: {error}", file=sys.stderr)


def _label_value(text, labels, max_length=240):
    lines = [re.sub(r"\s+", " ", line).strip(" :.-\t") for line in text.splitlines()]
    labels_re = "|".join(labels)
    pattern = re.compile(r"^(?:" + labels_re + r")\s*[:：-]?\s*(.*)$", re.I)
    for index, line in enumerate(lines):
        match = pattern.match(line)
        if not match:
            continue
        value = match.group(1).strip()
        if not value and index + 1 < len(lines):
            value = lines[index + 1].strip()
        if value and len(value) <= max_length and not re.match(r"^(important dates|fee details|how to apply|general instructions)$", value, re.I):
            return value
    return ""

def extract_application_url(text):
    """Return a URL only when the notification explicitly labels it as an application portal."""
    match = re.search(
        r"(?:apply\s+online|online\s+application|application\s+portal|apply\s+at)\s*(?:at|through|on|:|-)?\s*(https?://[^\s<>\]\[(){}]+)",
        text,
        re.I,
    )
    if not match:
        return ""
    candidate = match.group(1).rstrip(".,;:")
    parsed = urlparse(candidate)
    if parsed.scheme != "https" or not parsed.hostname:
        return ""
    if parsed.username or parsed.password:
        return ""
    return candidate


def has_explicit_application_fee(text):
    """Require a fee amount or an explicit statement that no fee is payable."""
    return bool(re.search(
        r"(?:application|examination|processing)\s+fee.{0,100}(?:₹|rs\.?|inr|nil|no fee|free|zero|0\s*(?:/-|rupees?)?)",
        text,
        re.I | re.S,
    ))


def can_auto_publish(record, source_text):
    """Publish only if essential facts and a clearly labelled HTTPS apply URL were extracted."""
    required = (
        bool(record.get("qualification")),
        bool(record.get("last_date")),
        bool(record.get("application_url")),
        has_explicit_application_fee(source_text),
    )
    if not all(required):
        return False
    try:
        deadline = datetime.strptime(record["last_date"], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return False
    return deadline >= datetime.now(ZoneInfo("Asia/Kolkata")).date()


def extract_job_details(url, document_text=None):
    text = document_text if document_text is not None else fetch_document(url)
    if not text:
        return {}
    text = re.sub(r"\r", "", text)
    details = {}
    application_url = extract_application_url(text)
    if application_url:
        details["application_url"] = application_url
    qualification = _label_value(text, [
        r"educational qualification(?:s)?", r"essential qualification(?:s)?",
        r"minimum qualification", r"required qualification", r"qualification"
    ], 500)
    age = _label_value(text, [r"age limit", r"age criteria", r"age as on"], 180)
    vacancies = _label_value(text, [r"total vacancies", r"number of vacancies", r"vacancies", r"posts available"], 120)
    salary = _label_value(text, [r"pay scale", r"pay level", r"salary", r"remuneration", r"monthly emoluments"], 180)
    fee_general = _label_value(text, [r"application fee.*general", r"general category fee", r"general.*fee"], 100)
    if not fee_general:
        fee_general = _label_value(text, [r"application fee", r"examination fee", r"registration fee"], 100)
    fee_obc = _label_value(text, [r"application fee.*obc", r"obc.*fee"], 100)
    fee_sc_st = _label_value(text, [r"application fee.*sc.?/?st", r"sc.?/?st.*fee"], 100)
    fee_ews = _label_value(text, [r"ews.*fee", r"fee.*ews"], 100)
    fee_pwd = _label_value(text, [r"pwd.*fee", r"fee.*pwd", r"divyang.*fee"], 100)
    for key, value in {
        "qualification": qualification, "age_limit": age, "vacancies": vacancies,
        "salary": salary, "fee_general": fee_general, "fee_obc": fee_obc,
        "fee_sc_st": fee_sc_st, "fee_ews": fee_ews, "fee_pwd": fee_pwd
    }.items():
        if value:
            details[key] = value
    # Only accept explicit dates adjacent to application date labels.
    date_patterns = [
        r"(?:online application|application process|registration)\s*(?:starts?|will start|from)\s*[:：-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})",
        r"(?:last date|closing date|last date for submission)\s*[:：-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})"
    ]
    def iso_date(raw):
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%d/%m/%y", "%d-%m-%y", "%d.%m.%y", "%d %B %Y", "%d %b %Y"):
            try:
                return datetime.strptime(raw, fmt).date().isoformat()
            except ValueError:
                pass
        return None
    start = re.search(date_patterns[0], text, re.I)
    end = re.search(date_patterns[1], text, re.I)
    if start and iso_date(start.group(1)):
        details["application_start_date"] = iso_date(start.group(1))
    if end and iso_date(end.group(1)):
        details["last_date"] = iso_date(end.group(1))
    return details

def enrich_existing(source_url, details):
    if not details:
        return False
    path = "crackmode_jobs?select=id," + ",".join(details) + "&source_url=eq." + quote(source_url, safe="")
    _, body = api_request("GET", path)
    rows = json.loads(body.decode("utf-8") or "[]")
    if not rows:
        return False
    row = rows[0]
    missing = {key: value for key, value in details.items() if not row.get(key)}
    if not missing:
        return False
    api_request("PATCH", "crackmode_jobs?id=eq." + quote(str(row["id"]), safe=""), missing)
    return True

def save_candidate(source, title, source_url):
    try:
        document_text = fetch_document(source_url)
        extracted = extract_job_details(source_url, document_text)
    except Exception as error:
        print(f"[WARN] Could not read notification {source_url}: {error}", file=sys.stderr)
        document_text = ""
        extracted = {}
    record = {
        "title": title,
        "organization": source["name"],
        "location": source["location"],
        "category": source["category"],
        "description": "Automatically collected candidate. Extracted details are suggestions from the linked official page/PDF. Verify every field against the original notification before publishing.",
        "notification_url": source_url,
        "application_url": "",
        "status": "draft",
        "source_url": source_url,
        "source_name": source["name"],
        "discovered_at": datetime.now(timezone.utc).isoformat(),
    }
    record.update(extracted)
    if can_auto_publish(record, document_text):
        record["status"] = "published"
        record["description"] = "Automatically published from an official recruitment notification. Check the linked notification for complete eligibility, fee and application instructions."
        print(f"[PUBLISH] {title}: essential fields and explicit HTTPS application link extracted.")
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
    expire_closed_jobs()
    for source in SOURCES:
        try:
            html = fetch(source["url"])
            totals["sources_ok"] += 1
            candidates = collect_candidates(source, html)
            totals["candidates"] += len(candidates)
            for link, title in candidates.items():
                if already_exists(link):
                    try:
                        if enrich_existing(link, extract_job_details(link)):
                            totals.setdefault("existing_enriched", 0)
                            totals["existing_enriched"] += 1
                    except Exception as error:
                        print(f"[WARN] Could not enrich existing item {link}: {error}", file=sys.stderr)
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
