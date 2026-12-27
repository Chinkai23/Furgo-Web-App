begin; do $$declare u uuid:=gen_random_uuid();v uuid; n bigint;begin
 insert into auth.users(id,email)values(u,u||'@example.test');perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 v:=public.save_versioned_favorites(u,'furgo-demo-marketplace-favorites',null,'["two"]');
 select count(*)into n from public.app_data where owner_id=u;if n<>0 then raise exception 'Unenrolled read allowed';end if;
 begin perform set_config('request.path','/rpc/save_versioned_favorites',true);perform public.furgo_registration_pre_request();raise exception 'Unenrolled API allowed';exception when sqlstate 'PT403' then null;end;
 reset role;
 if not exists(select from public.app_data where owner_id=u and payload='["two"]'::jsonb and sync_version=v)then raise exception 'Actual row changed';end if;
end$$;rollback;