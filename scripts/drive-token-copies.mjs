// scripts/drive-token-copies.mjs — the token-copy vocabulary (EDHREC cluster
// 117) through the REAL table. The human activates Kiki-Jiki at Grizzly Bears
// (a legendary creature is not offered): a hasty token copy, sacrificed when
// the end step begins. The human casts Molten Duplication at Grizzly Bears: an
// artifact copy with haste. The human casts Clever Impersonator and picks an
// opponent's Sol Ring from the copy choice: it enters as Sol Ring. An engine
// seat activates Orthion's second ability: five hasty copies.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/token-copies.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-token-copies')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const many=(name,n)=>Array(n).fill(name);
const tokens=(s,side='player')=>(s[side+'Battlefield']||[]).filter(c=>c.isToken);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Kiki-Jiki at Grizzly Bears; the legendary Orthion is not a legal target.
 await load({battlefield:['Kiki-Jiki, Mirror Breaker','Grizzly Bears','Orthion, Hero of Lavabrink']},{phase:'main2'});
 await cdp.evaluate("window.__chuckle.do.activate('Kiki-Jiki, Mirror Breaker');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Kiki-Jiki asks for its target');
 await cdp.evaluate("try{window.__chuckle.do.target('Orthion, Hero of Lavabrink','player');}catch(e){}");
 let s=await raw();
 assert.ok(!s.stack.some(i=>/Kiki-Jiki/.test(i.card.name)),'a legendary creature is refused as the target');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'still asking');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>/Kiki-Jiki/.test(i.card.name));",5000,'the ability on the stack');
 await finish();
 s=await raw();
 let copies=tokens(s);
 assert.equal(copies.length,1,'one copy');assert.equal(copies[0].name,'Grizzly Bears');
 assert.match(copies[0].rulesText,/Haste/);assert.equal(copies[0].atNextEndStep?.action,'sacrifice');
 noFallback(s);
 // Main 2 → the end step: the copy's delayed sacrifice fires as it begins.
 await cdp.evaluate('window.__chuckle.do.nextStep();');
 await progress("s.currentPhase==='end'||s.currentPhase==='cleanup'||s.activePlayer!=='player'",'the end step');
 await progress("!s.stack.length&&!p",'end-step triggers');
 s=await raw();
 assert.equal(tokens(s).length,0,'the copy is sacrificed when the end step begins');
 console.log('PASS: Kiki-Jiki — a nonlegendary target only, a hasty copy, sacrificed at the next end step.');

 // 2. Molten Duplication at Grizzly Bears: an artifact copy with haste.
 await load({battlefield:['Grizzly Bears',...many('Mountain',2)],hand:['Molten Duplication']});
 await cdp.evaluate("window.__chuckle.do.cast('Molten Duplication');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='targeting'||p?.kind==='zoneTarget';",5000,'the spell asks for its target');
 await cdp.evaluate("const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget('Grizzly Bears','player');else window.__chuckle.do.target('Grizzly Bears','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Molten Duplication');",5000,'on the stack');
 await finish();
 s=await raw();
 copies=tokens(s);
 assert.equal(copies.length,1);assert.equal(copies[0].typeLine,'Token Artifact Creature — Bear');
 assert.equal(copies[0].haste,true,'haste until end of turn');assert.equal(copies[0].atNextEndStep?.action,'sacrifice');
 noFallback(s);
 console.log('PASS: Molten Duplication — an artifact copy with haste, sacrificed at the next end step.');

 // 3. Clever Impersonator copies an opponent's Sol Ring.
 await load({battlefield:many('Island',4),hand:['Clever Impersonator']},{ai:{battlefield:['Sol Ring','Mountain'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Clever Impersonator');");
 await progress("p?.kind==='cardPick'",'the copy choice');
 const pick=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.ok(pick.candidates.includes('Sol Ring'),'an artifact is offered: '+JSON.stringify(pick.candidates));
 assert.ok(!pick.candidates.includes('Mountain'),'a land is not');
 await cdp.evaluate("window.__chuckle.do.pickCards('Sol Ring');");
 await finish();
 s=await raw();
 const imp=s.playerBattlefield.find(c=>c.name==='Sol Ring');
 assert.ok(imp&&!imp.isToken&&imp.typeLine==='Artifact','the Impersonator is a Sol Ring');
 noFallback(s);
 console.log('PASS: Clever Impersonator — the copy choice offers any nonland permanent; it enters as Sol Ring.');

 // 4. An engine seat: Orthion's five hasty copies.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Island']},{activePlayer:'ai',priority:'ai',ai:{battlefield:['Orthion, Hero of Lavabrink','Grizzly Bears'],mana:{R:3,C:6},library:base.ai.library}});
 s=await raw();
 const orthion=s.aiBattlefield.find(c=>c.name==='Orthion, Hero of Lavabrink'),bears=s.aiBattlefield.find(c=>c.name==='Grizzly Bears');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'ACTIVATE_ABILITY',cardId:${JSON.stringify(orthion.instanceId)},abilityId:${JSON.stringify(orthion.instanceId+'#1')},targetCardId:${JSON.stringify(bears.instanceId)}}]);`);
 await progress("s.aiBattlefield.filter(c=>c.isToken).length>=5&&!s.stack.length",'five copies');
 s=await raw();
 assert.equal(tokens(s,'ai').length,5);assert.ok(tokens(s,'ai').every(t=>t.haste&&t.atNextEndStep?.action==='sacrifice'));
 noFallback(s);
 console.log("PASS: Orthion — an engine seat's activation makes five hasty copies of another creature.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
