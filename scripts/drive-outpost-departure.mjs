import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,6000,kind+' choice');
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingZoneTarget','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const siege=async mode=>{
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'outpost-departure-controls',phase:'main1',
  player:{...empty,battlefield:['Anger','Steel Hellkite'],hand:['Outpost Siege','Swords to Plowshares','Swords to Plowshares','Return to Nature'],mana:{W:10,R:10,C:10,G:10}},ai:empty,ai2:empty,ai3:empty})});`);
 await cast('Outpost Siege');await progress("s.pendingAsEntersChoice?.kind==='mode'",'Siege mode before entry');await click(mode);await click('Resolve (1 / 1)');await finish();
 assert.equal((await raw()).playerBattlefield.find(c=>c.name==='Outpost Siege').chosenMode,mode);
};
const remove=async name=>{await cast('Swords to Plowshares');await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},'player');`);await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Swords to Plowshares');",5000,'removal on stack');};
const target=async(name,side=null)=>{await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);await cdp.until("return !window.__chuckle.state.pendingZoneTarget;",5000,'damage target announced');};
const waiting=()=>progress('!!s.pendingZoneTarget','mandatory damage target');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await siege('Khans');await remove('Anger');await finish();let s=await raw();assert.equal(s.playerLife,42);
 assert.equal(s.logHistory.some(line=>/Outpost Siege.*Leaves Trigger|leaves the battlefield.*Outpost Siege/.test(line)),false);
 console.log('PASS: Human chooses Khans before entry; exiling a creature creates no Dragons trigger or fallback.');

 await siege('Dragons');await remove('Anger');await waiting();s=await raw();assert.equal(s.ai3Life,40);
 assert.equal(s.stack.some(i=>i.card.originalCard?.name==='Outpost Siege'&&!i.targetCardId),true);
 await target('AI3');await finish();s=await raw();assert.equal(s.ai3Life,39);assert.equal(s.playerLife,42);
 console.log('PASS: Dragons requires a human damage target before priority and deals exactly one damage on resolution.');

 await siege('Dragons');await remove('Anger');await waiting();await target('Steel Hellkite','player');await remove('Steel Hellkite');
 await waiting();await target('AI2');await finish();s=await raw();assert.equal(s.ai2Life,39);assert.equal(s.ai3Life,40);
 assert.equal(s.playerLife,47);assert.equal(s.playerExile.some(c=>c.name==='Steel Hellkite'),true);
 console.log('PASS: Exiling the damage target in response creates its own departure trigger; the old trigger fizzles without choosing another target.');

 await siege('Dragons');await remove('Anger');await waiting();await target('AI3');await cast('Return to Nature');await prompt('castModalChoice');
 await cdp.evaluate('window.__chuckle.do.chooseModes(1);');await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Outpost Siege','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Return to Nature');",5000,'source-removal response');await finish();s=await raw();
 assert.equal(s.ai3Life,39);assert.equal(s.playerGraveyard.some(c=>c.name==='Outpost Siege'),true);
 console.log('PASS: Destroying Outpost Siege in response leaves its already announced damage trigger independent of its source.');

 for(const mode of ['capture','resume']){
  await siege('Dragons');await remove('Anger');await waiting();
  if(mode==='capture'){
   const saved=await cdp.evaluate("return window.__chuckle.do.capture('outpost-target');");assert.ok(saved.state);
   assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);
  }else{
   await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return !!(await loadMatch())?.pendingZoneTarget;",10000,'saved target choice');
   await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match button');
   await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until("return !!window.__chuckle?.state.pendingZoneTarget;",10000,'restored target choice');
  }
  await target('AI2');await finish();s=await raw();assert.equal(s.ai2Life,39);assert.equal(s.playerLife,42);
  assert.equal(s.playerExile.filter(c=>c.name==='Anger').length,1);
  console.log('PASS: '+(mode==='capture'?'Exact capture':'Ordinary Resume match')+' restores the damage target choice without repeating removal or lifegain.');
 }
}finally{cdp.close();}
