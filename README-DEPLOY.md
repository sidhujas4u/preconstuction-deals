# Preconstruction Deals — Cloudflare Pages site

A complete static website (HTML/CSS/JS only, no build step, no backend) with the
same 155 projects as the Builders Property Hub site. All prices, dates and facts
come from the builder-verified project data — nothing invented.

## What's in this folder
- `index.html` — homepage (hero, property types, all 155 projects, testimonials, contact)
- `projects.html` — browse all 155 projects, filter by city or type
- `project.html?id=<slug>` — project detail page (reads `projects.json`)
- `projects.json` — all 155 projects (slug, name, city, type, builder, status, prices, beds/baths/sqft, completion, address, description, highlights, cover)
- `styles.css`, `app.js` — styling and the city/type filter + detail-page logic
- `images/` — project covers, logo, hero and property-type photos

## Deploy (free)
1. **Create a free Cloudflare account** at https://dash.cloudflare.com/sign-up (no card needed).
2. In the dashboard go to **Workers & Pages → Create → Pages → Connect to Git**
   (or Upload assets for a quick test). For the git deploy, create a GitHub repo
   named `preconstruction-deals`, upload this folder, then connect it in
   Cloudflare. Give the project a name (e.g. `preconstruction-deals`), then
   **Deploy**. You will get a free address like
   `https://preconstruction-deals.sidhujas4u.workers.dev`. Open it and check the
   155 projects load.
3. **Connect your domain:** once the domain is purchased, in the Cloudflare
   project go to **Custom domains → Set up a custom domain** and enter the new
   domain. Cloudflare will show you a CNAME record to add.
4. **In GoDaddy** (Domain Portfolio → your new domain → DNS), add the CNAME
   Cloudflare shows (host `www` — Cloudflare will also handle the root domain).
   DNS usually works within a few minutes, sometimes up to a few hours.
5. **Turn OFF any GoDaddy forwarding/masking** for the new domain once the
   Cloudflare site is live (Domain Portfolio → domain → DNS → Forwarding → remove
   it). Masking is what caused the blank page on the other site — the domain must
   point at Cloudflare, not forward elsewhere.
6. **Verify:** open the new domain on your phone — the site should load with all
   155 projects. The address bar stays on the new domain.

## Admin (edit projects yourself)
The site has a Decap CMS admin panel: open `/admin/` on the live site and
log in with GitHub. Full setup — GitHub repo, login Worker, Cloudflare Pages
git deploy — is in `../decap-admin-setup.md`. It needs a free GitHub account
and a few steps from you; everything else is already built in, including
`admin/index.html` and `admin/config.yml` in this folder.

## Notes
- The old site's contact form has no backend here — enquiries go by phone
  (416-475-5056) or email (builderspropertyhub@gmail.com) via the tap-to-call /
  tap-to-email buttons, until a form service is added.
- To add or edit a project, use the `/admin/` panel (see above). Without the
  admin, edit `projects.json` — the homepage, the All Projects page and the
  project pages all render from that one file now, so no card HTML needs
  editing — then re-deploy (git push if connected, or re-upload the folder
  in Cloudflare Pages).
- This site shares the same HubSpot form and Tawk.to chat as the Builders
  Property Hub site, so leads and chats from both sites land in the same
  places. A separate HubSpot form can be made later if the leads need to be
  told apart by site.
- **Do not overwrite `admin/`, `app.js`, `index.html`, `projects.html` or
  `styles.css` when refreshing `projects.json`** — those carry the admin
  wiring and the data-driven listings.
- Free Cloudflare Pages limits are generous for this site (unlimited bandwidth,
  500 builds/month). No monthly charge.

## Backend features (built 2026-12-16, local only until deployed)

### Custom lead form (no HubSpot branding)
`app.js` renders the black/gold form (contact section, lead-gate popup, and
landing pages) and submits to HubSpot's submissions API. Constants at the top
of the form section in `app.js`: `HS_PORTAL` / `HS_FORM` — **TODO: replace
with Preconstruction Deals' own HubSpot form** (currently the BPH values, so
leads land in the BPH form). Also add `preconstructiondeals.ca` to HubSpot
Settings → Tracking → site domains, or submissions land in blocked/spam.

### Lead storage CRM (Cloudflare Worker + KV)
Every form submit also POSTs to `/api/leads` (fire-and-forget; HubSpot stays
primary). `worker/leads-worker.js` stores leads in KV and serves them to
`admin/leads.html` (token prompt, search, CSV export).
Setup:
1. `cd worker && wrangler kv namespace create LEADS_KV` → paste the id into
   `wrangler.toml` (`REPLACE_WITH_KV_NAMESPACE_ID`).
2. `wrangler secret put ADMIN_TOKEN` → choose a long random token (this is
   what you type into admin/leads.html; never commit it).
3. Uncomment the `routes` line in `wrangler.toml` once
   `preconstructiondeals.ca` is a zone on this Cloudflare account.
4. `wrangler deploy`. Verify: open `https://preconstructiondeals.ca/admin/leads.html`,
   enter the token, submit a test lead on the site, reload the leads page.
   (Dashboard alternative: Workers & Pages → Create Worker, paste the script,
   add KV binding `LEADS_KV`, add secret `ADMIN_TOKEN`, add route
   `preconstructiondeals.ca/api/*`.)

### Landing pages
Admin → **Landing Pages** edits `landing-pages.json`. Each entry is live at
`lp.html?id=<slug>` when Active is on (hero, price, bullets, lead form,
WhatsApp/call). One inactive example entry is seeded — edit or delete it.
Property uploads stay in Admin → **Projects** (edits `projects.json`, 155
projects synced from Builders Property Hub).

### Remaining TODOs before launch
- [ ] GitHub repo `sidhujas4u/preconstruction-deals` + push this folder
      (admin/config.yml already points there; OAuth worker base_url reuses
      the BPH one — confirm the GitHub OAuth app callback covers this repo,
      or create a second OAuth app + worker).
- [ ] Cloudflare: connect repo (Workers/Pages git deploy), attach domain
      `preconstructiondeals.ca` (bought 2026-12-05) root + www.
- [ ] HubSpot: create PD form, swap `HS_PORTAL`/`HS_FORM` in `app.js`,
      add domain to HubSpot site domains, test a lead.
- [ ] Tawk.to: same login → Add Property for preconstructiondeals.ca,
      replace property id `69cfb59cd7942e1c3007d3d3` in index/projects/
      project/lp.html (marked TODO) so chats label by site in one app.
- [x] Email precondeals4u@gmail.com and tagline "Exclusive
      Preconstruction Opportunities" / headline "Build Your Future Starts
      Here" set 2026-12-16 (from Jas's profile cover). Hero video logo is
      a transparent watermark, no black box (Jas, 2026-12-16).
- [ ] Leads Worker: KV namespace, ADMIN_TOKEN secret, route, deploy (above).

## Project-count rule (Jas, 2026-12-26)
Whenever projects are added/removed, update the project-count number everywhere in the same deploy: meta/OG/Twitter descriptions, schema, hero/FAQ/gate wording, city-page browse-all links, and sitemap. Visible counts marked `data-project-count` (and stat counters) auto-update from projects.json/PROJECTS.length; static meta/schema cannot, so change those numbers manually to match. Current count: 155.

## All-websites update rule (Jas, 2026-12-28)
From now on, whenever projects are added/removed or project data/counts
change, update ALL FOUR websites in the same go — builderspropertyhub.ca,
preconstructiondeals.ca, jassellsprecon.ca and jassells.ca — including
count wording everywhere and each sitemap, then deploy and verify all four
live. Do not update only some sites unless Jas explicitly scopes it to
specific site(s) for that batch. (Brand separation still applies: each
site keeps its own branding, forms, chat and gate style.)

## Cover image rule — no logos/signs (Jas, 2026-12-28)
Project cover images must be simple plain images only: NO realtor/brokerage
logos or signs (incl. REALTOR® "R" logo, brokerage watermarks/names),
no builder/project marketing posters, names or price text baked in.
Audit every new cover (corners + bottom watermark) before adding; crop or
replace with a plain image/placeholder if any logo/sign/text appears.
Apply on all four websites in the same go.

## Anonymous lead-form funnel tracking (Jas, 2026-12-30)
Counts only — NO partial personal-info capture. Events: `view` (lead form
became visible / gate opened), `started` (first real field input),
`submitted` (HubSpot submissions API returned OK — not just a click).
Deduped per browser session per page+form+project. Stored as aggregate
counters by date (America/Toronto) / site / event / form / page / project
slug in Cloudflare KV (`FUNNEL_KV`, bound in the jassells Worker, which
hosts the shared endpoint `POST https://www.jassells.ca/api/funnel`;
site is derived from the Origin allowlist of the 4 sites + www).
No name/phone/email/IP/user-agent/fingerprint is sent or stored.
Snippet marker: `jas-funnel-v20261230` (app.js + calculators.html on the
3 brand sites; inline in index.html on jassellsprecon.ca and jassells.ca).
Report: `GET https://www.jassells.ca/api/funnel/report?days=7` with header
`X-Funnel-Key` — key is NOT in any repo; Muse keeps it in the private
local file `~/workspace/cloudflare-site/funnel-private/report-key.txt`
(worker stores only its SHA-256). Jas: just ask Muse "form funnel report
last 7 days" for view/started/submitted + drop-off per site.
Limits: ad-blockers/privacy browsers may block beacons; counts are
directional, and a session that submits then starts again counts once.

## Quick Links + filter counts rule (Jas, 2027-01-01)
Footer Quick Links (Projects by City / City Deals) show live project counts
per major city and per type, matching the city/type filter dropdown counts
exactly (e.g. All cities (155), Toronto (12), Townhouse (65)). Both are
computed in JS from the same project data (projects.json on the 3 brand
sites, PROJECTS on jassells.ca; marker jas-quick-links-v20270101), so they
auto-update together whenever projects are added/removed — in the same
all-four-websites deploy, verify Quick Links + dropdown counts still match
on all 4 sites (root + www, mobile). Major cities = cities with 2+ projects
plus Barrie, busiest first; cities with a dedicated city page link there,
others link to the filtered browse view. If a new city reaches 2+ projects
it appears automatically; add a dedicated city page only as a separate SEO
decision. Brand separation still applies (own label/links per site).
