import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-graveyard-grants.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')};
const scenario=player=>({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty});
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const load=async player=>{assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario(player))});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario({battlefield:['Underworld Breach','Mountain'],graveyard:['Faithless Looting','Forest','Six','Grizzly Bears']}))});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.cast('Faithless Looting');");await cdp.until("return document.querySelectorAll('[data-additional-cost-option]').length===2;",10000,'two routes');
 const labels=await cdp.evaluate("return [...document.querySelectorAll('[data-additional-cost-option]')].map(b=>b.textContent);");assert.ok(labels.some(s=>s.includes('flashback')));assert.ok(labels.some(s=>s.includes('Granted escape')));
 await cdp.evaluate("[...document.querySelectorAll('[data-additional-cost-option]')].find(b=>b.textContent.includes('Granted escape')).click();");await cdp.until("return window.__chuckle.do.prompt()?.kind==='castCost';",10000,'exile cost');
 await cdp.evaluate("window.__chuckle.do.payCost('Forest','Six','Grizzly Bears');");await progress("s.stack.some(i=>i.card.name==='Faithless Looting')",'escape cast');let s=await read();assert.equal(s.playerExile.length,3);assert.equal(s.playerBattlefield.find(c=>c.name==='Mountain').tapped,true);assert.equal(s.stack.at(-1).graveyardMode,'granted-escape');assert.equal(!!s.stack.at(-1).exileOnResolve,false);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Granted escape choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.equal((await read()).stack.at(-1).graveyardMode,'granted-escape');
 console.log('PASS: The human chooses granted escape instead of flashback, exiles exactly three other cards, pays red mana and restores the selected route.');
 await load({battlefield:['Six','Forest','Mountain'],hand:['Forest'],graveyard:['Grizzly Bears']});await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='castCost';",10000,'retrace cost');await cdp.evaluate("window.__chuckle.do.payCost('Forest');");await progress("s.stack.some(i=>i.card.name==='Grizzly Bears')",'retrace cast');s=await read();assert.equal(s.playerHand.length,0);assert.equal(s.playerGraveyard.length,1);assert.equal(s.playerGraveyard[0].name,'Forest');assert.equal(s.stack.at(-1).graveyardMode,'granted-retrace');assert.equal(s.playerExile.length,0);
 await progress('!s.stack.length&&!p','retrace resolves');s=await read();assert.equal(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),true);
 console.log('PASS: Six grants the human a real permanent retrace cast, charging a land discard and normal mana.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
