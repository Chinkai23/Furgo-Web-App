import {readFileSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import * as api from './wp043b/image-deps/magick-wasm-0.0.47/dist/index.js';
import {processImage} from '../functions/_shared/furgo-ai-image-processing.ts';
const start=performance.now();await api.initializeImageMagick(readFileSync(new URL('./wp043b/image-deps/magick-wasm-0.0.47/dist/x86/magick.wasm',import.meta.url)));
const initMs=performance.now()-start,rows=[];
for(const x of JSON.parse(readFileSync('/tmp/furgo-wp06c1/fixtures/manifest.json'))){
 const cpu=process.cpuUsage(),time=performance.now();
 try{const o=processImage(new Uint8Array(readFileSync('/tmp/furgo-wp06c1/fixtures/'+x.file)),api);writeFileSync('/tmp/furgo-wp06c1/node/'+x.name+'.jpg',o.bytes);rows.push({...x,outputWidth:o.width,outputHeight:o.height,outputBytes:o.bytes.length,contentType:o.contentType,durationMs:performance.now()-time,cpuMicros:process.cpuUsage(cpu),memory:process.memoryUsage(),resourceUsage:process.resourceUsage()});}
 catch(e){rows.push({...x,error:e.message});}
}
writeFileSync('/tmp/wp06c1-node.json',JSON.stringify({runtime:process.version,initMs,rows},null,2)+'\n');console.log(rows.map(x=>({name:x.name,width:x.outputWidth,height:x.outputHeight,bytes:x.outputBytes,error:x.error})));
