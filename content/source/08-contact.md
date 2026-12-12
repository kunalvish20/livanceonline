# Page 8: Contact and enquiry form

**Status:** Ready to build. Written and reviewed by SEO Informatica, 29 Nov 2026. Updated 30 Nov with Livance's answers.
**URL:** `https://livance.co.in/contact` (existing page, rewritten)
**Parent:** Home (`/`)
**Job of this page:** make it effortless to reach Livance: a short form, both centre numbers, addresses and hours, and a clear promise of when someone will reply.

Markers used below:
- `[CONFIRM: ...]` = a detail to add during the build (developer note). Shown in yellow in the preview.

---

## 1. Page settings (SEO)

| Setting | Value |
|---|---|
| Title tag (50 characters) | Contact Livance: Delhi & Gurgaon Coworking Centres |
| Meta description (151 characters) | Enquire about a virtual office, dedicated seats or a site visit. Call our Delhi or Gurgaon centre. We usually reply within 30 minutes in working hours. |
| H1 | Contact Livance |
| URL slug | `/contact` (kept) |
| Canonical | `https://livance.co.in/contact` |
| Robots | index, follow |
| Breadcrumb | Home > Contact |
| Social title and description | Contact Livance in Delhi or Gurgaon. We usually reply within 30 minutes in working hours. |
| Structured data | BreadcrumbList, ContactPage, and a ContactPoint for each centre number. Postal address for each centre. No review or rating markup. |
| Main search intent | enquiry and contact |
| Main button | Send enquiry (submits the form) |
| Form | The site-wide enquiry form, shown in full on this page. See the "Enquiry form" section for every field. Hidden fields: page = the page the visitor came from (or /contact), service and centre if passed in from a button elsewhere. |
| Images | None needed. Optional: a small map image per centre, not an embedded map (embeds slow the page). |
| Developer notes | Buttons elsewhere ("Enquire", "Book a site visit") open this form with fields preset: Book a site visit sets What you need = Site visit; centre pages preset the centre. Show phone numbers as text as well as tel: links. The Gurgaon number is on WhatsApp (Livance, 30 Nov), so add its WhatsApp link; add one for Delhi only once Livance confirms that number too. "Ask for price" buttons on other pages open this form with What you need preset to the service. The form links to the privacy policy. Track enquiry_form_start, enquiry_form_submit, call_click, whatsapp_click, directions_click. |

---

## 2. Page copy

### Hero

**H1: Contact Livance**

Tell us what you need and we'll get back to you, usually within 30 minutes during working hours, by call or WhatsApp.

Prefer to talk now? Call the centre you're interested in.

Delhi +91 87961 61489 · Gurgaon +91 92170 60206

---

### H2: Send an enquiry

`[FORM: the enquiry form appears here. Fields listed below.]`

| Field | Type | Required |
|---|---|---|
| Name | Text | Yes |
| Phone | Phone number | Yes |
| Email | Email | No |
| What you need | Choose one: Virtual office, Dedicated seat, Private cabin or team office, Hot desk, Day pass, Meeting room, Managed office, Site visit | Yes |
| Preferred centre | Choose one: Delhi (Ghitorni), Gurgaon (NH-8), Not sure yet | Yes |
| Seats or team size | Number | No |
| When you want to start | Choose one: This week, This month, In 1 to 3 months, Just exploring | No |
| Budget | Text | No |

Under the button: By sending this form you agree to our [privacy policy](/privacy-policy). We'll only use your details to reply to your enquiry. `[CONFIRM: final line to match the privacy policy]`

[Send enquiry]

After sending, the visitor sees: **"Thanks. Our team usually replies within 30 minutes during working hours, by call or WhatsApp."**

Submissions go to the admin panel Livance is building (Livance, 30 Nov). Kunal connects the form to it.

---

### H2: Our centres

**Delhi centre, near Ghitorni metro station**
3rd Floor, H No. 170, Khasra No. 393, 100 Feet Road, Ghitorni, New Delhi, Delhi 110030
Monday to Saturday, 8 am to 8 pm
Call +91 87961 61489
[Get directions on Google Maps]
[See the Delhi centre](/locations/ghitorni)

**Gurgaon centre, on NH-8**
First Floor, Livance, Enkay Tower A, Plot No. B & B1, NH-8, Vanijya Nikunj, Phase V, Gurugram, Haryana 122016
Monday to Saturday, 9 am to 8 pm
Call +91 92170 60206
[Get directions on Google Maps]
[See the Gurgaon centre](/locations/nh-8)

Email: `[CONFIRM: public enquiry email]`

---

### H2: What happens after you enquire

1. **We reply,** usually within 30 minutes during working hours.
2. **We check what you need:** the type of space, team size, centre and timing.
3. **For a virtual office,** we share the plan and document checklist. You upload KYC, pay online and e-sign, and your documents usually arrive within 15 minutes of signing.
4. **For a workspace,** we share prices and photos, and arrange a site visit, usually within 24 to 48 hours.

---

### H2: Looking for something specific?

- [Virtual office plans](/virtual-office)
- [Dedicated seats](/dedicated-seats)
- [Meeting rooms](/meeting-rooms)
- [Day pass](/day-pass)
- [All workspace options](/workspaces)

---

## 3. Internal links on this page

| Link | To | Live at launch? |
|---|---|---|
| Privacy policy | `/privacy-policy` | Yes (must be live before the form goes live) |
| Delhi centre | `/locations/ghitorni` | Yes |
| Gurgaon centre | `/locations/nh-8` | Yes |
| Virtual office plans | `/virtual-office` | Yes |
| Dedicated seats | `/dedicated-seats` | Yes |
| Meeting rooms | `/meeting-rooms` | Yes |
| Day pass | `/day-pass` | Yes |
| All workspace options | `/workspaces` | Yes |

---

## 4. Where every fact came from

| Claim on the page | Source |
|---|---|
| Form fields | Livance's requested enquiry form (Phase 2), as set in the approved plan |
| Reply within 30 minutes, by call or WhatsApp | Livance process answer ("usually") |
| Virtual office and workspace next steps | Livance process answer ("usually") |
| Addresses | Google listings, as Livance asked (29 Nov) |
| Hours and phone numbers | Livance answers |

---

## 5. Details to add during the build

1. Public enquiry email.
2. Line under the form, matched to the privacy policy text.

## 6. Our own wording (reviewed by SEO Informatica)

- "We'll only use your details to reply to your enquiry." Placeholder until the privacy policy exists.

## 7. Checks done

- No customer names. No staff names (open question whether to show them).
- Timings keep "usually".
- "Gurugram" once, inside the official address.
- No long dashes.
