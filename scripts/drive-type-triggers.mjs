import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-type-triggers')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const snakes=(s,side='player')=>s[side+'Battlefield'].filter(c=>c.isToken&&/Snake/.test(c.typeLine));
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Ophiomancer','Harmonic Prodigy']},{phase:'upkeep'});await progress("s.stack.filter(i=>i.card.originalCard?.name==='Ophiomancer').length===2",'two Ophiomancer triggers');assert.equal(snakes(await raw()).length,0);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Ophiomancer doubled upkeep');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);await finish();let s=await raw();assert.equal(snakes(s).length,1);assert.ok(/deathtouch/i.test(snakes(s)[0].rulesText));
 console.log('PASS: Harmonic creates two Ophiomancer upkeep triggers; after capture/restore only the first creates a Snake.');
 await load({},{phase:'upkeep',ai3:{...empty,battlefield:['Ophiomancer','Harmonic Prodigy']}});await progress("s.stack.filter(i=>i.card.originalCard?.name==='Ophiomancer').length===2",'fourth-seat upkeep observers');await finish();assert.equal(snakes(await raw(),'ai3').length,1);
 console.log('PASS: The fourth seat’s Ophiomancer and Prodigy also trigger during the human player’s upkeep.');
 await load({battlefield:['Ophiomancer','Changeling Outcast']},{phase:'upkeep'});await cdp.until("return window.__chuckle.state.currentPhase==='main1';",10000,'upkeep with changeling');s=await raw();assert.equal(snakes(s).length,0);assert.ok(!s.logHistory.some(l=>l.includes('Ophiomancer')&&l.includes('Stack')));
 console.log('PASS: A controlled changeling counts as a Snake and stops Ophiomancer from triggering.');
 await load({battlefield:['Harmonic Prodigy'],hand:['Elvish Visionary'],mana:{G:2}});await cdp.evaluate("window.__chuckle.do.cast('Elvish Visionary');");await progress("s.stack.filter(i=>i.card.originalCard?.name==='Elvish Visionary').length===2",'two Shaman entry triggers');s=await raw();assert.equal(s.playerHand.length,0);await finish();assert.equal((await raw()).playerHand.length,2);
 console.log('PASS: Casting Elvish Visionary creates two separate Shaman draw triggers, each drawing once.');
 await load({battlefield:['Harmonic Prodigy'],hand:['Sol Ring'],mana:{C:1}});await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");await progress("s.stack.some(i=>i.card.originalCard?.name==='Harmonic Prodigy')",'prowess above artifact spell');s=await raw();assert.equal(s.stack.length,2);assert.equal(s.stack[0].card.name,'Sol Ring');await finish();
 const power=await cdp.evaluate("const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name==='Harmonic Prodigy');const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,c).power;");assert.equal(power,2);
 console.log('PASS: Harmonic Prodigy’s prowess triggers once above a cast noncreature spell and grants +1/+1.');
}finally{cdp.close();}
