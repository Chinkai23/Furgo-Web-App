import { dispatchUsageAlerts } from '../_shared/registration-email.mjs';

Deno.serve((request) => dispatchUsageAlerts(request, (key) => Deno.env.get(key)));
