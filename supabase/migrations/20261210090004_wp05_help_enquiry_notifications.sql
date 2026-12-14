-- WP05.6. Apply after WP05.5. Existing reply unread state is untouched.
begin;

create function public.wp05_notify_customer_support_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare reply_version bigint;
declare inserted_id uuid;
declare prefs jsonb;
begin
  if new.user_id is null or new.reply is null or btrim(new.reply) = ''
     or new.replied_at is null or new.reply is not distinct from old.reply
     or new.replied_by is distinct from auth.uid()
     or coalesce(public.current_portal_level(auth.uid()),0) < 1
     or not furgo_registration.access_allowed(new.user_id) then
    return new;
  end if;
  begin
    -- support_reply_notification_advance runs first by trigger name order.
    select latest_version into reply_version
      from public.support_reply_notification_state where user_id = new.user_id;
    if reply_version is null then return new; end if;
    insert into public.portal_notification_personal
      (recipient_user_id,category,source_type,source_id,event_key,source_event_at)
    values (new.user_id,'help_centre_enquiries','support_enquiry',new.id::text,
      new.id::text || ':' || reply_version::text,least(new.replied_at,clock_timestamp()))
    on conflict (recipient_user_id,category,source_type,source_id,event_key) do nothing
    returning id into inserted_id;
    if inserted_id is null then return new; end if;
    select preferences into prefs from public.portal_notification_preferences
      where user_id = new.user_id;
    if public.customer_notification_preference_enabled(
        coalesce(prefs,'{}'::jsonb),'help_centre_enquiries','browser') then
      begin
        insert into public.portal_push_delivery_queue
          (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
        select new.user_id,s.id,'personal',inserted_id,'pending',clock_timestamp()
        from public.portal_push_subscriptions s
        where s.user_id = new.user_id and s.invalidated_at is null
        on conflict (notification_kind,notification_id,subscription_id) do nothing;
      exception when others then
        raise warning 'Help Centre push enqueue failed (SQLSTATE %).',sqlstate;
      end;
    end if;
  exception when others then
    -- Notifications must not interrupt Admin's reply or Help Centre unread state.
    raise warning 'Help Centre notification write failed (SQLSTATE %).',sqlstate;
  end;
  return new;
end;
$$;
revoke all on function public.wp05_notify_customer_support_reply()
  from public, anon, authenticated;
create trigger zz_wp05_help_reply_notification
  after update of reply, replied_at on public.support_enquiries
  for each row execute function public.wp05_notify_customer_support_reply();

commit;
