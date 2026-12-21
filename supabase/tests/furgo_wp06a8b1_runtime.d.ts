// Compile-time declarations for the existing Deno runtime; no external package stubs.
declare namespace Deno {
 const env:{get(name:string):string|undefined};
 function serve(handler:(request:Request)=>Response|Promise<Response>):unknown;
 function readFile(path:URL|string):Promise<Uint8Array>;
}
