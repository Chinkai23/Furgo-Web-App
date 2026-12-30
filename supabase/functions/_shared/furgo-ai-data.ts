// WP11 bounded planning. No model-generated SQL,URLs or persistent memory writes.
export type OwnedPet={id:string;name:string;species?:string};
export type DataPlan={topics:string[];from:string;to:string;compare_from:string|null;compare_to:string|null;daily_kinds:string[];label:string;needs_range:boolean};
export function validZone(value:unknown):string {
 const zone=value===undefined?'Asia/Kuala_Lumpur':value;
 if(typeof zone!=='string'||zone.length>64)throw Error('invalid_timezone');
 try{return new Intl.DateTimeFormat('en',{timeZone:zone}).resolvedOptions().timeZone;}catch{throw Error('invalid_timezone');}
}
export function localDay(at:string,zone:string):string {
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:validZone(zone),year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(at)).map(x=>[x.type,x.value]));return `${parts.year}-${parts.month}-${parts.day}`;
}
const dayDate=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('invalid_date');const d=new Date(s+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error('invalid_date');return d;};
const shift=(s:string,n:number)=>{const d=dayDate(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function planPetData(message:string,at:string,zone:string):DataPlan {
 const today=localDay(at,zone),s=message.toLocaleLowerCase(),topics=['profile'],kinds:string[]=[];
 const add=(t:string)=>{if(!topics.includes(t))topics.push(t);};
 if(/food|feed|eat|ate|meal|makan|pemakanan|食|吃|喂/.test(s))kinds.push('food');
 if(/water|drink|drank|minum|水|喝/.test(s))kinds.push('water');
 if(/weight|weigh|berat|体重|重量/.test(s))kinds.push('weight');
 if(/activit|exercise|walk|run|step|aktif|senaman|运动|活动|散步/.test(s))kinds.push('activity');
 if(/medicine|medication|supplement|dosage|ubat|suplemen|药|補充|补充/.test(s)){add('medicine');kinds.push('medicine');}
 if(/daily care|care log|pet data|penjagaan harian|日常|照护|护理记录/.test(s)){for(const k of ['food','water','weight','activity'])if(!kinds.includes(k))kinds.push(k);}
 if(kinds.length)add('daily');
 if(/care note|special care|behavio|habit|sensitiv|routine|penjagaan khas|nota|备注|習慣|习惯|特别护理/.test(s))add('care_notes');
 if(/health|vaccin|checkup|dental|deworm|blood test|heartworm|flea|tick|veterinar|kesihatan|vaksin|健康|疫苗|驱虫|牙齿/.test(s))add('health');
 if(/remind|due|peringatan|提醒|到期/.test(s))add('reminders');
 if(/booking|appoint|hotel|groom|daycare|boarding|tempahan|預約|预约|寄养|美容|日托/.test(s))add('bookings');
 let from=shift(today,-6),to=today,cf:string|null=null,ct:string|null=null,label='last 7 calendar days';
 const compare=/compar|versus|\bvs\b|berbanding|banding|相比|对比|比較|比较/.test(s);
 const iso=[...s.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(x=>x[0]);
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const human=[...s.matchAll(/\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})\b/g)];
 for(const m of human)iso.push(`${m[3]}-${String(months.indexOf(m[2])+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`);
 for(const m of s.matchAll(/(\d{4})年(\d{1,2})月(\d{1,2})[日号]/g))iso.push(`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`);
 iso.forEach(dayDate);
 const hasToday=/\btoday\b|hari ini|今天|今日/.test(s),hasYesterday=/yesterday|semalam|昨天|昨日/.test(s);
 if(iso.length>2)throw Error('date_range_requires_clarification');
 if(iso.length){from=to=iso[0];label='specified date';if(iso.length===1&&/since|sejak|以来|以來/.test(s)){to=today;label='since specified date';}if(iso[1]){if(compare){cf=ct=iso[1];}else{to=iso[1];label='specified dates';}}}
 else if(/tomorrow|esok|明天/.test(s)){from=to=shift(today,1);label='tomorrow';}
 else if(hasToday){from=to=today;label='today';if(compare&&hasYesterday)cf=ct=shift(today,-1);}
 else if(hasYesterday){from=to=shift(today,-1);label='yesterday';}
 else if(/this week|last week|minggu ini|minggu lepas|本周|这周|上周/.test(s)){
  const monday=shift(today,-((dayDate(today).getUTCDay()+6)%7));from=monday;to=today;label='this calendar week';
  if(/last week|minggu lepas|上周/.test(s)&&!/this week|minggu ini|本周|这周/.test(s)){from=shift(monday,-7);to=shift(monday,-1);label='last calendar week';}
  else if(compare){cf=shift(monday,-7);ct=shift(monday,-1);}
 }else if(/this month|last month|bulan ini|bulan lepas|本月|上月/.test(s)){
  const first=today.slice(0,8)+'01';from=first;to=today;label='this calendar month';
  if(/last month|bulan lepas|上月/.test(s)&&!/this month|bulan ini|本月/.test(s)){to=shift(first,-1);from=to.slice(0,8)+'01';label='last calendar month';}
  else if(compare){ct=shift(first,-1);cf=ct.slice(0,8)+'01';}
 }else{
  const recent=s.match(/(?:last|past|recent|最近|过去|前|lepas)\s*(\d{1,3})\s*(?:days?|天|hari)/);
  if(recent){const n=Number(recent[1]);if(n<1||n>366)throw Error('invalid_date_range');from=shift(today,1-n);label=`last ${n} calendar days`;}
  else if(/histor|previous|sejarah|历史|過往|过往/.test(s)){from=shift(today,-29);label='recent 30 calendar days';}
 }
 if(!iso.length&&!/today|yesterday|tomorrow|week|month|days?|hari|semalam|esok|minggu|bulan|今天|昨天|明天|周|月|天/.test(s)){if(/next|upcoming|akan datang|下次|即将/.test(s)&&(topics.includes('health')||topics.includes('bookings')||topics.includes('reminders'))){from=today;to=shift(today,365);label='next366days';}else if(topics.includes('bookings')){from=today;to=shift(today,29);label='next30days';}else if(topics.includes('reminders')){from=today;to=shift(today,6);label='next7days';}}
 const days=(Date.parse(to)-Date.parse(from))/86400000+1;if(days<1||days>366)throw Error('invalid_date_range');
 if(compare&&!cf){ct=shift(from,-1);cf=shift(ct,1-days);}
 const needs_range=/all.?time|ever recorded|entire history|semua sejarah|全部历史|所有记录/.test(s)&&!iso.length;
 return{topics,from,to,compare_from:cf,compare_to:ct,daily_kinds:kinds,label,needs_range};
}
function mentioned(message:string,name:string):boolean {
 const n=name.normalize('NFKC').trim().toLocaleLowerCase(),s=message.normalize('NFKC').toLocaleLowerCase();if(!n)return false;
 if(/[一-鿿]/.test(n))return s.includes(n);const escaped=n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`,'u').test(s);
}
export function resolveNutritionPet(message:string,pets:OwnedPet[],requested:string|null,previous:string|null){
 const named=pets.filter(p=>mentioned(message,p.name)),supplied=requested||previous;
 if(named.length===1)return{petId:named[0].id,clarify:false,reason:'explicit_owned_name'};
 if(named.length>1){if(supplied&&new Set(named.map(p=>p.name.normalize('NFKC').trim().toLowerCase())).size===1&&named.some(p=>p.id===supplied))return{petId:supplied,clarify:false,reason:'selected_duplicate_name'};return{petId:null,clarify:true,reason:'multiple_named_pets'};}
 if(/\b[\p{Lu}][\p{L}'-]{1,60}[’']s\s+(?:food|diet|weight|health|record)/u.test(message))return{petId:null,clarify:true,reason:'unrecognized_pet_reference'};
 const expectedSpecies=/\bmy dog\b|anjing saya|我的狗|我家狗/i.test(message)?'dog':/\bmy cat\b|kucing saya|我的猫|我家猫/i.test(message)?'cat':null;
 const followup=/^(?:and\b|also\b|what about\b|how about\b|then\b|那么|那|还有|另外|bagaimana pula|dan\b)/i.test(message)&&/protein|food|water|diet|meal|weight|fibre|fiber|吃|食|水|makan|berat/i.test(message)&&!/in general|secara umum|一般|所有/i.test(message);
 const factual=/today|yesterday|record|log|今天|昨天|记录|semalam/i.test(message)&&/how (much|many)|ate|eaten|drank|多少|berapa/i.test(message);
 const specific=followup||factual||/\b(my|our|this|selected|current)\s+(pet|dog|cat)|\b(he|she|his|her|him|it|its|them|their)\b|我的|我家|这只|牠|它|她|他|haiwan saya|anjing saya|kucing saya|untuknya/i.test(message);
 if(!specific)return{petId:null,clarify:false,reason:'general'};
 const candidates=expectedSpecies?pets.filter(p=>(p.species||'').toLowerCase()===expectedSpecies):pets;
 if(supplied&&candidates.some(p=>p.id===supplied))return{petId:supplied,clarify:false,reason:'owned_followup_context'};
 if(requested&&!pets.some(p=>p.id===requested))return{petId:null,clarify:true,reason:'requested_pet_not_owned'};
 if(candidates.length===1)return{petId:candidates[0].id,clarify:false,reason:'only_unambiguous_owned_pet'};
 return{petId:null,clarify:true,reason:'ambiguous_owned_reference'};
}
export function featureIntent(message:string){
 const s=message.toLowerCase();const category=/clinic|vet|klinik|诊所|兽医/.test(s)?'clinic':/cafe|café|coffee|kafe|咖啡/.test(s)?'cafe':/pet.friendly|park|mall|mesra haiwan|宠物友好|公园/.test(s)?'park':null;
 const match=message.match(/(?:\bin\b|\bnear\b|\baround\b|\bdi\b|\bsekitar\b)\s+([\p{L}\p{N} .'-]{2,80})/iu);
 const area=match&&!/^(me|my location|here|saya|sini)\b/i.test(match[1])?match[1].trim().replace(/[?.!]+$/,''):null;
 return{category,area};
}
export function preferenceIntent(message:string){return /^(?:please\s+)?(?:(?:remember(?: that)?|save (?:my|this|these) preferences|update my (?:pet )?(?:personality|preferences)|forget saved preferences|reset (?:my )?personality)\b|记住|記住|保存偏好|更新偏好|忘记偏好|(?:ingat(?:kan)?|simpan pilihan)\b)/iu.test(message.trim());}
const numeric=(v:unknown,max=100000):number|null=>{if(v===null||v===undefined||v===''||typeof v==='boolean'||!/^\d+(?:\.\d+)?$/.test(String(v)))return null;const n=Number(v);return Number.isFinite(n)&&n<=max?n:null;};
export function summarizeData(context:any){
 if(!context||!Array.isArray(context.periods))return context;
 const result={...context,periods:context.periods.map((period:any)=>{
  const records={...period.records},raw=records.daily_raw;if(!Array.isArray(raw))return period;
  const from=period.from,to=period.to,expected=(+dayDate(to)- +dayDate(from))/86400000+1,kinds=records.daily_kinds||[];
  const days=raw.filter((d:any)=>typeof d?.date==='string'&&d.date>=from&&d.date<=to);
  const summaries:any={};
  for(const kind of ['food','water','medicine'])if(kinds.includes(kind)){
   const values=days.map((d:any)=>{const counter=numeric(d[kind+'Count'],10000),entries=numeric(d[kind+'Entries'],10000);const validCounter=counter!==null&&Number.isInteger(counter)?counter:null;return{date:d.date,value:validCounter===null?entries:entries===null?validCounter:Math.max(validCounter,entries),inconsistent:validCounter!==null&&entries!==null&&validCounter!==entries,...(Array.isArray(d[kind+'Times'])?{times:d[kind+'Times']}:{}),...(kind==='medicine'&&Array.isArray(d.medicineIntakes)?{intakes:d.medicineIntakes}:{})};});
   const known=values.filter((v:any)=>v.value!==null);summaries[kind]={logged_intakes:known.length?known.reduce((s:number,x:any)=>s+x.value,0):null,unit:'logged intakes',quantity_grams_or_ml:null,quantity_status:'not recorded by current intake tracker',days_with_records:known.length,days_without_recorded_value:expected-known.length,inconsistent_counter_days:values.filter((x:any)=>x.inconsistent).length,daily:values.filter((x:any)=>x.value!==null).slice(-31),detail_truncated:known.length>31};
  }
  if(kinds.includes('weight')){
   const points:any[]=[];
   for(const d of raw){const history=Array.isArray(d.weightHistory)?d.weightHistory:[];let any=false;
    for(const e of history){const n=numeric(e?.value??e?.weightKg??e?.weight,1000);if(n===null||n<=0)continue;let date=d.date;const stamp=e.changedAt;
     if(typeof stamp==='string'&&/(?:Z|[+-]\d{2}:?\d{2})$/i.test(stamp)&&Number.isFinite(Date.parse(stamp)))date=localDay(stamp,context.timezone);
     if(date>=from&&date<=to){points.push({date,value_kg:n,at:stamp||date});any=true;}
    }
    const n=numeric(d.weightKg,1000);if(!history.length&&n!==null&&n>0&&d.date>=from&&d.date<=to)points.push({date:d.date,value_kg:n,at:d.date});
   }
   points.sort((a,b)=>String(a.at).localeCompare(String(b.at)));const latest=new Map<string,any>();points.forEach(x=>latest.set(x.date,x));const values=[...latest.values()].sort((a,b)=>a.date.localeCompare(b.date));summaries.weight={recorded_days:values.length,first_kg:values[0]?.value_kg??null,latest_kg:values.at(-1)?.value_kg??null,change_kg:values.length>1?Number((values.at(-1).value_kg-values[0].value_kg).toFixed(4)):null,daily:values.slice(-31),detail_truncated:values.length>31};
  }
  if(kinds.includes('activity')){
   const seen=new Set<string>();let seconds=0,sessions=0;const distanceDays=new Map<string,number>(),sessionDistances=new Map<string,number>();
   for(const d of days){const n=numeric(d.exerciseKm,10000);if(n!==null)distanceDays.set(d.date,n);}
   for(const d of raw)for(const e of Array.isArray(d.exerciseSessions)?d.exerciseSessions:[]){const duration=numeric(e?.durationSeconds,86400);if(duration===null)continue;let date=d.date;
    if(typeof e.startedAt==='string'&&/(?:Z|[+-]\d{2}:?\d{2})$/i.test(e.startedAt)&&Number.isFinite(Date.parse(e.startedAt)))date=localDay(new Date(Date.parse(e.startedAt)+duration*1000).toISOString(),context.timezone);
    if(date<from||date>to)continue;const key=String(e.id||JSON.stringify([e.startedAt,duration,e.distanceKm]));if(seen.has(key))continue;seen.add(key);seconds+=duration;sessions++;const km=numeric(e.distanceKm,10000);if(km!==null)sessionDistances.set(date,(sessionDistances.get(date)||0)+km);
   }
   for(const [day,value]of sessionDistances)if(!distanceDays.has(day))distanceDays.set(day,value);
   summaries.activity={distance_km:distanceDays.size?Number([...distanceDays.values()].reduce((a,b)=>a+b,0).toFixed(4)):null,duration_minutes:sessions?Number((seconds/60).toFixed(2)):null,recorded_sessions:sessions,days_with_distance:distanceDays.size,days_without_distance:expected-distanceDays.size,source_note:'Stored daily distance includes sessions;never added to session distances twice. Routes/GPS points are excluded.'};
  }
  delete records.daily_raw;records.daily_summary={...summaries,period_calendar_days:expected,complete:!records.daily_too_large,source:records.daily_source};delete records.daily_source;return{...period,records};
 })};return result;
}
export function compactPersonalization(saved:any,message:string){
 if(!saved||!Number.isSafeInteger(saved.revision)||!saved.preferences)return null;const d=saved.preferences,s=message.toLowerCase();
 const keys=['traits','owner_title','tone','custom_preferences'];
 if(/like|dislike|favo(u)?rite|food|feed|toy|play|喜欢|不喜欢|最爱|suka|makan/i.test(s))keys.push('likes','dislikes');
 if(/activit|exercise|walk|play|who are you|tell me about|personality|活动|运动|性格|你是谁|senaman|personaliti/i.test(s))keys.push('favourite_activities');
 const preferences=Object.fromEntries(keys.filter(k=>typeof d[k]==='string'?d[k].trim():Array.isArray(d[k])&&d[k].length).map(k=>[k,d[k]]));return{revision:saved.revision,preferences};
}
// Bound record details after computing full-period totals. Counts remain exact;
// incomplete detail is explicit rather than pretending the clipped list is complete.
export function boundRecordDetails(input:any){
 const walk=(v:any,key=''):any=>{
  if(typeof v==='string')return v.length>600?v.slice(0,600):v;
  if(Array.isArray(v))return(key==='daily'?v.slice(-10):v.slice(0,10)).map(x=>walk(x));
  if(v&&typeof v==='object'){const out:any={};let limited=false;for(const[k,x]of Object.entries(v)){if((typeof x==='string'&&x.length>600)||(Array.isArray(x)&&x.length>10))limited=true;out[k]=walk(x,k);}if(limited)out._details_limited=true;return out;}
  return v;
 };return walk(input);
}
