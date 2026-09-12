import assert from 'node:assert/strict';
import{readFile,writeFile}from'node:fs/promises';
import{connect,openApp,APP_URL}from'./lib/cdp.mjs';
const fixture=(await Promise.all(['edhrec-paid-mana','edhrec-eternalize'].map(async n=>JSON.parse(await readFile(new URL(`../src/engine/__tests__/fixtures/${n}.json`,import.meta.url),'utf8')).cards))).flat();
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')},name='Selvala, Heart of the Wilds';
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Selvala');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const activate=async()=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await cdp.until("return window.__chuckle.state.pendingManaAllocation?.amount===5;",5000,'paid allocation');};
const allocate=async mana=>{
 for(const [color,count] of Object.entries(mana))await cdp.evaluate(`const input=document.querySelector('input[aria-label="${color} mana"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${count});input.dispatchEvent(new Event('input',{bubbles:true}));`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent==='Add mana'&&!b.disabled);",5000,'valid allocation');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Add mana').click();");await cdp.until('return !window.__chuckle.state.pendingManaAllocation;',5000,'mana added');
};
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'paid spell');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:[name,{name:'Grizzly Bears',counters:{'+1/+1':3}}],mana:{G:1}});await activate();let s=await raw();assert.equal(s.playerManaPool.G,0);assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.stack.length,0);await save();
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingManaAllocation?.amount===5;",10000,'allocation autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return window.__chuckle?.state?.pendingManaAllocation?.amount===5;',10000,'allocation resumed');await allocate({White:1,Blue:1,Black:1,Red:1,Green:1});s=await raw();for(const color of 'WUBRG')assert.equal(s.playerManaPool[color],1);assert.equal(s.playerBattlefield[0].tapped,true);clean(s);
 console.log('PASS: Selvala pays green and taps before the numeric color choice, then capture and ordinary Resume preserve the paid state and mixed mana.');
 await load({battlefield:[name,'Nyxbloom Ancient'],mana:{G:1}});await activate();assert.equal((await raw()).pendingManaAllocation.manaMultiplier,3);await cdp.evaluate("document.documentElement.dataset.theme='high-contrast';");assert.match(await cdp.evaluate('return document.body.innerText;'),/Each mana you choose produces 3 mana/);await writeFile('/tmp/chuckle-selvala-high-contrast.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));await allocate({Blue:3,Red:2});s=await raw();assert.equal(s.playerManaPool.U,9);assert.equal(s.playerManaPool.R,6);assert.equal(s.playerManaPool.G,0);clean(s);
 console.log('PASS: Nyxbloom’s visible multiplier produces nine blue and six red from five selected mana, using the high-contrast controls.');
 for(const answer of [0,1]){
  await load({hand:['Wulfgar of Icewind Dale'],mana:{C:3,R:1,G:1}},{ai2:{...empty,battlefield:[name]}});await cast('Wulfgar of Icewind Dale');await progress("s.pendingResolutionChoice?.resumeKey==='greatestPowerDraw'",'opposing Selvala draw');s=await raw();assert.equal(s.pendingResolutionChoice.controller,'player');assert.equal(s.stack.at(-1).controller,'ai2');await save();await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${answer});`);await finish();s=await raw();assert.equal(s.playerHand.length,answer===0?1:0);assert.equal(s.ai2Hand.length,0);clean(s);
  console.log(`PASS: A paid creature entering under human control can ${answer===0?'accept':'decline'} an opposing Selvala’s draw, including capture.`);
 }
 await load({hand:['Grizzly Bears'],mana:{C:1,G:1}},{ai2:{...empty,battlefield:[name]}});await cast('Grizzly Bears');await finish();s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.playerBattlefield[0].name,'Grizzly Bears');clean(s);
 console.log('PASS: A creature tied with Selvala resolves its trigger without offering or drawing a card.');
 await load({battlefield:[name,'Island'],hand:['Wulfgar of Icewind Dale','Stifle'],mana:{C:3,R:1,G:1}});await cast('Wulfgar of Icewind Dale');await progress("s.stack.some(i=>i.card.ability?.effects?.some(e=>e.kind==='entryGreatestPowerDraw'))&&s.priorityPlayer==='player'",'draw trigger priority');await cast('Stifle');await finish();s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.playerBattlefield.length,3);clean(s);
 console.log('PASS: A real paid Stifle counters the entry trigger before Selvala can offer a draw.');
}finally{cdp.close();}
