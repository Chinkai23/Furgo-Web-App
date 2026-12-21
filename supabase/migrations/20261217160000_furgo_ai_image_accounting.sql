-- WP06A.9: one MVCC observation; no Storage reads, locks, counters or receipts changed.
begin;
create function public.furgo_ai_image_accounting()
returns jsonb language sql stable security definer set search_path='' as $$
 with obligations as (
 select coalesce(a.object_path,q.object_path,t.object_path) path,
 a.id aid,q.attachment_id qid,t.attachment_id tid,a.state attachment_state,t.state attempt_state,
 a.reserved_bytes abytes,q.reserved_bytes qbytes,q.confirmed_at,
 q.object_path is not null has_cleanup,
 case when q.object_path is not null then case when q.confirmed_at is null then q.reserved_bytes else 0 end
      else coalesce(a.reserved_bytes,0) end::numeric bytes,
 exists(select from furgo_ai.image_writers w join furgo_ai.image_writer_dispatches d on d.writer_id=w.id
        where w.attachment_id=t.attachment_id and not exists(select from furgo_ai.image_terminal_receipts r where r.writer_id=w.id)) open_writer
 from furgo_ai.image_attachments a full join furgo_ai.image_cleanup_queue q on q.object_path=a.object_path
 full join furgo_ai.image_upload_attempts t on t.object_path=coalesce(a.object_path,q.object_path)
 ), classified as (
 select *,
 case when has_cleanup and confirmed_at is not null then 'released'
      when attempt_state='uncertain' or open_writer or (has_cleanup and attempt_state<>'settled') then 'uncertain_writer'
      when has_cleanup then 'cleanup_pending'
      when attachment_state='ready' and attempt_state='settled' then 'active'
      when attachment_state='pending' then 'pending_upload'
      else 'unclassified' end category,
 (tid is null or (aid is not null and aid<>tid) or (qid is not null and qid<>tid)
  or (abytes is not null and qbytes is not null and abytes<>qbytes)
  or (qbytes is not null and qbytes<=0)
  or (has_cleanup and attachment_state in ('ready','pending'))
  or (not has_cleanup and attachment_state in ('deleted','expired'))
  or (aid is null and qid is null and attempt_state<>'settled')
  or (has_cleanup and confirmed_at is not null and (attempt_state<>'settled' or open_writer))) invalid
 from obligations
 ), totals as (
 select coalesce(sum(bytes),0) outstanding,
 coalesce(sum(bytes) filter(where category='active'),0) active,
 coalesce(sum(bytes) filter(where category='pending_upload'),0) pending,
 coalesce(sum(bytes) filter(where category='uncertain_writer'),0) uncertain,
 coalesce(sum(bytes) filter(where category='cleanup_pending'),0) cleanup,
 coalesce(sum(bytes) filter(where category='unclassified'),0) unclassified,
 coalesce(sum(qbytes) filter(where category='released'),0) released,
 count(*) filter(where category='released') released_count,
 count(*) filter(where invalid) integrity_errors
 from classified
 ), observation as (
 select c.limit_bytes,c.reserved_bytes,t.*,
 c.singleton is not null and t.integrity_errors=0 and c.reserved_bytes=t.outstanding verified
 from totals t left join furgo_ai.image_capacity c on c.singleton
 )
 select jsonb_build_object(
 'contractVersion',1,'observedAt',statement_timestamp(),'consistentDatabaseSnapshot',true,
 'configuredLimitBytes',limit_bytes,'authoritativeReservedBytes',reserved_bytes,
 'outstandingReservationBytes',outstanding,'activeAttachmentBytes',active,'pendingUploadBytes',pending,
 'uncertainWriterBytes',uncertain,'cleanupPendingBytes',cleanup,'unclassifiedReservationBytes',unclassified,
 'releasedReservationBytes',released,'releasedReservationCount',released_count,
 'integrityErrorCount',integrity_errors,'accountingDiscrepancyBytes',reserved_bytes-outstanding,
 'accountingVerified',verified,'imageAdmissionSafe',verified,
 'databaseAdmissionHeadroomBytes',case when verified then greatest(limit_bytes-reserved_bytes,0) else null end,
 'verifiedPhysicalAvailableBytes',null,
 'categoryContract','exclusive_outstanding; released_history_excluded; unresolved_precedes_cleanup') from observation
$$;
revoke all on function public.furgo_ai_image_accounting() from public,anon,authenticated;
grant execute on function public.furgo_ai_image_accounting() to service_role;
-- Preserve the existing authorization and singleton locking order. A fresh SELECT after
-- acquiring that lock observes complete committed reservations/releases; never repair drift.
create or replace function public.furgo_ai_image_register(p_user uuid,p_request uuid,p_id uuid,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype; cap furgo_ai.image_capacity%rowtype; path text;
begin
 if p_user is null or p_id is null or p_bytes is null or p_bytes not between 1 and 10485760 then raise exception 'Invalid image' using errcode='22023'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 if r.state<>'created' or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true or
 furgo_ai.consent_allowed(p_user,r.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then
 raise exception 'Image access unavailable' using errcode='42501'; end if;
 if exists(select from furgo_ai.image_upload_attempts where attachment_id=p_id) then raise exception 'Duplicate image' using errcode='23505'; end if;
 if (select count(*) from furgo_ai.image_attachments where request_id=p_request and state in ('pending','ready'))>=3 then raise exception 'Image limit' using errcode='23514'; end if;
 select * into cap from furgo_ai.image_capacity where singleton for update;
 if coalesce((public.furgo_ai_image_accounting()->>'imageAdmissionSafe')::boolean,false) is not true then raise exception 'Image accounting unavailable' using errcode='54000'; end if;
 if cap.reserved_bytes+p_bytes>cap.limit_bytes then raise exception 'Image capacity unavailable' using errcode='54000'; end if;
 path:=p_user::text||'/'||r.service_id||'/'||c.id::text||'/'||p_id::text||'.jpg';
 insert into furgo_ai.image_attachments(id,user_id,service_id,conversation_id,request_id,generation,object_path,reserved_bytes)
 values(p_id,p_user,r.service_id,c.id,r.id,c.generation,path,p_bytes);
 insert into furgo_ai.image_upload_attempts(attachment_id,object_path) values(p_id,path);
 update furgo_ai.image_capacity set reserved_bytes=reserved_bytes+p_bytes where singleton;
 return jsonb_build_object('id',p_id,'path',path);
end $$;
commit;
