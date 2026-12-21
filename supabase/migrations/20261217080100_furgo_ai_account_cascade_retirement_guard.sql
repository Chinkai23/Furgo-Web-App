-- Confirmed clean-baseline account cascade: do not update children after the Auth parent is gone.
-- Normal pet retirement remains unchanged; attachment DELETE triggers retain cleanup work.
begin;
create or replace function furgo_ai.retire_pet_context() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.user_id is not distinct from old.user_id then return new; end if;
 insert into furgo_ai.legacy_pet_tombstones values(old.user_id,old.id) on conflict do nothing;
 if tg_op='DELETE' and not exists(select from auth.users where id=old.user_id) then return old; end if;
 -- Nutrition conversations can contain messages associated with this pet too.
 -- Private transactional context is written only by this server-owned trigger.
 insert into furgo_ai.image_retirement_context(xid,conversation_id,pet_id)
 select txid_current(),c.id,old.id from furgo_ai.conversations c
 where c.service_id='nutritionist' and c.canonical and c.user_id=old.user_id
   and (exists(select from furgo_ai.messages m where m.conversation_id=c.id and m.pet_id=old.id)
     or exists(select from furgo_ai.requests r where r.conversation_id=c.id and r.selected_pet_id=old.id));
 update furgo_ai.conversations set generation=generation+1,cleared_at=clock_timestamp()
 where service_id='nutritionist' and canonical and user_id=old.user_id
   and (exists(select from furgo_ai.messages m where m.conversation_id=furgo_ai.conversations.id and m.pet_id=old.id)
     or exists(select from furgo_ai.requests r where r.conversation_id=furgo_ai.conversations.id and r.selected_pet_id=old.id));
 delete from furgo_ai.messages where pet_id=old.id or conversation_id in
   (select id from furgo_ai.conversations where pet_id=old.id and canonical);
 update furgo_ai.messages m set generation=c.generation from furgo_ai.conversations c
 where m.conversation_id=c.id and c.service_id='nutritionist' and c.user_id=old.user_id
   and m.generation=c.generation-1
   and exists(select from furgo_ai.image_retirement_context x where x.xid=txid_current() and x.conversation_id=c.id and x.pet_id=old.id);
 delete from furgo_ai.image_retirement_context where xid=txid_current() and pet_id=old.id;
 update furgo_ai.conversations set generation=generation+1,cleared_at=clock_timestamp(),
   canonical=false where pet_id=old.id and canonical;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
commit;
