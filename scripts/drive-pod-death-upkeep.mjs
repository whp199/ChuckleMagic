import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/pod-death-upkeep.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:empty,ai:empty,ai2:empty,ai3:empty,...spec})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({phase:'upkeep',player:{...empty,battlefield:['Eldrazi Monument','Grizzly Bears']}});await progress("s.pendingResolutionChoice?.resumeKey==='upkeepSacrifice'",'mandatory upkeep');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Monument creature sacrifice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 assert.equal(await cdp.evaluate("return document.getElementById('btn-cost-confirm')?.disabled;"),true);
 await cdp.evaluate("const card=window.__chuckle.state.pendingResolutionChoice.cards.find(c=>c.name==='Grizzly Bears');document.getElementById('cost-pick-'+card.instanceId).click();");await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'selected sacrifice');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await progress("s.playerGraveyard.some(c=>c.name==='Grizzly Bears')",'sacrifice');let s=await raw();assert.ok(s.playerBattlefield.some(c=>c.name==='Eldrazi Monument'));clean(s);
 console.log('PASS: Monument’s mandatory creature choice survives capture and cannot be declined.');
 await load({phase:'upkeep',activePlayer:'ai3',priority:'ai3',ai3:{...empty,battlefield:['Eldrazi Monument']}});await progress("s.ai3Graveyard.some(c=>c.name==='Eldrazi Monument')",'fourth-seat sacrifice');clean(await raw());
 console.log('PASS: The fourth seat sacrifices Monument when it has no creature.');
 for(const isToken of [true,false]){
  await load({player:{...empty,hand:['Lightning Bolt'],mana:{R:1}},ai2:{...empty,battlefield:['Ogre Slumlord']},ai3:{...empty,battlefield:[{name:'Grizzly Bears',isToken}]}});
  await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",5000,'Bolt target');await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','ai3');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');",5000,'paid Bolt');
  await progress("s.playerGraveyard.some(c=>c.name==='Lightning Bolt')&&!s.stack.length",'Bolt and death triggers');s=await raw();assert.equal(s.ai2Battlefield.filter(c=>c.isToken&&/Rat/.test(c.typeLine)).length,isToken?0:1);clean(s);
  console.log(isToken?'PASS: A paid Bolt kills a token without a phantom Slumlord trigger.':'PASS: A paid Bolt kills a nontoken creature and Slumlord creates one Rat.');
 }
}finally{cdp.close();}
