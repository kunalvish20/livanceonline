-- Link internal receivables to a confirmed account; existing payment receipts are derived from checkout orders.
begin;
alter table public.livance_manual_invoices add column if not exists customer_id uuid references auth.users(id) on delete set null;
create index if not exists lv_manual_invoice_customer_idx on public.livance_manual_invoices(customer_id,created_at desc);
create or replace function public.livance_link_invoice_customer() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='UPDATE' then
  if new.customer_email is not distinct from old.customer_email then
   new.customer_id:=old.customer_id;
   return new;
  end if;
 end if;
 select u.id into new.customer_id from auth.users u where lower(u.email)=lower(trim(new.customer_email)) and u.email_confirmed_at is not null limit 1;
 return new;
end $$;
drop trigger if exists lv_link_invoice_customer on public.livance_manual_invoices;
create trigger lv_link_invoice_customer before insert or update of customer_email on public.livance_manual_invoices for each row execute function public.livance_link_invoice_customer();
revoke all on function public.livance_link_invoice_customer() from public,anon,authenticated;
update public.livance_manual_invoices i set customer_id=u.id from auth.users u where i.customer_id is null and lower(u.email)=lower(trim(i.customer_email)) and u.email_confirmed_at is not null;
-- Customer reads go through a server endpoint, not through the admin-only RLS policy.
grant select on public.livance_manual_invoices to service_role;
commit;
