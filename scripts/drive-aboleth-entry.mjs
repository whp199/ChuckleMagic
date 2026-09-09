// Human copy decisions following actual creature-spell resolution.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Forest')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'aboleth-copy-controls',phase:'main1',priority:'player',player:empty,ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const choose=async label=>{await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.labels.includes(${JSON.stringify(label)});`,5000,'choice '+label);await click(label);await click('Resolve (1 / 1)');};
const copyChoice=()=>progress("s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'",'copy decision');
const start=async(creature='Sun Titan',originalTarget=true,extra={})=>{
 await load({player:{...empty,hand:['Aboleth Spawn'],graveyard:['Mountain'],mana:{U:1,C:2},...extra},ai3:{...empty,graveyard:originalTarget?['Sol Ring']:[]},stack:[{card:creature,controller:'ai3'}]});
 await cast('Aboleth Spawn');await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Aboleth Spawn';",5000,'flash spell above opponent creature');
 await copyChoice();const s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name==='Aboleth Spawn').length,1);
 assert.equal(s.playerManaPool.U||0,0);assert.equal(s.playerManaPool.C||0,0);return s;
};
const restore=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('aboleth-copy-choice');");assert.ok(saved.state);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);};
const resume=async stage=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.payload.stage===${JSON.stringify(stage)};`,10000,'saved copy choice');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match button');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");
 await cdp.until(`return window.__chuckle?.state.pendingResolutionChoice?.payload.stage===${JSON.stringify(stage)};`,10000,'resumed copy choice');
};
const returnMountain=async()=>{
 await choose('Target Mountain (PLAYER)');await progress("s.pendingResolutionChoice?.resumeKey==='graveyardReturn'",'copied optional return');
 await choose('Return Mountain');await finish();const s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name==='Mountain').length,1);return s;
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const accept of [true,false]){
  const before=await start('Phyrexian Rager');assert.equal(before.ai3Hand.length,0);assert.equal(before.ai3Life,40);
  await choose(accept?'Copy this ability':'Do not copy');await finish();const s=await raw();
  assert.equal(s.playerHand.length,accept?1:0);assert.equal(s.playerLife,accept?39:40);assert.equal(s.ai3Hand.length,1);assert.equal(s.ai3Life,39);
  console.log('PASS: Human flashes Aboleth above an opposing creature, then '+(accept?'copies its entry draw and life loss under their own control.':'declines without affecting the original entry ability.'));
 }
 for(const method of ['capture','resume'])for(const stage of ['accept','target']){
  await start();if(stage==='target')await choose('Copy this ability');
  if(method==='capture')await restore();else await resume(stage);
  if(stage==='accept')await choose('Copy this ability');const s=await returnMountain();
  assert.equal(s.ai3Battlefield.filter(c=>c.name==='Sol Ring').length,1);assert.equal(s.playerManaPool.U||0,0);
  console.log('PASS: '+method+' preserves the '+stage+' choice; the copied Sun Titan ability returns the human’s land and the original returns its own artifact.');
 }
 await start('Sun Titan',false);await choose('Copy this ability');await returnMountain();
 console.log('PASS: Aboleth copies a Sun Titan trigger removed for lack of original targets and gives the copy a legal human graveyard target.');
 await start('Sun Titan',true);await choose('Copy this ability');await choose('Keep all original targets');await finish();let s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name==='Mountain'),false);assert.equal(s.ai3Battlefield.some(c=>c.name==='Sol Ring'),true);
 console.log('PASS: Keeping an original graveyard target illegal for the new controller makes the copy fizzle without repicking.');
 await start('Primaris Eliminator');await choose('Copy this ability');
 await cdp.until("return document.body.innerText.includes('Destroy target creature.');",5000,'copied mode explained');
 const labels=(await raw()).pendingResolutionChoice.labels;const target=labels.find(l=>l.startsWith('Target Primaris Eliminator'));
 assert.ok(target);await mkdir('tmp/aboleth-entry',{recursive:true});const screen=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/aboleth-entry/new-target.png',Buffer.from(screen.result.data,'base64'));
 await choose(target);await finish();s=await raw();assert.equal(s.ai3Battlefield.some(c=>c.name==='Primaris Eliminator'),false);
 console.log('PASS: A human chooses a new creature target for Primaris Eliminator’s copied entry ability while retaining its original mode.');
}finally{cdp.close();}
