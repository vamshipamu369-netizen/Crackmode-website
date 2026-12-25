# CrackMode automatic government job collection

## What has been added
- A GitHub Actions workflow checks the configured recruitment portals every six hours and can also be started manually.
- A Python collector follows recruitment-related links found on the official portal pages and allows only configured official domains.
- New discoveries are saved in `crackmode_jobs` with `status = 'draft'`, the official source URL, source name and discovery timestamp.
- The Government Jobs admin panel has a separate pending-discoveries queue. An administrator can open the source, review/edit the record, approve and publish it, or reject it.
- A unique index on `source_url` prevents the same official link being collected repeatedly.

## One-time activation steps
1. Open the CrackMode Supabase project and run `supabase/automatic-job-collection.sql` in the SQL Editor.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - `SUPABASE_URL`: the project's Supabase URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: the project's service-role key. Store it only as a GitHub Actions secret. Never put it in website JavaScript, HTML or a public file.
3. Open **Actions → Collect official government job notifications** and choose **Run workflow**.
4. Sign in to CrackMode with the configured administrator account. Open the Government Jobs section and review the automatic discoveries queue.
5. Verify each official notification and fill in missing vacancy, eligibility, fee, salary and date details before publishing.

## Sources configured
Telangana: TGPSC, Telangana State Level Police Recruitment Board, Telangana High Court, Telangana Medical & Health Services Recruitment Board and TREIRB.

Central: UPSC, SSC, IBPS, SBI Careers, Railway Recruitment Applications, RBI, NABARD and SEBI.

## Important limitations
This is an HTML link collector, not a government API or a comprehensive feed. It may miss notifications on portals that block automated access, render links only in JavaScript, publish only PDFs without descriptive links, or change their page structure. It does not extract or validate vacancy counts, eligibility, salary, application fees or deadlines. The administrator must verify the linked official notice before publishing. Coverage of every recruitment notification is not guaranteed. Check GitHub Actions run logs regularly.
