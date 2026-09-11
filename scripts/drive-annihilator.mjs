import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const name='It That Betrays';
const eldrazi={name,typeLine:'Creature — Eldrazi',manaCost:'{12}',cmc:12,power:'11',toughness:'11',
 rulesText:'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)\nWhenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.'};
const stifle={name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'};
for(const card of [eldrazi,stifle])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'annihilator',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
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
const shot=async name=>{await mkdir('tmp/annihilator',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/annihilator/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
const sacrifice=()=>progress("s.pendingResolutionChoice?.resumeKey==='annihilator'",'defending player sacrifice');
const opposing={ai2:{...empty,battlefield:[name]},stack:[{card:name,controller:'ai2',triggerEvent:'attack',defender:'player'}]};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Island','Sol Ring','Anger']},opposing);await sacrifice();let s=await raw();
 assert.equal(s.pendingResolutionChoice.who,'player');assert.equal(s.pendingResolutionChoice.controller,'ai2');assert.equal(s.pendingResolutionChoice.min,2);
 await restore();await resume('annihilator');await shot('sacrifice-choice');
 await cdp.evaluate("document.querySelector('[role=dialog] [role=button][aria-label=Island]').click();");
 assert.equal(await cdp.evaluate("return document.getElementById('btn-cost-confirm').disabled;"),true);
 await cards(['Sol Ring']);await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'sacrifice committed');await finish();s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name),['Anger']);assert.equal(s.playerGraveyard.length,0);
 assert.deepEqual(s.ai2Battlefield.map(c=>c.name).sort(),[name,'Island','Sol Ring'].sort());
 console.log('PASS: The human defender chooses exactly two permanents after capture and ordinary Resume; separate return triggers collect both for It That Betrays.');

 await load({battlefield:['Island'],hand:['Stifle']},opposing);await cdp.evaluate("window.__chuckle.do.cast('Stifle');");
 await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'Stifle committed');await finish();s=await raw();
 assert.equal(s.playerBattlefield.length,1);assert.equal(s.playerGraveyard.some(c=>c.name==='Island'),false);
 console.log('PASS: Stifle counters Annihilator without sacrificing a permanent.');

 for(const count of [0,1]){
  await load({battlefield:count?['Anger']:[]},opposing);if(count){await sacrifice();assert.equal((await raw()).pendingResolutionChoice.min,1);await cards(['Anger']);
   await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'one sacrifice committed');}
  await finish();s=await raw();assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerGraveyard.length,0);assert.equal(s.ai2Battlefield.length,1+count);
  console.log('PASS: With '+count+' available permanents, Annihilator sacrifices as many as possible without an impossible choice.');
 }

 await load({battlefield:[name]},{phase:'declareAttackers',ai3:{...empty,battlefield:['Island','Sol Ring','Anger']}});
 await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(name)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.ability?.keyword==='annihilator');",5000,'real attack trigger');
 s=await raw();assert.equal(s.ai3Graveyard.length,0);assert.equal(s.stack.length,1);assert.equal(!!s.pendingZoneTarget,false);
 await restore();await progress("s.pendingResolutionChoice?.resumeKey==='triggerOrder'",'order sacrifice returns');await restore();await resume('triggerOrder');
 assert.deepEqual((await raw()).pendingResolutionChoice.cards.map(c=>c.name).sort(),['It That Betrays — Return Island','It That Betrays — Return Sol Ring']);await shot('return-order');
 await cards(['It That Betrays — Return Island']);await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'trigger order committed');
 await finish();s=await raw();assert.equal(s.ai3Battlefield.length,1);assert.equal(s.ai3Graveyard.length,0);assert.equal(s.playerBattlefield.length,3);
 console.log('PASS: A real attack makes only the third opponent sacrifice, then the human orders both return triggers after capture and ordinary Resume.');

 await load({battlefield:['Guiltfeeder']},{phase:'declareAttackers',ai3:{...empty,battlefield:['Anger'],graveyard:['Island','Mountain']}});
 await cdp.evaluate("window.__chuckle.do.mark('Guiltfeeder','ai3');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Guiltfeeder')?.attacking;",5000,'Guiltfeeder attack committed');
 s=await raw();assert.equal(s.stack.some(i=>i.triggerContext?.eventType==='attack'),false);assert.equal(s.ai3Life,40);
 assert.equal(s.logHistory.some(l=>l.includes('Could not resolve')),false);
 console.log('PASS: Guiltfeeder creates no early declaration-time attack trigger or fallback before blockers.');
}finally{cdp.close();}
