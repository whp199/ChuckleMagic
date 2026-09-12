import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-damage-tokens')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label,advance=false)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&(${advance}||s.stack.length)&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolve stack');
const treasureCount=(s,side='player')=>s[side+'Battlefield'].filter(c=>c.isToken&&/Treasure/.test(c.typeLine)).length;
const capture=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Combat Treasure triggers');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Grizzly Bears'],hand:['The Reaver Cleaver','Sol Ring'],mana:{R:1,C:5}});await cdp.evaluate("window.__chuckle.do.cast('The Reaver Cleaver');");await progress("s.stack.some(i=>i.card.name==='The Reaver Cleaver')",'paid Cleaver');await finish();
 await cdp.evaluate("window.__chuckle.do.activate('The Reaver Cleaver');");await progress("!!p",'equip target prompt');let s=await raw();const prompt=await cdp.evaluate('return window.__chuckle.do.prompt();');
 if(prompt.kind==='abilityPicker'){await cdp.evaluate("document.querySelector('[id^=btn-ability-]').click();");await progress("p?.kind==='targeting'||p?.kind==='zoneTarget'",'equip target');}
 await cdp.evaluate("const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget('Grizzly Bears','player');else window.__chuckle.do.target('Grizzly Bears','player');");await progress('s.stack.length>0','paid equip');await finish();
 await progress("s.currentPhase==='declareAttackers'",'attack step',true);await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai3');");await progress("s.stack.some(i=>i.card.ability?.grantedDamageTokens)",'Cleaver damage trigger',true);await capture();await finish();s=await raw();assert.equal(treasureCount(s),3);assert.equal(s.ai3Life,37);
 await progress("s.currentPhase==='main2'",'second main',true);await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");await progress("s.stack.some(i=>i.card.name==='Sol Ring')",'Treasure-funded spell');await finish();assert.equal(treasureCount(await raw()),2);
 console.log('PASS: Paid Cleaver and equip casts lead to a saved combat trigger; the resulting Treasures pay for a real spell.');
 await load({battlefield:['Old Gnawbone','Grizzly Bears']},{phase:'declareAttackers'});await cdp.evaluate("window.__chuckle.do.attack('Old Gnawbone','Grizzly Bears','ai3');");await progress("s.stack.filter(i=>i.card.originalCard?.name==='Old Gnawbone').length===2",'two Gnawbone triggers',true);await finish();s=await raw();assert.equal(treasureCount(s),9);assert.equal(s.ai3Life,31);
 console.log('PASS: Old Gnawbone and a Bear connect in one combat and create nine Treasures through two separate triggers.');
 await load({battlefield:['Grizzly Bears']},{phase:'declareAttackers',ai3:{...empty,battlefield:[{name:'The Reaver Cleaver',attachedToName:'Grizzly Bears',attachedToSeat:'player'}]}});await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai3');");await progress("s.stack.some(i=>i.card.ability?.grantedDamageTokens)",'opponent-owned Equipment trigger',true);s=await raw();assert.equal(s.stack.at(-1).controller,'player');await finish();s=await raw();assert.equal(treasureCount(s),3);assert.equal(treasureCount(s,'ai3'),0);
 console.log('PASS: The equipped creature’s controller receives Treasures when the fourth seat owns and controls the Equipment.');
 await load({battlefield:['Grizzly Bears',{name:'The Reaver Cleaver',attachedToName:'Grizzly Bears',attachedToSeat:'player'}]},{phase:'declareAttackers',ai3:{...empty,battlefield:[{name:'Narset, Parter of Veils',counters:{loyalty:2}}]}});
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears');");await cdp.until("return [...document.querySelectorAll('[id^=btn-attack-target-]')].some(b=>b.innerText.includes('Narset'));",5000,'planeswalker attack choice');await cdp.evaluate("[...document.querySelectorAll('[id^=btn-attack-target-]')].find(b=>b.innerText.includes('Narset')).click();");await cdp.evaluate("window.__chuckle.do.confirmAttackers();");
 await progress("s.stack.some(i=>i.card.ability?.grantedDamageTokens)",'planeswalker damage trigger',true);await finish();s=await raw();assert.equal(treasureCount(s),3);assert.equal(s.ai3Life,40);assert.equal(s.ai3Graveyard.some(c=>c.name==='Narset, Parter of Veils'),true);assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
 console.log('PASS: Attacking Narset through the real target picker creates Treasures for planeswalker damage, even when that damage removes Narset.');
}finally{cdp.close();}
