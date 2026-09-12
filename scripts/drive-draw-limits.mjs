import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-draw-limits')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const castDeal=async()=>{await cdp.evaluate("window.__chuckle.do.cast('Cut a Deal');");await progress("s.stack.some(i=>i.card.name==='Cut a Deal')||s.playerGraveyard.some(c=>c.name==='Cut a Deal')",'Cut a Deal is cast');await finish();};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Cut a Deal'],mana:{W:1,C:2}},{ai:{...empty,battlefield:["Alhammarret's Archive"]}});await castDeal();let s=await raw();assert.equal(s.playerHand.length,3);assert.equal(s.aiHand.length,2);assert.equal(s.ai2Hand.length,1);assert.equal(s.ai3Hand.length,1);
 console.log('PASS: Cut a Deal counts a doubled opponent once and draws three cards for the human caster.');
 await load({hand:['Cut a Deal'],mana:{W:1,C:2}},{ai3:{...empty,battlefield:['Narset, Parter of Veils']}});await castDeal();s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.aiHand.length,1);assert.equal(s.ai2Hand.length,1);assert.equal(s.ai3Hand.length,1);
 console.log('PASS: The fourth seat’s Narset restricts the human caster to one draw.');
 await load({battlefield:['Narset, Parter of Veils'],library:['Forest','Coiling Oracle','Sol Ring','Arcane Signet','Brainstorm',...Array(8).fill('Forest')]});await cdp.evaluate("window.__chuckle.do.activate('Narset, Parter of Veils');");
 await progress("p?.kind==='librarySearch'",'Narset look choice');s=await raw();assert.equal(s.playerBattlefield[0].counters.loyalty,3);
 const visible=await cdp.evaluate("return [...document.querySelectorAll('[data-search-card]')].map(e=>e.innerText);");assert.equal(visible.length,2);assert.ok(visible.every(t=>!t.includes('Forest')&&!t.includes('Coiling Oracle')&&!t.includes('Brainstorm')));
 await cdp.evaluate("[...document.querySelectorAll('[data-search-card]')].find(e=>e.innerText.includes('Sol Ring')).click();");await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Confirm Selection')&&!b.disabled);if(!b)return false;b.click();return true;",5000,'take Sol Ring');await finish();s=await raw();assert.equal(s.playerHand[0].name,'Sol Ring');assert.equal(s.playerLibrary[0].name,'Brainstorm');assert.equal(s.drawsThisTurn?.player||0,0);
 console.log('PASS: Narset pays loyalty, offers only legal cards among the top four, and takes a card without drawing or shuffling the rest of the library.');
 await load({battlefield:['Narset, Parter of Veils'],library:['Forest','Coiling Oracle','Sol Ring','Arcane Signet','Brainstorm',...Array(8).fill('Forest')]});await cdp.evaluate("window.__chuckle.do.activate('Narset, Parter of Veils');");await progress("p?.kind==='librarySearch'",'Narset optional choice');
 await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Take Nothing'));if(!b)return false;b.click();return true;",5000,'decline optional take');await finish();s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.playerLibrary[0].name,'Brainstorm');
 console.log('PASS: Narset’s optional selection can be declined while all four looked-at cards go to the bottom.');
 await load({hand:['Cut a Deal'],mana:{W:1,C:2}},{ai3:{library:[],graveyard:['Grizzly Bears'],battlefield:['Out of the Tombs']}});await castDeal();s=await raw();assert.equal(s.playerHand.length,2);assert.equal(s.ai3Hand.length,0);assert.ok(s.ai3Battlefield.some(c=>c.name==='Grizzly Bears'));
 console.log('PASS: Cut a Deal waits for a replaced draw and excludes the opponent who returned a creature instead.');
}finally{cdp.close();}
