import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')},sphere='Myr Battlesphere',gear='Combustible Gearhulk',genius='Quicksmith Genius',laelia='Laelia, the Blade Reforged';
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'precon-artifact-choices',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Button unavailable: '+${JSON.stringify(label)});b.click();`);
const option=async label=>{await click(label);await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Resolve/.test(b.textContent.trim())&&!b.disabled);",5000,'answer ready');await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent.trim())).click();");};
const cards=async names=>{
 const used={};for(const name of names){const index=used[name]||0;used[name]=index+1;
  await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].filter(c=>c.getAttribute('aria-label')===${JSON.stringify(name)})[${index}];if(!c)throw Error('Missing choice card');c.click();`);}
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'cards ready');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async key=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)};`,10000,'choice autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until(`return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)};`,10000,'choice restored');
};
const shot=async name=>{await mkdir('tmp/precon-artifact-choices',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/precon-artifact-choices/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const draw of [false,true]){
  await load({}, {ai2:{...empty,battlefield:[gear],library:['Sol Ring','Hedron Archive','Mountain',...empty.library]},
   stack:[{card:gear,controller:'ai2',etbTrigger:true}]});
  await progress("s.pendingResolutionChoice?.resumeKey==='millDamageChoice'",'targeted opponent decision');
  let s=await raw();assert.equal(s.stack.at(-1).targetCardId,'player');assert.equal(s.pendingResolutionChoice.who,'player');
  assert.ok(!JSON.stringify(s.pendingResolutionChoice).includes('Hedron Archive'));
  if(draw)await restore();else {await resume('millDamageChoice');await shot('opponent-choice');}
  s=await raw();await option(s.pendingResolutionChoice.labels[draw?0:1]);await finish();s=await raw();
  assert.equal(s.playerLife,draw?40:35);assert.equal(s.ai2Hand.length,draw?3:0);assert.equal(s.ai2Graveyard.length,draw?0:3);
 }
 console.log('PASS: Gearhulk targets the human opponent, hides unknown cards, and supports both branches through capture and ordinary Resume.');

 for(const remove of [false,true]){
  await load({battlefield:[sphere,sphere,sphere,'Plains'],hand:remove?['Swords to Plowshares']:[]},{phase:'declareAttackers'});
  await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(sphere)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
  if(remove){await cdp.evaluate("window.__chuckle.do.cast('Swords to Plowshares');");await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(sphere)},'player');`);}
  await progress("s.pendingResolutionChoice?.resumeKey==='tapAttack'",'Myr tap choice');let s=await raw();assert.equal(s.pendingResolutionChoice.cards.length,2);
  if(remove)await restore();else{await resume('tapAttack');await shot('myr-choice');}
  await cards([sphere,sphere]);await finish();s=await raw();assert.equal(s.ai3Life,38);
  assert.equal(s.playerBattlefield.filter(c=>c.name===sphere&&c.tempPower===2).length,remove?0:1);
  if(remove)assert.equal(s.playerExile.filter(c=>c.name===sphere).length,1);
 }
 console.log('PASS: Battlesphere’s tap choice survives Resume/capture; an exiled attacker still damages its defender and cannot pump another copy.');

 for(const pay of [false,true]){
  await load({battlefield:[genius],hand:['Sol Ring','Mountain'],mana:{C:1}});await cdp.evaluate("window.__chuckle.do.cast('Sol Ring');");
  await progress("s.pendingResolutionChoice?.resumeKey==='discardDraw'",'optional discard');if(pay)await resume('discardDraw');else await restore();
  await cards(pay?['Mountain']:[]);await finish();const s=await raw();assert.deepEqual(s.playerHand.map(c=>c.name),[pay?'Island':'Mountain']);
  assert.equal(s.playerGraveyard.some(c=>c.name==='Mountain'),pay);
 }
 console.log('PASS: Quicksmith Genius supports declining and selecting a discard, including saved choices and exactly one subsequent draw.');

 await load({hand:['Rout'],mana:{W:2,C:5},battlefield:['Anger']},{phase:'declareBlockers'});
 await cdp.evaluate("window.__chuckle.do.cast('Rout');");await progress("s.stack.some(i=>i.card.name==='Rout')",'Rout paid with flash');let s=await raw();assert.equal(s.playerManaPool.C,0);assert.equal(s.playerManaPool.W,0);await restore();await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);assert.ok(s.logHistory.some(l=>l.includes('more for flash')));
 console.log('PASS: Rout casts during blockers for seven mana, restores on the stack, and destroys creatures.');

 await load({hand:['Secret Rendezvous'],mana:{W:2,C:1}});await cdp.evaluate("window.__chuckle.do.cast('Secret Rendezvous');");
 await prompt('castModalChoice');const labels=await cdp.evaluate("return [...document.querySelectorAll('[role=dialog] button')].map(b=>b.textContent.trim()).filter(t=>t.startsWith('Target '));");assert.equal(labels.length,3);
 await click(labels[2]);await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Continue/.test(b.textContent.trim())&&!b.disabled);",5000,'target ready');
 await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Continue/.test(b.textContent.trim())&&!b.disabled).click();");
 await progress("s.stack.some(i=>i.card.name==='Secret Rendezvous')",'Rendezvous announced');s=await raw();assert.equal(s.stack.at(-1).targetCardId,'ai3');await restore();await finish();s=await raw();
 assert.deepEqual(['player','ai','ai2','ai3'].map(side=>s[side+'Hand'].length),[3,0,0,3]);
 console.log('PASS: Secret Rendezvous announces an opponent before priority and draws only for the caster and that opponent.');

 await load({battlefield:['Sol Ring','Mind Stone','Hedron Archive','Plains'],hand:['Dispatch']},{ai3:{...empty,battlefield:['Anger']}});
 await cdp.evaluate("window.__chuckle.do.cast('Dispatch');");await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Anger','ai3');");
 await progress("s.stack.some(i=>i.card.name==='Dispatch')",'Dispatch paid and announced');await restore();await finish();s=await raw();assert.equal(s.ai3Exile.some(c=>c.name==='Anger'),true);
 console.log('PASS: Dispatch’s captured target uses metalcraft at resolution and is exiled.');

 await load({battlefield:[laelia]},{phase:'declareAttackers'});await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(laelia)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await progress("s.stack.some(i=>i.triggerContext?.eventType==='cardsExiled')",'Laelia exile observer');s=await raw();assert.equal(s.playerExile.length,1);assert.equal(s.playerBattlefield[0].counters?.['+1/+1']||0,0);
 await restore();await finish();s=await raw();assert.equal(s.playerExile.length,1);assert.equal(s.playerBattlefield[0].counters['+1/+1'],1);
 console.log('PASS: Laelia’s attack exile creates a separate captured, counterable trigger before its counter is placed.');

 await load({battlefield:['Digsite Engineer'],hand:['Chain Reaction'],mana:{R:2,C:4}});
 await cdp.evaluate("window.__chuckle.do.cast('Chain Reaction');");await progress("s.stack.some(i=>i.card.name==='Chain Reaction')",'nonartifact cast');
 s=await raw();assert.equal(s.stack.length,1);await finish();s=await raw();assert.equal(s.logHistory.some(l=>/Could not resolve|Digsite Engineer.*trigger/.test(l)),false);
 console.log('PASS: A nonartifact spell does not produce a phantom Digsite Engineer trigger or dynamic fallback.');
}finally{cdp.close();}
