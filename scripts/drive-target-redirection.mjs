import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'target-redirection-controls',phase:'main1',player:{...empty,battlefield:['Spellskite','Steel Hellkite'],hand:['Swords to Plowshares'],mana:{W:10,U:5,C:20,R:10},...extra},ai:empty,ai2:empty,ai3:empty})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,7000,kind+' choice');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const choose=async index=>{const labels=(await raw()).pendingResolutionChoice.labels;await click(labels[index]);await click('Resolve (1 / 1)');};
const targetRemoval=async name=>{await cast('Swords to Plowshares');await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},'player');`);await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Swords to Plowshares');",5000,'removal committed');};
const activate=async(value='life')=>{
 await cdp.evaluate("window.__chuckle.do.activate('Spellskite');");await prompt('manaPayment');
 await cdp.evaluate(`const el=document.querySelector('[data-phyrexian-choice="0"]');el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));`);
 await cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Pay.*Activate/.test(b.textContent)&&!b.disabled);`,5000,'payment enabled');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Pay.*Activate/.test(b.textContent)).click();");await prompt('zoneTarget');
};
const targetStack=async name=>{await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)});`);await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.originalCard?.name==='Spellskite');",5000,'Spellskite activated');};
const occurrence=()=>progress("s.pendingResolutionChoice?.resumeKey==='targetRedirection'",'target occurrence choice');
const divided=async()=>{
 await load({hand:['Bogardan Hellkite']});await cast('Bogardan Hellkite');await progress('!!s.pendingZoneTarget','damage targets');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Steel Hellkite','AI2');");
 await cdp.until("return !!document.getElementById('btn-divide-damage');",5000,'damage division');
 await cdp.evaluate("const inputs=[...document.querySelectorAll('input[type=number]')];const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;[3,2].forEach((n,i)=>{setter.call(inputs[i],String(n));inputs[i].dispatchEvent(new Event('input',{bubbles:true}));inputs[i].dispatchEvent(new Event('change',{bubbles:true}));});");
 await cdp.until("return !document.getElementById('btn-divide-damage')?.disabled;",5000,'division enabled');await cdp.evaluate("document.getElementById('btn-divide-damage').click();");
 await cdp.until("return !window.__chuckle.state.pendingZoneTarget;",5000,'division locked');
 await activate();const s=await raw();await targetStack(s.stack.find(i=>i.card.originalCard?.name==='Bogardan Hellkite').card.name);await occurrence();
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const value of ['life','mana']){
  await load();await targetRemoval('Steel Hellkite');await activate(value);assert.equal((await raw()).playerLife,40);await targetStack('Swords to Plowshares');
  let s=await raw();assert.equal(s.playerLife,value==='life'?38:40);assert.equal(s.playerManaPool.U,value==='mana'?4:5);
  await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Steel Hellkite'),true);assert.equal(s.playerExile.some(c=>c.name==='Spellskite'),true);
  console.log('PASS: Human responds to removal, chooses its stack target, pays '+value+' once, and protects Steel Hellkite.');
 }
 await load();await targetRemoval('Steel Hellkite');await activate();await click('Cancel');await cdp.until("return !window.__chuckle.do.prompt();",5000,'target choice canceled');
 let s=await raw();assert.equal(s.playerLife,40);assert.equal(s.playerManaPool.U,5);assert.equal(s.stack.length,1);
 console.log('PASS: Canceling the stack-target choice leaves payment and the original spell untouched.');

 await load({hand:['Sol Ring']});await cast('Sol Ring');await activate();await targetStack('Sol Ring');await finish();s=await raw();
 assert.equal(s.playerLife,38);assert.equal(s.playerBattlefield.some(c=>c.name==='Sol Ring'),true);assert.equal(s.playerBattlefield.some(c=>c.name==='Spellskite'),true);
 console.log('PASS: A human can target a targetless spell; Spellskite spends its cost and changes nothing.');

 await load({hand:['Swords to Plowshares','Swords to Plowshares']});await targetRemoval('Steel Hellkite');await activate();await targetStack('Swords to Plowshares');await targetRemoval('Spellskite');await finish();s=await raw();
 assert.equal(s.playerExile.some(c=>c.name==='Spellskite'),true);assert.equal(s.playerExile.some(c=>c.name==='Steel Hellkite'),true);
 console.log('PASS: Removing Spellskite in response prevents the earlier activation from redirecting removal.');

 await divided();let capture=await cdp.evaluate("return window.__chuckle.do.capture('redirection-occurrence');");assert.ok(capture.state);
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);assert.deepEqual(await raw(),capture.state);
 await mkdir('tmp/target-redirection',{recursive:true});const screen=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/target-redirection/occurrence-picker.png',Buffer.from(screen.result.data,'base64'));
 await choose(1);await finish();s=await raw();assert.equal(s.playerLife,38);assert.equal(s.ai2Life,40);
 assert.equal(s.playerBattlefield.find(c=>c.name==='Steel Hellkite').damageMarked,3);assert.equal(s.playerBattlefield.find(c=>c.name==='Spellskite').damageMarked,2);
 console.log('PASS: A restored human choice changes only the selected divided-damage target, retaining both assigned amounts.');

 await divided();await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey==='targetRedirection';",10000,'saved occurrence choice');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match button');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until("return window.__chuckle?.state.pendingResolutionChoice?.resumeKey==='targetRedirection';",10000,'resumed occurrence');
 await choose(0);await finish();s=await raw();assert.equal(s.playerLife,38);assert.equal(s.ai2Life,38);assert.equal(s.playerBattlefield.find(c=>c.name==='Spellskite').damageMarked,3);
 assert.equal(s.playerBattlefield.find(c=>c.name==='Steel Hellkite').damageMarked||0,0);
 console.log('PASS: Ordinary Resume match preserves the occurrence choice and paid cost, then redirects exactly one damage assignment.');
}finally{cdp.close();}
