// Server-only raw-image admission. Bound actual bytes even without Content-Length.
import { MAX_ORIGINAL_BYTES, ImageProcessingError } from './furgo-ai-image-processing.ts';
let uploading=false;
export async function withImageUploadSlot<T>(operation:()=>Promise<T>):Promise<T> {
  if(uploading)throw new ImageProcessingError('processing_failed');
  uploading=true;
  try{return await operation();}finally{uploading=false;}
}
export async function readImageBody(req:Request):Promise<Uint8Array> {
  const header=req.headers.get('content-length');
  if(header!==null && !/^[0-9]+$/.test(header))throw new ImageProcessingError('invalid_image');
  const declared=header===null?null:Number(header);
  if(declared!==null && (!Number.isSafeInteger(declared)||declared>MAX_ORIGINAL_BYTES))throw new ImageProcessingError('image_too_large');
  const reader=req.body?.getReader();if(!reader)throw new ImageProcessingError('invalid_image');
  let buffer:Uint8Array|undefined,n=0;
  try {
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      if(value.byteLength>MAX_ORIGINAL_BYTES-n || (declared!==null && value.byteLength>declared-n))throw new ImageProcessingError('image_too_large');
      buffer??=new Uint8Array(declared??MAX_ORIGINAL_BYTES);
      buffer.set(value,n);n+=value.byteLength;
    }
    if(declared!==null && n!==declared)throw new ImageProcessingError('invalid_image');
    return buffer?.subarray(0,n)??new Uint8Array();
  } catch(e) {
    await reader.cancel().catch(()=>{});
    if(e instanceof ImageProcessingError)throw e;
    throw new ImageProcessingError('invalid_image');
  } finally {reader.releaseLock();}
}
