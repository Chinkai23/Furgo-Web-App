# WP06C.4 — complete final HTTP authorization matrix

449 final unique cases; all pass. The raw ledger retains 453 observations, including four superseded fixture/runtime failures. Status/code, response length/hash and protected-state hashes are in WP06C4_HTTP_MATRIX.json. Positive writes/binds/cleanup intentionally change state. No denial changed protected state.

| Case | Actor | Operation | Scope | Expected HTTP | Actual HTTP / code | Protected state unchanged |
| --- | --- | --- | --- | --- | --- | --- |
| auth-valid-owner | owner | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-other | other | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-director | director | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-manager | manager | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-executive | executive | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-store | store | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-driver | driver | Auth user positive control | own | 200 | 200 / None | yes |
| auth-valid-revoked | revoked | Auth user positive control | own | 200 | 200 / None | yes |
| upload-primary | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| owner-sign-primary | owner | signed URL | own | 200 | 200 / None | yes |
| signed-get-initial | bearer | signed retrieval | own | 200 | 200 / None | yes |
| bind-owner-control | trusted owner context | bind | own | 200 | 200 / None | intentional positive mutation |
| provider-owner-control | trusted owner context | provider authorize | own | 200 | 200 / None | yes |
| portal-positive-owner | owner | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-other | other | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-director | director | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-manager | manager | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-executive | executive | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-store | store | ordinary portal read positive control | own | 200 | 200 / None | yes |
| portal-positive-driver | driver | ordinary portal read positive control | own | 200 | 200 / None | yes |
| none-upload-owner-image | none | upload | owner foreign image/request | 401 | 401 / unauthorized | yes |
| none-view-owner-image | none | view | owner foreign image/request | 401 | 401 / unauthorized | yes |
| none-delete-owner-image | none | delete | owner foreign image/request | 401 | 401 / unauthorized | yes |
| invalid-upload-owner-image | invalid | upload | owner foreign image/request | 401 | 401 / unauthorized | yes |
| invalid-view-owner-image | invalid | view | owner foreign image/request | 401 | 401 / unauthorized | yes |
| invalid-delete-owner-image | invalid | delete | owner foreign image/request | 401 | 401 / unauthorized | yes |
| other-upload-owner-image | other | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| other-view-owner-image | other | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| other-delete-owner-image | other | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| other-trusted-context-bind | other | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| other-trusted-context-provider | other | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| director-upload-owner-image | director | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| director-view-owner-image | director | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| director-delete-owner-image | director | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| director-trusted-context-bind | director | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| director-trusted-context-provider | director | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| manager-upload-owner-image | manager | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| manager-view-owner-image | manager | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| manager-delete-owner-image | manager | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| manager-trusted-context-bind | manager | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| manager-trusted-context-provider | manager | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| executive-upload-owner-image | executive | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| executive-view-owner-image | executive | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| executive-delete-owner-image | executive | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| executive-trusted-context-bind | executive | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| executive-trusted-context-provider | executive | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| store-upload-owner-image | store | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| store-view-owner-image | store | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| store-delete-owner-image | store | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| store-trusted-context-bind | store | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| store-trusted-context-provider | store | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| driver-upload-owner-image | driver | upload | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| driver-view-owner-image | driver | view | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| driver-delete-owner-image | driver | delete | owner foreign image/request | 400 | 400 / image_unavailable | yes |
| driver-trusted-context-bind | driver | bind trusted actor | owner foreign request | 403 | 403 / 42501 | yes |
| driver-trusted-context-provider | driver | provider authorize trusted actor | owner foreign image | 403 | 403 / 42501 | yes |
| anon-rpc-furgo_ai_bind_images-3 | anon | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_claim_image_dispatch-4 | anon | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_accounting-0 | anon | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_authorize-3 | anon | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_cleanup_ack-4 | anon | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_cleanup_candidates-1 | anon | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_cleanup_claim-2 | anon | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_count_context-3 | anon | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_provider_authorize-3 | anon | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_register-4 | anon | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_terminal_receipt-10 | anon | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_upload_outcome-3 | anon | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_writer_dispatch-3 | anon | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_image_writer_prepare-4 | anon | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_reconciliation_read-3 | anon | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_record_image_count-6 | anon | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| anon-rpc-furgo_ai_reserve_image_execution-4 | anon | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 401 / 42501 | yes |
| owner-rpc-furgo_ai_bind_images-3 | owner | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_claim_image_dispatch-4 | owner | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_accounting-0 | owner | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_authorize-3 | owner | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_cleanup_ack-4 | owner | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_cleanup_candidates-1 | owner | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_cleanup_claim-2 | owner | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_count_context-3 | owner | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_provider_authorize-3 | owner | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_register-4 | owner | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_terminal_receipt-10 | owner | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_upload_outcome-3 | owner | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_writer_dispatch-3 | owner | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_image_writer_prepare-4 | owner | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_reconciliation_read-3 | owner | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_record_image_count-6 | owner | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| owner-rpc-furgo_ai_reserve_image_execution-4 | owner | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_bind_images-3 | other | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_claim_image_dispatch-4 | other | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_accounting-0 | other | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_authorize-3 | other | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_cleanup_ack-4 | other | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_cleanup_candidates-1 | other | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_cleanup_claim-2 | other | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_count_context-3 | other | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_provider_authorize-3 | other | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_register-4 | other | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_terminal_receipt-10 | other | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_upload_outcome-3 | other | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_writer_dispatch-3 | other | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_image_writer_prepare-4 | other | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_reconciliation_read-3 | other | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_record_image_count-6 | other | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| other-rpc-furgo_ai_reserve_image_execution-4 | other | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_bind_images-3 | director | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_claim_image_dispatch-4 | director | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_accounting-0 | director | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_authorize-3 | director | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_cleanup_ack-4 | director | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_cleanup_candidates-1 | director | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_cleanup_claim-2 | director | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_count_context-3 | director | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_provider_authorize-3 | director | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_register-4 | director | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_terminal_receipt-10 | director | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_upload_outcome-3 | director | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_writer_dispatch-3 | director | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_image_writer_prepare-4 | director | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_reconciliation_read-3 | director | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_record_image_count-6 | director | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| director-rpc-furgo_ai_reserve_image_execution-4 | director | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_bind_images-3 | manager | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_claim_image_dispatch-4 | manager | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_accounting-0 | manager | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_authorize-3 | manager | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_cleanup_ack-4 | manager | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_cleanup_candidates-1 | manager | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_cleanup_claim-2 | manager | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_count_context-3 | manager | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_provider_authorize-3 | manager | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_register-4 | manager | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_terminal_receipt-10 | manager | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_upload_outcome-3 | manager | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_writer_dispatch-3 | manager | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_image_writer_prepare-4 | manager | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_reconciliation_read-3 | manager | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_record_image_count-6 | manager | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| manager-rpc-furgo_ai_reserve_image_execution-4 | manager | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_bind_images-3 | executive | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_claim_image_dispatch-4 | executive | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_accounting-0 | executive | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_authorize-3 | executive | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_cleanup_ack-4 | executive | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_cleanup_candidates-1 | executive | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_cleanup_claim-2 | executive | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_count_context-3 | executive | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_provider_authorize-3 | executive | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_register-4 | executive | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_terminal_receipt-10 | executive | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_upload_outcome-3 | executive | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_writer_dispatch-3 | executive | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_image_writer_prepare-4 | executive | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_reconciliation_read-3 | executive | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_record_image_count-6 | executive | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| executive-rpc-furgo_ai_reserve_image_execution-4 | executive | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_bind_images-3 | store | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_claim_image_dispatch-4 | store | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_accounting-0 | store | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_authorize-3 | store | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_cleanup_ack-4 | store | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_cleanup_candidates-1 | store | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_cleanup_claim-2 | store | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_count_context-3 | store | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_provider_authorize-3 | store | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_register-4 | store | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_terminal_receipt-10 | store | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_upload_outcome-3 | store | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_writer_dispatch-3 | store | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_image_writer_prepare-4 | store | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_reconciliation_read-3 | store | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_record_image_count-6 | store | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| store-rpc-furgo_ai_reserve_image_execution-4 | store | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_bind_images-3 | driver | furgo_ai_bind_images | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_claim_image_dispatch-4 | driver | furgo_ai_claim_image_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_accounting-0 | driver | furgo_ai_image_accounting | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_authorize-3 | driver | furgo_ai_image_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_cleanup_ack-4 | driver | furgo_ai_image_cleanup_ack | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_cleanup_candidates-1 | driver | furgo_ai_image_cleanup_candidates | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_cleanup_claim-2 | driver | furgo_ai_image_cleanup_claim | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_count_context-3 | driver | furgo_ai_image_count_context | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_provider_authorize-3 | driver | furgo_ai_image_provider_authorize | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_register-4 | driver | furgo_ai_image_register | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_terminal_receipt-10 | driver | furgo_ai_image_terminal_receipt | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_upload_outcome-3 | driver | furgo_ai_image_upload_outcome | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_writer_dispatch-3 | driver | furgo_ai_image_writer_dispatch | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_image_writer_prepare-4 | driver | furgo_ai_image_writer_prepare | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_reconciliation_read-3 | driver | furgo_ai_reconciliation_read | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_record_image_count-6 | driver | furgo_ai_record_image_count | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| driver-rpc-furgo_ai_reserve_image_execution-4 | driver | furgo_ai_reserve_image_execution | privileged RPC denial; exact catalog signature | [401, 403, 404] | 403 / 42501 | yes |
| anon-private-table-image_attachments | anon | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_capacity | anon | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_cleanup_queue | anon | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_input_counts | anon | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_receipt_verifiers | anon | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_retirement_context | anon | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_terminal_receipts | anon | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_upload_attempts | anon | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_writer_dispatches | anon | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-image_writers | anon | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| anon-private-table-POST | anon | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| anon-private-table-PATCH | anon | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| anon-private-table-DELETE | anon | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| anon-private-list | anon | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| anon-bucket-list | anon | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| anon-private-get | anon | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| anon-storage-direct-write | anon | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| anon-storage-direct-delete | anon | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| owner-private-table-image_attachments | owner | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_capacity | owner | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_cleanup_queue | owner | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_input_counts | owner | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_receipt_verifiers | owner | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_retirement_context | owner | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_terminal_receipts | owner | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_upload_attempts | owner | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_writer_dispatches | owner | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-image_writers | owner | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| owner-private-table-POST | owner | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| owner-private-table-PATCH | owner | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| owner-private-table-DELETE | owner | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| owner-private-list | owner | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| owner-bucket-list | owner | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| owner-private-get | owner | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| owner-storage-direct-write | owner | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| owner-storage-direct-delete | owner | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| other-private-table-image_attachments | other | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_capacity | other | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_cleanup_queue | other | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_input_counts | other | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_receipt_verifiers | other | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_retirement_context | other | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_terminal_receipts | other | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_upload_attempts | other | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_writer_dispatches | other | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-image_writers | other | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| other-private-table-POST | other | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| other-private-table-PATCH | other | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| other-private-table-DELETE | other | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| other-private-list | other | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| other-bucket-list | other | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| other-private-get | other | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| other-storage-direct-write | other | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| other-storage-direct-delete | other | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| director-private-table-image_attachments | director | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_capacity | director | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_cleanup_queue | director | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_input_counts | director | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_receipt_verifiers | director | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_retirement_context | director | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_terminal_receipts | director | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_upload_attempts | director | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_writer_dispatches | director | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-image_writers | director | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| director-private-table-POST | director | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| director-private-table-PATCH | director | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| director-private-table-DELETE | director | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| director-private-list | director | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| director-bucket-list | director | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| director-private-get | director | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| director-storage-direct-write | director | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| director-storage-direct-delete | director | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| manager-private-table-image_attachments | manager | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_capacity | manager | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_cleanup_queue | manager | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_input_counts | manager | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_receipt_verifiers | manager | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_retirement_context | manager | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_terminal_receipts | manager | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_upload_attempts | manager | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_writer_dispatches | manager | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-image_writers | manager | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| manager-private-table-POST | manager | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| manager-private-table-PATCH | manager | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| manager-private-table-DELETE | manager | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| manager-private-list | manager | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| manager-bucket-list | manager | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| manager-private-get | manager | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| manager-storage-direct-write | manager | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| manager-storage-direct-delete | manager | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| executive-private-table-image_attachments | executive | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_capacity | executive | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_cleanup_queue | executive | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_input_counts | executive | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_receipt_verifiers | executive | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_retirement_context | executive | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_terminal_receipts | executive | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_upload_attempts | executive | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_writer_dispatches | executive | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-image_writers | executive | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| executive-private-table-POST | executive | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| executive-private-table-PATCH | executive | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| executive-private-table-DELETE | executive | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| executive-private-list | executive | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| executive-bucket-list | executive | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| executive-private-get | executive | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| executive-storage-direct-write | executive | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| executive-storage-direct-delete | executive | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| store-private-table-image_attachments | store | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_capacity | store | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_cleanup_queue | store | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_input_counts | store | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_receipt_verifiers | store | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_retirement_context | store | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_terminal_receipts | store | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_upload_attempts | store | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_writer_dispatches | store | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-image_writers | store | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| store-private-table-POST | store | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| store-private-table-PATCH | store | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| store-private-table-DELETE | store | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| store-private-list | store | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| store-bucket-list | store | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| store-private-get | store | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| store-storage-direct-write | store | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| store-storage-direct-delete | store | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| driver-private-table-image_attachments | driver | SELECT image_attachments | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_capacity | driver | SELECT image_capacity | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_cleanup_queue | driver | SELECT image_cleanup_queue | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_input_counts | driver | SELECT image_input_counts | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_receipt_verifiers | driver | SELECT image_receipt_verifiers | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_retirement_context | driver | SELECT image_retirement_context | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_terminal_receipts | driver | SELECT image_terminal_receipts | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_upload_attempts | driver | SELECT image_upload_attempts | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_writer_dispatches | driver | SELECT image_writer_dispatches | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-image_writers | driver | SELECT image_writers | private schema | 406 | 406 / PGRST106 | yes |
| driver-private-table-POST | driver | POST image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| driver-private-table-PATCH | driver | PATCH image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| driver-private-table-DELETE | driver | DELETE image_attachments | private schema write | 406 | 406 / PGRST106 | yes |
| driver-private-list | driver | Storage object listing | own | [200, 400, 401, 403] | 200 / None | yes |
| driver-bucket-list | driver | Storage bucket listing | own | [200, 400, 401, 403] | 200 / None | yes |
| driver-private-get | driver | Storage authenticated/unsigned object GET | own | [400, 401, 403, 404] | 400 / NoSuchKey | yes |
| driver-storage-direct-write | driver | Storage direct upload | own | [400, 401, 403] | 400 / InvalidMimeType | yes |
| driver-storage-direct-delete | driver | Storage direct delete | own | [200, 400, 401, 403] | 200 / None | yes |
| public-storage-denied | none | Storage public URL | own | [400, 403, 404] | 400 / NoSuchBucket | yes |
| monitoring-aggregate-control | service monitor | accounting | own | 200 | 200 / None | yes |
| same-conversation-new-request-bind | owner | bind | same-conversation-new-request | 403 | 403 / 42501 | yes |
| same-conversation-new-request-provider | owner | provider | same-conversation-new-request | 403 | 403 / 42501 | yes |
| cross-service-bind | owner | bind | cross-service | 403 | 403 / 42501 | yes |
| cross-service-provider | owner | provider | cross-service | 403 | 403 / 42501 | yes |
| cross-customer-bind | other | bind | cross-customer | 403 | 403 / 42501 | yes |
| cross-customer-provider | other | provider | cross-customer | 403 | 403 / 42501 | yes |
| cross-conversation-bind | owner | bind | cross-conversation | 403 | 403 / 42501 | yes |
| cross-conversation-provider | owner | provider | cross-conversation | 403 | 403 / 42501 | yes |
| expired-auth-upload | expired real-identity JWT | upload | own | 401 | 401 / unauthorized | yes |
| expired-auth-view | expired real-identity JWT | view | own | 401 | 401 / unauthorized | yes |
| expired-auth-delete | expired real-identity JWT | delete | own | 401 | 401 / unauthorized | yes |
| expired-auth-preflight | expired real-identity JWT | PostgREST preflight | own | 401 | 401 / PGRST303 | yes |
| upload-revocation | revoked | upload | own | 200 | 200 / None | intentional positive mutation |
| revoked-before-view | revoked account before logout | view positive control | own | 200 | 200 / None | yes |
| revoked-after-upload | revoked real session | upload | own | 401 | 401 / unauthorized | yes |
| revoked-after-view | revoked real session | view | own | 401 | 401 / unauthorized | yes |
| revoked-after-delete | revoked real session | delete | own | 401 | 401 / unauthorized | yes |
| revoked-auth-user | revoked real session | Auth user validation | own | 403 | 403 / 403 | yes |
| upload-historical-deletion | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| withdrawn-consent-upload | owner | upload | withdrawn-consent | 400 | 400 / image_unavailable | yes |
| withdrawn-consent-bind | owner | bind | withdrawn-consent | 403 | 403 / 42501 | yes |
| withdrawn-consent-provider | owner | provider authorize | withdrawn-consent | 403 | 403 / 42501 | yes |
| withdrawn-owner-view | owner | historical view after consent withdrawal | own | 200 | 200 / None | yes |
| withdrawn-issued-bearer-get | issued bearer | previously issued URL retrieval after withdrawal | own | 200 | 200 / None | yes |
| withdrawn-owner-delete | owner | historical delete after consent withdrawal | own | 200 | 200 / None | intentional positive mutation |
| upload-rollout-deletion | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| disabled-rollout-upload | owner | upload | disabled-rollout | 400 | 400 / image_unavailable | yes |
| disabled-rollout-bind | owner | bind | disabled-rollout | 403 | 403 / 42501 | yes |
| disabled-rollout-provider | owner | provider authorize | disabled-rollout | 403 | 403 / 42501 | yes |
| disabled-rollout-owner-view | owner | historical view while rollout disabled | own | 200 | 200 / None | yes |
| disabled-rollout-owner-delete | owner | historical delete while rollout disabled | own | 200 | 200 / None | intentional positive mutation |
| upload-attachment-expiration | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| expired-attachment-upload | owner | upload | expired-attachment | 400 | 400 / image_unavailable | yes |
| expired-attachment-bind | owner | bind | expired-attachment | 403 | 403 / 42501 | yes |
| expired-attachment-provider | owner | provider authorize | expired-attachment | 403 | 403 / 42501 | yes |
| expired-attachment-view | owner | view expired attachment | own | 400 | 400 / image_unavailable | yes |
| expired-attachment-delete | owner | delete expired owned attachment | own | 200 | 200 / None | intentional positive mutation |
| upload-attachment-deleted | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| owned-delete-control | owner | delete owned ready attachment | own | 200 | 200 / None | intentional positive mutation |
| deleted-attachment-upload | owner | upload | deleted-attachment | 400 | 400 / image_unavailable | yes |
| deleted-attachment-bind | owner | bind | deleted-attachment | 403 | 403 / 42501 | yes |
| deleted-attachment-provider | owner | provider authorize | deleted-attachment | 403 | 403 / 42501 | yes |
| deleted-attachment-view | owner | view deleted attachment | own | 400 | 400 / image_unavailable | yes |
| upload-stale-generation | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| stale-generation-upload | owner | upload | stale-generation | 400 | 400 / image_unavailable | yes |
| stale-generation-bind | owner | bind | stale-generation | 403 | 403 / 42501 | yes |
| stale-generation-provider | owner | provider authorize | stale-generation | 403 | 403 / 42501 | yes |
| stale-generation-view | owner | view | own | 400 | 400 / image_unavailable | yes |
| stale-generation-delete | owner | delete | own | 400 | 400 / image_unavailable | yes |
| post-rejection-consent-status | owner | ordinary AI consent status | own | 200 | 200 / None | yes |
| direct-preflight-owner | owner | public image preflight | own | 200 | 200 / None | yes |
| direct-preflight-other | other | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-director | director | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-manager | manager | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-executive | executive | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-store | store | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-driver | driver | public image preflight | own | 403 | 403 / 42501 | yes |
| direct-preflight-anon | anon | public image preflight | own | 401 | 401 / 42501 | yes |
| unknown-image-view | other | view | unknown opaque image | 400 | 400 / image_unavailable | yes |
| unknown-image-delete | other | delete | unknown opaque image | 400 | 400 / image_unavailable | yes |
| invalid-client-bind | invalid authentication | bind | privileged client interface | 401 | 401 / PGRST301 | yes |
| invalid-client-provider | invalid authentication | provider | privileged client interface | 401 | 401 / PGRST301 | yes |
| expired-client-bind | expired authentication | bind | privileged client interface | 401 | 401 / PGRST303 | yes |
| expired-client-provider | expired authentication | provider | privileged client interface | 401 | 401 / PGRST303 | yes |
| revoked-client-bind | revoked authentication | bind | privileged client interface | [403, 404] | 403 / 42501 | yes |
| revoked-client-provider | revoked authentication | provider | privileged client interface | [403, 404] | 403 / 42501 | yes |
| revoked-jwt-public-preflight-observation | revoked unexpired JWT | public own-request preflight (stateless JWT) | documented limitation | 200 | 200 / None | yes |
| signed-url-after-expiration | issued bearer | signed GET after actual expiry | own | 400 | 400 / InvalidJWT | yes |
| portal-after-denials-director | director | ordinary portal read after denials | own | 200 | 200 / None | yes |
| portal-after-denials-manager | manager | ordinary portal read after denials | own | 200 | 200 / None | yes |
| portal-after-denials-executive | executive | ordinary portal read after denials | own | 200 | 200 / None | yes |
| portal-after-denials-store | store | ordinary portal read after denials | own | 200 | 200 / None | yes |
| portal-after-denials-driver | driver | ordinary portal read after denials | own | 200 | 200 / None | yes |
| unresolved-pending-view | owner | view unresolved upload | own | 400 | 400 / image_unavailable | yes |
| unresolved-pending-bind | trusted owner context | bind | own | 403 | 403 / 42501 | yes |
| unresolved-pending-provider | trusted owner context | provider | own | 403 | 403 / 42501 | yes |
| upload-other-customer | other | upload | own | 200 | 200 / None | intentional positive mutation |
| other-customer-preflight-positive | other | own request preflight | own | 200 | 200 / None | yes |
| other-customer-sign-positive | other | own signed URL | own | 200 | 200 / None | yes |
| other-customer-signed-get | other bearer | own signed retrieval | own | 200 | 200 / None | yes |
| other-customer-bind-positive | trusted other context | own bind | own | 200 | 200 / None | intentional positive mutation |
| other-customer-provider-positive | trusted other context | own provider authorization | own | 200 | 200 / None | yes |
| owner-cannot-other-upload | owner | upload | reverse cross-customer | 400 | 400 / image_unavailable | yes |
| owner-cannot-other-view | owner | view | reverse cross-customer | 400 | 400 / image_unavailable | yes |
| owner-cannot-other-delete | owner | delete | reverse cross-customer | 400 | 400 / image_unavailable | yes |
| owner-cannot-other-bind | trusted owner context | bind | reverse cross-customer | 403 | 403 / 42501 | yes |
| owner-cannot-other-provider | trusted owner context | provider | reverse cross-customer | 403 | 403 / 42501 | yes |
| revoked-account-fresh-session-valid | fresh session after logout | Auth user positive control | own | 200 | 200 / None | yes |
| revoked-account-fresh-session-image | fresh session after logout | own image view positive control | own | 200 | 200 / None | yes |
| cleanup-primary | owner | authorized cleanup delete | own | 200 | 200 / None | intentional positive mutation |
| cleanup-revocation | fresh revoked-account owner | authorized cleanup delete | own | 200 | 200 / None | intentional positive mutation |
| cleanup-other-customer | other | authorized cleanup delete | own | 200 | 200 / None | intentional positive mutation |
| deleted-object-invalidates-unexpired-url | previously issued other-customer bearer | signed retrieval after actual deletion | own | 400 | 400 / NoSuchKey | yes |
| upload-bound-expiry | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| bound-expiry-bind-before | trusted owner context | bind before expiry | own | 200 | 200 / None | intentional positive mutation |
| bound-expiry-provider-before | trusted owner context | provider authorization before expiry | own | 200 | 200 / None | yes |
| bound-expiry-bind-after | trusted owner context | bind after expiry | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-expiry-provider-after | trusted owner context | provider after expiry | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-expiry-view-after | owner | view after expiry | own | 400 | 400 / image_unavailable | yes |
| upload-bound-deletion | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| bound-deletion-bind-before | trusted owner context | bind before deletion | own | 200 | 200 / None | intentional positive mutation |
| bound-deletion-provider-before | trusted owner context | provider authorization before deletion | own | 200 | 200 / None | yes |
| bound-deletion-bind-after | trusted owner context | bind after deletion | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-deletion-provider-after | trusted owner context | provider after deletion | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-deletion-view-after | owner | view after deletion | own | 400 | 400 / image_unavailable | yes |
| upload-bound-generation | owner | upload | own | 200 | 200 / None | intentional positive mutation |
| bound-generation-bind-before | trusted owner context | bind before generation | own | 200 | 200 / None | intentional positive mutation |
| bound-generation-provider-before | trusted owner context | provider authorization before generation | own | 200 | 200 / None | yes |
| bound-generation-bind-after | trusted owner context | bind after generation | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-generation-provider-after | trusted owner context | provider after generation | same previously authorized bound input | 403 | 403 / 42501 | yes |
| bound-generation-view-after | owner | view after generation | own | 400 | 400 / image_unavailable | yes |
