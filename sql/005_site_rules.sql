-- Run after 001-004. Safe to rerun on fresh and existing projects; no rows are deleted.
begin;
alter table public.livance_enquiries alter column email drop not null;
alter table public.livance_enquiries add column if not exists service varchar(80);
alter table public.livance_enquiries add column if not exists source_service varchar(80);
alter table public.livance_enquiries add column if not exists source_centre varchar(60);
alter table public.livance_enquiries add column if not exists timeline varchar(50);
alter table public.livance_enquiries add column if not exists budget varchar(100);
commit;
