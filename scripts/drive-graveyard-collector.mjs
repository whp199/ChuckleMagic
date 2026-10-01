import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...cards,...counters])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),lorcan='Lorcan, Warlock Collector',victim='Nihilith',empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const offer=()=>progress("s.pendingResolutionChoice?.resumeKey==='graveyardCollection'",'collector life choice');
const load=async({player={},ai={},ai2={},ai3={},phase='main1'}={})=>{
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'collector-controls',phase,priority:'player',player:{...empty,battlefield:[lorcan],hand:['Terminate','Terminate','Stifle','Cleansing Nova'],mana:{B:5,R:5,U:3,C:5,W:5},...player},ai:{...empty,...ai},ai2:{...empty,...ai2},ai3:{...empty,battlefield:[victim],...ai3}})});`);
};
const cast=async(name,target,side='ai3')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
 if(target){await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'spell target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(side)});`);}
 await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name===${JSON.stringify(name)};`,5000,'spell committed');
};
const choose=async accept=>{await offer();await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${accept?0:1});`);await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'life choice committed');};
const capture=async()=>{const c=await cdp.evaluate("return window.__chuckle.do.capture('collector-controls');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(c)});`)).ok,true);assert.deepEqual(await raw(),c.state);};
const resume=async condition=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'saved choice');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'resumed choice');};
const shot=async name=>{await mkdir('tmp/lorcan',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/lorcan/${name}.png`,Buffer.from(r.result.data,'base64'));};
const seed=body=>cdp.evaluate(`const c=window.__chuckle.do.capture('collector-arrival');${body}return await window.__chuckle.do.load(c);`);
const mill=()=>seed("const {applyMutations}=await import('/src/engine/mutations.js');c.state=applyMutations(c.state,[{type:'MILL',controller:'ai3',amount:1}],'ai3');");
const menu=async(name,action)=>{
 await cdp.evaluate(`const el=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(n=>n.textContent===${JSON.stringify(name)}));if(!el)throw Error('No card menu');el.click();`);
 await cdp.until(`return !!document.querySelector('[id^=btn-${action}-]');`,5000,'card action');await sleep(300);
 await cdp.evaluate(`document.querySelector('[id^=btn-${action}-]').click();`);
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cast('Terminate',victim);await offer();await shot('life-choice');await capture();await resume('s.pendingResolutionChoice?.resumeKey==="graveyardCollection"');await choose(true);await finish();let s=await raw();
 assert.equal(s.playerLife,34);assert.equal(s.ai3Graveyard.length,0);assert.equal(s.playerBattlefield.find(c=>c.name===victim).owner,'ai3');assert.deepEqual(s.playerBattlefield.find(c=>c.name===victim).permanentAddedTypes,['Warlock']);
 assert.equal(await cdp.evaluate("return !!document.querySelector('[data-added-types]');"),true);await shot('collected-warlock');
 console.log('PASS: An opposing death offers the printed life payment, survives capture and Resume match, returns the owner’s card under player control, and displays its granted Warlock type.');
 await load();await cast('Terminate',victim);await choose(false);await finish();s=await raw();assert.equal(s.playerLife,40);assert.equal(s.ai3Graveyard[0].name,victim);
 console.log('PASS: Declining the payment leaves the creature in its owner’s graveyard and spends no life.');
 await load();await cast('Terminate',victim);await progress("!!s.stack.at(-1)?.card.graveyardCollection",'counterable collector trigger');await cast('Stifle');await finish();s=await raw();assert.equal(s.playerLife,40);assert.equal(s.ai3Graveyard[0].name,victim);
 console.log('PASS: Lorcan’s collection is a separate stack ability that Stifle can counter before any life is paid.');
 await load();await cast('Terminate',victim);await progress("!!s.stack.at(-1)?.card.graveyardCollection",'pending collector');await cast('Terminate',lorcan,'player');await choose(true);await finish();s=await raw();assert.equal(s.playerLife,34);assert.equal(s.playerBattlefield.length,1);
 await menu(victim,'destroy');await cdp.until("return window.__chuckle.state.playerBattlefield.length===0;",5000,'collected departure');s=await raw();assert.equal(s.ai3Graveyard[0].name,victim);assert.equal(s.ai3Graveyard[0].permanentAddedTypes,undefined);
 console.log('PASS: Removing Lorcan does not stop an existing trigger; the collected creature keeps Warlock until a later card-menu destruction returns it to its owner’s graveyard.');
 await load({ai:{battlefield:['Sol Ring']},ai3:{battlefield:[],library:['Phyrexian Revoker',...empty.library]}});await mill();await choose(true);await progress('!!s.pendingAsEntersChoice','Revoker entry name');assert.equal((await raw()).playerLife,40);await shot('returned-revoker');await capture();await resume('s.pendingAsEntersChoice?.deferredMutation?.mutation?.entryLifePayment===2');
 await cdp.evaluate("const b=[...document.querySelectorAll('[data-card-name-option]')].find(b=>b.dataset.cardNameOption==='Sol Ring');if(!b)throw Error('Sol Ring option missing');b.click();");await cdp.evaluate("document.querySelector('#btn-card-name-confirm').click();");await finish();s=await raw();assert.equal(s.playerLife,38);assert.equal(s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker').chosenCardName,'Sol Ring');
 console.log('PASS: A collected Revoker asks for a name before entry, preserves the unfinished choice through capture and Resume match, and charges life exactly once.');
 await load({player:{battlefield:[lorcan,'Prosper, Tome-Bound']},ai3:{battlefield:[]}});await menu('Prosper, Tome-Bound','destroy');await cdp.until("return window.__chuckle.state.playerExile.some(c=>c.name==='Prosper, Tome-Bound');",5000,'native Warlock exiled');assert.equal((await raw()).playerGraveyard.length,0);
 console.log('PASS: The real card-menu destruction exiles a native Warlock, even one Lorcan never collected.');
 await load({player:{battlefield:[lorcan,{name:victim,owner:'ai3',permanentAddedTypes:['Warlock']}]},ai3:{battlefield:[]}});await cdp.evaluate("window.__chuckle.do.cast('Cleansing Nova');");await cdp.until("return !!window.__chuckle.do.prompt();",5000,'wipe mode');await cdp.evaluate("window.__chuckle.do.chooseModes(0);");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Cleansing Nova';",5000,'wipe cast');await finish();s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(s.ai3Exile[0].name,victim);assert.equal(s.playerGraveyard.some(c=>c.name===lorcan),true);assert.equal(s.playerLife,40);
 console.log('PASS: A cast board wipe exiles the collected Warlock while Lorcan dies in the same event, without creating a collection trigger.');
 await load({player:{life:5}});await cast('Terminate',victim);await finish();s=await raw();assert.equal(s.playerLife,5);assert.equal(s.ai3Graveyard[0].name,victim);
 console.log('PASS: An unaffordable life payment resolves without opening an impossible choice or moving the card.');
 await load({ai3:{battlefield:[],library:['Island',victim,...empty.library]}});await mill();await finish();assert.equal((await raw()).playerLife,40);await mill();await choose(true);await finish();s=await raw();assert.equal(s.playerLife,34);assert.deepEqual(s.ai3Graveyard.map(c=>c.name),['Island']);
 console.log('PASS: Milling a noncreature produces no collection choice; milling a creature offers the same payment and return as a death.');
 await load({player:{battlefield:[lorcan,victim]}});await seed("c.state.currentPhase='declareBlockers';c.state.blocksDeclared=true;c.state.blockTriggersFired=true;c.state.blocksDeclaredBy={ai3:true};const a=c.state.playerBattlefield.find(c=>c.name==='Nihilith'),b=c.state.ai3Battlefield[0];a.attacking=true;a.attackingPlayer='ai3';a.blockedBy=[b.instanceId];b.blocking=a.instanceId;");await cdp.evaluate("const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(!b)throw Error('Combat button missing');b.click();");await choose(true);await finish();s=await raw();assert.equal(s.playerLife,34);assert.equal(s.playerBattlefield.find(c=>c.name===victim).owner,'ai3');assert.equal(s.playerGraveyard.some(c=>c.name===victim),true);
 console.log('PASS: Advancing a real combat damage step announces one collection choice for the opposing casualty and preserves the different card owners.');
 await load({ai3:{battlefield:[],library:[victim,...empty.library]}});await mill();await seed("const {applyMutations}=await import('/src/engine/mutations.js');c.state=applyMutations(c.state,[{type:'MOVE_CARD',cardId:c.state.ai3Graveyard[0].instanceId,to:'hand'}],'ai3');");await offer();assert.match((await raw()).pendingResolutionChoice.choiceNote,/has left the graveyard/);await choose(true);await finish();s=await raw();assert.equal(s.playerLife,34);assert.equal(s.ai3Hand[0].name,victim);assert.equal(s.playerBattlefield.length,1);
 console.log('PASS: If the card leaves before resolution, the prompt explains the outcome and an optional life payment cannot return the missing object.');
}finally{cdp.close();}
