import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
// 0.51.0 — Untap all is a sandbox tool now (the lane offers it in sandbox only).
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'true'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Swamp','Island']};
// 0.51.0 — the profile is shared with the drives that run after this one, and
// a sandbox_mode left 'true' turned the rules off for the next one that did
// not set it (drive-precon-collective-effort spent nothing for its spell).
// Whatever this profile held before is put back at the end.
const prior=await cdp.evaluate(`return location.origin===${JSON.stringify(new URL(APP_URL).origin)}?localStorage.getItem('sandbox_mode'):null;`).catch(()=>null);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const seats of [2,4]){
  const scenario={...base,name:'grouped-lands',seats:base.seats.slice(0,seats),player:{...empty,battlefield:['Mountain',{name:'Swamp',tapped:true},'Swamp']},ai:empty,ai2:empty,ai3:empty};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  const before=await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.instanceId).sort();`);
  assert.equal(before.length,3);
  await cdp.evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Untap all (sandbox)').click();`);
  await cdp.until(`return !!document.querySelector('button[aria-label="Expand 2 Swamp lands"]');`,5000,'visible group count');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.instanceId).sort();`),before);
  assert.equal(await cdp.evaluate(`return document.querySelectorAll('[data-cm-land-fan]').length;`),1);
  assert.equal(await cdp.evaluate(`return document.querySelector('[data-cm-land-count]').getBoundingClientRect().width>20;`),true);
  assert.equal(await cdp.evaluate(`return parseFloat(getComputedStyle(document.querySelector('[data-cm-land-count]')).fontSize)>=11;`),true);
  await cdp.evaluate(`document.querySelector('button[aria-label="Expand 2 Swamp lands"]').click();`);
  await cdp.until(`return !document.querySelector('[data-cm-land-count]');`,5000,'expanded group');
  assert.equal(await cdp.evaluate(`const ids=window.__chuckle.state.playerBattlefield.map(c=>c.instanceId);return ids.filter(id=>document.querySelector('[data-cm-card="'+id+'"]')).length;`),3);
  await cdp.evaluate(`window.__chuckle.do.tap('Swamp');`);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.filter(c=>c.tapped).length===1;`,5000,'individual land tapped');
  assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.map(c=>c.instanceId).sort();`),before);
  console.log(`PASS: ${seats}-seat grouped lands show an offset card and readable count; expansion and tapping preserve all three lands.`);
 }
}finally{
 await cdp.evaluate(`${prior==null?"localStorage.removeItem('sandbox_mode')":`localStorage.setItem('sandbox_mode',${JSON.stringify(prior)})`};return true;`).catch(()=>{});
 cdp.close();
}
