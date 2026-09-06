import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Sewer Nemesis',opp={library:['Forest','Swamp','Island','Mountain','Plains']};
const load=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'sewer-choice',player:{...opp,hand:[name],mana:{C:6,B:4}},ai:opp,ai2:opp,ai3:{...opp,graveyard:['Forest','Swamp','Island','Mountain']},...spec})});`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,20000,label);
const resolveAll=()=>waitFor('!s.stack.length&&!s.pendingAsEntersChoice&&!s.pendingCardPick','stack resolves');
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell cast');};
const choose=async label=>{
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b)throw Error('player choice unavailable');b.click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('choice confirmation unavailable');b.click();`);
 await cdp.until(`return !window.__chuckle.state.pendingAsEntersChoice;`,5000,'player chosen');
};
const bodies=()=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return s.playerBattlefield.filter(c=>c.name==='Sewer Nemesis').map(c=>[c.chosenPlayer,effectiveStats(s,c).power,!!c.isToken]);`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 for(const choice of ['Liliana','you','Jace']){
  await load({player:{...opp,battlefield:["Garruk's Uprising"],graveyard:['Forest','Swamp'],hand:[name,'Sol Ring'],mana:{C:6,B:4}}});
  await cast(name);await waitFor('!!s.pendingAsEntersChoice','as-enters choice');
  assert.deepEqual(await bodies(),[]);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),1);
  await choose(choice);await resolveAll();
  assert.deepEqual(await bodies(),choice==='Jace'?[]:[[choice==='you'?'player':'ai3',choice==='you'?2:4,false]]);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),choice==='Liliana'?2:1);
  if(choice==='you'){
   await cast('Sol Ring');assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.stack.map(i=>i.card.name);`),['Sol Ring',name+' Cast Trigger']);
   await waitFor('s.playerGraveyard.length===3','mill resolves before the spell');
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack[0].card.name;`),'Sol Ring');
   assert.deepEqual(await bodies(),[['player',3,false]]);await resolveAll();
  }
  const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
  assert.deepEqual(await bodies(),choice==='Jace'?[]:[[choice==='you'?'player':'ai3',choice==='you'?3:4,false]]);
  console.log('PASS: Human chooses '+choice+' before entry, gets the correct characteristic size and entry observer, and reloads the result'+(choice==='you'?' after a cast-trigger mill.':'.'));
 }
 await load({phase:'upkeep',player:{...opp,battlefield:[{name,chosenPlayer:'ai3'},{name:'Endless Evil',attachedToName:name},'Swamp'],hand:['Sol Ring']}});
 await waitFor('!!s.pendingAsEntersChoice','Endless Evil copy choice');assert.deepEqual(await bodies(),[['ai3',4,false]]);
 await choose('you');await resolveAll();await waitFor("s.currentPhase==='main1'",'upkeep and draw complete');
 assert.deepEqual(await bodies(),[['ai3',4,false],['player',1,true]]);
 await cast('Sol Ring');await resolveAll();assert.deepEqual(await bodies(),[['ai3',4,false],['player',1,true]]);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.length;`),1);
 console.log('PASS: Endless Evil’s token chooses a different player, stays 1/1, and mills that player on a cast.');
 await load({player:{...opp,battlefield:[{name,chosenPlayer:'ai3'}],graveyard:['Forest','Swamp'],hand:['Cursed Mirror'],mana:{C:4,R:2}}});
 await cast('Cursed Mirror');await waitFor("s.pendingCardPick?.action==='enterAsCopy'",'Mirror copy choice');
 await cdp.evaluate(`window.__chuckle.do.pickCards('Sewer Nemesis');`);await waitFor('!!s.pendingAsEntersChoice','copied player choice');
 assert.deepEqual(await bodies(),[['ai3',4,false]]);await choose('you');await resolveAll();assert.deepEqual(await bodies(),[['ai3',4,false],['player',2,false]]);
 console.log('PASS: Cursed Mirror copies Sewer Nemesis and chooses its own player before entering.');
}finally{cdp.close();}
