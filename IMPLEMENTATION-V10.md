# Livance V10 — UI consistency release

Base: V9. Scope: the reported inconsistent select controls and adjacent form spacing, using the supplied corporate UI/UX brief as design guidance. Existing public page content, original booking wizard, booking logic, CRM handlers, Supabase, Razorpay, SQL, authentication and tracking are retained. This is not a full reimplementation of the 28-section brief.

## Changes
- Shared design tokens and select styles in `client/public/site/select.css`, used by generated pages, original iframe screens and React CRM entry points.
- Native select semantics retained, including form submission, selected values and change events. Modern pointer-based desktop browsers use CSS customizable select, with 8px popup gap, viewport flip, bounded scroll, selected checkmark and option spacing. Older browsers and mobile use native OS menus (appearance differs by platform).
- Matching control heights (52px form, 44px compact CRM), radius, arrow, label spacing, focus states, disabled state and responsive field gaps. Enquiry labels no longer lay out required indicator in a separate grid row. Accessible labels for CRM status, stage and room centre.
- No SQL or environment schema changes. Copy existing .env.local; do not share credentials.

## Checks actually performed
- V6–V9 `npm run check` regression suite passed using existing dependency files: static pages, pricing, signature checks, invoice mappings, auth/env validation and controlled local API fixtures. No real payment or hosted database used.
- 24-page static generation passed (existing canonical/H1 checks). Existing publication controls and approval gates unchanged.
- Chromium 144 rendered generated home/contact HTML with local CSS inlined and scripts removed, plus a CRM status-control HTML fixture with production CSS. Widths 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920: measured document width, select height, arrow styling. At desktop widths, opened picker, confirmed 8px computed gap and viewport-flip positioning, closed via Escape. All passed. This checks layout, not live navigation or authenticated React behavior. Image assets not loaded in these checks.
- Browser navigation blocked by environment policy. Production Vite build attempted but existing Windows-only dependency shims failed with `vite: Permission denied`. Clean npm install/build on target OS is required. No Lighthouse or real-device scores measured.
- No production CRM writes, emails, signup, database migrations or real transactions performed. Full end-to-end verification still required with credentials and approved content.

## Run
Copy V9 `.env.local` into project root. `npm ci`, `npm run check:env`, `npm run check:db`, `npm run check`, `npm run dev`. For deployment run `npm run build`. If V9 SQL was already applied successfully, do not rerun SQL for this UI-only release. Existing setup instructions remain in README. Existing approval gates, legal text, missing photos and business information remain unchanged; do not publish unapproved details.
