import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of [...cards,...counters])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const load=async({player={},ai3={},phase='main1'}={})=>{
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'suspend-controls',phase,priority:'player',player:{...empty,hand:['Nihilith','Phthisis','Stifle','Negate'],mana:{B:1,C:1,U:3},...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);
};
const suspend=async(name='Nihilith',button=false)=>{
 if(button){await cdp.evaluate(`const el=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent===${JSON.stringify(name)}));if(!el)throw Error('No hand card');el.click();`);await cdp.until("return !!document.querySelector('[id^=btn-suspend-]');",5000,'Suspend button');await shot('hand-action');await sleep(300);await cdp.evaluate("document.querySelector('[id^=btn-suspend-]').click();");}
 else await cdp.evaluate(`window.__chuckle.do.suspend(${JSON.stringify(name)});`);
 await cdp.until(`return window.__chuckle.state.playerExile.some(c=>c.name===${JSON.stringify(name)})||window.__chuckle.do.prompt()?.kind==='manaPayment';`,5000,'suspend committed');
};
const capture=async()=>{const s=await cdp.evaluate("return window.__chuckle.do.capture('suspend-controls');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(s)});`)).ok,true);assert.deepEqual(await raw(),s.state);};
const resume=async condition=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'saved choice');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'resumed choice');};
// Seed the last upkeep with one counter using an exact capture. All subsequent
// payments, responses, choices and combat declarations use player handlers.
const upkeep=async(count=1)=>{
 await cdp.evaluate(`const c=window.__chuckle.do.capture('last-suspend-upkeep');c.state.playerExile=c.state.playerExile.map(card=>({...card,counters:{time:${count}}}));c.state.currentPhase='upkeep';const {beginPhaseTriggers}=await import('/src/engine/mutations.js');c.state=beginPhaseTriggers(c.state);return await window.__chuckle.do.load(c);`);
};
const castOffer=()=>progress("p?.kind==='resolutionCast'",'Suspend free-cast offer');
const free=async accept=>{await castOffer();await cdp.evaluate(`window.__chuckle.do.chooseModes(${accept?0:1});`);await cdp.until("return window.__chuckle.do.prompt()?.kind!=='resolutionCast';",5000,'free-cast answer committed');};
const counterChoice=()=>progress("s.pendingResolutionChoice?.resumeKey==='suspendCounter'",'Nihilith counter choice');
const chooseCounter=async accept=>{await counterChoice();const before=await cdp.evaluate(`const p=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(${accept?0:1});return JSON.stringify(p);`);await cdp.until(`return JSON.stringify(window.__chuckle.state.pendingResolutionChoice)!==${JSON.stringify(before)};`,5000,'counter choice committed');};
const millOpponent=()=>cdp.evaluate("const c=window.__chuckle.do.capture('opposing-graveyard');const {applyMutations}=await import('/src/engine/mutations.js');c.state=applyMutations(c.state,[{type:'MILL',controller:'ai3',amount:1}],'ai3');return await window.__chuckle.do.load(c);");
const stifle=async()=>{await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'Stifle committed');};
const shot=async name=>{await mkdir('tmp/suspend',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/suspend/${name}.png`,Buffer.from(r.result.data,'base64'));};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await suspend('Nihilith',true);let s=await raw();assert.equal(s.playerExile[0].counters.time,7);assert.equal(s.playerManaPool.B,0);assert.equal(s.stack.length,0);assert.equal(s.priorityPlayer,'player');await capture();await resume('s.playerExile.some(c=>c.name==="Nihilith"&&c.counters.time===7)');
 console.log('PASS: The hand Suspend button pays the printed cost, retains priority, and preserves all seven exile counters through capture and Resume match.');
 await load({player:{mana:{}}});const before=await raw();await suspend();await prompt('manaPayment');await shot('payment');await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await cdp.until('return !window.__chuckle.do.prompt();',5000,'cancelled payment');s=await raw();assert.deepEqual(s.playerHand,before.playerHand);assert.deepEqual(s.playerManaPool,before.playerManaPool);assert.equal(s.playerExile.length,0);
 console.log('PASS: An unaffordable Suspend opens the mana picker; Escape cancels without spending mana or exiling a card.');
 await load();await suspend();await upkeep(7);await stifle();await finish();assert.equal((await raw()).playerExile[0].counters.time,7);
 console.log('PASS: The upkeep counter-removal ability uses the stack and can be countered by Stifle.');
 await load();await suspend();await upkeep();await progress("s.stack.at(-1)?.card.suspend?.action==='cast'",'last-counter trigger');assert.equal((await raw()).playerExile[0].counters.time||0,0);await stifle();await finish();assert.equal((await raw()).playerExile[0].castPermission,undefined);
 console.log('PASS: Removing the final time counter creates a separate counterable cast trigger; Stifle leaves the card exiled without casting permission.');
 await load();await suspend();await upkeep();await castOffer();await shot('free-cast');await capture();await resume('!!s.pendingResolutionCast?.suspendHaste');await free(true);await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Nihilith');assert.deepEqual(s.playerBattlefield[0].suspendHaste,{controller:'player'});assert.equal(s.playerBattlefield[0].summoningSickness,true);
 await cdp.evaluate("const c=window.__chuckle.do.capture('suspend-attack');c.state.currentPhase='declareAttackers';c.state.priorityPlayer='player';return await window.__chuckle.do.load(c);");await cdp.evaluate("window.__chuckle.do.attack('Nihilith','ai3');");await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Nihilith'&&c.attackingPlayer==='ai3');",5000,'hasty attack');
 console.log('PASS: The final-counter casting offer survives capture and Resume match, casts Nihilith free, and lets the newly entered creature attack immediately.');
 await load();await suspend();await upkeep();await free(false);await finish();s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerExile[0].castPermission,undefined);assert.equal(s.playerExile[0].counters.time||0,0);
 console.log('PASS: Declining the optional free cast leaves Nihilith exiled with no time counters and no lingering permission.');
 await load();await suspend();await millOpponent();await counterChoice();await shot('graveyard-choice');await capture();await resume('s.pendingResolutionChoice?.resumeKey==="suspendCounter"');await chooseCounter(false);await finish();assert.equal((await raw()).playerExile[0].counters.time,7);await millOpponent();await chooseCounter(true);await finish();assert.equal((await raw()).playerExile[0].counters.time,6);
 console.log('PASS: Each opposing graveyard arrival offers an optional counter removal; the saved choice can be declined and a later choice accepted.');
 await load({ai3:{battlefield:[{name:'Zellix, Sanity Flayer',counters:{'+1/+1':2}}]}});await suspend('Phthisis');assert.equal((await raw()).playerExile[0].counters.time,5);await upkeep();await castOffer();const freeMana=(await raw()).playerManaPool;await free(true);await prompt('targeting');await shot('phthisis-target');await cdp.evaluate("window.__chuckle.do.target('Zellix, Sanity Flayer','ai3');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Phthisis';",5000,'Phthisis target committed');assert.deepEqual((await raw()).playerManaPool,freeMana);await finish();s=await raw();assert.equal(s.ai3Battlefield.length,0);assert.equal(s.ai3Life,31);assert.equal(s.playerGraveyard.some(c=>c.name==='Phthisis'),true);
 console.log('PASS: Suspended Phthisis asks for a creature target when cast, destroys it, and charges its controller the final power plus toughness.');
 await load({player:{mana:{B:4,C:3}},ai3:{battlefield:[{name:'Zellix, Sanity Flayer',permanentKeywords:['indestructible']}]}});await cdp.evaluate("window.__chuckle.do.cast('Phthisis');");await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Zellix, Sanity Flayer','ai3');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Phthisis';",5000,'normal Phthisis');await finish();s=await raw();assert.equal(s.ai3Battlefield.length,1);assert.equal(s.ai3Life,35);assert.equal(s.playerManaPool.B,0);
 console.log('PASS: Normally cast Phthisis pays seven mana and still causes life loss when the target is indestructible.');
 await load();await suspend('Phthisis');await upkeep();await free(true);await cdp.until("return !!window.__chuckle.do.prompt();",5000,'unavailable target choice');assert.equal((await raw()).stack.some(i=>i.card.name==='Phthisis'),false);
 console.log('PASS: Suspend can exile Phthisis without any legal targets, but its later free cast cannot put an untargeted spell on the stack.');
}finally{cdp.close();}
