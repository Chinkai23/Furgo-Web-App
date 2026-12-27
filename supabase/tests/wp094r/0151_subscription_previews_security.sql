-- Disposable database only. Requires 0151. All changes roll back.
begin;
do $$
declare u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); versions jsonb; fresh jsonb; c text:='furgo-demo-marketplace-subscription-cart'; a text:='furgo-demo-marketplace-active-subscriptions';
begin
 perform wp094r_qa.enroll(u); perform wp094r_qa.enroll(other);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',u::text,true);
 versions:=public.save_subscription_previews(u,null,null,'[{"id":"one"}]','[]');
 fresh:=public.save_subscription_previews(u,(versions->>c)::uuid,(versions->>a)::uuid,'[]','[{"id":"one"}]');
 begin perform public.save_subscription_previews(u,(versions->>c)::uuid,(fresh->>a)::uuid,'[{"id":"stale"}]','[]'); raise exception 'stale write succeeded'; exception when sqlstate 'PT409' then null; end;
 if (select payload from public.app_data where record_id='customer:'||a||':'||u::text) <> '[{"id":"one"}]'::jsonb then raise exception 'partial stale write'; end if;
 begin perform public.save_subscription_previews(other,null,null,'[]','[]'); raise exception 'cross-owner save succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.save_subscription_previews(u,(fresh->>c)::uuid,(fresh->>a)::uuid,'[1]','[]'); raise exception 'invalid payload accepted'; exception when invalid_parameter_value then null; end;
 begin update public.app_data set payload='[]' where record_id='customer:'||c||':'||u::text; if found then raise exception 'direct legacy update succeeded'; end if; exception when insufficient_privilege then null; end;
 reset role;
end $$;
rollback;
