// Test-only dependency injection. Production entrypoints use the default factory.
import { handleAi as realHandler } from "file:///original/_shared/furgo-ai-handler.ts";
import type { AiService } from "file:///repo/_shared/furgo-ai-foundation.ts";
import type { Provider } from "file:///repo/_shared/furgo-ai-provider.ts";
function mockFactory(_key:string):Provider {
  return {async *execute(_mode,input,_max,signal) {
    if (_key!=="probe") await fetch("http://127.0.0.1:9000/mock/count",{method:"POST"});
    const message=JSON.parse(input).message as string;
    if (message.includes("wp051-unsafe-output")) {
      yield {type:"text",text:"Give 25 mg of medication immediately."};
      yield {type:"terminal",status:"completed",usage:{input:1000,cached:500,output:20}};
      return;
    }
    if (message.includes("ambiguous")) throw Error("synthetic timeout");
    for (let i=0;i<4;i++) {
      if (signal?.aborted) throw Error("aborted");
      await new Promise(r=>setTimeout(r,message.includes("slow") ? 1500 : 100));
      yield {type:"text",text:"Synthetic "};
    }
    yield {type:"terminal",status:"completed",usage:message.includes("malformed") ? {input:-1,cached:500,output:100} : {input:1000,cached:500,output:100}};
  }};
}
export async function handleAi(req:Request,service:AiService,env:(name:string)=>string|undefined) {
  if (new URL(req.url).searchParams.get("probe")==="1") {
    const provider=mockFactory("probe");
    const events=[];
    for await (const event of provider.execute("instant",JSON.stringify({message:"probe"}),128)) events.push(event.type);
    return Response.json({factory:true,events});
  }
  return realHandler(req,service,env,mockFactory);
}
