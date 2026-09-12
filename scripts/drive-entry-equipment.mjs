import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-entry-equipment.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p?.kind==='mayGate'){window.__chuckle.do.chooseModes(0);return false;}if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const choose=async label=>{
 await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText===${JSON.stringify(label)});`,5000,'attachment option');
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)}).click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1')&&!b.disabled);",5000,'attachment chosen');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1')).click();");
};
const target=(name='Grizzly Bears',side='player')=>cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
const save=async()=>{const s=await cdp.evaluate("return window.__chuckle.do.capture('Entry attachment');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(s)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Sram, Senior Edificer','Grizzly Bears'],hand:['Mithril Coat'],mana:{C:3}},{ai3:{...empty,battlefield:['Sram, Senior Edificer']}});
 await cdp.evaluate("window.__chuckle.do.cast('Mithril Coat');");await progress("s.pendingZoneTarget?.sourceCardName==='Mithril Coat'",'Coat target');assert.deepEqual((await cdp.evaluate('return window.__chuckle.do.prompt();')).candidates,['Sram, Senior Edificer']);await save();await target('Sram, Senior Edificer');await finish();let s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Mithril Coat').attachedTo,s.playerBattlefield.find(c=>c.name==='Sram, Senior Edificer').instanceId);
 console.log('PASS: Paid Mithril Coat offers only the human’s legendary creature, preserves its target announcement in a capture, and attaches after responses.');
 await load({battlefield:['Grizzly Bears'],hand:['Hammer of Nazahn'],mana:{C:4}});await cdp.evaluate("window.__chuckle.do.cast('Hammer of Nazahn');");await progress("s.pendingZoneTarget?.sourceCardName==='Hammer of Nazahn'",'Hammer target');await target();await progress("s.pendingResolutionChoice?.resumeKey==='entryAttachment'",'optional Hammer attachment');await save();await choose('Attach Equipment');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Hammer of Nazahn').attachedTo,s.playerBattlefield.find(c=>c.name==='Grizzly Bears').instanceId);
 console.log('PASS: Hammer of Nazahn’s own entry gives a saved optional attachment choice and attaches to the announced creature.');
 await load({battlefield:["Sigarda's Aid",'Grizzly Bears','Sol Ring'],hand:['Shadowspear']},{activePlayer:'ai3',priority:'player'});await cdp.evaluate("window.__chuckle.do.cast('Shadowspear');");await progress("s.pendingZoneTarget?.sourceCardName===\"Sigarda's Aid\"",'Aid flash attachment');await target();await progress("s.pendingResolutionChoice?.resumeKey==='entryAttachment'",'decline Aid');await choose('Leave as is');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Shadowspear').attachedTo,undefined);
 console.log('PASS: Sigarda’s Aid permits an Equipment cast during the fourth seat’s turn and lets the human decline attachment.');
 await load({battlefield:["Sigarda's Aid",'Grizzly Bears','Forest','Forest'],hand:['Shadowspear',"Nature's Claim"]});await cdp.evaluate("window.__chuckle.do.cast('Shadowspear');");await progress("s.pendingZoneTarget?.sourceCardName===\"Sigarda's Aid\"",'Aid target before removal');await target();await cdp.until("return window.__chuckle.state.priorityPlayer==='player'&&!window.__chuckle.state.pendingZoneTarget;",5000,'response priority');await cdp.evaluate("window.__chuckle.do.cast(\"Nature's Claim\");");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Claim target');await cdp.evaluate("window.__chuckle.do.target(\"Sigarda's Aid\",'player');");await progress("s.pendingResolutionChoice?.resumeKey==='entryAttachment'",'Aid removed but trigger resolves');assert.equal((await raw()).playerBattlefield.some(c=>c.name==="Sigarda's Aid"),false);await choose('Attach Equipment');await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Shadowspear').attachedTo,s.playerBattlefield.find(c=>c.name==='Grizzly Bears').instanceId);assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
 console.log('PASS: Removing Sigarda’s Aid with a response spell leaves its announced attachment trigger intact.');
}finally{cdp.close();}
