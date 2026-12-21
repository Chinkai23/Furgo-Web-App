// Trusted worker only: a Storage delete must occur after acquiring the settlement-bound claim.
export type CleanupClaim = { token: string; generation: number; path: string };
export async function cleanupImage(
  id: string, path: string,
  claim: (path: string, id: string) => Promise<CleanupClaim>,
  remove: (path: string) => Promise<void>,
  acknowledge: (path: string, id: string, token: string, generation: number) => Promise<void>,
): Promise<void> {
  const grant=await claim(path,id);
  if (grant.path!==path || !grant.token || !Number.isSafeInteger(grant.generation) || grant.generation<1) throw new Error('cleanup_claim_invalid');
  await remove(path);
  await acknowledge(path,id,grant.token,grant.generation);
}
