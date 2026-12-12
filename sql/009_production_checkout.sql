-- Apply after 003 and 007/008. Production orders are separate from the ₹1 pilot.
begin;
create extension if not exists btree_gist;

create table if not exists public.livance_checkout_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 attempt_id uuid not null,
 member_email text,
 mode text not null check(mode in ('test','live')),
 razorpay_order_id text unique,
 razorpay_payment_id text unique,
 amount_paise bigint not null check(amount_paise >= 100),
 currency text not null default 'INR' check(currency = 'INR'),
 kind text not null check(kind in ('meeting_room','day_pass','virtual_office')),
 selection jsonb not null,
 quote jsonb not null,
 billing jsonb not null,
 status text not null default 'created' check(status in ('created','authorized','paid','failed','expired','refund_pending','refund_failed','refunded','partially_refunded','cancelled_no_refund')),
 booking_request_id uuid unique references public.livance_booking_requests(id),
 refund_id text unique,
 refund_amount_paise bigint check(refund_amount_paise>=0),
 cancelled_at timestamptz,
 room_id text,
 booking_date date,
 start_hour integer,
 end_hour integer,
 hold_until timestamptz not null default (now() + interval '15 minutes'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 paid_at timestamptz,
 unique(user_id,mode,attempt_id),
 check(kind <> 'meeting_room' or (room_id is not null and booking_date is not null and start_hour is not null and end_hour is not null and start_hour < end_hour))
);
create index if not exists livance_checkout_user_idx on public.livance_checkout_orders(user_id,created_at desc);
-- An unpaid order reserves a room briefly. A confirmed booking takes over the exclusion guard.
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.livance_checkout_orders'::regclass and conname='livance_checkout_room_hold') then
  alter table public.livance_checkout_orders add constraint livance_checkout_room_hold exclude using gist
   (room_id with =, booking_date with =, int4range(start_hour,end_hour,'[)') with &&)
   where (kind='meeting_room' and (status in ('created','authorized') or (status='paid' and booking_request_id is null)));
 end if;
end $$;

alter table public.livance_checkout_orders enable row level security;
revoke all on public.livance_checkout_orders from anon,authenticated;
grant select,insert,update on public.livance_checkout_orders to service_role;

-- Honour desk allocations and date overrides from the admin state as well as
-- the published total. This is the same stock shown by the customer calendar.
create or replace function public.livance_day_pass_capacity(p_centre text,p_date date)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_total integer; v_override integer; v_occupied integer;
begin
 select (c.value->>'totalSeats')::integer into v_total
  from public.livance_public_state s, lateral jsonb_array_elements(s.payload->'centres') c(value)
  where s.id=1 and c.value->>'key'=p_centre and coalesce((c.value->>'active')::boolean,false);
 if v_total is null then return 0; end if;
 select (s.payload->'overrides'->>(p_centre||'|'||p_date::text))::integer,
  (select coalesce(sum((d.value->>'seats')::integer),0)
   from jsonb_array_elements(coalesce(s.payload->'deskClients','[]'::jsonb)) d(value)
   where d.value->>'centre'=p_centre and d.value->>'start'<=p_date::text
    and (d.value->>'end' is null or d.value->>'end'>=p_date::text))
 into v_override,v_occupied from public.livance_state s where s.id=1;
 return greatest(0,coalesce(v_override,v_total-coalesce(v_occupied,0)));
end $$;
revoke all on function public.livance_day_pass_capacity(text,date) from public,anon,authenticated;
grant execute on function public.livance_day_pass_capacity(text,date) to service_role;

-- Serialize capacity checks and hold creation. Concurrent checkout attempts cannot
-- sell the same room slot or more day passes than the published centre capacity.
create or replace function public.livance_create_checkout(p_payload jsonb)
returns public.livance_checkout_orders language plpgsql security definer set search_path = '' as $$
declare v public.livance_checkout_orders%rowtype; v_kind text; v_centre text; v_date date;
 v_room text; v_start integer; v_end integer; v_qty integer; v_capacity integer; v_taken integer; v_held integer;
begin
 v_kind=p_payload->>'kind';v_centre=p_payload->'selection'->>'centre';
 v_date=(p_payload->>'booking_date')::date;v_room=p_payload->>'room_id';
 v_start=(p_payload->>'start_hour')::integer;v_end=(p_payload->>'end_hour')::integer;
 if v_kind='meeting_room' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('room|'||v_room||'|'||v_date::text));
  if exists(select 1 from public.livance_booking_requests where kind='meeting_room' and status='confirmed'
   and room_id=v_room and booking_date=v_date and start_hour<v_end and end_hour>v_start)
  then raise exception using errcode='23P01',message='Room is already booked'; end if;
 elsif v_kind='day_pass' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('pass|'||v_centre||'|'||v_date::text));
  v_capacity=public.livance_day_pass_capacity(v_centre,v_date);
  select coalesce(sum(quantity),0) into v_taken from public.livance_booking_requests
   where kind='day_pass' and status='confirmed' and centre=v_centre and booking_date=v_date;
  select coalesce(sum((selection->'params'->>'qty')::integer),0) into v_held
   from public.livance_checkout_orders where kind='day_pass' and selection->>'centre'=v_centre
   and booking_date=v_date and booking_request_id is null
   and (status='paid' or (status in ('created','authorized') and hold_until>now()));
  v_qty=(p_payload->'selection'->'params'->>'qty')::integer;
  if v_capacity is null or v_taken+v_held+v_qty>v_capacity
  then raise exception using errcode='23P01',message='Day passes are sold out'; end if;
 end if;
 insert into public.livance_checkout_orders
  (user_id,attempt_id,member_email,mode,razorpay_order_id,amount_paise,kind,selection,quote,billing,
   room_id,booking_date,start_hour,end_hour)
 values
  ((p_payload->>'user_id')::uuid,(p_payload->>'attempt_id')::uuid,p_payload->>'member_email',p_payload->>'mode',
   p_payload->>'razorpay_order_id',(p_payload->>'amount_paise')::bigint,v_kind,
   p_payload->'selection',p_payload->'quote',p_payload->'billing',v_room,v_date,v_start,v_end)
 returning * into v;
 return v;
end $$;
revoke all on function public.livance_create_checkout(jsonb) from public,anon,authenticated;
grant execute on function public.livance_create_checkout(jsonb) to service_role;

-- Staff confirmation also respects active room holds.
create or replace function public.livance_guard_room_checkout_hold()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.kind='meeting_room' and new.status='confirmed' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('room|'||new.room_id||'|'||new.booking_date::text));
  if exists(select 1 from public.livance_checkout_orders o
   where o.kind='meeting_room' and o.room_id=new.room_id and o.booking_date=new.booking_date
   and o.start_hour<new.end_hour and o.end_hour>new.start_hour
   and o.id::text<>coalesce(new.parameters->>'checkout_order_id','')
   and (o.status='paid' or (o.status in ('created','authorized') and o.hold_until>now())))
  then raise exception using errcode='23P01',message='Room has an active checkout hold'; end if;
 end if;
 return new;
end $$;
drop trigger if exists livance_guard_room_checkout_hold on public.livance_booking_requests;
create trigger livance_guard_room_checkout_hold before insert or update of status on public.livance_booking_requests
for each row execute function public.livance_guard_room_checkout_hold();

-- Called only after the server has checked the gateway's captured payment.
-- The row lock makes webhook and browser verification safe to run concurrently.
create or replace function public.livance_fulfill_checkout(p_order_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare o public.livance_checkout_orders%rowtype; v_booking_id uuid; v_capacity integer; v_sold integer; v_qty integer;
begin
 select * into o from public.livance_checkout_orders where id=p_order_id for update;
 if not found or o.status <> 'paid' then raise exception 'Captured checkout order required'; end if;
 if o.booking_request_id is not null then return o.booking_request_id; end if;
 if o.kind='day_pass' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('pass|'||(o.selection->>'centre')||'|'||o.booking_date::text));
  v_capacity=public.livance_day_pass_capacity(o.selection->>'centre',o.booking_date);
  select coalesce(sum(quantity),0) into v_sold from public.livance_booking_requests
   where kind='day_pass' and centre=o.selection->>'centre' and booking_date=o.booking_date and status='confirmed';
  v_qty=(o.selection->'params'->>'qty')::integer;
  if v_capacity is null or v_sold+v_qty>v_capacity then return null; end if;
 end if;
 begin
  insert into public.livance_booking_requests
   (user_id,member_email,kind,centre,room_id,booking_date,start_hour,end_hour,quantity,business,
    requested_total_paise,parameters,billing,status)
  values
   (o.user_id,o.member_email,o.kind,o.selection->>'centre',o.room_id,o.booking_date,o.start_hour,o.end_hour,
    case when o.kind='day_pass' then (o.selection->'params'->>'qty')::integer else null end,
    o.selection->>'business',o.amount_paise,
    (o.selection->'params') || jsonb_build_object('checkout_order_id',o.id,'razorpay_payment_id',o.razorpay_payment_id),
    o.billing,case when o.kind in ('meeting_room','day_pass') then 'confirmed' else 'requested' end)
  returning id into v_booking_id;
 exception when exclusion_violation then
  -- A staff-confirmed booking won the race. The server must refund this payment.
  return null;
 end;
 update public.livance_checkout_orders set booking_request_id=v_booking_id,updated_at=now() where id=o.id;
 return v_booking_id;
end $$;
revoke all on function public.livance_fulfill_checkout(uuid) from public,anon,authenticated;
grant execute on function public.livance_fulfill_checkout(uuid) to service_role;

-- Booking cancellation and refund reservation are one transaction. The external
-- refund is submitted once by the API after this function returns.
create or replace function public.livance_begin_checkout_cancel(p_order_id uuid,p_user_id uuid,p_refund_paise bigint)
returns public.livance_checkout_orders language plpgsql security definer set search_path = '' as $$
declare o public.livance_checkout_orders%rowtype;
begin
 select * into o from public.livance_checkout_orders where id=p_order_id and user_id=p_user_id for update;
 if not found then raise exception 'Checkout order not found'; end if;
 if o.cancelled_at is not null then return o; end if;
 if o.status <> 'paid' or o.kind not in ('meeting_room','day_pass') or o.booking_request_id is null
 then raise exception 'This booking cannot be cancelled online'; end if;
 if p_refund_paise<0 or p_refund_paise>o.amount_paise then raise exception 'Invalid refund amount'; end if;
 update public.livance_booking_requests set status='cancelled',updated_at=now()
  where id=o.booking_request_id and status='confirmed';
 if not found then raise exception 'Booking is no longer confirmed'; end if;
 update public.livance_checkout_orders set cancelled_at=now(),refund_amount_paise=p_refund_paise,
  status=case when p_refund_paise>0 then 'refund_pending' else 'cancelled_no_refund' end,updated_at=now()
  where id=o.id returning * into o;
 return o;
end $$;
revoke all on function public.livance_begin_checkout_cancel(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.livance_begin_checkout_cancel(uuid,uuid,bigint) to service_role;

create or replace function public.livance_refund_unfulfilled_checkout(p_order_id uuid)
returns public.livance_checkout_orders language plpgsql security definer set search_path = '' as $$
declare o public.livance_checkout_orders%rowtype;
begin
 select * into o from public.livance_checkout_orders where id=p_order_id for update;
 if not found then raise exception 'Checkout order not found'; end if;
 if o.status='refund_pending' then return o; end if;
 if o.status<>'paid' or o.booking_request_id is not null then raise exception 'Unfulfilled captured order required'; end if;
 update public.livance_checkout_orders set status='refund_pending',refund_amount_paise=amount_paise,
  updated_at=now() where id=o.id returning * into o;
 return o;
end $$;
revoke all on function public.livance_refund_unfulfilled_checkout(uuid) from public,anon,authenticated;
grant execute on function public.livance_refund_unfulfilled_checkout(uuid) to service_role;
commit;
