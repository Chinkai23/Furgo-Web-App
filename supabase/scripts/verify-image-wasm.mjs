// Offline verification; works from any cwd without npm installation or a QA cache.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root = new URL('../../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('../functions/_shared/vendor/magick-wasm-0.0.47/integrity.json', import.meta.url)));
let bytes = 0;
for (const [path, expected] of Object.entries(manifest.files)) {
  const data = readFileSync(new URL(path, root));
  if (createHash('sha256').update(data).digest('hex') !== expected) throw new Error(`Integrity mismatch: ${path}`);
  bytes += data.length;
}
const config=readFileSync(new URL('supabase/config.toml',root),'utf8');
if (!config.includes('static_files = ["./functions/furgo-ai-image/magick.wasm"]')) throw new Error('Missing static file configuration');
console.log(JSON.stringify({package:manifest.package,version:manifest.version,verifiedFiles:Object.keys(manifest.files).length,bytes,root:fileURLToPath(root)}));
