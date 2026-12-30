// Server-only WP01 foundation. Supply separate user-scoped and privileged clients.
// No provider calls, wallet mutations, or message persistence occur here.
export const AI_SERVICES = ["pet_assistant", "nutritionist"] as const;
export const AI_MODES = ["instant", "think"] as const;
export type AiService = typeof AI_SERVICES[number];
export type AiMode = typeof AI_MODES[number];
export type RequestState = "created" | "processing" | "completed" | "failed" | "recovery_pending";

type RpcResult = { data: unknown; error: unknown };
type RpcClient = { rpc(name: string, args: Record<string, unknown>): PromiseLike<RpcResult> };
export type UserClient = RpcClient & {
  auth: { getUser(): PromiseLike<{ data: { user: { id: string } | null }; error: unknown }> };
};
export type RequestEnvelope = {
  service: AiService;
  mode: AiMode;
  clientRequestId: string;
  message: string;
  parentId?: string; petId?: string; timeZone?: string;
};
export type RequestReceipt = {
  id: string;
  state: RequestState;
  created: boolean;
  conversation_id: string;
  selected_pet_id: string | null;
  config_version: number;
  pricing_version: number | null;
  configuration: unknown;
  created_at?: string;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const states: readonly string[] = ["created", "processing", "completed", "failed", "recovery_pending"];

export function validateEnvelope(value: unknown): RequestEnvelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_request");
  const v = value as Record<string, unknown>;
  if (!AI_SERVICES.includes(v.service as AiService) || !AI_MODES.includes(v.mode as AiMode)
    || typeof v.clientRequestId !== "string" || !uuid.test(v.clientRequestId)
    || typeof v.message !== "string" || !v.message.trim() || Array.from(v.message).length > 1200
    || (v.petId !== undefined && (typeof v.petId !== "string" || !uuid.test(v.petId)))
    || (v.service === "pet_assistant" && !v.petId)
    || (v.timeZone !== undefined && (typeof v.timeZone !== 'string' || v.timeZone.length > 64))
    || (v.parentId !== undefined && (typeof v.parentId !== "string" || !uuid.test(v.parentId)))) {
    throw new Error("invalid_request");
  }
  return {
    service: v.service as AiService, mode: v.mode as AiMode,
    clientRequestId: v.clientRequestId.toLowerCase(), message: v.message,
    ...(v.petId ? { petId: (v.petId as string).toLowerCase() } : {}),
    ...(v.timeZone ? { timeZone: v.timeZone as string } : {}),
    ...(v.parentId ? { parentId: (v.parentId as string).toLowerCase() } : {}),
  };
}

export async function requestFingerprint(input: RequestEnvelope): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([
    input.service, input.mode, input.parentId ?? null, input.petId ?? null, input.message,
    ...(input.timeZone === undefined ? [] : [input.timeZone]),
  ]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

// Keep the receipt, especially configuration, on the server.
export async function beginAiRequest(
  value: unknown, userClient: UserClient, serverClient: RpcClient,
): Promise<RequestReceipt> {
  const input = validateEnvelope(value);
  const identity = await userClient.auth.getUser();
  if (identity.error || !identity.data?.user?.id) throw new Error("unauthorized");
  const access = await userClient.rpc("furgo_ai_access", { p_service: input.service });
  if (access.error || access.data !== true) throw new Error("access_denied");
  const consent = await userClient.rpc("furgo_ai_consent_status", { p_service: input.service });
  if (consent.error || !consent.data || typeof consent.data !== "object" ||
    (consent.data as { valid?: boolean }).valid !== true) throw new Error("consent_required");
  const result = await serverClient.rpc("furgo_ai_begin_context_request", {
    p_user: identity.data.user.id, p_service: input.service, p_pet: input.petId ?? null,
    p_client_request_id: input.clientRequestId, p_mode: input.mode,
    p_fingerprint: await requestFingerprint(input), p_parent: input.parentId ?? null,
  });
  if (result.error || !result.data || typeof result.data !== "object") throw new Error("request_rejected");
  const receipt = result.data as RequestReceipt;
  if (typeof receipt.id !== "string" || !uuid.test(receipt.id)
    || typeof receipt.conversation_id !== "string" || !uuid.test(receipt.conversation_id)
    || (receipt.selected_pet_id !== null && (typeof receipt.selected_pet_id !== "string" || !uuid.test(receipt.selected_pet_id)))
    || !states.includes(receipt.state) || typeof receipt.created !== "boolean"
    || !Number.isSafeInteger(receipt.config_version)) throw new Error("invalid_receipt");
  return receipt;
}
