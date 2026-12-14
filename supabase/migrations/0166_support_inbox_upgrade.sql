-- Apply after 0015 and 0165. Preserve enquiries when an Auth account is removed.
alter table public.support_enquiries alter column user_id drop not null;
alter table public.support_enquiries drop constraint support_enquiries_user_id_fkey;
alter table public.support_enquiries add constraint support_enquiries_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

-- These functions return only the fields needed by the Admin inbox. Profile
-- contact data remains behind an explicit portal-role check.
create or replace function public.get_admin_support_inbox()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.current_portal_level(auth.uid()), 0) < 1 then
    raise exception 'Admin portal access is required.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'topic', e.topic, 'sender_name',
      case when e.user_id is null then 'Account Deleted'
        else coalesce(nullif(btrim(p.display_name), ''),
          nullif(btrim(a.raw_user_meta_data->>'display_name'), ''), 'Not Provided') end,
      'created_at', e.created_at, 'replied_at', e.replied_at,
      'has_reply', e.reply is not null and e.replied_at is not null
    ) order by e.created_at desc, e.id desc)
    from public.support_enquiries e
    left join public.profiles p on p.id = e.user_id
    left join auth.users a on a.id = e.user_id
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_admin_support_inbox() from public, anon;
grant execute on function public.get_admin_support_inbox() to authenticated;

create or replace function public.get_admin_support_enquiry(p_enquiry_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.current_portal_level(auth.uid()), 0) < 1 then
    raise exception 'Admin portal access is required.';
  end if;
  return (
    select jsonb_build_object(
      'id', e.id, 'topic', e.topic, 'message', e.message,
      'created_at', e.created_at, 'reply', e.reply, 'replied_at', e.replied_at,
      'replied_by_name', e.replied_by_name,
      'sender_name', case when e.user_id is null then 'Account Deleted'
        else coalesce(nullif(btrim(p.display_name), ''),
          nullif(btrim(a.raw_user_meta_data->>'display_name'), ''), 'Not Provided') end,
      'sender_email', case when e.user_id is null then 'Account Deleted'
        else coalesce(nullif(btrim(p.email), ''), nullif(btrim(a.email), ''),
          nullif(btrim(a.raw_user_meta_data->>'email'), ''), 'Not Provided') end,
      'sender_phone', case when e.user_id is null then 'Account Deleted'
        else coalesce(nullif(btrim(a.phone), ''), nullif(btrim(p.phone_e164), ''),
          nullif(btrim(a.raw_user_meta_data->>'phone_e164'), ''), 'Not Provided') end
    )
    from public.support_enquiries e
    left join public.profiles p on p.id = e.user_id
    left join auth.users a on a.id = e.user_id
    where e.id = p_enquiry_id
  );
end;
$$;
revoke all on function public.get_admin_support_enquiry(uuid) from public, anon;
grant execute on function public.get_admin_support_enquiry(uuid) to authenticated;

create or replace function public.get_admin_support_pending_count()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.current_portal_level(auth.uid()), 0) < 1 then
    raise exception 'Admin portal access is required.';
  end if;
  return (select count(*)::integer from public.support_enquiries
    where reply is null or replied_at is null);
end;
$$;
revoke all on function public.get_admin_support_pending_count() from public, anon;
grant execute on function public.get_admin_support_pending_count() to authenticated;

create table public.support_reply_templates (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  version uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);
create unique index support_reply_templates_body_unique
  on public.support_reply_templates (lower(btrim(body)));
alter table public.support_reply_templates enable row level security;
revoke all on public.support_reply_templates from public, anon, authenticated;
create policy "Portal staff read reply templates" on public.support_reply_templates
  for select to authenticated using ((select public.current_portal_level(auth.uid())) >= 1);
grant select on public.support_reply_templates to authenticated;

create or replace function public.save_support_reply_template(
  p_id uuid, p_expected_version uuid, p_body text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  body_text text := btrim(coalesce(p_body, ''));
  saved public.support_reply_templates%rowtype;
begin
  if coalesce(public.current_portal_level(actor), 0) < 1 then
    raise exception 'Admin portal access is required.';
  end if;
  if char_length(body_text) not between 1 and 3000 then
    raise exception 'A saved reply must contain 1 to 3000 characters.';
  end if;
  if p_id is null then
    if p_expected_version is not null then raise exception 'Invalid template version.'; end if;
    insert into public.support_reply_templates (body, created_by, updated_by)
      values (body_text, actor, actor) returning * into saved;
  else
    if p_expected_version is null then raise exception 'Reload templates before editing.'; end if;
    update public.support_reply_templates
      set body = body_text, version = gen_random_uuid(), updated_at = now(), updated_by = actor
      where id = p_id and version = p_expected_version returning * into saved;
    if not found then raise exception 'This template changed. Reload and try again.'; end if;
  end if;
  return jsonb_build_object('id', saved.id, 'version', saved.version, 'body', saved.body);
exception when unique_violation then
  raise exception 'This reply is already saved as a template.';
end;
$$;
revoke all on function public.save_support_reply_template(uuid, uuid, text) from public, anon;
grant execute on function public.save_support_reply_template(uuid, uuid, text) to authenticated;

create or replace function public.delete_support_reply_template(p_id uuid, p_expected_version uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.current_portal_level(auth.uid()), 0) < 1 then
    raise exception 'Admin portal access is required.';
  end if;
  if p_id is null or p_expected_version is null then raise exception 'Reload templates before deleting.'; end if;
  delete from public.support_reply_templates where id = p_id and version = p_expected_version;
  if not found then raise exception 'This template changed. Reload and try again.'; end if;
  return true;
end;
$$;
revoke all on function public.delete_support_reply_template(uuid, uuid) from public, anon;
grant execute on function public.delete_support_reply_template(uuid, uuid) to authenticated;

-- Reject the placeholder value; the client must send the actual custom topic.
create or replace function public.submit_support_enquiry(p_topic text, p_message text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  created_id uuid;
  topic_text text := btrim(coalesce(p_topic, ''));
  message_text text := btrim(coalesce(p_message, ''));
begin
  if caller is null then raise exception 'Sign in before sending an enquiry.'; end if;
  if public.current_portal_level(caller) > 0 then raise exception 'Use the Admin Help inbox to reply to customer enquiries.'; end if;
  if char_length(topic_text) not between 1 and 120 or lower(topic_text) = 'other'
      or topic_text ~ '[[:cntrl:]]' then
    raise exception 'Enter a valid enquiry topic (1 to 120 characters).';
  end if;
  if char_length(message_text) not between 1 and 1000 then
    raise exception 'Your message must be between 1 and 1000 characters.';
  end if;
  insert into public.support_enquiries (user_id, topic, message)
    values (caller, topic_text, message_text) returning id into created_id;
  return jsonb_build_object('id', created_id, 'ok', true);
end;
$$;
revoke all on function public.submit_support_enquiry(text, text) from public, anon;
grant execute on function public.submit_support_enquiry(text, text) to authenticated;

-- Live changes carry only the columns allowed by support_enquiries SELECT RLS.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'support_enquiries') then
      alter publication supabase_realtime add table public.support_enquiries;
    end if;
  end if;
end $$;
