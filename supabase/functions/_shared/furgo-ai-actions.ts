export const registry = {
  pet_profile_edit: { label: "Edit Pet Profile", page: "pet-profile-edit" },
  special_care_notes: { label: "Review Special Care Notes", page: "pet-profile" },
  health_records: { label: "Open Health Records", page: "pet-vaccination" },
  daily_care: { label: "Open Daily Care", page: "pet-data" },
  medicine_reminders: { label: "Open Medicine and Reminders", page: "pet-reminder" },
  local_finder_pet_clinic: { label: "Find a Pet Clinic", page: "local-finder" },
  grooming: { label: "Open Grooming Bookings", page: "grooming" },
  hotel: { label: "Open Pet Hotel", page: "hotel" },
  daycare: { label: "Open Daycare", page: "daycare" },
  help: { label: "Open Help Centre", page: "help-center" },
  support: { label: "Contact Furgo Support", page: "feedback" },
} as const;
export type ActionId = keyof typeof registry;
export type SmartAction = { id: ActionId; label: string; href: string; requiresPet: boolean };
export function smartActions(message: string, petId: string | null): SmartAction[] {
  const s = message.toLowerCase(), ids: ActionId[] = [];
  const add=(id:ActionId)=>{ if (!ids.includes(id)) ids.push(id); };
  if (/edit|change|update|修改|更改|kemas kini|ubah/.test(s) && /profile|name|breed|weight|资料|名字|品种|体重|profil|nama|berat/.test(s)) add("pet_profile_edit");
  if (/special care|care notes|备注|特别护理|nota penjagaan|penjagaan khas/.test(s)) add("special_care_notes");
  if (/health record|vaccin|health history|健康记录|疫苗|rekod kesihatan|vaksin/.test(s)) add("health_records");
  if (/daily care|food log|water log|weight record|日常护理|饮食记录|每日照护|penjagaan harian|rekod makanan/.test(s)) add("daily_care");
  if (/medicine|medication|reminder|药物|提醒|ubat|peringatan/.test(s)) add("medicine_reminders");
  if (/clinic|veterinar|vet|急诊|诊所|兽医|klinik/.test(s)) add("local_finder_pet_clinic");
  if (/groom|美容|dandanan/.test(s)) add("grooming");
  if (/hotel|boarding|寄养|旅馆/.test(s)) add("hotel");
  if (/daycare|日托|幼托/.test(s)) add("daycare");
  if (/help|how do i|support|帮助|客服|bantuan|sokongan/.test(s)) add("help");
  if (/contact (furgo|support)|联系.*客服|hubungi.*sokongan/.test(s)) add("support");
  const actions:SmartAction[]=[];
  for(const id of ids){
    const item=registry[id], requiresPet=!(["local_finder_pet_clinic","help","support"] as ActionId[]).includes(id);
    if (requiresPet && !petId) continue;
    const query=petId ? `?id=${encodeURIComponent(petId)}` : "";
    const route=id==="grooming"||id==="hotel"||id==="daycare" ? `${item.page}${petId?`?pet=${encodeURIComponent(petId)}`:""}` : `${item.page}${query}`;
    actions.push({id,label:item.label,href:`#${route}`,requiresPet});
  }
  return actions;
}
export const actionIds = Object.keys(registry) as ActionId[];

// Resolve only registry IDs, rebuilding the route instead of trusting supplied URLs.
export function resolveSmartAction(id: string, petId: string | null): SmartAction | null {
 if (!Object.hasOwn(registry,id)) return null;
 const key=id as ActionId, item=registry[key];
 const requiresPet=!( ["local_finder_pet_clinic","help","support"] as ActionId[]).includes(key);
 if(requiresPet&&!petId)return null;
 const query=petId?`?id=${encodeURIComponent(petId)}`:"";
 const route=["grooming","hotel","daycare"].includes(key)?`${item.page}${petId?`?pet=${encodeURIComponent(petId)}`:""}`:
  key==="local_finder_pet_clinic"?"local-finder-list?category=clinic":`${item.page}${query}`;
 return {id:key,label:item.label,href:`#${route}`,requiresPet};
}
