// Reconstruct History: real human target controls, payment, and cancellation.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const names=['Sol Ring','Black Market','Fact or Fiction','Chain Reaction','Daretti, Scrap Savant'];
const cdp=await connect();
try {
  await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
  for(const pick of [true,false]) {
    const opponent={library:['Forest','Swamp','Island']};
    const scenario={...base,name:'reconstruct-'+pick,player:{hand:['Reconstruct History'],graveyard:names,library:['Forest'],mana:{W:1,R:1,C:2}},ai:opponent,ai2:opponent,ai3:opponent};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Reconstruct History');`,10000,'load');
    await cdp.evaluate(`window.__chuckle.do.cast('Reconstruct History');`);
    for(const name of names) {
      await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget'&&window.__chuckle.do.prompt().candidates.includes(${JSON.stringify(name)});`,5000,'category '+name);
      assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
      assert.deepEqual(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return {W:p.W,R:p.R,C:p.C};`),{W:1,R:1,C:2});
      if(pick)await cdp.evaluate(`const id=window.__chuckle.state.playerGraveyard.find(c=>c.name===${JSON.stringify(name)}).instanceId;document.getElementById('cost-pick-'+id).click();`);
      await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    }
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Reconstruct History');`,5000,'announced spell');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.find(i=>i.card.name==='Reconstruct History').targetGroups.length;`),pick?5:0);
    await cdp.until(`const s=window.__chuckle.state;if(s.playerExile.some(c=>c.name==='Reconstruct History'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'resolve');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.state.playerHand.map(c=>c.name);`)).sort(),pick?[...names].sort():[]);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.length;`),pick?0:5);
    console.log('PASS: Human announces '+(pick?'five separate graveyard targets':'zero targets')+' before payment; Reconstruct History resolves and exiles itself.');
  }
  const scenario={...base,name:'reconstruct-cancel',player:{hand:['Reconstruct History'],graveyard:names,library:['Forest'],mana:{W:1,R:1,C:2}}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Reconstruct History');`,10000,'cancel load');
  await cdp.evaluate(`window.__chuckle.do.cast('Reconstruct History');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'first target');
  await cdp.evaluate(`window.__chuckle.do.zoneTarget('Sol Ring');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.candidates.includes('Black Market');`,5000,'second target');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText==='Cancel').click();`);
  await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'cancel');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand[0].name;`),'Reconstruct History');
  assert.deepEqual(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return {W:p.W,R:p.R,C:p.C};`),{W:1,R:1,C:2});
  console.log('PASS: Canceling a later category leaves the spell in hand and all mana unspent.');
} finally {cdp.close();}
