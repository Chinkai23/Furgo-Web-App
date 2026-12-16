import { handleAi } from "../_shared/furgo-ai-handler.ts";
Deno.serve((request: Request) => handleAi(request,"nutritionist",name=>Deno.env.get(name)));
