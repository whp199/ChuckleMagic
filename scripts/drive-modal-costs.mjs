// scripts/drive-modal-costs.mjs — the modal costs (EDHREC cluster 115) through
// the REAL table. The human casts Collective Resistance choosing two modes:
// the mode chooser says what escalate costs, three lands pay {1}{G} plus the
// {G} escalate, the artifact dies and the creature gains hexproof. Then the
// human casts Lightning Bolt at one creature, keeps priority, and casts Return
// the Favor's copy mode at their own Bolt for {R}{R} plus the mode's {1}; the
// copy is aimed at another creature; both die. Then an engine seat casts
// Collective Resistance with two modes by naming them on its action.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/modal-costs.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-modal-costs')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const tapped=(s,side='player')=>(s[side+'Battlefield']||[]).filter(c=>c.tapped).length;
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Collective Resistance with two modes: the escalate is announced, paid, and both modes land.
 await load({battlefield:[...many('Forest',3),'Grizzly Bears'],hand:['Collective Resistance']},{ai:{battlefield:['Sol Ring'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Collective Resistance');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 const note=await cdp.evaluate("return document.body.innerText;");
 assert.match(note,/Escalate: .* more for each mode beyond the first/,'the chooser says what escalate costs');
 await cdp.evaluate("window.__chuckle.do.chooseModes(0,2);");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'the first mode asks for its artifact');
 await cdp.evaluate("window.__chuckle.do.target('Sol Ring','ai');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='targeting';",5000,'the third mode asks for its creature');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Collective Resistance');",5000,'on the stack');
 let s=await raw();
 assert.equal(tapped(s),3,'{1}{G} and the {G} escalate: three lands');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),[],'the artifact died');assert.deepEqual(names(s.aiGraveyard),['Sol Ring']);
 const bears=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');
 assert.ok(bears.hexproof||bears.tempKeywordGrants?.some(g=>/hexproof/i.test(g.keyword||g)),'the creature gained hexproof');
 assert.deepEqual(names(s.playerGraveyard),['Collective Resistance'],'the spell is filed');
 noFallback(s);
 console.log('PASS: Collective Resistance — two modes chosen, the escalate announced and paid, both modes land.');

 // 2. Return the Favor's copy mode at the human's own Lightning Bolt: the mode's {1} is paid, the copy is aimed elsewhere, both creatures die.
 await load({battlefield:many('Mountain',4),hand:['Lightning Bolt','Return the Favor']},{ai:{battlefield:['Grizzly Bears','Llanowar Elves'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 // An any-target spell asks through the zone-target session or the click-to-target mode, depending on the table's read of it.
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='targeting'||p?.kind==='zoneTarget';",5000,'Bolt asks for its target');
 await cdp.evaluate("const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget('Grizzly Bears','ai');else window.__chuckle.do.target('Grizzly Bears','ai');");
 await cdp.until("const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Lightning Bolt')&&s.priorityPlayer==='player';",5000,'Bolt on the stack, priority kept');
 await cdp.evaluate("window.__chuckle.do.cast('Return the Favor');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the spree chooser');
 assert.match(await cdp.evaluate("return document.body.innerText;"),/Spree: each chosen mode adds its own cost/,'the chooser says the modes cost');
 await cdp.evaluate("window.__chuckle.do.chooseModes(0);");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='zoneTarget'&&(p.candidates||[]).includes('Lightning Bolt');",5000,'the copy mode offers the Bolt on the stack');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Lightning Bolt','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Return the Favor');",5000,'Return the Favor on the stack');
 s=await raw();
 assert.equal(tapped(s),4,'{R} for the Bolt, then {R}{R} and the mode\'s {1}: four lands');
 await progress("p?.resumeKey==='stackCopyChoice'",'where the copy aims');
 const labels=await cdp.evaluate("return window.__chuckle.state.pendingResolutionChoice?.labels||[];");
 const elves=labels.findIndex(l=>/Llanowar Elves/.test(l));
 assert.ok(elves>=0,'the Elves are offered as a new target: '+JSON.stringify(labels));
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${elves});`);
 await cdp.until("return window.__chuckle.state.stack.filter(i=>i.card.name==='Lightning Bolt').length===2;",5000,'the copy joined the Bolt');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiGraveyard),['Grizzly Bears','Llanowar Elves'],'the Bolt and its copy killed one creature each');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Return the Favor'));
 assert.ok(s.logHistory.some(l=>/\[Copy\] PLAYER copies "Lightning Bolt" with "Return the Favor"\./.test(l)));
 noFallback(s);
 console.log("PASS: Return the Favor — the copy mode's cost paid, the human's own Bolt copied and the copy aimed elsewhere.");

 // 3. An engine seat names two modes on its action and pays the escalate from its pool.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Sol Ring','Forest']},{activePlayer:'ai',priority:'ai',ai:{battlefield:['Grizzly Bears'],hand:['Collective Resistance'],mana:{G:2,C:1},library:base.ai.library}});
 s=await raw();
 const cr=s.aiHand.find(c=>c.name==='Collective Resistance'),ring=s.playerBattlefield.find(c=>c.name==='Sol Ring'),aiBears=s.aiBattlefield.find(c=>c.name==='Grizzly Bears');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(cr.instanceId)},chosenModes:[0,2],targetCardIds:[${JSON.stringify(ring.instanceId)},${JSON.stringify(aiBears.instanceId)}]}]);`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Collective Resistance'&&i.controller==='ai');",5000,"the AI's cast on the stack");
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield),['Forest'],"the human's artifact died");
 const live=s.aiBattlefield.find(c=>c.name==='Grizzly Bears');
 assert.ok(live.hexproof||live.tempKeywordGrants?.some(g=>/hexproof/i.test(g.keyword||g)),"the AI's creature gained hexproof");
 assert.equal(Object.values(s.aiManaPool||{}).reduce((n,v)=>n+v,0),0,'the whole pool paid: {1}{G} and the escalate {G}');
 noFallback(s);
 console.log("PASS: an engine seat's Collective Resistance — two modes named on the action, the escalate paid from its pool.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
