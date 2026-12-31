import test from'node:test';import assert from'node:assert/strict';import{personalityUiText}from'../../../js/furgo-ai-personality-copy.js';import{responseLanguage}from'../../../js/furgo-ai-language.js';
const expected={en:'Optional. Furgo only saves the preferences you confirm for this pet.',zh:'此项可跳过。Furgo 仅保存您为这只宠物确认的偏好。',ms:'Pilihan sahaja. Furgo hanya menyimpan pilihan yang anda sahkan untuk haiwan peliharaan ini.'};
for(const language of['en','zh','ms']){
 test(language+' exact owner-approved introduction',()=>assert.equal(personalityUiText(language).intro,expected[language]));
 test(language+' complete localized action and disclosure copy',()=>{const ui=personalityUiText(language);for(const key of['save','skip','delete','close','privacy','privacyPolicy','confirmDelete','deleted'])assert.ok(ui[key]?.trim());if(language!=='en'){assert.notEqual(ui.save,personalityUiText('en').save);assert.notEqual(ui.skip,'Skip');assert.notEqual(ui.delete,'Delete Saved Preferences');}assert.doesNotMatch(ui.delete,/Reset/i);});
}
test('existing Chinese-to-Malay language switch determines popup actions',()=>{const history=[{role:'user',content:'你好'}];assert.equal(personalityUiText(responseLanguage('Boleh berbual dalam Bahasa Melayu?',history)).skip,'Langkau');});
test('existing emoji fallback determines Chinese popup actions',()=>assert.equal(personalityUiText(responseLanguage('😀',[{role:'user',content:'你好'}])).skip,'跳过'));
test('unestablished language defaults to English popup actions',()=>assert.equal(personalityUiText(responseLanguage('😀')).delete,'Delete Saved Preferences'));
