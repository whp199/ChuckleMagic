import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Steel Hellkite';
const cdp=await connect();
const chooseWipe=async()=>{
 await cdp.evaluate(`window.__chuckle.do.activate('Steel Hellkite');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityPicker';`,5000,'ability picker');
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.id.startsWith('btn-ability-')&&b.innerText.includes('Destroy each nonland'));if(!b)throw new Error('Wipe missing');b.click();`);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const x of [0,2]){
  const scenario={...base,name:'steel-x-'+x,phase:'main2',player:{...opp,battlefield:[{name,combatDamageToPlayers:[{defender:'ai3',amount:5}]}],mana:{C:4}},ai:{...opp,battlefield:['Arcane Signet']},ai2:opp,
    ai3:{...opp,battlefield:['Arcane Signet','Sol Ring','Forest',{name:'Anger',isToken:true,tokenCopy:{name:'Robot Token',typeLine:'Token Artifact Creature — Robot',power:'4',toughness:'4',cmc:0,rulesText:"This token can't block."}}]}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await chooseWipe();
  await cdp.until(`return !!document.querySelector('input[type="number"]');`,5000,'X input');
  await cdp.evaluate(`const input=document.querySelector('input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(String(x))});input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Pay & (Cast|Activate)/.test(b.innerText));if(b.disabled)throw new Error('Payment disabled');b.click();`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'wipe stack');assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack[0].xValue;`),x);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.C;`),4-x);
  await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'wipe resolved');
  const names=await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.map(c=>c.name);`);assert.ok(names.includes('Forest'));assert.equal(names.includes(x===0?'Robot Token':'Arcane Signet'),false);assert.equal(await cdp.evaluate(`return window.__chuckle.state.aiBattlefield.length;`),1);
  // Capture to a scenario and reload: ids are reminted, so history must follow the source.
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  assert.ok(await cdp.evaluate(`const s=window.__chuckle.state;return s.combatPlayerDamageThisTurn.some(h=>h.sourceId===s.playerBattlefield[0].instanceId&&h.defender==='ai3');`));
  await chooseWipe();await cdp.until(`return !!document.querySelector('input[type="number"]')||!window.__chuckle.do.prompt();`,5000,'second activation blocked');
  // If the X dialog is offered, confirmation must still reject the spent activation.
  if(await cdp.evaluate(`return !!document.querySelector('input[type="number"]');`))await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Pay & (Cast|Activate)/.test(b.innerText));if(b&&!b.disabled)b.click();`);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.C;`),4-x);
  console.log('PASS: Human chooses X='+x+', destroys only AI3’s matching nonlands, and save/reload retains both combat history and the spent activation.');
 }
}finally{cdp.close();}
