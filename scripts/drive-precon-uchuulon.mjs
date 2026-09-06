import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),opp={library:['Forest','Swamp','Island']};
const waitTarget=()=>cdp.until(`return !!window.__chuckle.state.pendingZoneTarget;`,10000,'announced graveyard target');
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&!s.pendingZoneTarget)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'end-step triggers resolve');
const powers=()=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return s.playerBattlefield.filter(c=>c.name==='Uchuulon').map(c=>effectiveStats(s,c).power);`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const copy of [true,false]){
  const spec={...base,name:'uchuulon-'+copy,phase:'end',player:{...opp,battlefield:['Uchuulon','Sludge Monster','Spellskite'],graveyard:['Sun Titan']},ai:opp,ai2:opp,ai3:{...opp,graveyard:['Anger','Sol Ring']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);await waitTarget();assert.deepEqual(await powers(),[3]);
  await cdp.evaluate(copy?`window.__chuckle.do.zoneTarget('Anger','ai3');`:`window.__chuckle.do.zoneTargets();`);await resolveAll();
  assert.deepEqual(await powers(),copy?[4,4]:[3]);assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),copy?1:0);
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);saved.phase='main1';await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.deepEqual(await powers(),copy?[4,4]:[3]);
  console.log('PASS: Human '+(copy?'exiles AI3’s creature and creates a copy; both become 4/4':'chooses no target and creates no copy')+', with power and token characteristics retained through scenario reload.');
 }
 const spec={...base,name:'uchuulon-shared-target',phase:'end',player:{...opp,battlefield:['Uchuulon','Uchuulon']},ai:opp,ai2:opp,ai3:{...opp,graveyard:['Anger']}};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
 for(let n=0;n<2;n++){await waitTarget();await cdp.evaluate(`window.__chuckle.do.zoneTarget('Anger','ai3');`);}
 await resolveAll();assert.deepEqual(await powers(),[3,3,3]);assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),1);
 console.log('PASS: Two Uchuulon triggers target the same graveyard card; only the first to resolve creates a token.');
}finally{cdp.close();}
