-- Existing member account only. Run AFTER SETUP_ALL or 013_live_access_repair.
-- Does not change passwords or email verification; use npm run member:password.
begin;
do $$
begin
 if not exists(select 1 from auth.users where lower(email)='kunalvishwakarma2903@gmail.com') then
  raise exception 'Create this member first in Authentication > Users (or register on the website).';
 end if;
 insert into public.profiles(id,full_name,role)
 select id,coalesce(raw_user_meta_data->>'full_name',''),'member' from auth.users
 where lower(email)='kunalvishwakarma2903@gmail.com'
 on conflict(id) do update set role='member';
end $$;
commit;
select u.email,p.role,(u.email_confirmed_at is not null) as email_verified
from auth.users u join public.profiles p on p.id=u.id
where lower(u.email)='kunalvishwakarma2903@gmail.com';
