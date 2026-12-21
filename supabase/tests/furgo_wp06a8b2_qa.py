#!/usr/bin/env python3
"""B2 experiment Storage only, on the already empty isolated B1 repro DB; no rebuild/reset."""
import importlib.util,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('qa',root/'supabase/tests/furgo_local_qa.py');qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
qa.DB='furgo-wp068b1-db-repro';qa.AUTH='furgo-wp068b1-auth-repro';qa.NET='furgo-wp068b1-internal-repro';qa.STORAGE='furgo-wp068b2-storage'
if not qa.exists(qa.DB) or not qa.running(qa.DB):raise RuntimeError('Existing isolated empty migration-repro database required; will not rebuild')
qa.start_storage();qa.storage_list_v2_compat()
print('Dedicated B2 Storage attached to separate disposable repro DB; original and B1 connected environments untouched')
