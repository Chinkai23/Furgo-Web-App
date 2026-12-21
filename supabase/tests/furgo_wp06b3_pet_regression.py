#!/usr/bin/env python3
"""Reuse accepted real-writer pet SQL with fresh fixture IDs and global-history deltas."""
import pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[2]
base=ROOT/'supabase/tests'
sql=(base/'furgo_wp06a4r_nutrition_pet_isolation.sql').read_text().replace('99000000','99100000').replace('nutrition-pet-check-1612','b3-final-pet-regression').replace('wp05-a@example.test','b3-pet-a@example.test').replace('wp05-b@example.test','b3-pet-b@example.test').replace('wp05-director@example.test','b3-pet-director@example.test')
fixture=pathlib.Path('/private/tmp/wp06b3-pet-accepted.sql');fixture.write_text(sql)
s=(base/'furgo_wp06b2r_pet_connected.mjs').read_text().replace('furgo-wp069-accept-b2rpet-','furgo-wp069-accept-b3final-').replace('99000000','99100000')
s=s.replace("'../functions/_shared/","'"+str(ROOT/'supabase/functions/_shared')+'/')
s=s.replace("new URL('./furgo_wp06a4r_nutrition_pet_isolation.sql',import.meta.url)","new URL('"+fixture.as_uri()+"')")
s=s.replace('let success=false;',"const before=JSON.parse(await query(\"select jsonb_build_object('writers',(select count(*) from furgo_ai.image_writers),'dispatches',(select count(*) from furgo_ai.image_writer_dispatches),'receipts',(select count(*) from furgo_ai.image_terminal_receipts),'confirmed_cleanup',(select count(*) from furgo_ai.image_cleanup_queue where confirmed_at is not null))\"));let success=false;")
s=s.replace("assert.deepEqual(proof,{writers:7,dispatches:7,receipts:7,confirmed_cleanup:7,reserved_bytes:0,objects:0})","assert.deepEqual(proof,{writers:before.writers+7,dispatches:before.dispatches+7,receipts:before.receipts+7,confirmed_cleanup:before.confirmed_cleanup+7,reserved_bytes:0,objects:0})")
s=s.replace("proof,storageHTTP:status", "proof,addedWriters:7,addedReceipts:7,addedConfirmedCleanups:7,storageHTTP:status")
p=pathlib.Path('/private/tmp/wp06b3-pet-accepted.mjs');p.write_text(s)
raise SystemExit(subprocess.run(['node','--experimental-strip-types',str(p)]).returncode)
