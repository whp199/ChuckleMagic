import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-transmute.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario=(name,phase='main1')=>({...base,phase,player:{...empty,battlefield:['Island','Island','Forest'],hand:[name],library:['Grizzly Bears','Forest','Sol Ring']},ai:empty,ai2:empty,ai3:empty});
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const pressTransmute=async()=>{await cdp.evaluate("const name=window.__chuckle.state.playerHand[0].name; const card=[...document.querySelectorAll('.mtg-card-container')].find(el=>el.textContent.includes(name));if(!card)throw Error('Missing hand card');card.click();");await cdp.until("return !!document.querySelector('[id^=btn-cycle-]');",10000,'Hand activation menu');await sleep(300);return cdp.evaluate("const b=[...document.querySelectorAll('[id^=btn-cycle-]')].find(b=>b.title.startsWith('Transmute'));if(!b)throw Error('Missing Transmute button');b.click();");};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario('Muddle the Mixture','beginCombat'))});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await pressTransmute();await cdp.until("return /sorcery-speed/.test(document.body.textContent);",10000,'Timing refusal');assert.equal((await read()).playerHand.length,1);assert.equal((await read()).playerBattlefield.filter(c=>c.tapped).length,0);
 for(const [name,pick] of [['Muddle the Mixture','Grizzly Bears'],['Tolaria West','Forest']]){
  assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario(name))});`)).ok,true);await pressTransmute();await progress('s.stack.length===1','Transmute paid');let s=await read();assert.equal(s.playerHand.length,0);assert.equal(s.playerGraveyard[0].name,name);assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,3);
  const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(name+' transmute after discard')});`);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);await progress('s.isSearchingLibrary','Transmute search');
  const finds=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(el=>el.dataset.searchCard);');assert.deepEqual(finds,[pick]);await cdp.evaluate(`document.querySelector('[data-search-card="${pick}"]').click();`);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection/.test(b.textContent)&&!b.disabled);",10000,'Selected find');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");await progress('!s.isSearchingLibrary&&!s.stack.length&&!p','Search completes');s=await read();assert.equal(s.playerHand[0].name,pick);assert.equal(s.playerLibrary.length,2);assert.equal(s.landsPlayedThisTurn,0);
  console.log(`PASS: ${name} pays and discards through the visible Transmute button, restores the activated ability, and the search offers only ${pick}.`);
 }
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{cdp.close();}
