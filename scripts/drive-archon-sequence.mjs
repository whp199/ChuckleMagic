import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const kroxaName='Kroxa and Kunoros',name='Archon of Cruelty';
const kroxa={name:kroxaName,typeLine:'Legendary Creature — Elder Giant Dog',manaCost:'{3}{R}{W}{B}',cmc:6,power:'6',toughness:'6',
 rulesText:'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.'};
const stifle={name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'};
const pan={name:'Panharmonicon',typeLine:'Artifact',manaCost:'{4}',cmc:4,rulesText:'If an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'};
const archon={name,typeLine:'Creature — Archon',manaCost:'{6}{B}{B}',cmc:8,power:'6',toughness:'6',rulesText:'Flying\nWhenever this creature enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life. You draw a card and gain 3 life.'};
for(const card of [kroxa,stifle,pan,archon])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'archon-sequence',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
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
const shot=async name=>{await mkdir('tmp/archon-sequence',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/archon-sequence/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
const sequence=stage=>progress(`s.pendingResolutionChoice?.resumeKey==='opponentSequence'&&s.pendingResolutionChoice.payload.stage===${JSON.stringify(stage)}`,stage+' choice');
const target=async(side='ai3')=>{await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(side.toUpperCase())},${JSON.stringify(side)});`);
 await cdp.until("return !window.__chuckle.state.pendingZoneTarget;",5000,'target announced');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Anger','Daretti, Scrap Savant'],hand:['Sol Ring','Mountain']},
  {ai2:{...empty,battlefield:[name]},stack:[{card:name,controller:'ai2',etbTrigger:true}]});
 await sequence('sacrifice');let s=await raw();assert.equal(s.stack.at(-1).targetCardId,'player');assert.equal(s.playerLife,40);assert.equal(s.ai2Hand.length,0);
 await restore();await shot('sacrifice-choice');await cards(['Daretti, Scrap Savant']);await sequence('discard');s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name==='Daretti, Scrap Savant'),false);assert.equal(s.playerLife,40);assert.equal(s.ai2Hand.length,0);
 await resume('opponentSequence');await shot('discard-choice');await cards(['Mountain']);await finish();s=await raw();
 assert.equal(s.playerLife,37);assert.equal(s.ai2Life,43);assert.equal(s.ai2Hand.length,1);assert.deepEqual(s.playerHand.map(c=>c.name),['Sol Ring']);
 console.log('PASS: A targeted human sacrifices a planeswalker, restores the later discard, then loses life before the controller draws and gains life.');

 await load({battlefield:[name]},{phase:'declareAttackers',ai3:{...empty,battlefield:['Anger'],hand:['Mountain']}});
 await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(name)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await prompt('zoneTarget');await restore();await target();await finish();s=await raw();
 assert.equal(s.ai3Life,37);assert.equal(s.playerLife,43);assert.equal(s.ai3Battlefield.length,0);assert.equal(s.ai3Hand.length,0);assert.equal(s.playerHand.length,1);
 console.log('PASS: Attacking announces one opponent before priority and Practice makes that opponent’s sacrifice and discard choices.');

 await load({hand:[name],mana:{B:2,C:6}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await target();await finish();s=await raw();
 assert.equal(s.ai3Life,37);assert.equal(s.playerHand.length,1);assert.equal(s.playerLife,43);
 console.log('PASS: Casting Archon from hand resolves all remaining instructions against an opponent with no creatures or cards in hand.');

 await load({battlefield:[name,'Island'],hand:['Stifle']},{phase:'declareAttackers'});
 await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(name)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await target();
 await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'counter committed');await finish();s=await raw();
 assert.equal(s.ai3Life,40);assert.equal(s.playerLife,40);assert.equal(s.playerHand.length,0);
 console.log('PASS: Countering the announced Archon trigger prevents the opponent’s losses and the controller’s benefits.');

 await load({commander:kroxaName,graveyard:[...Array(5).fill('Mountain'),name],mana:{R:1,W:1,B:1,C:3}},
  {ai3:{...empty,battlefield:['Anger'],hand:['Sol Ring']}});
 await cdp.evaluate(`window.__chuckle.do.castCommander(${JSON.stringify(kroxaName)});`);
 await progress("s.pendingResolutionChoice?.resumeKey==='graveyardExileGate'",'Kroxa payment');await cards(Array(5).fill('Mountain'));await prompt('zoneTarget');
 await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},'player');`);
 await progress(`s.pendingZoneTarget?.sourceCardName===${JSON.stringify(name)}`,'reanimated Archon target');await target();await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===name),true);assert.equal(s.playerExile.length,5);assert.equal(s.ai3Life,37);assert.equal(s.playerLife,43);assert.equal(s.playerHand.length,1);
 console.log('PASS: Command-zone Kroxa pays five, returns Archon through its separate trigger, and the reanimated Archon resolves its full targeted entry ability.');
}finally{cdp.close();}
