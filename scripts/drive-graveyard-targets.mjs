// Human trigger announcement, responses and optional returns with public precons.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'graveyard-target-controls',phase:'main1',player:empty,ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const choose=async label=>{await click(label);await click('Resolve (1 / 1)');};
const target=async name=>{await progress(`p?.kind==='zoneTarget'`,'announced graveyard target');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},'player');`);await cdp.until(`return !window.__chuckle.state.pendingZoneTarget&&window.__chuckle.do.prompt()?.kind!=='zoneTarget';`,5000,'target committed');};
const optional=()=>progress(`s.pendingResolutionChoice?.resumeKey==='graveyardReturn'`,'optional return on resolution');
const restore=async()=>{const capture=await cdp.evaluate("return window.__chuckle.do.capture('graveyard-target-choice');");assert.ok(capture.state);const loaded=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`);assert.equal(loaded.ok,true);assert.deepEqual(await raw(),capture.state);return capture;};
const titan=async(extra={})=>{await load({player:{...empty,hand:['Sun Titan'],graveyard:['Sol Ring','Mountain'],mana:{W:2,C:4},...extra}});await cast('Sun Titan');};
const autosaveResume=async resumeKey=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return ${resumeKey==='target'?'s?.pendingZoneTarget':'s?.pendingResolutionChoice?.resumeKey===\'graveyardReturn\''};`,10000,'saved pending choice');
 await cdp.navigate(APP_URL);await cdp.until(`return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));`,10000,'Resume match button');
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();`);
 await cdp.until(`return !!window.__chuckle?.do;`,10000,'resumed table');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await titan();await progress(`!!s.pendingZoneTarget`,'target choice before response');await restore();await target('Sol Ring');
 let s=await raw();assert.equal(s.stack.at(-1).targetCardId,s.playerGraveyard.find(c=>c.name==='Sol Ring').instanceId);assert.equal(s.pendingResolutionChoice==null,true);
 await optional();await restore();await mkdir('tmp/graveyard-targets',{recursive:true});const screen=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/graveyard-targets/return-choice.png',Buffer.from(screen.result.data,'base64'));
 await choose('Do not return');await finish();s=await raw();assert.deepEqual(s.playerGraveyard.map(c=>c.name),['Sol Ring','Mountain']);assert.equal(s.playerBattlefield.filter(c=>c.name==='Sun Titan').length,1);
 console.log('PASS: Human announces Sun Titan’s target, restores both choices, and declines only when the trigger resolves.');

 await load({phase:'declareAttackers',player:{...empty,battlefield:['Sun Titan'],graveyard:['Mountain']}});
 await cdp.evaluate("window.__chuckle.do.attack('Sun Titan','ai3');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await target('Mountain');
 s=await raw();assert.equal(s.playerBattlefield[0].tapped,false);assert.equal(s.playerBattlefield[0].attackingPlayer,'ai3');
 await optional();await choose('Return Mountain');await finish();assert.equal((await raw()).playerBattlefield.some(c=>c.name==='Mountain'),true);
 console.log('PASS: Attacking Sun Titan stays untapped and returns its announced land before combat damage.');

 await titan({hand:['Sun Titan','Return to Nature'],mana:{W:2,C:4,G:6}});await target('Sol Ring');await cast('Return to Nature');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'response mode');await cdp.evaluate('window.__chuckle.do.chooseModes(2);');await target('Sol Ring');
 await progress(`s.playerExile.some(c=>c.name==='Sol Ring')`,'target exiled in response');await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Sol Ring'),false);assert.equal(s.playerGraveyard.some(c=>c.name==='Mountain'),true);
 console.log('PASS: Return to Nature exiles Sun Titan’s announced target in response; the trigger ends without returning a different card.');

 await titan({hand:['Sun Titan','Swords to Plowshares'],mana:{W:10,C:10}});await target('Sol Ring');await cast('Swords to Plowshares');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Swords target');await cdp.evaluate("window.__chuckle.do.target('Sun Titan','player');");
 await optional();assert.equal((await raw()).playerExile.some(c=>c.name==='Sun Titan'),true);await choose('Return Sol Ring');await finish();assert.equal((await raw()).playerBattlefield.some(c=>c.name==='Sol Ring'),true);
 console.log('PASS: Removing Sun Titan in response leaves its announced return trigger independent of its source.');

 await titan({graveyard:['Chaos Warp','Solemn Simulacrum']});await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Sun Titan'),true);assert.equal(s.playerGraveyard.length,2);
 console.log('PASS: Sun Titan enters with no eligible graveyard target and opens no unnecessary picker.');

 await load({phase:'main2',player:{...empty,battlefield:['Celestine, the Living Saint','Audacious Reshapers'],hand:['Swords to Plowshares'],graveyard:["Burnished Hart",'Solemn Simulacrum'],mana:{W:1}}});
 await cast('Swords to Plowshares');await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'lifegain target');await cdp.evaluate("window.__chuckle.do.target('Audacious Reshapers','player');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Swords to Plowshares');",5000,'Swords committed');await finish();
 assert.equal((await raw()).lifeGainedThisTurn.player,3);await cdp.evaluate('window.__chuckle.do.nextStep();');await progress(`!!s.pendingZoneTarget`,'Celestine end-step target');await restore();
 const offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');assert.deepEqual(offered,["Burnished Hart"]);
 await target("Burnished Hart");await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==="Burnished Hart"),true);assert.equal(s.playerGraveyard.some(c=>c.name==='Solemn Simulacrum'),true);
 console.log('PASS: Celestine announces only a creature within the life gained this turn and returns it without an optional-return prompt.');

 for(const stage of ['target','return']){
  await titan();await progress('!!s.pendingZoneTarget','saved target stage');
  if(stage==='return'){await target('Sol Ring');await optional();}
  await autosaveResume(stage);if(stage==='target')await target('Sol Ring');await optional();await choose('Return Sol Ring');await finish();
  s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name==='Sol Ring').length,1);assert.equal(s.playerBattlefield.filter(c=>c.name==='Sun Titan').length,1);assert.equal(s.playerManaPool.W||0,0);assert.equal(s.playerManaPool.C||0,0);
  console.log('PASS: Ordinary Resume match restores the '+stage+' choice and completes one return without repeating casting or mana payment.');
 }
}finally{cdp.close();}
