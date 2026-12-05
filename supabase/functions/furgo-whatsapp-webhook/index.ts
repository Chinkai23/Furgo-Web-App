import { metaWebhook } from '../_shared/registration-whatsapp.mjs';

Deno.serve((request) => metaWebhook(request, (key) => Deno.env.get(key)));
