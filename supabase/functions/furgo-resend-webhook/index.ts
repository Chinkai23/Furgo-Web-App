import { resendDeliveryWebhook } from '../_shared/registration-email.mjs';

Deno.serve((request) => resendDeliveryWebhook(request, (key) => Deno.env.get(key)));
