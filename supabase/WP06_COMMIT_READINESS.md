# WP06 independent local commit readiness

The exact proposed delta against HEAD bbf60ab663b63885a9e60e0fe397ff7015e71854 is in WP06_FINAL_COMMIT_INVENTORY.json and WP06_FINAL_COMMIT_PATHS.txt. This is a proposed file list only: no index staging or commit has occurred. Use only the reviewed list after owner approval; caches and private fixture state must stay outside it. Reverify file hashes if work continues before that commit.

## Clean-checkout reproduction

Production packaging is self-contained: the unmodified pinned JS/types, WASM, complete LICENSE/NOTICE, metadata, manifest, function-relative loader and static_files config are ordinary proposed commit files. No runtime npm installation, dependency cache, temporary path, remote WASM, diagnostic embedded module or mock image processor is needed. Node 26.14.0 was used for the final clean-layout checks; strict TypeScript uses the existing locked 6.0.3 developer tool.

A read-only git archive of HEAD plus the exact proposed application/QA/evidence overlay was created in /tmp/furgo-wp06-final/clean-tree. It contains no node_modules or image-deps directory. This is a clean tree reconstruction, not a Git staging operation. From that tree these checks passed offline:

```sh
node supabase/scripts/verify-image-wasm.mjs
node --test supabase/tests/furgo-ai-image-wasm.test.mjs
```

All six integrity payload files and static config pass. The three actual loader cases cover valid initialization, missing asset and corrupt asset, including immutable per-worker cached success/failure. Strict compilation of every changed/new production TypeScript module plus the C5 composition passed against that same clean source tree using an already installed TypeScript 6.0.3 binary as a tool; it was not made available as a runtime dependency. Exact compiler arguments/output are in WP06_FINAL_CLEAN_CHECKOUT.json. A fresh development machine can install the existing locked tooling under supabase/tests/wp043b using its package-lock; no install or download was necessary during this review.

The two byte-identical offline Docker production bundle builds and actual CLI static packaging remain accepted C3 evidence. They were not redundantly repeated. The latest compatible disposable local SQL installation of all 181 files remains accepted C5 evidence; it is not proof of official CLI migration-history or hosted installation compatibility. Inherited 0027/0035 duplicate prefixes and main/document dependency integration remain WP09-06.

Historical diagnostic harnesses intentionally reference isolated environment names, /tmp checkpoints, test data and previously verified dependency caches. These are retained audit/replay tools, not production packaging dependencies or universal fresh-checkout runners. Replaying them requires a fresh explicitly named disposable QA environment and new private Auth/verifier credentials, cached pinned Docker components, and generated fixtures. Never reuse or reset the preserved quarantine targets. Full historical npm tarball provenance reproduction also needs the separately preserved SRI-verified original package/cache; its archived forensic script is not a production build prerequisite.

For historical C1/C2 processing diagnostics only, their x86 dependency layout can be materialized offline from the committed verified bytes: copy vendor index.js/index.d.ts into supabase/tests/wp043b/image-deps/magick-wasm-0.0.47/dist/, and copy the production magick.wasm into dist/x86/magick.wasm. Copy LICENSE, NOTICE and package.json to that temporary package root. The original forensic tarball audit requires the original complete package, not this reduced runtime layout. This materialized layout is an excluded dependency cache and must not enter the commit.

## License and distribution boundary

The package declares Apache-2.0. Preserve the unmodified LICENSE, complete 221,910-byte NOTICE (25 component sections), package attribution and integrity manifest. Modified upstream files would require clear change notices; none is modified here. See the [Apache redistribution terms](https://www.apache.org/licenses/LICENSE-2.0) and [ImageMagick attribution/license terms](https://imagemagick.org/license/).

The NOTICE includes LGPL terms for de265, glib, heif, lqr and raw. Package-level Apache metadata does not establish that all bundled delegates have only Apache obligations. WP09-15 must identify what is actually linked and establish corresponding-source/relinking or other applicable obligations and notice delivery before hosted conveyance, external redistribution or client delivery. This is not a finding of noncompliance, nor approval of redistribution. An internal local Git commit retaining all upstream materials does not close the production gate. No dependency was upgraded or replaced.

## Exclusions and retained evidence

Exclude supabase/.temp/, supabase/tests/wp043b/image-deps/, every node_modules/ or __pycache__/ tree, local env/credential/private Auth/verifier files, temporary generated fixtures, original/processed private image payloads, ESZIP/build outputs and database dumps/backups. Current rejected untracked paths are individually listed in the inventory. /tmp private state, Docker data volumes, database/backend snapshots and builds remain outside Git and are not deleted by this review. Synthetic acceptance metadata (opaque test UUIDs, hashes, fixture dimensions and audit verdicts) is included; it is not real customer data or a credential. No customer image binary, signed bearer URL or private signing configuration is proposed.

Ready for owner-approved independent local commit and subsequent WP07 local development with production images disabled. No hosted deployment, merge, push, actual provider use or WP07 implementation follows from this document.
