import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const name='Kroxa and Kunoros',graveyard=[...Array(5).fill('Mountain'),'Anger','Burnished Hart'];
const kroxa={name,typeLine:'Legendary Creature — Elder Giant Dog',manaCost:'{3}{R}{W}{B}',cmc:6,power:'6',toughness:'6',
 rulesText:'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.'};
const stifle={name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'};
const pan={name:'Panharmonicon',typeLine:'Artifact',manaCost:'{4}',cmc:4,rulesText:'If an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'};
for(const card of [kroxa,stifle,pan])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'reflexive-graveyard',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const cards=async names=>{
 const used={};for(const name of names){const index=used[name]||0;used[name]=index+1;
  await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].filter(c=>c.getAttribute('aria-label')===${JSON.stringify(name)})[${index}];if(!c)throw Error('Missing choice card');c.click();`);}
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'cards ready');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async key=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return ${key==='zoneTarget'?"!!(await loadMatch())?.pendingZoneTarget":`(await loadMatch())?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)}`};`,10000,'choice autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until(`return ${key==='zoneTarget'?"!!window.__chuckle?.state?.pendingZoneTarget":`window.__chuckle?.state?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)}`};`,10000,'choice restored');
};
const shot=async name=>{await mkdir('tmp/reflexive-graveyard',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/reflexive-graveyard/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
const choice=()=>progress("s.pendingResolutionChoice?.resumeKey==='graveyardExileGate'",'exile choice');
const target=async()=>{await prompt('zoneTarget');await cdp.evaluate("window.__chuckle.do.zoneTarget('Anger','player');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.triggerContext?.eventType==='reflexive'&&i.targetCardId);",5000,'target announced');};
const attack=async()=>{await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(name)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({commander:name,commanderTax:2,graveyard,mana:{R:1,W:1,B:1,C:7}});
 await cdp.evaluate(`window.__chuckle.do.castCommander(${JSON.stringify(name)});`);await choice();
 let s=await raw();assert.equal(s.playerCommandZone.taxCount,3);assert.equal(s.playerManaPool.C,0);assert.ok(!s.pendingZoneTarget);
 await resume('graveyardExileGate');await shot('exile-choice');
 for(let i=0;i<4;i++){
  await cdp.evaluate(`document.querySelectorAll('[role=dialog] [aria-label="Mountain"]')[${i}].click();`);
  await cdp.until("return document.getElementById('btn-cost-confirm').disabled;",3000,'partial payment disabled');
 }
 await restore();await cards(Array(5).fill('Mountain'));await prompt('zoneTarget');s=await raw();assert.equal(s.playerExile.length,5);
 assert.equal(s.stack.filter(i=>i.triggerContext?.eventType==='reflexive').length,1);assert.equal(s.playerBattlefield.length,1);
 await restore();await target();await finish();s=await raw();assert.deepEqual(s.playerBattlefield.map(c=>c.name),[name,'Anger']);
 console.log('PASS: Command-zone casting pays four extra mana, permits exactly five or none, and restores both payment and later target announcement.');

 await load({hand:[name],graveyard,mana:{R:1,W:1,B:1,C:3}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await choice();await cards([]);await finish();s=await raw();
 assert.equal(s.playerExile.length,0);assert.equal(s.playerGraveyard.length,7);
 console.log('PASS: Declining the entry payment leaves the graveyard intact and creates no reflexive trigger.');

 await load({battlefield:[name],graveyard:Array(5).fill('Mountain')},{phase:'declareAttackers'});await attack();await choice();await cards(Array(5).fill('Mountain'));await finish();s=await raw();
 assert.equal(s.playerExile.length,5);assert.equal(s.playerGraveyard.length,0);
 console.log('PASS: Paying all five graveyard cards is legal; a reflexive ability with no return target leaves the stack.');

 await load({battlefield:[name,'Plains'],hand:['Swords to Plowshares'],graveyard},{phase:'declareAttackers'});await attack();
 await cdp.evaluate("window.__chuckle.do.cast('Swords to Plowshares');");await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},'player');`);
 await choice();await cards(Array(5).fill('Mountain'));await prompt('zoneTarget');await resume('zoneTarget');await shot('return-target');await target();await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===name),false);assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),true);assert.equal(s.playerExile.length,6);
 console.log('PASS: The attack ability survives source exile and ordinary Resume at its later graveyard-target choice.');

 for(const stage of ['original','reflexive']){
  await load({battlefield:[name,'Island'],hand:['Stifle'],graveyard},{phase:'declareAttackers'});await attack();
  if(stage==='reflexive'){await choice();await cards(Array(5).fill('Mountain'));await target();}
  await cdp.evaluate("window.__chuckle.do.cast('Stifle');");
  await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle'||!!window.__chuckle.do.prompt();",5000,'Stifle target or cast');
  if((await cdp.evaluate('return window.__chuckle.do.prompt()?.kind;'))==='zoneTarget'){
   const targetName=(await raw()).stack.at(-1).card.name;
   await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(targetName)},'player');`);
  }
  await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'Stifle committed');
  await finish();s=await raw();assert.equal(s.playerExile.length,stage==='reflexive'?5:0);assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);
  console.log('PASS: Stifle counters the '+stage+' trigger with the appropriate payment preserved.');
 }

 await load({battlefield:['Panharmonicon'],hand:[name],graveyard,mana:{R:1,W:1,B:1,C:3}});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
 await choice();assert.equal((await raw()).stack.filter(i=>i.triggerContext?.eventType==='etb').length,2);await cards(Array(5).fill('Mountain'));await target();
 s=await raw();assert.equal(s.stack.filter(i=>i.triggerContext?.eventType==='reflexive').length,1);await finish();s=await raw();assert.equal(s.playerExile.length,5);
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Anger').length,1);
 console.log('PASS: Current Panharmonicon wording doubles entry and does not double the reflexive return.');
}finally{cdp.close();}
