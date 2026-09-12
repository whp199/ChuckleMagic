import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-command-zone.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>progress('!s.stack.length&&!p','resolve stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Command Beacon return');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const activate=async()=>{
 await cdp.evaluate("window.__chuckle.do.activate('Command Beacon');");
 await cdp.until("return !!window.__chuckle.do.prompt()||window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Command Beacon');",5000,'Beacon activation');
 if((await cdp.evaluate('return window.__chuckle.do.prompt();'))?.kind==='abilityPicker')await cdp.evaluate("[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/commander/i.test(b.innerText)).click();");
 await progress("s.stack.some(i=>i.card.originalCard?.name==='Command Beacon')",'Beacon cost paid');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Command Beacon'],commander:'Lathril, Blade of the Elves',commanderTax:3,mana:{C:2,B:1,G:1}});await activate();let s=await raw();assert.ok(s.playerGraveyard.some(c=>c.name==='Command Beacon'));await save();await finish();s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.playerCommandZone.inZone,false);assert.equal(s.playerCommandZone.taxCount,3);
 await cdp.evaluate("window.__chuckle.do.cast('Lathril, Blade of the Elves');");await progress("s.stack.some(i=>i.card.name==='Lathril, Blade of the Elves')",'commander cast from hand');s=await raw();assert.equal(s.stack.at(-1).castFrom,'hand');await finish();s=await raw();assert.ok(s.playerBattlefield.some(c=>c.name==='Lathril, Blade of the Elves'));assert.equal(s.playerCommandZone.taxCount,3);clean(s);
 console.log('PASS: Beacon’s sacrifice and pending ability survive capture; its returned commander casts for its printed cost without resetting tax.');
 await load({battlefield:['Command Beacon'],commander:'Zellix, Sanity Flayer',background:'Haunted One',commanderTax:3,backgroundTax:5});await activate();await progress("s.pendingResolutionChoice?.resumeKey==='commanderToHand'",'commander choice');await save();s=await raw();assert.equal(s.pendingResolutionChoice.cards.length,2);assert.equal(await cdp.evaluate("return document.getElementById('btn-cost-confirm')?.disabled;"),true);
 await cdp.evaluate("const card=window.__chuckle.state.pendingResolutionChoice.cards.find(c=>c.name==='Haunted One');document.getElementById('cost-pick-'+card.instanceId).click();");await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'one commander selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await finish();s=await raw();assert.deepEqual(s.playerHand.map(c=>c.name),['Haunted One']);assert.equal(s.playerCommandZone.inZone,true);assert.equal(s.playerCommandZone.additional[0].inZone,false);assert.equal(s.playerCommandZone.additional[0].taxCount,5);clean(s);
 console.log('PASS: The saved two-commander choice moves exactly the selected Background and preserves both casting histories.');
 await load({battlefield:['Command Beacon'],commander:'Lathril, Blade of the Elves',commanderInZone:false,hand:['Lathril, Blade of the Elves']});await activate();await finish();s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.playerCommandZone.inZone,false);clean(s);
 console.log('PASS: An empty command zone resolves harmlessly and does not duplicate the commander already in hand.');
}finally{cdp.close();}
