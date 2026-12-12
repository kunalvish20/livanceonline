# Livance V11 — Editorial website and original-admin-inspired CRM

## Scope and source

V10 live project is the base. The original V4 archive and supplied admin screenshots define the CRM visual reference; the attached radical redesign brief defines the public website creative direction. The protected SEOILabs pack redirects to sign-in, so the repository's 24 page definitions, approved copy, settings and source documents are the available source of truth. No private credentials were added.

## Implemented

- Public website: new editorial split home hero, a separate booking finder with existing destination logic, light navigation and refined CTA hierarchy, content-driven section compositions (directory, comparison, gallery, photo, FAQ, form, closing), a large brand footer with service links, responsive typography and spacing. Unapproved photos retain the production approval gate. The new home hero uses the existing photo only in local preview or when `approvedPhotos` and `approvedPhotoFiles` explicitly permit `home-hero.webp`.
- Public routes: all 24 existing definitions retain their canonical URL, approved H1, body copy, publication rules and internal enquiry fields. No price or business-rule changes. A production website without approved photos renders the text-led editorial hero instead. Legal approval flags remain unchanged.
- Admin: restored navy/orange visual language, full-height white grouped sidebar, signed-in administrator identity, My day cards, real follow-up/new lead lists, list and board views, live filters, date/sort controls, bulk stage updates, CSV export (formula-prefix escaping), manual lead creation (admin-only API), and consent-filtered bulk email using the existing API. Customers, bookings, payments, accounts, single email, notes and catalogue operations remain wired to V10 data. Room booking date/service filtering added. Receipt print action now uses the existing verified live payment document mapper instead of an undefined function. No demo role switcher, demo customer seed, or fake metrics are added to the live React CRM.
- Mobile: collapsible sidebar, responsive filter grid, touch-size controls and bounded horizontal scrolling inside wide operational tables/board. Shared native/custom dropdown treatment retained.
- Checkout: route-scoped presentation for four-step virtual office flow and meeting/day booking; original booking fields, handlers, amount calculations, Razorpay integration, authorization and verification unchanged. No new payment restriction or new dependency.
- Database: all SQL files unchanged, no migration for V11. Existing ENV unchanged. Existing role checks remain authoritative.

## Verification performed

- `npm run check`: V6–V11 tests pass, including 24-page static generation, canonical/H1 assertions, original booking control IDs, pricing calculations, signature verification, receipt mapping, environment validation, SQL encoding, and local HTTP fixture checks of session/catalogue/availability. V11 adds presentation and admin endpoint guard assertions.
- TypeScript transpilation: React CRM JSX syntax check passed. No TypeScript type-checking is configured in this JavaScript project.
- Chromium: generated HTML for all 24 pages at 390 and 1440 pixels; no document-width overflow and exactly one H1 per page. Home/contact/preview home and React CRM fixtures at 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels; no document-width overflow. React fixture exercised My day, lead list, board, manual lead creation, stage update and mobile navigation. This uses actual React components with controlled fixture data, not a hosted Supabase connection. A close-icon naming conflict discovered during testing was corrected and retested. Screenshots are local preview/fixture captures, not live CRM records. Public static layout rendering had inline assets; it was not a live browser navigation/performance measurement.
- Production build attempted, blocked by the available V4 Windows-specific dependency tree (`vite: Permission denied`, Windows binaries). No dependency cache is included. Run clean `npm ci` and `npm run build` on your machine. Actual Supabase, Razorpay, SMTP/Resend, consent-email delivery and hosted CRM end-to-end tests not performed. No real financial transactions or emails sent. No Lighthouse or Core Web Vitals scores measured.

## Known remaining scope

This is a substantial presentation rebuild, not full parity with every V4 *demo* feature or a certification of every acceptance item in the supplied brief. The original demo has staff assignment/roles, negotiation, proposals, renewals, targets, support tickets, desk credits, coupon/discount management, and website content tools that are not fully backed by the V10 live schema and services. They are not represented by fake buttons/data. Existing admin/member permissions remain unchanged; Aadhaar and Zoho are not reintroduced. The new marketing layout uses shared content-specific compositions instead of bespoke hand-designed layouts for every page. Existing policies, photo approvals, exact map listings, analytics IDs and other missing business information must be confirmed before public launch. Existing backend workflows and publication gates have not been relaxed. Do not assume all 24 page definitions are live/indexable.

## Setup

1. Extract the ZIP into a new directory.
2. Copy the existing V10 `.env.local` (do not commit or share it).
3. If V9/V10 SQL setup is already complete, no new SQL is needed. Otherwise use the existing `sql/SETUP_ALL.sql` and `ADMIN_ACCESS.sql` as documented in README. Back up an existing database first.
4. Node.js 22+: `npm ci`, `npm run check:env`, `npm run check:db`, `npm run check`, `npm run dev`. Before deployment run `npm run build`.
5. Review `/`, `/admin`, `/virtual-office/checkout`, `/book`, `/dashboard` with real accounts; test payment and enquiry only when authorized. Restore normal pricing by clearing the existing checkout override before public ads.

## Page registry

The page definitions are unchanged in `content/pages.json`. All pages use the new public presentation system; unpublished content stays gated.
- P0 — / — Workspace and virtual offices in Delhi and Gurgaon
- P0 — /virtual-office/company-registration — Virtual office for company registration in Delhi and Gurgaon
- P0 — /locations/nh-8 — Coworking space in Gurgaon, on NH-8
- P0 — /locations/ghitorni — Coworking space in Delhi, near Ghitorni metro
- P0 — /dedicated-seats — Dedicated seats for individuals and teams
- P0 — /virtual-office — Virtual office in Delhi and Gurgaon
- P0 — /virtual-office/gst-registration — Virtual office for GST registration in Delhi and Gurgaon
- P0 — /contact — Contact Livance
- P0 — /workspaces — Workspace options at Livance
- P0 — /locations — Our centres in Delhi and Gurgaon
- P0 — /meeting-rooms — Meeting rooms by the hour in Delhi and Gurgaon
- P0 — /day-pass — Coworking day pass in Delhi and Gurgaon
- P0 — /gallery — Inside our Delhi and Gurgaon centres
- P0 — /privacy-policy — Privacy policy
- P0 — /terms — Terms and conditions
- P0 — /refund-policy — Refund and cancellation policy
- P1 — /private-cabins — Private cabins and team offices in Delhi and Gurgaon
- P1 — /virtual-office/gurgaon — Virtual office in Gurgaon, on NH-8
- P1 — /virtual-office/delhi — Virtual office in Delhi, near Ghitorni metro
- P1 — /virtual-office/business-address — Business and mailing address in Delhi and Gurgaon
- P1 — /hot-desks — Monthly hot desks in Delhi and Gurgaon
- P1 — /managed-office — Managed office: your own office, run by Livance
- P1 — /about — About Livance
- P2 — /testimonials — What our customers say
