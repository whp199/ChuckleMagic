import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
storage.scryfall_card_v3_soldiertoken=JSON.stringify({name:'Soldier Token',typeLine:'Token Creature — Soldier',power:'1',toughness:'1',colors:['W'],rulesText:'',imageUrl:null});
const cdp=await connect(),fleet='Launch the Fleet',triumph='Triumph of Saint Katherine',empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'precon-final-gaps',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(result.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolution complete');
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const click=async label=>{await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Missing enabled button '+${JSON.stringify(label)});b.click();`);};
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await prompt('targeting');};
const target=async(name,side='player')=>{await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);};
const fleetCast=async(names)=>{await cast(fleet);for(const name of names)await target(name);await cdp.evaluate('window.__chuckle.do.finishTargets();');await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(fleet)});`,5000,'Strive spell');};
const choose=async label=>{await click(label);await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Resolve/.test(b.textContent.trim())&&!b.disabled);",5000,'choice ready');await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent.trim())).click();");};
const captureReload=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(result.ok,true);};
const attack=async()=>{await progress("s.currentPhase==='declareAttackers'&&!p",'attack step');await cdp.evaluate("window.__chuckle.do.attack('Anger','ai');");await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.ability?.id.startsWith('grantedAttack:'));",5000,'granted attack trigger');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[fleet],battlefield:['Anger','Sister Repentia'],mana:{W:1,C:1}});await fleetCast(['Anger','Sister Repentia']);
 let s=await raw();assert.equal(s.playerManaPool.C||0,0);assert.equal(s.playerManaPool.W||0,0);assert.equal(s.stack.at(-1).targetCardIds.length,2);await finish();
 s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.tempTriggeredAbilities?.some(g=>g.kind==='attackToken')).length,2);
 await attack();await progress("s.pendingAsEntersChoice?.kind==='attackingDefender'",'token defender');await captureReload();
 await mkdir('tmp/precon-final-gaps',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/precon-final-gaps/defender.png',Buffer.from(shot.result.data,'base64'));
 await choose('Jace');await finish();s=await raw();const token=s.playerBattlefield.find(c=>c.isToken);assert.equal(token.attackingPlayer,'ai2');assert.equal(token.tapped,true);assert.equal(Number(token.power),1);
 console.log('PASS: Two human targets pay Strive, gain the abilities, and an attack creates a tapped 1/1 whose different defender survives an exact capture.');
 await load({hand:[fleet],battlefield:['Anger'],mana:{W:1,C:2}});await fleetCast([]);await finish();s=await raw();assert.equal(s.playerManaPool.W||0,0);assert.equal(s.playerManaPool.C,2);assert.equal(s.playerBattlefield.some(c=>c.tempTriggeredAbilities),false);
 console.log('PASS: The human can choose zero targets and still pays the base white cost.');
 await load({hand:[fleet],battlefield:['Anger','Sister Repentia'],mana:{W:1}});await cast(fleet);await target('Anger');await target('Sister Repentia');await cdp.evaluate('window.__chuckle.do.finishTargets();');
 await prompt('manaPayment');assert.equal(await cdp.evaluate("return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Pay & Cast')?.disabled;"),true);s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerManaPool.W,1);assert.equal(s.playerHand.length,1);await click('Cancel');
 console.log('PASS: An unaffordable additional target cannot spend mana or put the spell on the stack.');
 await load({hand:[fleet],battlefield:['Anger','Sister Repentia'],mana:{W:1}});await cast(fleet);await target('Anger');await click('Cancel (Esc)');s=await raw();assert.equal(s.playerManaPool.W,1);assert.equal(s.playerHand.length,1);assert.equal(s.stack.length,0);
 console.log('PASS: Canceling target selection preserves the card and mana.');
 await load({hand:[fleet,'Swords to Plowshares'],battlefield:['Anger','Plains'],mana:{W:1}});await fleetCast(['Anger']);await finish();await attack();
 await progress("s.priorityPlayer==='player'",'attack response');await cast('Swords to Plowshares');await target('Anger');await progress("s.pendingAsEntersChoice?.kind==='attackingDefender'",'independent attack trigger');await choose('Liliana');await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);assert.equal(s.playerBattlefield.find(c=>c.isToken).attackingPlayer,'ai3');
 console.log('PASS: Removing the attacker in response leaves its independent trigger and attacking token.');
 for(const count of [10,5]){
  await load({hand:['Mortify'],battlefield:[triumph],mana:{W:1,B:1,C:1},library:Array(count).fill('Island')});await cast('Mortify');await target(triumph);
  await progress('s.stack.some(i=>i.card.graveyardPile)','graveyard pile trigger');s=await raw();assert.equal(s.playerLibrary.length,count);assert.equal(s.playerGraveyard.some(c=>c.name===triumph),true);await captureReload();await finish();s=await raw();
  assert.equal(s.playerLibrary.length,count===10?11:5);assert.equal(s.playerGraveyard.some(c=>c.name===triumph),count===5);assert.equal(s.playerExile.length,0);
  if(count===10){assert.equal(s.playerLibrary.slice(0,7).filter(c=>c.name===triumph).length,1);assert.equal(s.playerLibrary.slice(7).every(c=>c.name==='Island'),true);}
  console.log(`PASS: Triumph’s captured death trigger ${count===10?'returns only its seven-card pile above the untouched library':'moves nothing when fewer than six library cards remain'}.`);
 }
 // Ordinary Resume also preserves the pre-resolution graveyard identity.
 await load({hand:['Mortify'],battlefield:[triumph],mana:{W:1,B:1,C:1}});await cast('Mortify');await target(triumph);await progress('s.stack.some(i=>i.card.graveyardPile)','saved graveyard trigger');
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.stack?.some(i=>i.card.graveyardPile);",10000,'autosaved pile');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until('return !!window.__chuckle?.do;',10000,'resumed game');await finish();s=await raw();assert.equal(s.playerLibrary.length,21);assert.equal(s.playerGraveyard.some(c=>c.name===triumph),false);
 console.log('PASS: Ordinary Resume match preserves and resolves Triumph’s pending graveyard trigger.');
}finally{cdp.close();}
