import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-creature-land-grants.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario=player=>({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty});
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const restore=async label=>{const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(label)});`);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario({battlefield:['Ashaya, Soul of the Wild','Grizzly Bears'],hand:['Grizzly Bears']}))});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress("s.stack.some(i=>i.card.name==='Grizzly Bears')",'Creature Forest payment');let s=await read();assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,2);const castId=s.stack.at(-1).card.instanceId;
 await restore('Ashaya paid from creature lands');await progress('!s.stack.length&&!p','Creature land resolves');s=await read();assert.equal(s.playerBattlefield.find(c=>c.instanceId===castId).summoningSickness,true);assert.equal(s.landsPlayedThisTurn,0);
 console.log('PASS: the human casts Grizzly Bears using Ashaya and another Bear for mana; exact restore preserves payment and the arriving Bear is summoning sick.');
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario({battlefield:['Ashaya, Soul of the Wild','Tireless Provisioner'],hand:['Grizzly Bears']}))});`)).ok,true);
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress("s.stack.some(i=>i.card.originalCard?.name==='Tireless Provisioner')",'Landfall from creature entry');await restore('Ashaya creature entry landfall before resolution');
 await progress("p?.kind==='chooseOne'",'Provisioner token choice');await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] [role=button], [role=dialog] button')].find(b=>/Treasure/.test(b.getAttribute('aria-label')||b.textContent));if(!b)throw Error('No Treasure choice');b.click();");
 await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);",10000,'Selected Treasure');await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent)).click();");await progress('!s.stack.length&&!p','Landfall resolves');s=await read();assert.equal(s.playerBattlefield.filter(c=>c.isToken&&/Treasure/.test(c.typeLine)).length,1);assert.equal(s.landsPlayedThisTurn,0);
 console.log('PASS: a creature spell triggers landfall under Ashaya; after exact restore the human chooses a Treasure through the visible modal without spending a land play.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{cdp.close();}
