import { sendWhatsApp } from '../_shared/registration-whatsapp.mjs';

Deno.serve((request) => sendWhatsApp(request, (key) => Deno.env.get(key)));
