import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-color-interaction.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=async(player,ai3={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);assert.equal(r.ok,true);};
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const stacked=name=>cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,name+' paid');
const finish=()=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",20000,'resolved stack');
const cast=async(name,mode)=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await prompt('castModalChoice');await cdp.evaluate(`window.__chuckle.do.chooseModes(${mode});`);};
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Blast on stack');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Red Elemental Blast'],mana:{R:1}},{battlefield:['Grizzly Bears','Talrand, Sky Summoner']});await cast('Red Elemental Blast',1);await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai3');");assert.equal((await cdp.evaluate('return window.__chuckle.do.prompt();')).kind,'targeting');assert.equal((await raw()).playerManaPool.R,1);
 await cdp.evaluate("window.__chuckle.do.target('Talrand, Sky Summoner','ai3');");await stacked('Red Elemental Blast');await save();await finish();let s=await raw();assert.deepEqual(s.ai3Battlefield.map(c=>c.name),['Grizzly Bears']);assert.equal(s.playerManaPool.R,0);clean(s);
 console.log('PASS: Red Elemental Blast rejects a green permanent, then pays for its selected destruction mode and preserves the blue target through capture.');
 await load({hand:['Pyroblast'],mana:{R:1},battlefield:['Talrand, Sky Summoner']},{battlefield:['Sol Ring']});await cast('Pyroblast',1);await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Sol Ring','ai3');");await stacked('Pyroblast');await finish();s=await raw();assert.ok(s.ai3Battlefield.some(c=>c.name==='Sol Ring'));assert.ok(s.playerBattlefield.some(c=>c.isToken&&/Drake/.test(c.name)));assert.equal(s.playerManaPool.R,0);clean(s);
 console.log('PASS: Pyroblast legally targets a colorless permanent, pays its cost and triggers Talrand, but leaves the permanent intact.');
 await load({hand:['Opt','Red Elemental Blast'],mana:{U:1,R:1}});await cdp.evaluate("window.__chuckle.do.cast('Opt');");await stacked('Opt');await cast('Red Elemental Blast',0);await prompt('zoneTarget');await cdp.evaluate("window.__chuckle.do.zoneTarget('Opt','player');");await stacked('Red Elemental Blast');await save();await finish();s=await raw();assert.deepEqual(s.playerGraveyard.map(c=>c.name).sort(),['Opt','Red Elemental Blast']);assert.equal(s.playerHand.length,0);assert.equal(s.playerManaPool.R,0);clean(s);
 console.log('PASS: The counter mode targets the blue spell on the stack, survives capture and prevents Opt from resolving.');
 await load({hand:["Nature's Claim",'Pyroblast'],mana:{G:1,R:1},battlefield:['Sol Ring']});await cdp.evaluate("window.__chuckle.do.cast(\"Nature's Claim\");");await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Sol Ring','player');");await stacked("Nature's Claim");await cast('Pyroblast',0);await prompt('zoneTarget');await cdp.evaluate("window.__chuckle.do.zoneTarget(\"Nature's Claim\",'player');");await stacked('Pyroblast');await finish();s=await raw();assert.equal(s.playerLife,44);assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerManaPool.R,0);clean(s);
 console.log('PASS: Pyroblast accepts a nonblue spell, resolves without countering it, and the original spell completes normally.');
}finally{cdp.close();}
