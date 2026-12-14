-- Apply after 0166. One locked row per account serializes replies and acknowledgements.
create table public.support_reply_notification_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  latest_version bigint not null default 0 check (latest_version >= 0),
  acknowledged_version bigint not null default 0
    check (acknowledged_version >= 0 and acknowledged_version <= latest_version),
  updated_at timestamptz not null default now()
);
alter table public.support_reply_notification_state enable row level security;
revoke all on public.support_reply_notification_state from public, anon, authenticated;
create policy "Owners read reply notification state"
  on public.support_reply_notification_state for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.support_reply_notification_state to authenticated;

create function public.advance_support_reply_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.reply is not null
     and new.replied_at is not null
     and (old.reply is distinct from new.reply or old.replied_at is distinct from new.replied_at) then
    insert into public.support_reply_notification_state (user_id, latest_version)
      values (new.user_id, 1)
    on conflict (user_id) do update
      set latest_version = public.support_reply_notification_state.latest_version + 1,
          updated_at = now();
  end if;
  return new;
end;
$$;
revoke all on function public.advance_support_reply_notification() from public, anon, authenticated;
create trigger support_reply_notification_advance
  after update of reply, replied_at on public.support_enquiries
  for each row execute function public.advance_support_reply_notification();

create function public.get_customer_reply_notification()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Sign in to view reply notifications.'; end if;
  return coalesce((
    select jsonb_build_object('unread', latest_version > acknowledged_version,
      'latest_version', latest_version)
    from public.support_reply_notification_state where user_id = caller
  ), jsonb_build_object('unread', false, 'latest_version', 0));
end;
$$;
revoke all on function public.get_customer_reply_notification() from public, anon;
grant execute on function public.get_customer_reply_notification() to authenticated;

create function public.acknowledge_customer_replies(p_seen_version bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
declare current_state public.support_reply_notification_state%rowtype;
begin
  if caller is null then raise exception 'Sign in to acknowledge replies.'; end if;
  if p_seen_version is null or p_seen_version < 0 then
    raise exception 'Invalid notification version.';
  end if;
  -- Row lock prevents an arriving reply from being swallowed by this acknowledgement.
  select * into current_state from public.support_reply_notification_state
    where user_id = caller for update;
  if not found then return jsonb_build_object('unread', false, 'latest_version', 0); end if;
  update public.support_reply_notification_state
    set acknowledged_version = greatest(acknowledged_version, least(p_seen_version, latest_version)),
        updated_at = now()
    where user_id = caller;
  return jsonb_build_object('unread',
    current_state.latest_version > greatest(current_state.acknowledged_version,
      least(p_seen_version, current_state.latest_version)),
    'latest_version', current_state.latest_version);
end;
$$;
revoke all on function public.acknowledge_customer_replies(bigint) from public, anon;
grant execute on function public.acknowledge_customer_replies(bigint) to authenticated;
