-- The four room definitions and capacities below come from the supplied V4 UI, not newly invented inventory.
-- Confirm physical inventory in CRM Catalogue before taking public bookings.
-- Only fills missing/empty room lists; never replaces existing rooms.
begin;
update public.livance_state set payload=jsonb_set(payload,'{rooms}','[{"id":"ggn-a","centre":"gurugram","name":"Meeting Room A","seats":4,"active":true},{"id":"ggn-b","centre":"gurugram","name":"Meeting Room B","seats":4,"active":true},{"id":"dl-huddle","centre":"ghitorni","name":"Huddle Room","seats":6,"active":true},{"id":"dl-board","centre":"ghitorni","name":"Boardroom","seats":10,"active":true}]'::jsonb,true),version=version+1,updated_at=now()
where id=1 and version=1 and jsonb_array_length(coalesce(payload->'rooms','[]'::jsonb))=0;
-- Replace zero-capacity bootstrap centres only; preserve configured capacities.
update public.livance_state set payload=jsonb_set(payload,'{centres}','[{"key":"gurugram","name":"Gurgaon (NH-8)","active":true,"totalSeats":30},{"key":"ghitorni","name":"Delhi (Ghitorni)","active":true,"totalSeats":40}]'::jsonb,true),version=version+1,updated_at=now()
where id=1 and (jsonb_array_length(coalesce(payload->'centres','[]'::jsonb))=0 or payload->'centres'='[{"key":"gurugram","name":"Gurgaon (NH-8)","active":true,"totalSeats":0},{"key":"ghitorni","name":"Delhi (Ghitorni)","active":true,"totalSeats":0}]'::jsonb);
commit;
