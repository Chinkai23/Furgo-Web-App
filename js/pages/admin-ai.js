import {setupAdminAIInstructions} from './admin-ai-instructions.js';
import {safe,readable,timeMarkup,kpi,table,badge} from '../ai-management-ui.js';
import { setupAdminAIStatements } from './admin-ai-statements.js';
import { setupAdminAIControls } from './admin-ai-controls.js';
import { setupAdminAISettings } from './admin-ai-settings.js';
import { escapeHTML } from '../shared.js';
import { supabase } from '../supabase.js';
export const aiTabs = ['Financial Dashboard', 'AI Instructions', 'Dynamic Model Settings', 'Rewards Management', 'Manual FX Update', 'Budget Management', 'Budget Notifications', 'Statements', 'Privacy Management', 'Emergency Stop'];
export const aiTabContentMap = Object.freeze([0,9,1,2,3,4,5,6,7,8]);
const director = () => ['director', 'admin'].includes(sessionStorage.getItem('furgo-demo-user-role'));
export function adminAIPage() {
  if (!director()) return '<main><h1>Director access required</h1></main>';
  return `<main class="admin-portal-page admin-market-management-page admin-ai-page"><header class="admin-portal-header"><a class="admin-portal-brand" href="#admin"><img src="Image/Icon/Logo.png" alt="Furgo"/><span>Admin Portal</span></a><a href="#admin">Admin Home</a></header><header class="admin-market-heading"><a href="#admin" aria-label="Back to Admin Home">‹</a><div><span>Director management</span><h1>Manage AI</h1></div></header><nav class="ai-management-tabs" aria-label="Manage AI">${aiTabs.map((name, i) => `<a href="#admin-ai?tab=${i}" ${i === 0 ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav><section class="admin-market-panel" data-ai-dashboard aria-live="polite" aria-busy="true">Loading financial dashboard…</section></main>`;
}
const val = (v) => {
  if (v == null) return 'Unavailable';
  const text=String(v);
  const match=text.match(/^(-?\d+)\.(\d+)$/);
  return escapeHTML(match ? match[1]+(match[2].slice(0,8).replace(/0+$/, '') ? '.'+match[2].slice(0,8).replace(/0+$/, '') : '') : text);
};
export function dashboardMarkup(data) {
 const labels={overall:'Overall',pet_assistant:'Pet Assistant',nutritionist:'AI Nutritionist'};
 const fields={recorded_api_cost_myr:'Recorded API cost (MYR)',requests:'AI requests',input_tokens:'Input tokens (includes cached)',cached_input_tokens:'Cached input tokens (subset)',output_tokens:'Output tokens (includes reasoning)',settled_energy:'Settled Energy charged',held_energy:'Energy held in reservations',unresolved_requests:'Unresolved requests',unknown_cost_count:'Executions without recorded cost',coins_converted:'Coins converted',exchange_energy:'Energy from Coins',free_welcome_energy:'Free / welcome Energy issued'};
 const metric=(scope,period)=>data.metrics.find(m=>m.scope===scope&&m.period===period)?.values||{};
 const today=metric('overall','day');
 const scopeCard=scope=>{const budget=data.budgets.find(b=>b.scope===scope);return `<section class="admin-market-panel"><h3>${labels[scope]}</h3>${table(['Metric','All time','Today','This month'],Object.entries(fields).map(([key,label])=>[safe(label),...['all','day','month'].map(period=>val(metric(scope,period)[key]))]),labels[scope]+' · usage and issuance in MYT')}<p class="ai-muted">Daily budget RM${val(budget?.daily_myr)} · Monthly budget RM${val(budget?.monthly_myr)}. ${badge('Alert Only','orange')} Recorded costs exclude held reservations; unknown costs may increase usage. Thresholds never stop requests, rewards or exchanges.</p></section>`;};
 return `<h2>Financial Dashboard</h2><p class="ai-muted">As of ${timeMarkup(data.as_of)} · ${safe(data.timezone)}. Recorded costs are unverified, not reconciled OpenAI invoices. Reservations and unknown outcomes remain separate.</p><div class="ai-grid ai-grid-four">${kpi('Recorded API cost','RM '+val(today.recorded_api_cost_myr),'Today · MYT execution cohort')}${kpi('AI requests',val(today.requests),'Today · MYT execution cohort')}${kpi('Settled Energy',val(today.settled_energy),'Today · settled charges')}${kpi('Held Energy',val(today.held_energy),val(today.unresolved_requests)+' unresolved requests today')}</div>${scopeCard('overall')}<div class="ai-grid ai-grid-two">${scopeCard('pet_assistant')}${scopeCard('nutritionist')}</div><section class="admin-market-panel"><h3>Outstanding rewards · potential cost estimates</h3><div class="ai-grid ai-grid-two">${kpi('Unused Furgo Coins',val(data.outstanding_coins),'1 Coin = 100 Energy')}${kpi('Potential Coin redemption cost','RM '+val(data.coin_potential_min_myr)+' – '+val(data.coin_potential_max_myr),'Across both services; count once')}</div>${table(['Service','Available Energy','Held Energy','Potential available cost (MYR)','Potential held cost (MYR)','Current multiplier','Energy per MYR'],data.rewards.map(w=>[safe(labels[w.service]||readable(w.service)),val(w.available_energy),val(w.held_energy),val(w.potential_available_myr),val(w.potential_held_myr),val(w.multiplier),val(w.energy_per_myr)]),'Independent available and held reward balances')}<p class="ai-muted">Nominal redemption scenarios, not verified payable liabilities or actual OpenAI expenditure. Available and held balances are disjoint. Converted Coins are already included in Energy.</p></section><details><summary>Financial precision and reporting assumptions</summary><p>Decimal displays are truncated to eight places; underlying records retain precision. Recorded API cost uses historical locked pricing and FX, as persisted by settlement. Captured usage pending settlement can still have unknown cost. Unknown outcomes have no assumed cost. Daily/monthly execution totals use creation time; credits use issuance time.</p><p>Potential costs divide available or held Energy by the current Energy-per-MYR rate and service multiplier. Coin allocation gives one range, never a per-service duplicate. Unified balances do not distinguish free and converted provenance. Welcome is the first daily claim, not a second issuance. Missing active pricing means an estimate is unavailable.</p></details>`;
}
export async function setupAdminAI() {
  const root=document.querySelector('[data-ai-dashboard]');
  if (!root || !director()) return;
  const requestedTab=Number(new URLSearchParams(location.hash.split('?')[1] || '').get('tab') || 0);
  const displayTab=Number.isInteger(requestedTab)&&requestedTab>=0&&requestedTab<aiTabs.length?requestedTab:0;
  const tab=aiTabContentMap[displayTab];
  document.querySelectorAll('.ai-management-tabs a').forEach((a,i)=>{ if(i===displayTab) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  root.setAttribute('aria-busy','true');
  root.textContent=tab===0?'Loading financial dashboard…':'Loading '+(aiTabs[displayTab]||'Manage AI')+'…';
  if(!root.dataset.aiTableKeyboard){root.dataset.aiTableKeyboard='true';root.addEventListener('keydown',event=>{if(event.target.matches('.ai-table-scroll')&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();event.target.scrollLeft+=event.key==='ArrowRight'?80:-80;}});}
  const nav=root.parentElement.querySelector('.ai-management-tabs'),active=nav?.querySelector('[aria-current]');
  if(nav&&active){const item=active.getBoundingClientRect(),box=nav.getBoundingClientRect();nav.scrollLeft+=item.left-box.left-(nav.clientWidth-active.clientWidth)/2;}
  // Every tab verifies server authority before rendering management content.
  try {
    if(tab===9){await setupAdminAIInstructions(root,director);return;}
    if(tab===6){await setupAdminAIStatements(root,director);return;}
    if([4,5,7,8].includes(tab)){await setupAdminAIControls(root,tab,director);return;}
    if([1,2,3].includes(tab)){await setupAdminAISettings(root,tab,director);return;}
    const {data,error}=await supabase.rpc('furgo_ai_management_dashboard');
    if (error || !data) throw new Error('Dashboard unavailable');
    if (!root.isConnected || !director()) return;
    root.innerHTML=tab===0 ? dashboardMarkup(data) : `<h2>${val(aiTabs[displayTab] || 'Unavailable')}</h2><p>This feature is unavailable pending its assigned WP08 stage.</p>`;
  } catch {
    if(root.isConnected) root.innerHTML=tab===0?'<h2>Financial dashboard unavailable</h2><p>Director authorization and a working financial connection are required. No financial totals have been substituted.</p><button class="button button-primary" data-ai-retry>Retry</button>':`<h2>${val(aiTabs[displayTab]||'Manage AI')} unavailable</h2><p>Director authorization and a working management connection are required. No data have been substituted.</p><button class="button button-primary" data-ai-retry>Retry</button>`;
    root.querySelector('[data-ai-retry]')?.addEventListener('click',()=>setupAdminAI());
  } finally { root.setAttribute('aria-busy','false'); }
}
