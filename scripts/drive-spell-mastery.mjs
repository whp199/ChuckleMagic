import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/pod-spell-mastery.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const NAME="Nissa's Pilgrimage",cdp=await connect(),empty={library:Array(12).fill('Forest')};
const raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=graveyard=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,hand:[NAME],mana:{G:1,C:2},graveyard},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const cast=async()=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(NAME)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(NAME)});`,5000,'paid spell');await progress("s.pendingResolutionChoice?.resumeKey==='splitLandSearch'",'Forest search');};
const pick=async ids=>{for(const id of ids)await cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'selection ready');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");};
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Spell mastery search');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const finish=()=>progress('!s.pendingResolutionChoice&&!s.stack.length','spell resolved');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load(['Lightning Bolt','Swords to Plowshares']);await cast();let s=await raw();assert.equal(s.pendingResolutionChoice.max,3);assert.equal(s.playerManaPool.G,0);assert.equal(s.playerManaPool.C,0);await save();s=await raw();const ids=s.pendingResolutionChoice.cards.slice(0,3).map(c=>c.instanceId);await pick(ids);await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='battlefield';",5000,'destination choice');await save();assert.equal(await cdp.evaluate("return document.getElementById('btn-cost-confirm').disabled;"),true);await pick([ids[2]]);await finish();s=await raw();assert.equal(s.playerBattlefield[0].instanceId,ids[2]);assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerHand.length,2);assert.ok(s.playerGraveyard.some(c=>c.name===NAME));clean(s);
 console.log('PASS: Spell mastery searches three, saves both choices, and puts the selected Forest onto the battlefield tapped with two in hand.');
 await load(['Lightning Bolt']);await cast();s=await raw();assert.equal(s.pendingResolutionChoice.max,2);await pick([s.pendingResolutionChoice.cards[0].instanceId]);await finish();s=await raw();assert.equal(s.playerBattlefield.length,1);assert.equal(s.playerHand.length,0);assert.equal(s.playerBattlefield[0].tapped,true);clean(s);
 console.log('PASS: One graveyard spell leaves the search limit at two; finding only one Forest puts it onto the battlefield.');
 await load([]);await cast();await pick([]);await finish();s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerLibrary.length,12);assert.ok(s.playerGraveyard.some(c=>c.name===NAME));clean(s);
 console.log('PASS: Failing to find completes the search and disposes of the spell without a fallback.');
}finally{cdp.close();}
