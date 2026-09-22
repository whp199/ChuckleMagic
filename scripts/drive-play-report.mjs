// scripts/drive-play-report.mjs — the 0.24.0 play report through the REAL
// table. (1) The human casts a creature into an opponent's Rhystic Study and
// clicks the modal's real "Pay {1}" button: a land taps, the tax is paid and
// the opponent draws nothing (the button used to throw and do nothing).
// (2) The human casts Lightning Bolt into an opponent's Esper Sentinel — a
// COMPILED tax the modal could not find before — and clicks "Decline": the
// Sentinel's controller draws. (3) An engine seat casts Zombify naming its
// target by NAME (refused, the refusal listing the legal ids) and then by id:
// the named creature returns, not the most expensive one. (4) An engine seat's
// Deflecting Swat (cast by that seat's own policy, which now reads the
// Archon's harm) moves an Archon of Cruelty trigger aimed at itself onto
// another opponent. (5) Threefold Thunderhulk attacks and makes three Gnomes.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/play-report-0240.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('play-report-0240')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const tapped=(s,side='player')=>(s[side+'Battlefield']||[]).filter(c=>c.tapped).length;
// The modal's own button, found by its label and clicked in the page.
const clickButton=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b)throw new Error('no button '+${JSON.stringify(label)});b.click();return true;`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Rhystic Study: the real Pay button pays the tax.
 await load({battlefield:many('Forest',3),hand:['Grizzly Bears']},{ai:{battlefield:['Rhystic Study'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await cdp.until("return (window.__chuckle.state.pendingTaxRequests||[]).length===1;",5000,'the tax modal');
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Pay {1}');",5000,'the Pay button');
 await clickButton('Pay {1}');
 await cdp.until("return !(window.__chuckle.state.pendingTaxRequests||[]).length;",5000,'the tax answered');
 let s=await raw();
 assert.equal(tapped(s),3,'two Forests for the Bears and a third for the tax');
 assert.ok(s.logHistory.some(l=>l==='PLAYER pays {1} for "Rhystic Study".'),'the payment is logged');
 assert.ok(s.logHistory.some(l=>l==='[Rhystic Study] The tax is paid — no card drawn.'));
 assert.equal(s.aiHand.length,0,'the Study drew nothing');
 await finish();
 console.log('PASS: Rhystic Study — the Pay {1} button taps a land and pays the tax.');

 // 2. Esper Sentinel: a compiled tax, declined — its controller draws.
 await load({battlefield:many('Mountain',2),hand:['Lightning Bolt']},{ai2:{battlefield:['Esper Sentinel','Plains'],library:base.ai2.library},ai:{battlefield:['Grizzly Bears'],library:base.ai.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='targeting'||p?.kind==='zoneTarget';",5000,'Bolt asks for its target');
 await cdp.evaluate("const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget('Grizzly Bears','ai');else window.__chuckle.do.target('Grizzly Bears','ai');");
 await cdp.until("return (window.__chuckle.state.pendingTaxRequests||[]).some(r=>r.cardName==='Esper Sentinel');",5000,'the Sentinel tax modal');
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Decline');",5000,'the Decline button');
 await clickButton('Decline');
 await cdp.until("return !(window.__chuckle.state.pendingTaxRequests||[]).length;",5000,'the tax answered');
 s=await raw();
 assert.equal(s.ai2Hand.length,1,"the Sentinel's controller drew");
 assert.ok(s.logHistory.some(l=>/\[Esper Sentinel\] Tax declined/.test(l)),'the compiled tax ran its decline');
 await finish();
 console.log("PASS: Esper Sentinel — a compiled tax is found again at the answer, and Decline draws its controller a card.");

 // 3. Zombify by an engine seat: a name is refused with the ids; the id returns that card.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Forest']},{activePlayer:'ai',priority:'ai',ai:{hand:['Zombify'],graveyard:['Archon of Cruelty','Grizzly Bears'],mana:{B:4},library:base.ai.library}});
 s=await raw();
 const zombify=s.aiHand.find(c=>c.name==='Zombify'),bearsId=s.aiGraveyard.find(c=>c.name==='Grizzly Bears').instanceId;
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(zombify.instanceId)},targetCardId:'Archon of Cruelty'}]);`);
 await cdp.until("return window.__chuckle.state.logHistory.some(l=>/Rejected AI action: CAST_SPELL: \"Zombify\" targets a creature card/.test(l));",5000,'the name refused');
 s=await raw();
 assert.ok(s.logHistory.some(l=>l.includes(`${bearsId} ("Grizzly Bears")`)),'the refusal lists the legal ids');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(zombify.instanceId)},targetCardId:${JSON.stringify(bearsId)}}]);`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Zombify');",5000,'Zombify on the stack');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),['Grizzly Bears'],'the NAMED creature returned');
 assert.ok(s.aiGraveyard.some(c=>c.name==='Archon of Cruelty'),'the Archon stays');
 assert.ok(!s.logHistory.some(l=>/\[Fizzle\] "Zombify"/.test(l)),'no fizzle');
 console.log('PASS: Zombify — a card name is refused with the legal ids, and the named id returns that creature.');

 // 4. Deflecting Swat: the Archon's trigger aimed at ai3 moves to another opponent.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Archon of Cruelty']},{ai:{battlefield:['Grizzly Bears'],hand:['Swamp'],library:base.ai.library},ai2:{battlefield:['Grizzly Bears'],hand:['Plains'],library:base.ai2.library},
  ai3:{battlefield:['Grizzly Bears'],hand:['Deflecting Swat','Mountain'],mana:{R:1,C:2},library:base.ai3.library},phase:'declareAttackers'});
 await cdp.evaluate("window.__chuckle.do.attack('Archon of Cruelty','ai2');");
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='zoneTarget';",5000,"the Archon's trigger asks for its opponent");
 await cdp.evaluate("window.__chuckle.do.zoneTarget('AI3','ai3');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>/Archon of Cruelty/.test(i.card.name)&&i.targetCardId==='ai3');",5000,'the trigger aimed at ai3');
 s=await raw();
 const trig=s.stack.find(i=>/Archon of Cruelty/.test(i.card.name));
 // The human passes; ai3's own seat answers the trigger aimed at it with the
 // Swat (the protective read now sees the Archon's harm), and it resolves.
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await cdp.evaluate("window.__chuckle.do.pass();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Deflecting Swat'&&i.controller==='ai3'&&i.targetCardId==="+JSON.stringify(trig.instanceId)+");",15000,"ai3's Swat on the stack");
 await progress("!s.stack.some(i=>i.card.name==='Deflecting Swat')",'Swat resolved');
 s=await raw();
 const moved=s.stack.find(i=>i.instanceId===trig.instanceId);
 assert.ok(s.logHistory.some(l=>/\[Redirect\] "Deflecting Swat" changes target 1 of "Archon of Cruelty[^"]*" from "AI3"/.test(l)),'the redirect is logged');
 assert.ok(['ai','ai2'].includes(moved?.targetCardId),'the trigger now aims at another opponent: '+moved?.targetCardId);
 await finish();
 console.log(`PASS: Deflecting Swat — the Archon trigger aimed at its caster moved to ${moved.targetCardId}.`);

 // 5. Threefold Thunderhulk: the attack trigger makes Gnomes equal to its power.
 await load({battlefield:[{name:'Threefold Thunderhulk',counters:{'+1/+1':3}}]},{ai:{battlefield:[],library:base.ai.library},phase:'declareAttackers'});
 s=await raw();
 const power=3;
 assert.equal(Number(s.playerBattlefield.find(c=>c.name==='Threefold Thunderhulk').counters?.['+1/+1']),power,'three +1/+1 counters');
 await cdp.evaluate("window.__chuckle.do.attack('Threefold Thunderhulk','ai');");
 await progress(`s.playerBattlefield.filter(c=>c.name==='Gnome Token').length>=${power}&&!s.stack.length&&!p`,'the Gnomes');
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Gnome Token').length,power,'one Gnome per point of power');
 assert.ok(!s.logHistory.some(l=>/\[Enactor\]|Could not resolve/.test(l)),'no enactor fallback');
 console.log(`PASS: Threefold Thunderhulk — the attack made ${power} Gnome token(s), equal to its power.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
