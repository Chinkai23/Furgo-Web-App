// Server-only WP06B.1 foundation. No provider dispatch or settlement integration.
import { MODELS, boundedPrompt, inputBound, type ModelMode, type Usage } from './furgo-ai-provider.ts';
import { MAX_ATTACHMENTS, MAX_OUTPUT_EDGE } from './furgo-ai-image-processing.ts';

export function imageCapability(model: string) {
  const known = Object.values(MODELS).some(m => m.model === model);
  return Object.freeze({ model, imageInput: known ? 'verified' : 'unverified',
    accounting: 'unverified', eligible: false, detail: null, maxProviderDimension: null,
    reason: known ? 'exact_model_token_rules_unverified' : 'model_unverified' } as const);
}
// A trusted server resolver must read processed metadata through the existing exact-request
// provider authorization contract. This module never accepts a client metadata/estimate object.
export type ProcessedMetadata = { width: number; height: number; contentType: string };
export type MetadataResolver = (id: string) => Promise<ProcessedMetadata>;
export function validateProcessedMetadata(value: ProcessedMetadata): void {
  if (!value || value.contentType !== 'image/jpeg' ||
      ![value.width, value.height].every(n => Number.isSafeInteger(n) && n > 0 && n <= MAX_OUTPUT_EDGE))
    throw new Error('invalid_processed_metadata');
}
export function combinedInputBound(textTokens: number, imageTokens: readonly number[]): number {
  if (![textTokens, ...imageTokens].every(n => Number.isSafeInteger(n) && n >= 0))
    throw new Error('invalid_token_estimate');
  if (imageTokens.length > MAX_ATTACHMENTS) throw new Error('too_many_images');
  let total = textTokens;
  for (const tokens of imageTokens) {
    if (tokens > Number.MAX_SAFE_INTEGER - total) throw new Error('token_overflow');
    total += tokens;
  }
  if (total > 4000) throw new Error('input_budget_exceeded');
  return total;
}
export async function estimateImageTokens(model: string, ids: readonly string[], resolve: MetadataResolver) {
  if (!Array.isArray(ids) || ids.length > MAX_ATTACHMENTS) throw new Error('too_many_images');
  if (ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length)
    throw new Error('invalid_image_ids');
  for (const id of ids) validateProcessedMetadata(await resolve(id));
  // Deliberately no family fallback, client estimate, or synthetic low estimate.
  if (ids.length) throw new Error(imageCapability(model).reason);
  return { individual: [] as number[], combined: 0 };
}
export async function prepareAccountedInput(mode: ModelMode, system: string, message: string,
  context: unknown, history: string[], ids: readonly string[], resolve: MetadataResolver) {
  if (!Object.hasOwn(MODELS, mode)) throw new Error('model_unverified');
  const images = await estimateImageTokens(MODELS[mode].model, ids, resolve);
  const prompt = boundedPrompt(system, message, context, history);
  return { prompt, images, input: combinedInputBound(inputBound(prompt), images.individual) };
}
// Aggregate provider input already includes every modality. Image estimates are reservation
// bounds only; never add them to actual usage. This utility does not settle any request.
export function aggregateUsage(usage: Usage): Usage {
  if (!usage || ![usage.input, usage.cached, usage.output].every(n => Number.isSafeInteger(n) && n >= 0)
      || usage.cached > usage.input) throw new Error('invalid_usage');
  return { input: usage.input, cached: usage.cached, output: usage.output };
}
