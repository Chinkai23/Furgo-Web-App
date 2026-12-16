export type NutritionProfile = { species: unknown; weightKg: unknown; birthDate: unknown; birthDateType: unknown; neutered: unknown };
export type NutritionEstimate = { ok: true; species: "dog" | "cat"; weightKg: number; rerKcal: number; merKcal: number; factor: number } |
  { ok: false; reason: "unsupported_species" | "invalid_weight" | "missing_age" | "not_adult" | "missing_neuter_status" };

// Healthy adult dog/cat estimates only. Medical conditions and growth use separate veterinary plans.
export function calculateNutritionEstimate(profile: NutritionProfile, today = new Date().toISOString().slice(0, 10)): NutritionEstimate {
  const species = String(profile.species ?? "").trim().toLowerCase();
  if (species !== "dog" && species !== "cat") return { ok: false, reason: "unsupported_species" };
  const weight = typeof profile.weightKg === "number" ? profile.weightKg : Number(profile.weightKg);
  if (!Number.isFinite(weight) || weight < 0.1 || weight > 100) return { ok: false, reason: "invalid_weight" };
  if (profile.birthDateType !== "birthday" || typeof profile.birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate)) return { ok: false, reason: "missing_age" };
  const parsedBirthDate = new Date(profile.birthDate + "T00:00:00Z");
  if (!Number.isFinite(parsedBirthDate.valueOf()) || parsedBirthDate.toISOString().slice(0, 10) !== profile.birthDate) return { ok: false, reason: "missing_age" };
  const adultDate = parsedBirthDate; adultDate.setUTCFullYear(adultDate.getUTCFullYear() + (species === "dog" ? 2 : 1));
  if (adultDate.toISOString().slice(0, 10) > today) return { ok: false, reason: "not_adult" };
  if (typeof profile.neutered !== "boolean") return { ok: false, reason: "missing_neuter_status" };
  const rer = 70 * Math.pow(weight, 0.75);
  const factor = species === "dog" ? (profile.neutered ? 1.6 : 1.8) : (profile.neutered ? 1.2 : 1.4);
  return { ok: true, species, weightKg: weight, rerKcal: Math.round(rer), merKcal: Math.round(rer * factor), factor };
}

export function isNutritionEstimateRequest(message: string): boolean {
  return /\b(calorie|calories|kcal|energy requirement|daily energy|how much should .* eat)\b/i.test(message)
    || /每日(?:热量|卡路里)|需要多少(?:热量|卡路里)|卡路里/i.test(message)
    || /kalori|keperluan tenaga|berapa banyak.*makan/i.test(message);
}

export function nutritionRequestNeedsPet(message: string): boolean {
  return isNutritionEstimateRequest(message)
    || /\b(my|our|this|current|selected)\s+(?:pet|dog|cat)\b/i.test(message)
    || /(?:我的|我家|这只|目前这只)(?:宠物|狗|猫)/.test(message)
    || /\b(?:pet|dog|cat)'s\s+(?:diet|food|weight|health|medicine|medication|record)\b/i.test(message)
    || /(?:haiwan|anjing|kucing) saya/i.test(message);
}
