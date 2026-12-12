-- Run after SETUP_ALL.sql and after creating the required Auth users.
-- Existing authorised emails from the original project. No passwords in SQL.
insert into public.profiles(id,role)
select id,'admin' from auth.users where lower(email) in
('kunalvishwakarmaa20@gmail.com','shwetaansh@livance.co.in','labs@seoinformatica.com')
on conflict(id) do update set role='admin';
select u.email,p.role from auth.users u join public.profiles p on p.id=u.id where p.role='admin';
