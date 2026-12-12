-- Run after 009. Preserves prior real data. No Aadhaar or third-party accounting integration.
begin;
alter table public.livance_enquiries add column if not exists stage text not null default 'new';
alter table public.livance_enquiries add column if not exists follow_up date;
alter table public.livance_email_logs add column if not exists body text;
create table if not exists public.livance_crm_notes (
 id uuid primary key default gen_random_uuid(), subject_type text not null check(subject_type in ('lead','customer','booking')),
 subject_id uuid not null, body text not null check(char_length(trim(body)) between 1 and 5000),
 author_id uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now());
create index if not exists lv_notes_subject_idx on public.livance_crm_notes(subject_type,subject_id,created_at desc);
create table if not exists public.livance_expenses (
 id uuid primary key default gen_random_uuid(), description text not null, category text not null, vendor text,
 amount_paise bigint not null check(amount_paise>0), expense_date date not null, reference text,
 created_at timestamptz not null default now(), created_by uuid default auth.uid() references auth.users(id));
create table if not exists public.livance_manual_invoices (
 id uuid primary key default gen_random_uuid(), invoice_no bigint generated always as identity unique,
 customer_email text not null, customer_name text not null, description text not null,
 amount_paise bigint not null check(amount_paise>0), due_date date not null,
 status text not null default 'unpaid' check(status in ('unpaid','paid','void')),
 payment_reference text, created_at timestamptz not null default now(),
 check(status<>'paid' or nullif(trim(payment_reference),'') is not null));
do $$ declare t text; begin foreach t in array array['livance_crm_notes','livance_expenses','livance_manual_invoices'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('drop policy if exists lv_crm_admin on public.%I',t);
 execute format('create policy lv_crm_admin on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',t);
 execute format('grant select,insert,update on public.%I to authenticated',t);
end loop; end $$;
grant usage,select on sequence public.livance_manual_invoices_invoice_no_seq to authenticated;
drop policy if exists lv_enquiry_admin_update on public.livance_enquiries;
create policy lv_enquiry_admin_update on public.livance_enquiries for update to authenticated using(public.is_admin()) with check(public.is_admin());
grant update(stage,follow_up) on public.livance_enquiries to authenticated;
-- Public catalogue contains only sanitized fields, never customer lists or legacy credentials.
create or replace function public.livance_publish_state() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.livance_public_state(id,version,payload,updated_at) values(1,new.version,jsonb_build_object(
 'centres',(select coalesce(jsonb_agg(jsonb_build_object('key',c->>'key','name',c->>'name','active',c->'active','totalSeats',c->'totalSeats')),'[]'::jsonb) from jsonb_array_elements(coalesce(new.payload->'centres','[]'::jsonb)) c),
 'rooms',(select coalesce(jsonb_agg(jsonb_build_object('id',r->>'id','centre',r->>'centre','name',r->>'name','seats',r->'seats','active',r->'active')),'[]'::jsonb) from jsonb_array_elements(coalesce(new.payload->'rooms','[]'::jsonb)) r)),now())
 on conflict(id) do update set version=excluded.version,payload=excluded.payload,updated_at=now();return new;
end $$;
insert into public.livance_state(id,payload) values(1,'{"centres":[{"key":"gurugram","name":"Gurgaon (NH-8)","active":true,"totalSeats":0},{"key":"ghitorni","name":"Delhi (Ghitorni)","active":true,"totalSeats":0}],"rooms":[]}'::jsonb) on conflict(id) do nothing;
-- Republish existing catalogue, preserving private legacy data.
update public.livance_state set payload=payload where id=1;
-- Backfill profiles for existing authenticated accounts without changing roles.
insert into public.profiles(id,full_name) select id,raw_user_meta_data->>'full_name' from auth.users on conflict(id) do nothing;
commit;
