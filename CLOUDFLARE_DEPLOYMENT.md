# Cloudflare Pages deployment

CrackMode is a plain static HTML/CSS/JavaScript site. It does not need a framework build step.

## Connect the repository

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com/) and go to **Workers & Pages**.
2. Create an application and choose **Pages**, then **Connect to Git**.
3. Authorize Cloudflare to access the GitHub repository `vamshipamu369-netizen/Crackmode-website`.
4. Select the repository and configure:
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** leave blank
   - **Build output directory:** `.`
   - **Root directory:** `/` (repository root; leave the default)
5. Save and deploy.

## Preview the redesign safely

The redesign is on `redesign/reference-light-full-rebuild`. With `main` configured as the production branch, Cloudflare Pages treats this branch as a preview deployment and provides a preview URL. Pull-request preview deployments are also supported.

Do not change the production branch to the redesign branch unless you explicitly intend to publish the redesign as the production site. This keeps the current production version on `main` unchanged while the redesign is reviewed and tested.

## Supabase authentication

After Cloudflare gives you the preview hostname, add the required Cloudflare Pages preview URL(s) to the Supabase project's **Authentication → URL Configuration → Redirect URLs** allowlist. When the redesign is approved and merged, add the production Pages hostname there as well. Keep the existing Supabase project URL and anon/public key configuration; never put a Supabase service-role key in browser code.

## Notes

- Cloudflare Pages serves the existing root-level `index.html` and the other static HTML pages directly.
- No Vercel-specific build command or output directory is required.
- Keep Vercel connected until the Cloudflare deployment and all authentication, dashboard, exam, and admin workflows have been verified. Only then decide whether to remove the Vercel deployment.
