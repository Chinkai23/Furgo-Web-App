// Validated Furgo feature boundary. Marketplace intentionally has no live provider.
export const featureProviders=Object.freeze({localFinder:'approved_furgo_records',services:'existing_furgo_routes',marketplace:'deferred'});
export const registry={
 pet_profile_edit:{label:'Click Here to Edit',page:'pet-profile-edit',edit:true,section:''},
 special_care_notes:{label:'Click Here to Edit',page:'pet-profile-edit',edit:true,section:'remarks'},
 health_records:{label:'Click Here to Edit',page:'pet-vaccination',edit:true,section:''},
 daily_care:{label:'Click Here to Edit',page:'pet-record',edit:true,section:'intake'},
 medicine_reminders:{label:'Click Here to Edit',page:'pet-record',edit:true,section:'medicine'},
 pet_reminders:{label:'Click Here to Edit',page:'pet-reminder',edit:true,section:''},
 pet_preferences:{label:'Review saved personality',page:'pet-assistant',edit:false,section:''},
 local_finder_pet_clinic:{label:'Find a Pet Clinic',page:'local-finder-list',edit:false,section:''},
 local_finder_cafe:{label:'Find pet-friendly cafes',page:'local-finder-list',edit:false,section:''},
 local_finder_park:{label:'Find pet-friendly places',page:'local-finder-list',edit:false,section:''},
 local_finder_place:{label:'Open verified listing',page:'local-finder-place',edit:false,section:''},
 grooming:{label:'Open Grooming Bookings',page:'grooming',edit:false,section:''},
 hotel:{label:'Open Pet Hotel',page:'hotel',edit:false,section:''},
 daycare:{label:'Open Daycare',page:'daycare',edit:false,section:''},
 help:{label:'Open Help Centre',page:'help-center',edit:false,section:''},
 support:{label:'Contact Furgo Support',page:'feedback',edit:false,section:''},
}as const;
export type ActionId=keyof typeof registry;
export type SmartAction={id:ActionId;label:string;href:string;requiresPet:boolean;edit?:boolean;targetId?:string;category?:string};
const publicIds:ActionId[]=['local_finder_pet_clinic','local_finder_cafe','local_finder_park','local_finder_place','help','support','grooming','hotel','daycare'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function resolveSmartAction(id:string,petId:string|null,targetId?:unknown,category?:unknown):SmartAction|null{
 if(!Object.hasOwn(registry,id))return null;const key=id as ActionId,item=registry[key],requiresPet=!publicIds.includes(key);
 if((requiresPet&&!petId)||(petId&&!uuid.test(petId)))return null;
 let href='#'+item.page;
 if(key==='local_finder_place'){
  if(typeof targetId!=='string'||!uuid.test(targetId)||typeof category!=='string'||!['clinic','cafe','park','event'].includes(category))return null;
  href+=`?category=${category}&id=${encodeURIComponent(targetId)}`;
 }else if(key.startsWith('local_finder_'))href+='?category='+({local_finder_pet_clinic:'clinic',local_finder_cafe:'cafe',local_finder_park:'park'}as Record<string,string>)[key];
 else if(key==='pet_preferences')href+=`?pet=${encodeURIComponent(petId!)}&preferences=1`;
 else if(['grooming','hotel','daycare'].includes(key))href+=petId?`?pet=${encodeURIComponent(petId)}`:'';
 else if(requiresPet)href+=`?id=${encodeURIComponent(petId!)}${item.section?'&section='+item.section:''}`;
 return{id:key,label:item.label,href,requiresPet,edit:item.edit,...(key==='local_finder_place'?{targetId:targetId as string,category:category as string}:{})};
}
export function smartActions(message:string,petId:string|null):SmartAction[]{
 const s=message.toLowerCase(),ids:ActionId[]=[];const add=(id:ActionId)=>{if(!ids.includes(id))ids.push(id);};
 if(/edit|change|update|修改|更改|kemas kini|ubah/.test(s)&&/profile|name|breed|weight|资料|名字|品种|体重|profil|nama|berat/.test(s))add('pet_profile_edit');
 if(/special care|care note|备注|特别护理|nota penjagaan|penjagaan khas/.test(s))add('special_care_notes');
 if(/health record|vaccin|健康记录|疫苗|rekod kesihatan|vaksin/.test(s))add('health_records');
 if(/daily care|food log|water log|weight record|intake|日常护理|饮食记录|penjagaan harian|rekod makanan/.test(s))add('daily_care');
 if(/medicine|medication|supplement|药|ubat|suplemen/.test(s))add('medicine_reminders');
 if(/reminder|提醒|peringatan/.test(s))add('pet_reminders');
 if(/clinic|veterinar|vet|急诊|诊所|兽医|klinik/.test(s))add('local_finder_pet_clinic');
 if(/cafe|café|coffee|kafe|咖啡/.test(s))add('local_finder_cafe');
 if(/pet.friendly|park|mall|mesra haiwan|宠物友好|公园/.test(s))add('local_finder_park');
 if(/groom|美容|dandanan/.test(s))add('grooming');
 if(/hotel|boarding|寄养|旅馆/.test(s))add('hotel');
 if(/daycare|日托|幼托/.test(s))add('daycare');
 if(/help|how do i|support|帮助|客服|bantuan|sokongan/.test(s))add('help');
 if(/contact (furgo|support)|联系.*客服|hubungi.*sokongan/.test(s))add('support');
 return ids.map(id=>resolveSmartAction(id,petId)).filter((x):x is SmartAction=>x!==null);
}
export const actionIds=Object.keys(registry)as ActionId[];
