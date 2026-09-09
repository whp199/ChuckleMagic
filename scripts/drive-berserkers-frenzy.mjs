import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const cadence=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/war-cadence.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const name="Berserker's Frenzy",empty={library:Array(20).fill('Island')};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...cards,...counters,...cadence])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`,25000,label);
const load=async({player={},ai={},ai2={},ai3={},...rest}={})=>{
 const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'frenzy-controls',phase:'main1',priority:'player',player:{...empty,battlefield:['Anger'],hand:[name,'Negate'],mana:{C:10,R:4,U:4},...player},ai:{...empty,battlefield:['Solemn Simulacrum'],...ai},ai2:{...empty,...ai2},ai3:{...empty,...ai3},...rest})});`);assert.equal(result.ok,true);
};
const choose=async answer=>{await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(answer)});`);await sleep(120);};
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell committed');};
const rolled=async value=>{
 await cdp.evaluate(`window.__frenzyRandom=window.__frenzyRandom||Math.random;Math.random=()=>${(value-.5)/20};`);
 await cast(name);await progress(value<15?"s.pendingResolutionChoice?.resumeKey==='frenzyRequired'":"!!s.blockChooser",'Frenzy rolled');
 await cdp.evaluate('Math.random=window.__frenzyRandom;');
};
const finish=()=>progress('!s.stack.length&&!p','resolved spell');
const capture=async()=>{const c=await cdp.evaluate("return window.__chuckle.do.capture('frenzy-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(c)});`)).ok,true);assert.deepEqual(await raw(),c.state);};
const resume=async key=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)};`,10000,'choice saved');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until(`return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)};`,10000,'restored choice');};
const seed=body=>cdp.evaluate(`const c=window.__chuckle.do.capture('frenzy-fixture');${body}return await window.__chuckle.do.load(c);`);
const shot=async file=>{await mkdir('tmp/frenzy',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/frenzy/${file}.png`,Buffer.from(r.result.data,'base64'));};
const attack=async()=>{await progress("s.currentPhase==='declareAttackers'",'attack step');await cdp.evaluate("window.__chuckle.do.attack('Anger','ai');");};
const blockerChoice=()=>progress("s.pendingResolutionChoice?.resumeKey==='chosenBlocks'",'replacement blocker chooser');
const assign=async(blockerName,attackerName)=>{
 await choose(0);let s=await raw();assert.equal(s.pendingResolutionChoice.payload.stage,'blocker');const b=s.pendingResolutionChoice.cards.find(c=>c.name===blockerName);assert.ok(b);await choose([b.instanceId]);
 s=await raw();assert.equal(s.pendingResolutionChoice.payload.stage,'attacker');const a=s.pendingResolutionChoice.cards.find(c=>c.name===attackerName);assert.ok(a);await choose([a.instanceId]);
};
const clickAction=async label=>{
 await cdp.evaluate(`const dialog=document.querySelector('[role="dialog"]');[...dialog.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)}).click();`);await sleep(100);
 await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.startsWith('Continue')).click();");await sleep(150);
};
const clickCard=async cardName=>{
 const id=await cdp.evaluate(`return window.__chuckle.state.pendingResolutionChoice.cards.find(c=>c.name===${JSON.stringify(cardName)}).instanceId;`);
 await cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-') }+${JSON.stringify(id)}).click();`);await sleep(100);
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await sleep(150);
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const restore of ['capture','resume']){
  await load();await rolled(14);let s=await raw();const result=s.stack.find(i=>i.frenzyRoll).frenzyRoll.result;assert.equal(result,14);await shot('required-blockers');
  if(restore==='capture')await capture();else await resume('frenzyRequired');s=await raw();await choose([s.aiBattlefield[0].instanceId]);await finish();
  s=await raw();assert.equal(s.aiBattlefield[0].mustBlockThisTurn,1);assert.equal(s.playerGraveyard.some(c=>c.name===name),true);assert.equal(s.logHistory.filter(l=>/rolls.*d20/.test(l)).length,1);
  console.log('PASS: '+restore+' preserves the already-rolled low result and the human’s choice of required blockers.');
 }
 await load();await rolled(1);await choose([]);await finish();assert.equal((await raw()).aiBattlefield[0].mustBlockThisTurn,undefined);
 console.log('PASS: The human can choose no creatures after a low roll.');
 await load();await cast(name);await cast('Negate');await finish();let s=await raw();assert.equal(s.blockChooser,undefined);assert.equal(s.logHistory.some(l=>/rolls.*d20/.test(l)),false);
 console.log('PASS: A countered Frenzy consumes its casting cost but never rolls or changes blocking.');
 await load();await rolled(14);s=await raw();await choose([s.aiBattlefield[0].instanceId]);await finish();await attack();await progress('s.blocksDeclared','required AI blocks');s=await raw();assert.equal(s.aiBattlefield[0].blocking,s.playerBattlefield.find(c=>c.name==='Anger').instanceId);
 console.log('PASS: An AI defender declares the required block through the normal combat flow.');
 for(const restore of ['capture','resume']){
  await load();await rolled(15);await attack();await blockerChoice();assert.equal((await raw()).pendingResolutionChoice.controller,'player');await shot('choose-opponents-blockers');
  await choose(0);s=await raw();await choose([s.aiBattlefield[0].instanceId]);if(restore==='capture')await capture();else await resume('chosenBlocks');
  s=await raw();await choose([s.pendingResolutionChoice.cards.find(c=>c.name==='Anger').instanceId]);await choose(2);await progress('s.blocksDeclared','chosen blocks committed');s=await raw();assert.equal(s.aiBattlefield[0].blocking,s.playerBattlefield.find(c=>c.name==='Anger').instanceId);
  console.log('PASS: '+restore+' preserves the high-roll chooser while assigning an opponent’s blocker to a specific attacker.');
 }
 await load();await rolled(20);await attack();await blockerChoice();await assign('Solemn Simulacrum','Anger');await choose(1);await choose(2);await progress('s.blocksDeclared','no blocks committed');s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Anger').blockedBy.length,0);
 console.log('PASS: The high-roll chooser can clear a draft and legally choose no blockers.');
 await load({phase:'declareAttackers',activePlayer:'ai',player:{battlefield:['Solemn Simulacrum']},ai:{battlefield:[{name:'Anger',attacking:'player'}]}});await rolled(14);s=await raw();await choose([s.playerBattlefield[0].instanceId]);await finish();await progress("s.currentPhase==='declareBlockers'",'human block window');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Blocks/.test(b.textContent)).click();");await sleep(150);assert.equal((await raw()).blocksDeclaredBy?.player,undefined);
 await cdp.evaluate("window.__chuckle.do.block('Solemn Simulacrum','Anger');");await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Blocks/.test(b.textContent)).click();");await progress('!!s.blocksDeclaredBy?.player','required human block committed');
 console.log('PASS: The human cannot confirm no blocks while a legal block is required; assigning the creature permits confirmation.');
 await load({phase:'main2'});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await sleep(200);s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerHand.some(c=>c.name===name),true);
 console.log('PASS: The human cast control refuses Frenzy in the postcombat main phase before spending mana.');
 await load();await rolled(20);const named=await cdp.evaluate('return window.__chuckle.do.save();');assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(named)});`)).ok,true);assert.equal((await raw()).blockChooser.controller,'player');await seed('c.state.turnNumber++;');
 assert.equal(await cdp.evaluate("const {blockChooserFor}=await import('/src/engine/blockingControl.js');return blockChooserFor(window.__chuckle.state,'ai');"),'ai');
 console.log('PASS: Named scenarios preserve the blocker chooser, whose permission ends on a later turn.');
 await load({ai:{battlefield:[{name:'Solemn Simulacrum',mustBlockThisTurn:1}]}});await rolled(20);await attack();await blockerChoice();
 await clickAction('Confirm blocks');assert.equal(await cdp.evaluate("return document.querySelector('[role=dialog]').textContent.includes('required to block');"),true);
 await clickAction('Assign a blocker');await clickCard('Solemn Simulacrum');await clickCard('Anger');
 assert.equal(await cdp.evaluate("return document.querySelector('[role=dialog]').textContent.includes('Solemn Simulacrum blocks Anger');"),true);await shot('block-draft');
 await clickAction('Confirm blocks');await progress('s.blocksDeclared','button-driven blocks');
 console.log('PASS: Real chooser buttons show refused requirements, reset the card selection between steps, display the draft and commit the legal block.');
 for(const x of [0,2]){
  await load({player:{battlefield:['War Cadence'],hand:[],mana:{R:8}}});
  await cdp.evaluate("window.__chuckle.do.activate('War Cadence');");await cdp.until("return !!document.querySelector('input[type=number]');",5000,'Cadence X');
  await cdp.evaluate(`const input=document.querySelector('input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(String(x))});input.dispatchEvent(new Event('input',{bubbles:true}));`);await sleep(100);
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Pay & Activate/.test(b.textContent)).click();");
  await cdp.until('return window.__chuckle.state.stack.length===1;',5000,'Cadence activation');s=await raw();assert.equal(s.stack[0].xValue,x);assert.equal(s.playerManaPool.R,7-x);
  await finish();assert.equal((await raw()).blockTaxes.at(-1).amount,x);
  console.log('PASS: Human activates War Cadence with X='+x+', pays the chosen amount and resolves the turn-wide blocking cost.');
 }
 const tax=[{controller:'ai',sourceName:'War Cadence',amount:2}];
 const humanTax=async()=>{
  await load({phase:'declareBlockers',activePlayer:'ai',priority:'player',blockTaxes:tax,
   player:{battlefield:['Solemn Simulacrum'],hand:[],mana:{C:4}},ai:{battlefield:[{name:'Anger',attacking:'player'}]}});
  await cdp.evaluate("window.__chuckle.do.block('Solemn Simulacrum','Anger');");await sleep(100);
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Blocks/.test(b.textContent)).click();");
  await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='chosenBlocksTax';",5000,'human blocking payment');
 };
 for(const restore of ['capture','resume']){
  await humanTax();if(restore==='capture')await capture();else await resume('chosenBlocksTax');await shot('blocking-payment');
  await clickAction('Pay {2} and block');await progress('s.blocksDeclared','paid blocks');s=await raw();assert.equal(s.playerManaPool.C,2);assert.equal(s.playerBattlefield[0].blocking,s.aiBattlefield[0].instanceId);
  console.log('PASS: '+restore+' preserves the human blocking-payment prompt; real buttons pay once and declare the proposed block.');
 }
 await humanTax();await clickAction('Decline and choose new blocks');assert.equal((await raw()).pendingResolutionChoice.resumeKey,'chosenBlocks');
 await clickAction('Confirm blocks');await progress('s.blocksDeclared','declined blocking payment');s=await raw();assert.equal(s.playerManaPool.C,4);assert.equal(s.aiBattlefield[0].blockedBy.length,0);
 console.log('PASS: Declining the blocking cost spends no mana and permits a fresh proposal of no blocks.');
 await load({blockTaxes:tax,ai:{battlefield:['Solemn Simulacrum','Sol Ring']}});await rolled(20);await attack();await blockerChoice();await assign('Solemn Simulacrum','Anger');await choose(2);await progress('s.blocksDeclared','Frenzy defender pays');s=await raw();assert.equal(s.aiManaPool.C,0);assert.equal(s.aiBattlefield.find(c=>c.name==='Sol Ring').tapped,true);assert.equal(s.aiBattlefield[0].blocking,s.playerBattlefield[0].instanceId);
 console.log('PASS: Frenzy’s human chooser assigns an opponent’s blocker and the defending AI pays its own blocking cost.');
 await load({blockTaxes:tax});await rolled(20);await attack();await blockerChoice();await assign('Solemn Simulacrum','Anger');await choose(2);
 s=await raw();assert.equal(s.pendingResolutionChoice.resumeKey,'chosenBlocks');assert.ok(s.pendingResolutionChoice.choiceNote.includes('cannot pay'));assert.ok(!s.blocksDeclared);
 await choose(2);await progress('s.blocksDeclared','unaffordable block replaced');assert.equal((await raw()).playerBattlefield[0].blockedBy.length,0);
 console.log('PASS: An unaffordable cost returns control to Frenzy’s chooser for a new proposal without committing free blocks.');
 await load({blockTaxes:tax});const taxSave=await cdp.evaluate('return window.__chuckle.do.save();');assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(taxSave)});`)).ok,true);
 assert.equal((await raw()).blockTaxes[0].amount,2);await seed('c.state.turnNumber++;');assert.equal(await cdp.evaluate("const {blockTaxFor}=await import('/src/engine/blockCosts.js');return blockTaxFor(window.__chuckle.state);"),0);
 console.log('PASS: Named scenarios preserve the resolved blocking cost and its expiration on a later turn.');
}finally{await cdp.evaluate('if(window.__frenzyRandom)Math.random=window.__frenzyRandom;').catch(()=>{});cdp.close();}
