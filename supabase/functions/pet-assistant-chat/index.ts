import { handleAi } from "../_shared/furgo-ai-handler.ts";
Deno.serve((request: Request) => handleAi(request,"pet_assistant",name=>Deno.env.get(name)));
