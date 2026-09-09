import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const precons=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const extra=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/haunted-one.json',import.meta.url),'utf8')).cards.map(c=>({
 name:c.name,typeLine:c.type_line,rulesText:c.oracle_text,manaCost:c.mana_cost,keywords:c.keywords,cmc:c.cmc,power:c.power,toughness:c.toughness}));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of [...precons,...extra])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Forest')},zellix='Zellix, Sanity Flayer';
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const manaTotal=s=>['W','U','B','R','G','C'].reduce((n,c)=>n+(s.playerManaPool[c]||0),0);
const load=(player={},phase='main1')=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'haunted-one-controls',phase,priority:'player',player:{...empty,commander:zellix,commanderInZone:false,battlefield:[{name:zellix,isCommander:true},'Haunted One','Aboleth Spawn'],hand:[],mana:{C:6,B:6,R:6},...player},ai:empty,ai2:empty,ai3:empty})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget&&!window.__chuckleFlags.commanderChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const waiting=()=>cdp.until("return window.__chuckle.state.stack.some(i=>i.card.grantedTap?.kind==='hauntedOne');",5000,'commander tap trigger');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const activateZellix=async()=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(zellix)});`);await prompt('zoneTarget');
 await cdp.evaluate("const p=window.__chuckle.do.prompt();window.__chuckle.do.zoneTarget(p.candidates.find(n=>/AI2/.test(n))||p.candidates[0]);");await waiting();
};
const capture=async()=>{
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('haunted-one-choice');");assert.ok(saved.state);
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);
};
const resume=async condition=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'saved Haunted One state');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'restored match');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:[{name:zellix,isCommander:true},'Aboleth Spawn'],hand:['Haunted One']});await cast('Haunted One');await finish();
 assert.equal((await raw()).stack.length,0);const beforeMana=manaTotal(await raw());await activateZellix();let s=await raw();
 assert.equal(s.stack[0].card.isAbility,true);assert.equal(s.stack.at(-1).card.grantedTap.kind,'hauntedOne');assert.equal(manaTotal(s),beforeMana-1);
 assert.equal(s.playerBattlefield.find(c=>c.name===zellix).undying,undefined);await capture();await finish();s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name===zellix).tempPower,2);assert.equal(s.playerBattlefield.find(c=>c.name==='Aboleth Spawn').undying,true);
 console.log('PASS: A human casts Haunted One, pays and targets Zellix’s activation, restores its pending trigger, then gains the bonus on resolution.');

 await load();await activateZellix();await resume("s.stack.some(i=>i.card.grantedTap?.kind==='hauntedOne')");await waiting();await finish();
 assert.equal((await raw()).playerBattlefield.find(c=>c.name===zellix).tempPower,2);
 console.log('PASS: Ordinary Resume match preserves the tap trigger and the paid activated ability beneath it.');

 await load({},'declareAttackers');await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(zellix)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await waiting();
 s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===zellix).attacking,true);assert.equal(s.playerBattlefield.find(c=>c.name===zellix).undying,undefined);await finish();
 assert.equal((await raw()).playerBattlefield.find(c=>c.name===zellix).undying,true);
 console.log('PASS: Declaring an attacker creates a response window before Haunted One grants the combat bonus.');

 await load({},'declareAttackers');const vigilant=await cdp.evaluate("return window.__chuckle.do.capture('vigilance-fixture');");vigilant.state.playerBattlefield.find(c=>c.name===zellix).vigilance=true;
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(vigilant)});`);await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(zellix)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await cdp.until('return window.__chuckle.state.attackersDeclared;',5000,'vigilant attack declared');s=await raw();assert.equal(s.stack.some(i=>i.card.grantedTap),false);assert.equal(s.playerBattlefield.find(c=>c.name===zellix).tapped,false);
 console.log('PASS: A vigilant commander attacks without tapping or triggering Haunted One.');

 const marwyn='Marwyn, the Nurturer';
 await load({commander:marwyn,battlefield:[{name:marwyn,isCommander:true},'Haunted One'],hand:['Sol Ring'],mana:{}});await cast('Sol Ring');await waiting();s=await raw();
 assert.equal(s.stack[0].card.name,'Sol Ring');assert.equal(s.stack.filter(i=>i.card.grantedTap).length,1);await finish();
 console.log('PASS: Automatic mana payment taps Marwyn and stacks Haunted One above the fully paid spell.');

 await load({commander:marwyn,battlefield:[{name:marwyn,isCommander:true},'Haunted One'],hand:['Sol Ring'],mana:{}});await cdp.evaluate(`window.__chuckle.do.tap(${JSON.stringify(marwyn)});`);await waiting();await finish();assert.equal(manaTotal(await raw()),1);await cast('Sol Ring');s=await raw();
 assert.equal(s.stack.filter(i=>i.card.grantedTap).length,0);assert.equal(s.stack.at(-1).card.name,'Sol Ring');assert.equal(manaTotal(s),0);await finish();
 console.log('PASS: A human floats mana, then spends it without generating a second tap trigger.');

 for(const method of ['capture','resume']){
  const name='Sivriss, Nightmare Speaker';await load({commander:name,battlefield:[{name,isCommander:true},'Haunted One','Solemn Simulacrum']});
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await prompt('abilityCost');await cdp.evaluate("window.__chuckle.do.payCost('Solemn Simulacrum');");
  await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='triggerOrder';",5000,'tap and death ordering');
  s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name==='Solemn Simulacrum'),true);assert.equal(s.playerGraveyard.find(c=>c.name==='Solemn Simulacrum').undying,undefined);
  if(method==='capture')await capture();else await resume("s.pendingResolutionChoice?.resumeKey==='triggerOrder'");
  await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='triggerOrder';",5000,'restored ordering');
  await mkdir('tmp/haunted-taps',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/haunted-taps/trigger-order.png',Buffer.from(shot.result.data,'base64'));
  assert.match(await cdp.evaluate("const s=window.__chuckle.state;return document.getElementById('cost-pick-'+s.stack.find(i=>i.card.grantedTap).instanceId).textContent;"),/Haunted One[\s\S]*undying/);
  await cdp.evaluate("const s=window.__chuckle.state;document.getElementById('cost-pick-'+s.stack.find(i=>i.card.grantedTap).instanceId).click();");
  await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'selected trigger');
  await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await progress("s.playerBattlefield.find(c=>c.name==='Sivriss, Nightmare Speaker')?.undying===true",'tap bonus resolves first');
  s=await raw();assert.equal(s.stack.some(i=>i.card.isAbility),true);assert.equal(s.playerGraveyard.some(c=>c.name==='Solemn Simulacrum'),true);
  console.log('PASS: '+method+' preserves the human’s choice to resolve Haunted One before the sacrificed creature’s death trigger; the sacrificed creature never gains undying.');
 }

 await load({hand:['Terminate']});await activateZellix();await cast('Terminate');await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(zellix)},'player');`);
 await progress('!!window.__chuckleFlags.commanderChoice','commander removal response');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Return to Command Zone/i.test(b.textContent)).click();");await cdp.until('return !window.__chuckleFlags.commanderChoice;',5000,'commander returned');await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===zellix),false);assert.equal(s.playerBattlefield.find(c=>c.name==='Aboleth Spawn').undying,true);
 console.log('PASS: Removing the commander in response prevents its protection but the existing trigger still grants undying to its controller’s other Horrors.');
}finally{cdp.close();}
