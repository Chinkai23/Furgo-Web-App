import { sendAuthEmail } from '../_shared/registration-email.mjs';

Deno.serve((request) => sendAuthEmail(request, (key) => Deno.env.get(key)));
