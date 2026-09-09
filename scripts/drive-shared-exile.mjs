import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const name='Share the Spoils',empty={library:Array(20).fill('Island')};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...cards,...counters])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const linked=(card,extra={})=>({name:card,sharedExileSource:{seat:'player',index:0,name},...extra});
const ghosts=()=>cdp.evaluate("return [...document.querySelectorAll('[title^=\"From exile\"]')].map(el=>el.title);");
const load=async({player={},ai={},ai2={},ai3={}}={})=>{
 const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'shared-exile-controls',phase:'main1',priority:'player',player:{...empty,battlefield:[name],hand:['Stifle','Negate','Terminate'],mana:{C:20,U:10,B:10,R:10},...player},ai:{...empty,...ai},ai2:{...empty,...ai2},ai3:{...empty,...ai3}})});`);assert.equal(result.ok,true);
};
const cast=async(card,target)=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);if(target){await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'spell target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},'player');`);}await cdp.until(`return window.__chuckle.state.stack.at(-1)?.card.name===${JSON.stringify(card)}||window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell committed');};
const capture=async()=>{const c=await cdp.evaluate("return window.__chuckle.do.capture('shared-pool');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(c)});`)).ok,true);assert.deepEqual(await raw(),c.state);};
const resume=async()=>{await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.stack.some(i=>i.card.sharedExileTop);",10000,'saved refill');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'restored game');};
const seed=body=>cdp.evaluate(`const c=window.__chuckle.do.capture('shared-fixture');${body}return await window.__chuckle.do.load(c);`);
const shot=async file=>{await mkdir('tmp/spoils',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/spoils/${file}.png`,Buffer.from(r.result.data,'base64'));};
const bagDraw=async()=>{await cdp.evaluate("window.__chuckle.do.activate('Bag of Devouring');");await cdp.until("return !!document.querySelector('[id^=btn-ability-]');",5000,'Bag ability');await cdp.evaluate("[...document.querySelectorAll('[id^=btn-ability-]')].find(b=>/Draw a card/i.test(b.textContent)).click();");await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityCost';",5000,'sacrifice choice');await cdp.evaluate("window.__chuckle.do.payCost('Nihilith');");};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({player:{battlefield:[],hand:[name,'Stifle']},ai:{library:['Forest',...empty.library]},ai2:{library:['Sol Ring',...empty.library]},ai3:{library:['Nihilith',...empty.library]}});await cast(name);await progress('!!s.stack.at(-1)?.card.ability?.sharedExileTop','entry trigger');let s=await raw();assert.equal(s.playerExile.length,0);await capture();await finish();s=await raw();for(const side of ['player','ai','ai2','ai3'])assert.equal(s[side+'Exile'].length,1);assert.equal((await ghosts()).length,4);assert.equal((await ghosts()).every(t=>t.includes('one land or cast one spell')),true);await shot('shared-pool');
 console.log('PASS: Casting Share the Spoils creates a saved, counterable entry trigger, then exposes every owner’s top card in the human’s playable exile hand.');
 await load({player:{battlefield:[],hand:[name,'Stifle']}});await cast(name);await progress('!!s.stack.at(-1)?.card.ability?.sharedExileTop','entry response');await cast('Stifle');await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,name);assert.equal(s.playerExile.length+s.aiExile.length+s.ai2Exile.length+s.ai3Exile.length,0);
 console.log('PASS: Countering the entry trigger leaves the enchantment on the battlefield and all library cards in place.');
 for(const restore of ['capture','resume']){
  await load({player:{mana:{C:6},exile:[linked('Sol Ring')]},ai3:{exile:[linked('Nihilith')]}});await cast('Nihilith');s=await raw();assert.equal(s.stack[0].card.name,'Nihilith');assert.equal(s.stack.at(-1).card.sharedExileTop.affected,'player');assert.equal(Object.values(s.playerManaPool).reduce((a,b)=>a+b,0),0);assert.equal((await ghosts()).length,0);await shot('refill-on-stack');if(restore==='capture')await capture();else await resume();assert.equal((await ghosts()).length,0);await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Nihilith').owner,'ai3');assert.equal(s.playerExile.some(c=>c.name==='Island'),true);assert.equal((await ghosts()).length,0);
  console.log('PASS: '+restore+' preserves a foreign creature cast using only colorless mana, its refill trigger above the spell, and the consumed play allowance.');
 }
 await load({player:{exile:[linked('Sol Ring')]},ai3:{exile:[linked('Forest')]}});await cdp.evaluate("const el=[...document.querySelectorAll('[title^=\"From exile\"]')].find(e=>[...e.querySelectorAll('span')].some(s=>s.textContent==='Forest'));el.querySelector('.mtg-card-container').click();");await cdp.until("return !!document.querySelector('[id^=btn-cast-]');",5000,'land action');await sleep(300);await cdp.evaluate("document.querySelector('[id^=btn-cast-]').click();");await progress("s.playerBattlefield.some(c=>c.name==='Forest')",'shared land');s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==='Forest').owner,'ai3');assert.equal(s.landsPlayedThisTurn,1);assert.equal((await ghosts()).length,0);await finish();const named=await cdp.evaluate('return window.__chuckle.do.save();');assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(named)});`)).ok,true);assert.equal((await ghosts()).length,0);
 console.log('PASS: The real card-menu land action spends the shared allowance and a normal land drop; a named scenario retains that used allowance.');
 await load({player:{exile:[linked('Sol Ring')]},ai3:{exile:[linked('Nihilith')]}});await cast('Nihilith');await cast('Stifle');await finish();s=await raw();assert.equal(s.playerExile.length,1);assert.equal(s.playerBattlefield.some(c=>c.name==='Nihilith'),true);assert.equal((await ghosts()).length,0);
 console.log('PASS: Countering the refill does not refund the shared play or counter the creature spell beneath it.');
 await load({player:{exile:[linked('Sol Ring')]}});await cast('Sol Ring');await progress("s.playerExile.some(c=>c.name==='Island')",'refill before spell');await cast('Negate');await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name==='Sol Ring'),true);assert.equal(s.playerExile.some(c=>c.name==='Island'),true);assert.equal((await ghosts()).length,0);
 console.log('PASS: Countering the shared spell after its refill resolves leaves the refill card exiled and the turn’s allowance spent.');
 await load({player:{exile:[linked('Sol Ring')]}});await seed("const {applyMutations}=await import('/src/engine/mutations.js');const c0=c.state.playerBattlefield[0];c.state=applyMutations(c.state,[{type:'MOVE_CARD',cardId:c0.instanceId,to:'hand'}],'player');");assert.equal((await ghosts()).length,0);await cast(name);await finish();s=await raw();assert.equal(s.playerExile.some(c=>c.name==='Sol Ring'),true);assert.equal((await ghosts()).length,4);assert.equal((await cdp.evaluate("const {ghostHandEntries}=await import('/src/engine/abilities.js');return ghostHandEntries(window.__chuckle.state,'player').some(e=>e.card.name==='Sol Ring');")),false);
 console.log('PASS: Recasting the enchantment creates a new pool; old exiled cards remain disconnected from its new play allowance.');
 for(const stolen of [false,true]){
  await load({player:{battlefield:[stolen?{name,owner:'ai3'}:name,'Bag of Devouring','Psychosis Crawler','Nihilith']},ai3:{life:1}});await bagDraw();await progress("!!s.seats.ai3.eliminated",'opponent loses to draw trigger');s=await raw();assert.equal(s.stack.filter(i=>i.card.sharedExileTop).length,stolen?0:1);await finish();s=await raw();assert.equal(s.playerExile.filter(c=>c.castPermission?.sharedSource).length,stolen?0:1);assert.equal(s.ai3Exile.length,0);
  console.log('PASS: '+(stolen?'A stolen Share the Spoils leaves with its losing owner and cannot create a new pool.':'An opponent losing to Psychosis Crawler creates Share’s separate refill trigger for the three remaining players.'));
 }
 await load({player:{exile:[linked('Sol Ring')]}});await cast('Sol Ring');await finish();assert.equal((await ghosts()).length,0);await seed('c.state.turnNumber++;');assert.equal((await ghosts()).length,1);
 console.log('PASS: A later turn restores the shared allowance without restoring the card already played.');
 for(const play of ['spell','land']){
  await load({player:{battlefield:[name,'Prosper, Tome-Bound']},ai3:{exile:[linked(play==='spell'?'Nihilith':'Forest')]}});
  if(play==='spell')await cast('Nihilith');else{
   await cdp.evaluate("document.querySelector('[title^=\"From exile\"] .mtg-card-container').click();");
   await cdp.until("return !!document.querySelector('[id^=btn-cast-]');",5000,'shared land menu');await sleep(300);
   await cdp.evaluate("document.querySelector('[id^=btn-cast-]').click();");
  }
  await cdp.until("return window.__chuckle.state.pendingResolutionChoice?.resumeKey==='triggerOrder';",5000,'order shared play triggers');
  s=await raw();assert.equal(s.playerBattlefield.some(c=>/Treasure/.test(c.name)),false);assert.equal(s.stack.length,play==='spell'?3:2);
  const refill=s.stack.find(i=>i.card.sharedExileTop);await capture();await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(refill.instanceId)}]);`);
  await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice&&window.__chuckle.state.stack.at(-1)?.instanceId===${JSON.stringify(refill.instanceId)};`,5000,'chosen trigger order');await finish();s=await raw();assert.equal(s.playerBattlefield.filter(c=>/Treasure/.test(c.name)).length,1);
  console.log('PASS: A shared '+play+' offers saved trigger ordering with Prosper, and no Treasure appears before its trigger resolves.');
 }
}finally{cdp.close();}
