import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-death-grants.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const NAME='Malakir Rebirth // Malakir Mire',cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,ai3={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>progress('!s.stack.length&&!p','resolve stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Temporary death return');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const cast=async(name,target='Grizzly Bears',seat='player')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until('return !!window.__chuckle.do.prompt();',5000,'spell target');
 await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='targeting')window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(seat)});else window.__chuckle.do.zoneTarget(${JSON.stringify(target)},${JSON.stringify(seat)});`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'paid spell');
};
const trigger="s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='returnDepartedSelf')";
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[NAME,'Lightning Bolt'],battlefield:['Grizzly Bears','Mountain'],mana:{B:1}});await cast(NAME);let s=await raw();assert.equal(s.playerLife,40);assert.equal(s.playerManaPool.B,0);await finish();assert.equal((await raw()).playerLife,38);await save();
 await cast('Lightning Bolt');await progress(trigger,'granted death trigger');s=await raw();assert.ok(s.playerGraveyard.some(c=>c.name==='Grizzly Bears'));await save();await finish();s=await raw();const bear=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');assert.equal(bear.tapped,true);assert.equal(bear.tempTriggeredAbilities,undefined);clean(s);
 console.log('PASS: Malakir Rebirth pays mana, loses life only at resolution, survives capture as a grant and a trigger, and returns its creature tapped once.');
 await load({hand:[NAME,'Lightning Bolt'],battlefield:['Grizzly Bears','Mountain'],mana:{B:1}});await cast(NAME);await cast('Lightning Bolt');await finish();s=await raw();assert.equal(s.playerLife,40);assert.equal(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),false);assert.ok(s.playerGraveyard.some(c=>c.name===NAME));clean(s);
 console.log('PASS: Killing the target in response makes Malakir Rebirth fail without losing two life or granting a return.');
 await load({hand:[NAME,'Lightning Bolt'],battlefield:['Mountain'],mana:{B:1}},{battlefield:['Grizzly Bears']});await cast(NAME,'Grizzly Bears','ai3');await finish();s=await raw();assert.equal(s.playerLife,38);assert.equal(s.ai3Life,40);assert.equal(s.ai3Battlefield[0].tempTriggeredAbilities.length,1);
 await cast('Lightning Bolt','Grizzly Bears','ai3');await progress(trigger,'opponent’s granted death trigger');s=await raw();assert.equal(s.stack.at(-1).controller,'ai3');await finish();s=await raw();assert.equal(s.ai3Battlefield[0].tapped,true);assert.equal(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),false);clean(s);
 console.log('PASS: An opposing creature gains and controls the death trigger, returning to its owner while the caster alone loses life.');
}finally{cdp.close();}
