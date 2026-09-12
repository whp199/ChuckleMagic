import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-power-effects')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const stats=(name,side='player')=>cdp.evaluate(`const s=window.__chuckle.state,c=s['${side}Battlefield'].find(c=>c.name===${JSON.stringify(name)});const {effectiveStats}=await import('/src/engine/statics.js');return c?effectiveStats(s,c):null;`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Unnatural Growth','Grizzly Bears']},{phase:'beginCombat'});await progress('s.stack.length>0','Growth trigger');assert.equal((await stats('Grizzly Bears')).power,2);await finish();assert.equal((await stats('Grizzly Bears')).power,4);
 await load({}, {phase:'beginCombat',ai3:{...empty,battlefield:['Unnatural Growth','Grizzly Bears']}});await progress('s.stack.length>0','fourth-seat Growth trigger');await finish();assert.equal((await stats('Grizzly Bears','ai3')).power,4);
 console.log('PASS: Unnatural Growth waits on the stack and doubles creatures during both its own and another player’s combat.');
 await load({battlefield:['Tribute to the World Tree'],hand:['Grizzly Bears'],mana:{G:2}});await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress("s.stack.some(i=>i.card.originalCard?.name==='Tribute to the World Tree')",'Tribute trigger');
 await cdp.evaluate("const capture=window.__chuckle.do.capture('power-tribute');await window.__chuckle.do.load(capture);");await finish();assert.equal((await stats('Grizzly Bears')).power,4);assert.equal((await raw()).playerHand.length,0);
 await load({battlefield:['Tribute to the World Tree'],hand:['Krenko, Tin Street Kingpin'],mana:{R:3}});await cdp.evaluate("window.__chuckle.do.cast('Krenko, Tin Street Kingpin');");await progress('s.stack.length>0','Krenko paid');await finish();assert.equal((await stats('Krenko, Tin Street Kingpin')).power,3);
 console.log('PASS: Tribute adds two counters to small creatures and its pending trigger survives capture and restore.');
 await load({battlefield:['Tribute to the World Tree'],hand:['Scrap Trawler'],mana:{C:3}});await cdp.evaluate("window.__chuckle.do.cast('Scrap Trawler');");await progress('s.stack.length>0','Scrap Trawler paid');await finish();assert.equal((await raw()).playerHand.length,1);assert.equal((await raw()).playerHand[0].name,'Forest');
 console.log('PASS: Tribute draws for an entering creature with power three.');
 await load({battlefield:['Krenko, Tin Street Kingpin']},{phase:'declareAttackers'});await cdp.evaluate("window.__chuckle.do.attack('Krenko, Tin Street Kingpin','ai3');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await progress("s.stack.some(i=>i.card.originalCard?.name==='Krenko, Tin Street Kingpin')",'Krenko attack');await finish();let s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken&&/Goblin/.test(c.typeLine)).length,2);assert.equal((await stats('Krenko, Tin Street Kingpin')).power,2);assert.ok(s.playerBattlefield.filter(c=>c.isToken).every(c=>!c.attacking));
 console.log('PASS: Krenko attacks the fourth seat, grows before making two Goblins, and the tokens enter outside combat.');
 await load({battlefield:['Swamp','Swamp'],hand:['Defile'],mana:{B:1}},{ai3:{...empty,battlefield:['Grizzly Bears']}});await cdp.evaluate("window.__chuckle.do.cast('Defile');");await progress("p?.kind==='targeting'",'Defile target');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai3');");await progress('s.stack.length>0','Defile paid');await finish();s=await raw();assert.ok(s.ai3Graveyard.some(c=>c.name==='Grizzly Bears'));assert.ok(s.playerGraveyard.some(c=>c.name==='Defile'));assert.equal(s.playerManaPool.B,0);
 console.log('PASS: Defile announces the fourth seat’s Bear as its target, pays black mana, and gives -2/-2 for two Swamps.');
}finally{cdp.close();}
