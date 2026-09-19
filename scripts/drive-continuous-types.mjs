import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-continuous-types.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')};
const scenario=player=>({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty});
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const restore=async label=>{const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(label)});`);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario({battlefield:['Maskwood Nexus',{name:'Realmwalker',chosenType:'Elf'},{name:"Herald's Horn",chosenType:'Elf'},'Forest'],library:['Grizzly Bears',...empty.library]}))});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress("s.stack.some(i=>i.card.name==='Grizzly Bears')",'discounted top cast');let s=await read();assert.equal(s.stack.at(-1).castFrom,'library');assert.equal(s.playerBattlefield.find(c=>c.name==='Forest').tapped,true);
 await restore('Nexus library cast with tribal discount');await progress('!s.stack.length&&!p','Bear resolves');s=await read();assert.equal(s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length,1);
 console.log('PASS: Maskwood makes the top Bear eligible for Realmwalker’s Elf permission and Herald’s Horn reduces its actual payment to one Forest.');
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario({battlefield:['Maskwood Nexus','Forest','Forest','Swamp'],hand:['Harald, King of Skemfar'],library:['Forest','Grizzly Bears',...empty.library]}))});`)).ok,true);
 await cdp.evaluate("window.__chuckle.do.cast('Harald, King of Skemfar');");await progress("s.stack.some(i=>i.card.name==='Harald, King of Skemfar')",'Harald cast');await restore('Nexus Harald cast before resolution');await progress('s.isSearchingLibrary','Harald search picker');
 const finds=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(el=>el.dataset.searchCard);');assert.ok(finds.includes('Grizzly Bears'));assert.ok(!finds.includes('Forest'));
 await cdp.evaluate(`document.querySelector('[data-search-card="Grizzly Bears"]').click();`);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection/.test(b.textContent)&&!b.disabled);",10000,'selected Bear');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");await progress('!s.isSearchingLibrary&&!s.stack.length&&!p','Harald choice completes');s=await read();assert.ok(s.playerHand.some(c=>c.name==='Grizzly Bears'));assert.equal(s.playerBattlefield.filter(c=>/Forest|Swamp/.test(c.name)&&c.tapped).length,3);
 console.log('PASS: after restoring Harald’s cast, the human’s real picker offers a Bear as an Elf and puts it in hand.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{cdp.close();}
