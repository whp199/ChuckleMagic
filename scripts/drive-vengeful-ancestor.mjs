import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')},name='Vengeful Ancestor';
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,battlefield:['Grizzly Bears']},...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const goaders=()=>cdp.evaluate("const s=window.__chuckle.state,c=s.ai3Battlefield.find(c=>c.name==='Grizzly Bears');const {goadersOf}=await import('/src/engine/goad.js');return goadersOf(s,c);");
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[name],mana:{R:4}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await progress("s.pendingZoneTarget?.sourceCardName==='Vengeful Ancestor'",'entry goad target');
 await cdp.evaluate("const capture=window.__chuckle.do.capture('ancestor-goad');await window.__chuckle.do.load(capture);");await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','ai3');");await finish();assert.deepEqual(await goaders(),['player']);
 console.log('PASS: Casting Vengeful Ancestor offers a goad target, the pending announcement survives capture and restore, and the fourth seat’s Bear is goaded.');
 await load({battlefield:[name]},{phase:'declareAttackers'});await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(name)},'ai3');`);await progress("s.pendingZoneTarget?.sourceCardName==='Vengeful Ancestor'",'attack goad target');await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears','ai3');");await finish();assert.deepEqual(await goaders(),['player']);assert.ok(!(await raw()).logHistory.some(l=>l.includes('[Enactor]')));
 console.log('PASS: Attacking with Vengeful Ancestor announces and resolves a new goad target without an enactor fallback.');
}finally{cdp.close();}
