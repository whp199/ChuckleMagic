import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-board-conditions')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Guardian Project'],hand:['Grizzly Bears'],mana:{G:2}});await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress('s.stack.length>0','Bear paid');await finish();let s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.playerHand[0].name,'Forest');
 await load({battlefield:['Guardian Project'],hand:['Grizzly Bears'],graveyard:['Grizzly Bears'],mana:{G:2}});await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");await progress('s.stack.length>0','duplicate Bear paid');await finish();assert.equal((await raw()).playerHand.length,0);
 console.log('PASS: Guardian Project draws for the distinct creature and refuses a duplicate name in the controller’s graveyard.');
 await load({battlefield:['Forest','Island','Swamp','Mountain','Plains','Wastes'],hand:['Field of the Dead']});await cdp.evaluate("window.__chuckle.do.playLand('Field of the Dead');");await progress('s.stack.length>0','Field trigger');await finish();s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,1);assert.match(s.playerBattlefield.find(c=>c.isToken).typeLine,/Zombie/);assert.equal(s.playerBattlefield.find(c=>c.name==='Field of the Dead').tapped,true);
 console.log('PASS: Playing Field of the Dead as the seventh land name creates exactly one Zombie and enters tapped.');
 await load({battlefield:['Land Tax','Forest'],library:['Forest','Mountain','Swamp','Grizzly Bears']},{phase:'upkeep',ai3:{...empty,battlefield:['Island','Swamp']}});
 await progress('s.isSearchingLibrary','Land Tax search');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText==='Search library').click();");await cdp.until('return document.querySelectorAll("[data-search-card]").length>0;',5000,'search candidates');const choices=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');assert.deepEqual(choices.sort(),['Forest','Mountain','Swamp']);
 for(const name of ['Forest','Mountain']){await cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);await cdp.until(`return document.querySelector('[data-search-card="${name}"]')?.getAttribute('aria-pressed')==='true'||[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Confirm Selection'));`,5000,'search pick');}
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Confirm Selection')).click();");await finish();s=await raw();assert.deepEqual(s.playerHand.map(c=>c.name).sort(),['Forest','Mountain']);assert.equal(s.playerLibrary.length,2);
 console.log('PASS: Land Tax sees the fourth seat’s larger land count, offers only basics, and allows finding two of its three permitted cards.');
 await load({battlefield:['Padeem, Consul of Innovation','Arcane Signet']},{phase:'upkeep',ai3:{...empty,battlefield:['Mind Stone']}});await progress('s.stack.length>0','Padeem tie trigger');await finish();await cdp.until("return window.__chuckle.state.currentPhase==='main1';",10000,'draw step after Padeem');assert.equal((await raw()).playerHand.length,2);
 await load({battlefield:['Padeem, Consul of Innovation','Sol Ring']},{phase:'upkeep',ai3:{...empty,battlefield:['Mind Stone']}});await cdp.until("return window.__chuckle.state.currentPhase==='main1'&&window.__chuckle.state.priorityPlayer==='player';",5000,'lower artifact upkeep');s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerHand.length,1);assert.ok(!s.logHistory.some(line=>line.includes('upkeep trigger(s)')));
 console.log('PASS: Padeem draws when its controller ties for the greatest artifact and refuses a lower mana value.');
}finally{cdp.close();}
