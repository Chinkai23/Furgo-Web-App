// Deterministic proposals only. No LLM inference and no persistence here.
export const personalityTraits=['Playful','Calm','Curious','Affectionate','Shy','Energetic','Gentle','Independent'];
export function proposePreferenceChange(current,command){
 const document=JSON.parse(JSON.stringify(current)),recognizedFields=[];
 if(!/^(?:please\s+)?(?:(?:remember|save|update)\b|记住|記住|保存偏好|更新偏好|(?:ingat(?:kan)?|simpan pilihan)\b)/iu.test(String(command||'').trim()))return{document,recognizedFields};
 const text=String(command||'').trim().replace(/^(?:please\s+)?(?:remember(?: that)?|save my preferences|update my preferences|记住|記住|保存偏好|更新偏好|ingat(?:kan)?|simpan pilihan)\s*[:：]?\s*/iu,'');
 const list=value=>value.split(/\s*,\s*|\s+and\s+|、|，|\s+dan\s+/iu).map(x=>x.trim().replace(/[.!。！]+$/u,'')).filter(Boolean);
 const merge=(key,value)=>{const items=list(value);if(!items.length||items.some(x=>x.length>60))return;const next=[...new Map([...document[key],...items].map(x=>[x.toLocaleLowerCase(),x])).values()];if(next.length<=8){document[key]=next;recognizedFields.push(key);}};
 const patterns=[['dislikes',/(?:\bdislikes?\b|\bhate\b|don['’]t like|does not like|不喜欢|不喜歡|讨厌|tidak suka)\s*[:：]?\s*([^;\n]+)/iu],['likes',/(?:\blikes?\b|喜欢|喜歡|\bsuka\b)\s*[:：]?\s*([^;\n]+)/iu],['favourite_activities',/(?:favou?rite activit(?:y|ies)(?: is| are)?|喜欢的活动是|最爱的活动是)\s*[:：]?\s*([^;\n]+)/iu]];
 for(const[key,pattern]of patterns){const match=text.match(pattern);if(match){const value=match[1].split(/\s+(?:but|and\s+(?:i\s+)?(?:dislike|like|hate|prefer)|tetapi)\s+/iu)[0];if(key!=='likes'||!/(?:don't|does not|不|tidak)\s*$/iu.test(text.slice(0,match.index)))merge(key,value);}}
 for(const[key,pattern]of[['owner_title',/(?:\bcall me\b|owner title(?: is)?|称呼我|叫我|panggil saya)\s*[:：]?\s*([^;\n]+)/iu],['tone',/(?:\btone(?: is)?\b|conversation style(?: is)?|语气|語氣|gaya perbualan)\s*[:：]?\s*([^;\n]+)/iu],['custom_preferences',/(?:custom preferences?|自定义偏好|pilihan khusus)\s*[:：]\s*([^\n]+)/iu]]){const m=text.match(pattern);if(m){const v=m[1].trim().replace(/[.!。！]+$/u,'');if(v&&v.length<=(key==='custom_preferences'?500:80)){document[key]=v;recognizedFields.push(key);}}}
 const trait=text.match(/(?:traits?(?: are| is)?|personality(?: is)?|性格)\s*[:：]?\s*([^;\n]+)/iu);if(trait){const chosen=list(trait[1]).map(v=>personalityTraits.find(x=>x.toLowerCase()===v.toLowerCase()));if(chosen.length&&chosen.every(Boolean)){document.traits=[...new Set(chosen)];recognizedFields.push('traits');}}
 return{document,recognizedFields:[...new Set(recognizedFields)]};
}
