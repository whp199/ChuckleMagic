import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Danse Macabre',opp={library:['Forest','Swamp','Island'],battlefield:['Anger']};
const select=async(side,name,zone='Graveyard')=>{
 await cdp.evaluate(`const c=window.__chuckle.state[${JSON.stringify(side+zone)}].find(c=>c.name===${JSON.stringify(name)});document.getElementById('cost-pick-'+c.instanceId).click();`);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const mode of ['low','high','decline','commander']){
  const isCommander=mode==='commander';
  const scenario={...base,name:'danse-'+mode,phase:'main1',player:{...opp,hand:[name],mana:{C:3,B:2}},ai:opp,ai2:opp,
   ai3:isCommander?{...opp,commander:'Vrondiss, Rage of Ancients',commanderInZone:false,battlefield:[{name:'Vrondiss, Rage of Ancients',isCommander:true}]}:opp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.cast('Danse Macabre');`);
  await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'spell cast');
  await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'sacrifice choice');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].length);`),[1,1,1,1]);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.logHistory.some(l=>l.startsWith('[Dice]'));`),false);
  assert.equal(await cdp.evaluate(`return document.body.innerText.toLowerCase().includes('before the die roll');`),true);
  await select('player','Anger','Battlefield');
  // Deterministic die only during the synchronous choice/resolution reducer.
  await cdp.evaluate(`window.__danseRandom=Math.random;Math.random=()=>${mode==='low'?0:0.99};document.getElementById('btn-cost-confirm').click();`);
  await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='return';`,5000,'return choice');
  await cdp.evaluate(`Math.random=window.__danseRandom;delete window.__danseRandom;`);
  assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),mode==='low');
  assert.equal(await cdp.evaluate(`return document.body.innerText.toLowerCase().includes('result ');`),true);
  if(isCommander){
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3CommandZone.inZone;`),false);
   await select('ai3','Vrondiss, Rage of Ancients');
  }else if(mode!=='decline'){
   await select('ai3','Anger');if(mode==='high')await select('ai2','Anger');
  }
  await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice&&window.__chuckle.state.stack.length===0;`,5000,'completed return');
  const done=await cdp.evaluate(`const s=window.__chuckle.state;return {creatures:s.playerBattlefield,spell:s.playerGraveyard.filter(c=>c.name==='Danse Macabre').length,cz:s.ai3CommandZone.inZone,rolls:s.logHistory.filter(l=>l.startsWith('[Dice]')&&l.includes('rolls')).length};`);
  assert.equal(done.creatures.length,mode==='decline'?0:mode==='high'?2:1);assert.equal(done.spell,1);assert.equal(done.rolls,1);
  if(isCommander){assert.equal(done.creatures[0].isCommander,true);assert.equal(done.creatures[0].owner,'ai3');assert.equal(done.cz,false);}
  console.log('PASS: Danse '+mode+' uses human sacrifice and return controls, rolls after simultaneous sacrifices, and resolves once.');
 }
}finally{
 await cdp.evaluate(`if(window.__danseRandom){Math.random=window.__danseRandom;delete window.__danseRandom;}`).catch(()=>{});cdp.close();
}
