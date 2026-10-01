import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
// 0.51.0 — the rules ON, said outright: a sandbox_mode another drive left in a
// shared profile turned them off, and the spell went on the stack unpaid.
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
// A local fixture isolates competition between a mana tap and an Escalate tap.
const manaCreature='Escalate Mana Creature Fixture';
storage['scryfall_card_v3_'+manaCreature.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:manaCreature,typeLine:'Creature — Elf',rulesText:'{T}: Add {G}.',manaCost:'{G}',cmc:1,power:'1',toughness:'1',keywords:[],imageUrl:null,colors:['G'],colorIdentity:['G']});
const cdp=await connect(),name='Collective Effort',empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const player={...empty,hand:[name],mana:{W:2,C:1},battlefield:[{name:'Solemn Simulacrum',summoningSickness:true},{name:'Burnished Hart',summoningSickness:true}]};
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'collective-effort-controls',player,ai:empty,ai2:{...empty,battlefield:['Warlock Class']},ai3:{...empty,battlefield:['Bosh, Iron Golem']},...extra})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const click=text=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(text)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(text)});b.click();`);
const key=async(key,code=key)=>{await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key,code});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key,code});};
const begin=async modes=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await prompt('castModalChoice');
 for(const index of modes)await cdp.evaluate(`document.querySelector('[role="dialog"][aria-label="Collective Effort"]').querySelectorAll('button[aria-pressed]')[${index}].click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Continue ('));if(!b||b.disabled)throw Error('mode confirmation unavailable');b.click();`);
};
// 0.51.0 — the targeting hint toast is up while a target is being chosen
// and goes when the targeting does (it outlived it by up to four seconds).
const hint=()=>cdp.evaluate(`return document.querySelector('[data-cm-toast-tag="targeting"]')?.textContent||null;`);
const targets=async(modes,side='player')=>{
 for(const mode of modes){
  if(mode===2){await prompt('zoneTarget');await cdp.evaluate(`const {labelFor}=await import('/src/engine/seats.js');window.__chuckle.do.zoneTargets(labelFor(${JSON.stringify(side)}));`);}
  else {await prompt('targeting');assert.match(await hint()||'',/choose a target/,'the targeting hint is up while choosing');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(mode===0?'Bosh, Iron Golem':'Warlock Class')},${JSON.stringify(mode===0?'ai3':'ai2')});`);}
 }
 await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='targeting';`,5000,'targeting done');
 await cdp.until(`return !document.querySelector('[data-cm-toast-tag="targeting"]');`,1000,'the targeting hint goes with the targeting');
};
const pay=async count=>{
 if(!count)return;
 await prompt('castCost');
 for(const card of ['Solemn Simulacrum','Burnished Hart'].slice(0,count))await cdp.evaluate(`const c=[...document.querySelectorAll('[id^="cost-pick-"]')].find(c=>c.getAttribute('aria-label')===${JSON.stringify(card)});if(!c)throw Error('tap choice missing');c.click();`);
 await click('Confirm');
};
const stacked=()=>cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'spell on stack');
const resolve=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'spell resolves');
const resources=()=>cdp.evaluate(`const s=window.__chuckle.state;return {pool:s.playerManaPool,hand:s.playerHand.map(c=>c.name),stack:s.stack.length,board:s.playerBattlefield.map(c=>[c.name,!!c.tapped,c.counters||{}])};`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const modes of [[0],[1],[2],[0,1],[2,0],[1,2],[2,1,0]]){
  await load();await begin(modes);await targets(modes);await pay(modes.length-1);await stacked();
  const announced=await cdp.evaluate(`const s=window.__chuckle.state,i=s.stack.find(i=>i.card.name===${JSON.stringify(name)});return {modes:i.chosenModes,taps:s.playerBattlefield.filter(c=>c.tapped).length,pool:s.playerManaPool};`);
  assert.deepEqual(announced.modes,modes);assert.equal(announced.taps,modes.length-1);assert.equal(announced.pool.W+announced.pool.C,0);await resolve();
  const result=await cdp.evaluate(`const s=window.__chuckle.state;return {creature:s.ai3Battlefield.some(c=>c.name==='Bosh, Iron Golem'),enchantment:s.ai2Battlefield.some(c=>c.name==='Warlock Class'),counters:s.playerBattlefield.map(c=>c.counters?.['+1/+1']||0)};`);
  assert.equal(result.creature,!modes.includes(0));assert.equal(result.enchantment,!modes.includes(1));assert.deepEqual(result.counters,[modes.includes(2)?1:0,modes.includes(2)?1:0]);
  console.log('PASS: Human modes '+modes.join('/')+' announce targets, pay exactly '+(modes.length-1)+' taps, and resolve the selected effects.');
 }
 await load();const modeCancel=await resources();await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await prompt('castModalChoice');
 // 0.51.0 — Escape goes to the dialog only once it is in the DOM and holds the
 // focus: sent the instant the prompt existed, it could land before the
 // dialog's key handler (a flake: 'timed out … waiting for mode cancellation').
 await cdp.until(`const d=document.querySelector('[role="dialog"][aria-label="Collective Effort"]');return !!d&&d.contains(document.activeElement);`,5000,'the mode dialog holds the focus');
 await key('Escape');
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'mode cancellation');assert.deepEqual(await resources(),modeCancel);
 console.log('PASS: Escape cancels mode selection without spending resources.');

 await load();const costCancel=await resources();await begin([0,2]);await targets([0,2]);await prompt('castCost');
 await mkdir('tmp/collective-effort',{recursive:true});await writeFile('tmp/collective-effort/tap-cost.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 assert.equal(await cdp.evaluate(`return document.activeElement?.getAttribute('aria-label');`),'Solemn Simulacrum');
 // 0.51.0 — Space on a dialog's autofocused tile is the board peek ("View
 // battlefield"); Enter, or Space on a tile reached with Tab, selects it.
 await key('Enter');assert.equal(await cdp.evaluate(`return document.querySelector('#btn-cost-confirm').disabled;`),false);await key('Escape');
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'tap cancellation');assert.deepEqual(await resources(),costCancel);
 console.log('PASS: Keyboard selects a summoning-sick creature for Escalate; Escape cancels before any payment.');

 await load({player:{...player,mana:{W:1}}});const manaCancel=await resources();await begin([0,2]);await targets([0,2]);await pay(1);await prompt('manaPayment');await click('Cancel');
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'mana cancellation');assert.deepEqual(await resources(),manaCancel);
 console.log('PASS: Cancelling an unpayable mana cost leaves the selected Escalate creature untapped.');

 await load();await begin([2]);await targets([2],'ai3');await stacked();await resolve();
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield[0].counters?.['+1/+1'];`),1);
 assert.deepEqual((await resources()).board.map(c=>c[2]),[{},{}]);
 console.log('PASS: The counter mode targets another player and affects only that player’s creatures.');

 await load({player:{...player,hand:[],exile:[{name,castPermission:{by:'player',free:true}}],mana:{}}});
 await begin([0,1,2]);await targets([0,1,2]);await pay(2);await stacked();
 assert.equal((await resources()).board.filter(c=>c[1]).length,2);await resolve();
 assert.deepEqual((await resources()).board.map(c=>c[2]['+1/+1']),[1,1]);
 console.log('PASS: A free cast from exile still pays both Escalate creature taps for three modes.');

 for(const selected of [manaCreature,'Burnished Hart']){
  await load({player:{...player,battlefield:[manaCreature,'Burnished Hart'],mana:{W:2}}});
  const before=await resources();await begin([0,2]);await targets([0,2]);await prompt('castCost');
  await cdp.evaluate(`window.__chuckle.do.payCost(${JSON.stringify(selected)});`);
  if(selected===manaCreature){await prompt('manaPayment');await click('Cancel');await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'reserved mana cancellation');assert.deepEqual(await resources(),before);}
  else {await stacked();assert.equal((await resources()).board.filter(c=>c[1]).length,2);await resolve();assert.deepEqual((await resources()).board.map(c=>c[2]['+1/+1']),[1,1]);}
  console.log(selected===manaCreature?'PASS: A creature selected for Escalate cannot also supply the missing mana; cancellation preserves both creatures.':'PASS: Selecting the spare creature for Escalate leaves the mana creature available for a successful cast.');
 }
}finally{cdp.close();}
