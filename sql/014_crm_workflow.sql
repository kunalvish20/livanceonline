-- V12: additive live CRM details. Run once on V11, or use SETUP_ALL on a fresh database.
begin;
alter table public.livance_enquiries add column if not exists owner_id uuid references public.profiles(id) on delete set null;
alter table public.livance_enquiries add column if not exists deal_value_paise bigint not null default 0 check(deal_value_paise>=0);
alter table public.livance_enquiries add column if not exists tags text[] not null default '{}';
alter table public.livance_enquiries add column if not exists lead_kind text not null default 'new' check(lead_kind in ('new','renewal'));
alter table public.livance_enquiries add column if not exists renewal_date date;
alter table public.livance_enquiries add column if not exists last_activity_at timestamptz not null default now();
create index if not exists lv_lead_owner_idx on public.livance_enquiries(owner_id);
create index if not exists lv_lead_kind_idx on public.livance_enquiries(lead_kind,renewal_date);
create or replace function public.livance_touch_lead() returns trigger language plpgsql set search_path='' as $$begin new.last_activity_at=now();return new;end$$;
drop trigger if exists livance_touch_lead on public.livance_enquiries;
create trigger livance_touch_lead before update on public.livance_enquiries for each row execute function public.livance_touch_lead();
-- Non-admin public submissions may not spoof CRM workflow metadata.
drop policy if exists livance_enquiries_insert on public.livance_enquiries;
create policy livance_enquiries_insert on public.livance_enquiries for insert to anon,authenticated with check(public.is_admin() or (owner_id is null and deal_value_paise=0 and cardinality(tags)=0 and lead_kind='new' and renewal_date is null and stage='new' and follow_up is null));
grant update(name,phone,email,company,solution,centre,source,vo_plan,seats,message,timeline,budget,owner_id,deal_value_paise,tags,lead_kind,renewal_date,stage,follow_up) on public.livance_enquiries to authenticated;
create table if not exists public.livance_revenue_targets(month date primary key check(extract(day from month)=1),target_paise bigint not null check(target_paise>=0),updated_at timestamptz not null default now());
alter table public.livance_revenue_targets enable row level security;
drop policy if exists lv_targets_admin on public.livance_revenue_targets;
create policy lv_targets_admin on public.livance_revenue_targets for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,insert,update on public.livance_revenue_targets to authenticated;
drop policy if exists tickets_own_insert on public.tickets;
create policy tickets_own_insert on public.tickets for insert to authenticated with check((user_id=auth.uid() or public.is_admin()) and status='open');
notify pgrst,'reload schema';
commit;
