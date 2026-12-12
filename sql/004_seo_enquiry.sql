-- Run after 001, 002 and 003. Rerunnable; no existing enquiry rows are changed.
-- Email is optional in the approved SEOILabs enquiry form. Existing email checks
-- continue to reject invalid non-NULL email addresses; SQL CHECK accepts NULL.
begin;
alter table public.livance_enquiries alter column email drop not null;
commit;
