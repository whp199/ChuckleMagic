import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-departure-returns.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,ai3={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>progress('!s.stack.length&&!p','resolve stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Departure return');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const cast=async(name,target,seat='player')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
 await cdp.until('return !!window.__chuckle.do.prompt();',5000,'target prompt');
 await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='targeting')window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(seat)});else window.__chuckle.do.zoneTarget(${JSON.stringify(target)},${JSON.stringify(seat)});`);
 if(name==='Noxious Revival'){
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'Phyrexian payment');
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Pay(?: 2 life)? & Cast$/.test(b.textContent.trim())).click();");
 }
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'spell paid and on stack');
};
const returned=name=>`s.stack.some(i=>i.card.originalCard?.name===${JSON.stringify(name)}&&i.isTrigger)`;
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Rancor','Lightning Bolt'],battlefield:['Grizzly Bears','Mountain'],mana:{G:1}});
 await cast('Rancor','Grizzly Bears');await finish();let s=await raw();assert.ok(s.playerBattlefield.find(c=>c.name==='Rancor').attachedTo);
 await cast('Lightning Bolt','Grizzly Bears');await progress(returned('Rancor'),'Rancor death trigger');s=await raw();assert.ok(s.playerGraveyard.some(c=>c.name==='Rancor'));assert.equal(s.playerHand.length,0);await save();await finish();s=await raw();assert.deepEqual(s.playerHand.map(c=>c.name),['Rancor']);clean(s);
 console.log('PASS: Paid Rancor returns after a real Bolt kills its host; the pending trigger survives capture.');
 await load({hand:['Lightning Bolt','Noxious Revival'],battlefield:['Grizzly Bears',{name:'Rancor',attachedToName:'Grizzly Bears'},'Mountain','Forest']});
 await cast('Lightning Bolt','Grizzly Bears');await progress(returned('Rancor'),'Rancor response window');await cast('Noxious Revival','Rancor');await finish();s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.playerLibrary[0].name,'Rancor');clean(s);
 console.log('PASS: A real Noxious Revival response moves Rancor to the library and defeats its pending return.');
 await load({hand:["Kaya's Ghostform",'Swords to Plowshares'],battlefield:[{name:'Grizzly Bears',owner:'ai3'}],mana:{B:1,W:1}},{battlefield:['Grizzly Bears']});
 await cdp.evaluate('window.__chuckle.do.cast("Kaya\'s Ghostform");');await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Aura target');
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai3');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'opposing creature refused');assert.equal((await raw()).playerManaPool.B,1);
 await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");await cdp.until('return window.__chuckle.state.stack.length===1;',5000,'Ghostform cast');await finish();
 await cast('Swords to Plowshares','Grizzly Bears');await progress(returned("Kaya's Ghostform"),'Ghostform exile trigger');s=await raw();assert.ok(s.ai3Exile.some(c=>c.name==='Grizzly Bears'));assert.ok(s.playerGraveyard.some(c=>c.name==="Kaya's Ghostform"));await save();await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Grizzly Bears');assert.equal(s.playerBattlefield[0].owner,'ai3');assert.equal(s.ai3Exile.length,0);clean(s);
 console.log('PASS: Ghostform rejects an opposing target, then returns a stolen creature from its owner’s exile to its controller after capture.');
 await load({hand:["Kaya's Ghostform",'Lightning Bolt'],battlefield:[{name:'Narset, Parter of Veils',counters:{loyalty:3}},'Mountain'],mana:{B:1}});
 await cast("Kaya's Ghostform",'Narset, Parter of Veils');await finish();await cast('Lightning Bolt','Narset, Parter of Veils');await progress(returned("Kaya's Ghostform"),'planeswalker death trigger');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Narset, Parter of Veils').counters.loyalty,5);assert.ok(s.playerGraveyard.some(c=>c.name==="Kaya's Ghostform"));clean(s);
 console.log('PASS: A planeswalker can wear Ghostform and returns with fresh starting loyalty after lethal damage.');
}finally{cdp.close();}
