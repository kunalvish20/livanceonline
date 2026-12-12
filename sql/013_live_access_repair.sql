-- Livance V9: apply once to a V7/V8 database with SETUP_ALL already installed.
-- No booking, customer, invoice or payment rows are deleted.
begin;
grant usage on schema public to anon, authenticated, service_role;
-- Authenticated members can read only their own profile via existing RLS.
alter table public.profiles enable row level security;
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated, service_role;
drop policy if exists profiles_self_or_admin_read on public.profiles;
create policy profiles_self_or_admin_read on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
-- Public catalogue read and private availability read are separate.
grant select on public.livance_public_state to anon, authenticated, service_role;
grant select on public.livance_booking_requests to authenticated, service_role;
grant select, insert, update on public.livance_checkout_orders to service_role;
grant select on public.livance_manual_invoices to service_role;
grant select, insert, update on public.livance_state to authenticated;
grant insert on public.livance_enquiries to anon, authenticated;
grant select on public.livance_enquiries to authenticated;
grant update(stage,follow_up) on public.livance_enquiries to authenticated;
grant update on public.livance_booking_requests to authenticated;
grant select, insert, update on public.livance_email_logs, public.livance_crm_notes, public.livance_expenses, public.livance_manual_invoices to authenticated;
grant select, insert on public.livance_unsubscribe_tokens, public.livance_suppressions to authenticated;
grant usage, select on sequence public.livance_manual_invoices_invoice_no_seq to authenticated;
grant execute on function public.is_admin() to anon,authenticated,service_role;
-- Explicit grants for the retained legacy API (RLS remains enabled).
grant select on public.locations, public.rooms, public.content to anon, authenticated;
grant insert on public.leads to anon,authenticated;
grant select, update on public.leads to authenticated;
grant select, insert, update on public.bookings,public.tickets to authenticated;
grant insert, update, delete on public.locations,public.rooms,public.content to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
-- Older Auth accounts may predate the profile trigger.
insert into public.profiles(id,full_name,role)
select id,coalesce(raw_user_meta_data->>'full_name',''),'member' from auth.users
on conflict(id) do nothing;
notify pgrst, 'reload schema';
commit;
-- These should all return true. The application checker also validates network access.
select has_table_privilege('authenticated','public.profiles','SELECT') as member_profile_read,
 has_table_privilege('anon','public.livance_public_state','SELECT') as public_catalogue_read,
 has_table_privilege('service_role','public.livance_booking_requests','SELECT') as server_availability_read,
 has_table_privilege('service_role','public.livance_checkout_orders','SELECT') as server_order_read;
