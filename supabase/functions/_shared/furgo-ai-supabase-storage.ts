// Server-side adapter; callers must first authorize all paths through the private image RPCs.
import type { PrivateImageStorage } from './furgo-ai-image-storage.ts';
const bucket='furgo-ai-images';
export function supabaseImageStorage(baseUrl:string,serviceKey:string,fetcher:typeof fetch=fetch):PrivateImageStorage & {exists(path:string):Promise<boolean>} {
  if (!baseUrl || !serviceKey) throw new Error('storage_unavailable');
  const root=baseUrl.replace(/\/$/,'')+'/storage/v1';
  const headers={apikey:serviceKey,Authorization:'Bearer '+serviceKey};
  const encoded=(path:string)=>path.split('/').map(encodeURIComponent).join('/');
  return {
    async sign(path,seconds) {
      if(seconds!==300) throw new Error('storage_unavailable');
      const res=await fetcher(root+'/object/sign/'+bucket+'/'+encoded(path),{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:seconds})});
      if(!res.ok) throw new Error('storage_unavailable');
      const body=await res.json() as {signedURL?:unknown};
      if(typeof body.signedURL!=='string' || !body.signedURL.startsWith('/object/sign/'+bucket+'/')) throw new Error('storage_unavailable');
      return root+body.signedURL;
    },
    async remove(path) {
      const res=await fetcher(root+'/object/'+bucket,{method:'DELETE',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path]})});
      if(!res.ok) throw new Error('storage_delete_uncertain');
    },
    async exists(path) {
      const res=await fetcher(root+'/object/info/'+bucket+'/'+encoded(path),{method:'GET',headers});
      if(res.status===404) return false;
      // Storage may encode a missing object as HTTP 400 with a 404 NoSuchKey body.
      if(res.status===400) {
        const error=await res.json().catch(()=>null) as {statusCode?:unknown;code?:unknown}|null;
        if(String(error?.statusCode)==='404' && error?.code==='NoSuchKey') return false;
      }
      if(!res.ok) throw new Error('storage_unavailable');
      return true;
    },
  };
}
