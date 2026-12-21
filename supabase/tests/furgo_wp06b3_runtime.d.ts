// Actual Deno.serve options overload used by the isolated QA Edge worker.
declare namespace Deno {
 function serve(options:{hostname:string;port:number},handler:(request:Request)=>Response|Promise<Response>):unknown;
}
