// scripts/drive-replacements-160.mjs — EDHREC cluster 160 (mill, draw, life,
// damage and proliferate replacements) through the REAL table.
// (1) Bruvac (the human's): Glimpse the Unthinkable at AI mills twenty.
// (2) Notion Thief (AI's): the human's Divination — AI draws both cards.
// (3) Ojer Axonil (the human's, power 4): the human's Shock at AI deals 4.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/replacements-160.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-replacements-160')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
// A player target is a cast modal, one option per seat in turn order (AI is
// the second); an any-target spell is a zone target or a board click.
const aimAtAi=async()=>{
 await progress("p?.kind==='castModalChoice'||p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting",'the target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(p?.kind==='castModalChoice')await cdp.evaluate('window.__chuckle.do.chooseModes(1);');
 else if(p?.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('AI');");else await cdp.evaluate("window.__chuckle.do.target('AI','ai');");
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Bruvac doubles the mill.
 await load({battlefield:['Bruvac the Grandiloquent','Island','Swamp'],hand:['Glimpse the Unthinkable'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Glimpse the Unthinkable');");
 await aimAtAi();
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Glimpse the Unthinkable')",'Glimpse resolves',30000);
 let s=await raw();
 assert.equal(s.aiGraveyard.length,20,'ten cards, twice');
 noFallback(s);
 console.log(`PASS: Bruvac — Glimpse the Unthinkable milled AI for ${s.aiGraveyard.length}.`);

 // 2. Notion Thief takes the human's draws.
 await load({battlefield:['Island','Island','Island'],hand:['Divination'],life:40},{ai:{...base.ai,battlefield:['Notion Thief'],hand:[],life:40}});
 await cdp.evaluate("window.__chuckle.do.cast('Divination');");
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')",'Divination resolves',30000);
 s=await raw();
 assert.equal(s.playerHand.length,0,'the human drew nothing');
 assert.equal(s.aiHand.length,2,'AI drew both');
 assert.ok(s.logHistory.some(l=>/Notion Thief/.test(l)),'the log names Notion Thief');
 noFallback(s);
 console.log(`PASS: Notion Thief — the human's Divination drew AI ${s.aiHand.length} cards and the human none.`);

 // 3. Ojer Axonil raises the Shock.
 await load({battlefield:['Ojer Axonil, Deepest Might // Temple of Power','Mountain'],hand:['Shock'],life:40},{ai:{...base.ai,battlefield:[],life:40}});
 await cdp.evaluate("window.__chuckle.do.cast('Shock');");
 await aimAtAi();
 await progress("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Shock')",'Shock resolves',30000);
 s=await raw();
 assert.equal(s.aiLife,36,'Shock dealt Ojer Axonil\'s power');
 noFallback(s);
 console.log(`PASS: Ojer Axonil — the human's Shock dealt 4 (AI at ${s.aiLife}).`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
