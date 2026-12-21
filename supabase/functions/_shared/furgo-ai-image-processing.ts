// Server-only image processing. WASM initialization and static asset packaging are deployment responsibilities.
// Only JPEG and non-animated PNG are accepted. Validate dimensions before invoking the decoder.
export const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;
export const MAX_PIXELS = 12_000_000;
export const MAX_DIMENSION = 8192;
export const MAX_OUTPUT_EDGE = 1280;
export const MAX_ATTACHMENTS = 3;
export type ImageKind = 'jpeg' | 'png';
export type ImageInfo = { kind: ImageKind; width: number; height: number };
export class ImageProcessingError extends Error {
  readonly code: 'invalid_image' | 'image_too_large' | 'processing_failed';
  constructor(code: 'invalid_image' | 'image_too_large' | 'processing_failed') { super(code); this.code=code; }
}
function invalid(): never { throw new ImageProcessingError('invalid_image'); }
function dimensions(kind: ImageKind, width: number, height: number): ImageInfo {
  if (!width || !height) return invalid();
  if (width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) throw new ImageProcessingError('image_too_large');
  return {kind,width,height};
}
export function inspectImage(bytes: Uint8Array): ImageInfo {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return invalid();
  if (bytes.length > MAX_ORIGINAL_BYTES) throw new ImageProcessingError('image_too_large');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 33 && [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) {
    if (v.getUint32(8)!==13 || String.fromCharCode(...bytes.slice(12,16))!=='IHDR') return invalid();
    const result=dimensions('png',v.getUint32(16),v.getUint32(20));
    let p=8, ended=false, sawData=false;
    while (p+12<=bytes.length) {
      const size=v.getUint32(p), end=p+12+size;
      if (end>bytes.length || end<p) return invalid();
      const type=String.fromCharCode(...bytes.slice(p+4,p+8));
      if (type==='acTL' || type==='fcTL' || type==='fdAT') return invalid();
      if (type==='IDAT') sawData=true;
      if (type==='IEND') { if(size!==0 || end!==bytes.length) return invalid(); ended=true; break; }
      p=end;
    }
    if (!ended || !sawData) return invalid();
    return result;
  }
  if (bytes.length>=4 && bytes[0]===0xff && bytes[1]===0xd8) {
    let p=2, result: ImageInfo | undefined;
    while (p<bytes.length) {
      if (bytes[p++]!==0xff) return invalid();
      while (p<bytes.length && bytes[p]===0xff) p++;
      const marker=bytes[p++];
      if (marker===0xd9) return invalid();
      if (marker===0x00 || marker===0xd8 || (marker>=0xd0 && marker<=0xd7)) return invalid();
      if (p+2>bytes.length) return invalid();
      const length=v.getUint16(p); if(length<2 || p+length>bytes.length) return invalid();
      if ([0xc0,0xc1,0xc2].includes(marker)) {
        if (length<8 || result) return invalid();
        result=dimensions('jpeg',v.getUint16(p+5),v.getUint16(p+3));
      } else if ((marker>=0xc0 && marker<=0xcf) && ![0xc4,0xc8,0xcc].includes(marker)) return invalid();
      p+=length;
      if(marker===0xda) {
        if(!result) return invalid();
        // Entropy can contain stuffed bytes, restart markers and progressive scans.
        // The first real EOI must end the complete upload, not a hidden suffix.
        while(p<bytes.length) {
          if(bytes[p++]!==0xff)continue;
          const markerStart=p-1;
          while(p<bytes.length && bytes[p]===0xff)p++;
          if(p>=bytes.length)return invalid();
          const next=bytes[p++];
          if(next===0x00 || (next>=0xd0 && next<=0xd7))continue;
          if(next===0xd9) {if(p!==bytes.length)return invalid();return result;}
          p=markerStart;break;
        }
        if(p>=bytes.length)return invalid();
      }
    }
  }
  return invalid();
}
type MagickImage = { width:number; height:number; quality:number; hasAlpha:boolean; backgroundColor:unknown; alpha(action:unknown):void; autoOrient():void; strip():void; resize(width:number,height:number):void; write<T>(format:unknown, fn:(data:Uint8Array)=>T):T };
export type MagickApi = { ImageMagick:{read<T>(bytes:Uint8Array, format:unknown, fn:(image:MagickImage)=>T):T}; MagickFormat:{Png:unknown; Jpeg:unknown}; MagickColors:{White:unknown}; AlphaAction:{Remove:unknown}; ResourceLimits:{area:bigint; width:bigint; height:bigint; memory:bigint; map:bigint; disk:bigint} };
let processing = false;
export function processImage(bytes: Uint8Array, api: MagickApi): { bytes: Uint8Array; contentType:'image/jpeg'; width:number; height:number } {
  const info=inspectImage(bytes);
  if (processing) throw new ImageProcessingError('processing_failed');
  processing=true;
  try {
    // Magick uses an exclusive cache-area threshold; our input guard is inclusive.
    api.ResourceLimits.area=BigInt(MAX_PIXELS)+1n; api.ResourceLimits.width=BigInt(MAX_DIMENSION); api.ResourceLimits.height=BigInt(MAX_DIMENSION);
    api.ResourceLimits.memory=96n*1024n*1024n; api.ResourceLimits.map=0n; api.ResourceLimits.disk=0n;
    return api.ImageMagick.read(bytes, info.kind==='png' ? api.MagickFormat.Png : api.MagickFormat.Jpeg, image=>{
      if (image.width!==info.width || image.height!==info.height) return invalid();
      image.autoOrient();
      // JPEG cannot preserve alpha. Composite first so hidden RGB never becomes visible.
      if(image.hasAlpha) { image.backgroundColor=api.MagickColors.White; image.alpha(api.AlphaAction.Remove); }
      const scale=Math.min(1,MAX_OUTPUT_EDGE/Math.max(image.width,image.height));
      if(scale<1) image.resize(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
      if(image.width<1 || image.height<1 || Math.max(image.width,image.height)>MAX_OUTPUT_EDGE) return invalid();
      image.strip(); image.quality=85;
      const output=image.write(api.MagickFormat.Jpeg, data=>Uint8Array.from(data));
      if(output.length<4 || output.length>MAX_ORIGINAL_BYTES || output[0]!==0xff || output[1]!==0xd8) throw new Error('encode');
      return {bytes:output,contentType:'image/jpeg' as const,width:image.width,height:image.height};
    });
  } catch(e) { if(e instanceof ImageProcessingError) throw e; throw new ImageProcessingError('processing_failed'); }
  finally { processing=false; }
}
export function validateAttachmentCount(count:number): void {
  if(!Number.isInteger(count) || count<1 || count>MAX_ATTACHMENTS) throw new ImageProcessingError('invalid_image');
}
