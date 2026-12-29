-- OWNER-MANUAL AFTER TESTS/ABORT. First executionsecretFALSE.
begin;
do $$declare v_director uuid:=NULL;begin
 if v_director is null then raise exception 'Enter actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
end$$;
select furgo_ai.close_wp097r2_continuation()as cleanup;
commit;
-- Scope/admissionfalse;pendingfalse if settled,otherwise retainunknownholds.
-- Neverresetcounter/exposure,deletehistoryorinvokelegacycutover.
