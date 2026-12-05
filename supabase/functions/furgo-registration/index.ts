import { registrationRequest } from '../_shared/registration-request.mjs';

Deno.serve((request) => registrationRequest(request, (key) => Deno.env.get(key)));
