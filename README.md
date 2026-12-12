# Livance V12 Live — setup (read first)

This upgrade restores the supplied photo-led homepage composition and original navy/orange admin language, and unifies selection controls across the public site, original member portal and React CRM. See `IMPLEMENTATION-V12.md` for exact implemented scope and limits.

## Existing Supabase (V9–V11)
1. Back up the database. In the same project's SQL Editor, run `sql/014_crm_workflow.sql` once. It adds CRM fields/targets and retains payment/customer rows. If it reports an error, stop and review the actual SQL error.
2. Copy your private `.env.local` into this project root, never into `client/public`.
3. Run `npm ci`, `npm run check:env`, `npm run check:db`, `npm run check`, then `npm run dev`.
4. Open `http://localhost:5173` or `/admin`. Existing authorized admin accounts are unchanged.

## New or incomplete database
Run the consolidated `sql/SETUP_ALL.sql` instead of separate migrations. Create Auth users and run `sql/ADMIN_ACCESS.sql` for authorized administrators. Configure Supabase Auth URLs and SMTP for registration and password reset. Keep server-only keys private.

## Public release
The original payment mode, amount override, optional webhook and live Razorpay verification are unchanged. Clear `CHECKOUT_AMOUNT_INR` before taking normal public payments. Keep the existing legal approval requirements. Local development shows the supplied hero image; production photography is gated by `approvedPhotos` and `approvedPhotoFiles` in `content/settings.json`. Approve the actual `home-hero.webp` before enabling it for launch. Do not treat design reference photos as blanket permission to publish all images.

---

## Historical notes from V11 and earlier (V12 setup above supersedes old migration instructions)

# Livance V11 Live

See `IMPLEMENTATION-V11.md` for changes, verification, and setup notes. V11 has no SQL migration beyond V10.

# V9 live connection repair (read first)

1. Existing V8 project: back up the Supabase database and run `sql/013_live_access_repair.sql`. For a new or incomplete setup, run `sql/SETUP_ALL.sql` instead. Both preserve existing rows; existing schema conflicts must be reviewed, not deleted.
2. For the requested existing member only, run `sql/MEMBER_ACCOUNT.sql`. It does not reset password or verify email. Run `npm run member:password` in an interactive VS Code terminal to securely change that account via the Supabase Auth Admin API. Use a unique password of at least 12 characters. If the user does not exist, register or add them in Authentication first.
3. Copy your root `.env.local` from V8 and use credentials from the SAME Supabase project. Use Node.js 22+. `npm ci`, `npm run check:env`, then `npm run check:db`. The latter makes read-only live requests, including a service-key authentication check, and reports errors without printing customer data or keys. Do not deploy until these checks pass.
4. `npm run dev`; sign out and sign back in. The logged-out login form no longer needs availability or catalogue requests. Availability failures still block a paid booking rather than claiming a room is free.
5. Use live Razorpay keys; webhook is optional; clear `CHECKOUT_AMOUNT_INR` before normal-price advertising. Existing legal and inventory approvals still apply.

This is a targeted V8 patch; no original page layout or checkout steps are replaced. Production build and real hosted Supabase/Razorpay testing depend on your local environment and credentials.

---

# Livance V7 — original V4 customer experience, real Razorpay and Supabase

This is the V4 customer website and booking UI with a real payment backend and the V5 relational CRM. It is not the V5 generic checkout screen. The source package has 24 approved marketing page definitions plus booking, member and admin routes. No pilot payment or sample KYC API is mounted. Customer login is Supabase Auth; public payment does not require an email allowlist. CRM admin access remains separately restricted to authorized administrators.

## Start locally (Windows / macOS / Linux)

1. Install Node.js 22+ and extract the ZIP into a new directory. Do not overwrite an older project or reuse its node_modules. Back up your existing Supabase database first.
2. In the intended Supabase project, open SQL Editor and run `sql/SETUP_ALL.sql`. It is the consolidated baseline and V7 migrations; it keeps existing tables/rows, but an older or independently modified schema can still conflict. Do not continue if SQL reports an error. If V6 SETUP_ALL or SETUP_ALL_FIXED completed successfully, run only `sql/012_customer_invoices.sql`. If V5 was installed, run `011_original_catalogue.sql` and then `012_customer_invoices.sql`. For new or partially installed databases, use the complete `SETUP_ALL.sql`. Run `sql/ADMIN_ACCESS.sql` after the intended admin Auth accounts exist. No need to create a new Supabase project merely for V7.
3. Copy `.env.example` to `.env.local`. Fill all Supabase and Razorpay values. Use the Supabase publishable/anon key in SUPABASE_ANON_KEY (the frontend derives its public configuration from this); the **service role** is server-only. Never expose Razorpay secret, Resend key or service role with a `VITE_` prefix. Use actual activated Razorpay **live** keys, and ensure payment capture is automatic in the merchant account.
4. In Supabase Authentication, enable email/password signups and configure Site URL + redirect allowlist. For local development allow `http://localhost:5173/**` (and any intended LAN origin); for production set `https://livance.co.in` and allow its intended auth callback URLs. Configure real SMTP for signup confirmations/password recovery. If email confirmations are enabled, new customers must confirm their email. Public checkout has no additional email whitelist.
5. Optional: configure Resend `RESEND_API_KEY` and a verified `EMAIL_FROM`; CRM sends email through this provider, not Zoho. This is separate from Supabase Auth SMTP. Without Resend, payment can work but CRM email sending will report that configuration is missing.
6. Run `npm ci` and `npm run dev`. Open http://localhost:5173. API port defaults to 3001. For LAN phone testing, use the PC's IP address on port 5173, configure the allowed auth redirect origin and use the same Wi-Fi. Do not expose the dev server to the public internet.

## Real ₹1 checkout, open to every account

```dotenv
RAZORPAY_PRODUCTION_ENABLED=true
RAZORPAY_KEY_ID=rzp_live_your_key
RAZORPAY_KEY_SECRET=your_secret
RAZORPAY_WEBHOOK_SECRET=
CHECKOUT_AMOUNT_INR=1
```

`CHECKOUT_OVERRIDE_EMAILS` is no longer used. `CHECKOUT_AMOUNT_INR=1` sets the final amount to 100 paise for **every authenticated customer**, all three paid services, not a sandbox payment. Other positive values with at most two decimal places are allowed. Leave it blank for the normal server-calculated service total. Restart the server after an ENV change. For real advertising at normal prices, clear the override first. Old pending payment orders keep their stored amount; reconcile/cancel open orders before changing live prices. Avoid accepting unintentional ₹1 service bookings. No real transaction was executed during packaging.

Webhook is optional for the standard browser callback. Checkout verifies the Razorpay order/payment signature, fetches the actual payment from Razorpay, checks amount/currency/order ID and waits for capture, then creates the booking in Supabase using the idempotent fulfillment function. Member payment history reconciles unresolved payments, and CRM Payments has a **Reconcile pending payments** action for admin recovery. Without webhook, if the browser closes after payment, the record may remain pending until member/admin reconciliation. For automatic asynchronous recovery, configure `RAZORPAY_WEBHOOK_SECRET` and use `https://livance.co.in/api/v2/checkout/webhook` with captured/order paid/refund events. Razorpay must be able to reach the endpoint. The webhook secret is separate from API secret.

## Customer paths (retained V4 layout)

- `/virtual-office/checkout` — Plan → Add-ons → Details → Pay (Gurgaon/Delhi, three plans, 12/24 months). 24 months uses the 10% saving in the supplied screenshot; the annual base rates come from the approved pack, not the conflicting screenshot price. No Aadhaar collection.
- `/book` — meeting room selection with supplied photographs, date cards/calendar, time slots, live availability, booking summary and real checkout.
- `/book?type=day_pass` — day pass selection and secure checkout. Marketing pages `/meeting-rooms` and `/day-pass` remain in the approved site; the main booking links lead directly to the booking UI.
- `/user-login` — original V4 sign-in and signup, plus password reset; customer is returned to the requested booking path.
- `/dashboard` — original V4 member overview/bookings with verified payment history, downloadable acknowledgements, reconciliation and eligible cancellation.
- `/admin` — improved relational CRM with enquiries, customers, bookings, payments, notes, internal expense/receivable records, email history and catalogue management. Admin UI uses the V5 real-data CRM instead of the old simulated V4 admin functions. It is not a full statutory accounting system; internal invoices/acknowledgements are not GST tax invoices. Old sample-only member credit purchase, support-ticket and document upload screens are disabled rather than presenting simulated data as live. Contact Livance for these services.

## Before public launch

- Confirm the original V4 inventory (2 Gurgaon 4-seat rooms; 6-seat and 10-seat Delhi rooms; original capacity 30/40) in CRM Catalogue. Migration seeds original inventory only for an uninitialized catalogue; existing published rooms remain untouched. The user-provided screenshots and older draft disagree on capacity; V4's actual source room definitions were chosen. Admin can update them. Real availability is authoritative in Supabase; holds and booking constraints prevent overlap.
- The approved content settings have GST registration ₹12,000, company registration ₹15,000 and business address ₹12,000; the screenshot shows GST ₹15,000. Confirm rates and tax treatment with Livance. `content/settings.json` is the shared source. 24-month discount and add-on pricing must be commercially approved.
- Legal policy files and approvals were not supplied. The production guard intentionally blocks checkout until `privacyApproved`, `termsApproved`, `refundApproved` are true and corresponding approved HTML files exist in `content/legal/`. See that folder's README. Do not mark policies approved without approval. Local `npm run dev` supports actual live payment for controlled setup/acceptance. Public legal rules, unapproved gallery photos, P1/P2 visibility and sitemap exclusions are preserved. Do not invent the outstanding 135 client details. No legal guarantees of GST/MCA approval.
- For production, use `npm run build`, set `NODE_ENV=production`, `CLIENT_ORIGIN=https://livance.co.in`, `PUBLIC_SITE_URL=https://livance.co.in`, and run `npm start` behind an HTTPS reverse proxy or deploy using the included Vercel config. Supply identical server environment values to the host and Vite public variables at build time. Webhook is optional; recommended for reliable unattended reconciliation.
- Check live email delivery, auth confirmation, member/admin permissions, actual captured ₹1 payment, return URL and payment history using your own authorized account. Then clear `CHECKOUT_AMOUNT_INR` before public launch at normal rates.

## Verification and limitations

`npm run check` runs source syntax checks, pricing/signature checks, 24-page static generation and H1/canonical assertions. These checks passed in the packaging environment. A separate local HTTP configuration check confirmed live-mode checkout enabled with a blank webhook and ₹1 final amount, using dummy credentials without contacting payment providers. React JSX transpilation passed. Browser automation was blocked by the environment's Chromium policy, and the source dependency archive contains Windows native packages; the environment could not install clean dependencies from npm. A full Vite build, mobile browser interaction, actual Supabase migration, real Auth, captured Razorpay payment and Resend send were not verified here. Responsive CSS has been added for mobile, but do not treat this as device QA. Use `npm ci`, `npm run check`, `npm run build` and real-device checks on your system before launch.

No personal secrets from the uploaded `.env.local` were copied. This package contains no node_modules or live credentials.

## V7 changes

- Invoices & receipts (`/dashboard/invoices`): authenticated, account-scoped live documents. Verified captured payments (including old V6 orders) appear automatically as receipts. Admin-issued internal invoices are linked to the verified customer's user ID using migration 012. Invoices issued to unregistered email addresses remain unlinked until an administrator reissues/links them after registration or the migration's backfill is rerun. No fake payment or statutory GST invoice is generated. Receipts and internal invoices are downloadable HTML with Print / Save as PDF. Automatic receipt email delivery is not added; existing CRM email remains available.
- Razorpay: checkout SDK starts loading on entry to booking/wizard routes and is reused; order creation runs concurrently with SDK readiness and the Pay button immediately shows progress. The server still verifies the order, payment signature, captured status and exact amount. Actual popup timing depends on network, API and provider response.
- Header and footer use the supplied Livance brand mark. Favicon PNG and ICO are included. The footer fills the bottom of short pages without overlaying longer content. Existing four-step wizard and room selection remain unchanged. Mobile dashboard navigation and document cards are responsive.
- SQL: all SQL files, including consolidated setup and original 005 migration, are UTF-8 without BOM. Migration 012 is additive. Database execution against your project is still required.
- Checks in this environment: original unit checks, syntax/JSX, 24-page branding/H1/canonical checks, receipt mapping and SQL encoding checks. Chromium navigation was blocked by environment policy; real mobile/desktop interaction, full Vite production build and actual Supabase SQL execution/payment have not been verified.

## V8 — account UX and environment repair

If the API says `supabaseUrl is required`, SQL is not the cause. Configure the root `.env.local` (not inside client or server). On Windows, verify it is not `.env.local.txt`. Fill `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable or legacy anon), and `SUPABASE_SERVICE_ROLE_KEY` (server-only). Older VITE public variable names and new SUPABASE_PUBLISHABLE_KEY / SUPABASE_SECRET_KEY aliases are accepted. Never place a private key in any VITE variable. Stop both dev processes and restart after editing.

Run `npm run check:env` after `npm ci`, then `npm run dev`. Visit `/api/v2/health` on port 5173; `supabase:true` means variables exist, not that the database credentials or schema are verified.

No SQL changes since V7. If V7 SETUP_ALL.sql completed, do not run it again for this upgrade. If it has not completed, use the included consolidated SQL and follow the preceding migration guidance.

Password show/hide works in member login, create account, CRM login and reset form, with 44px touch targets. Forgot-password has its own email entry, pending state and response message; recovery requires matching new password fields. Configure Authentication → URL Configuration in Supabase: local Site URL `http://localhost:5173`, redirect `http://localhost:5173/**`; for production use `https://livance.co.in` and `https://livance.co.in/**` (restrict allowed origins to your own domains). For real email delivery, enable email auth and configure Supabase custom SMTP. CRM Resend API alone does not configure Auth emails.

Public booking never silently falls back to an unpaid request if Razorpay is unavailable. It reports configuration/availability errors instead. Retain original layouts, pricing, public amount override, payment verification and receipts. Clear CHECKOUT_AMOUNT_INR before public launch at normal pricing.

## V10 shared control UI
See IMPLEMENTATION-V10.md. V9 database schema and ENV remain unchanged.
