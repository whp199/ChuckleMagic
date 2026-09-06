// Opening-hand choices and Leyline flash permissions in a four-seat game.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');

for (const accept of [true, false]) {
  const opp={hand:['Leyline of Anticipation','Forest','Swamp'],library:['Forest','Swamp'],mulliganState:'kept'};
  const scenario={...vrondiss,name:'leyline-opening-'+accept,turn:1,phase:'untap',mulligans:true,
    player:{hand:['Leyline of Anticipation','Forest','Swamp'],library:['Forest','Swamp']},ai:opp,ai2:opp,ai3:opp};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='mulligan';`,10000,'mulligan');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.aiBattlefield.length;`),0);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Keep Hand');if(!b)throw Error('no Keep Hand');b.click();`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='openingHand';`,10000,'opening choice');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.aiBattlefield.length;`),0);
  await cdp.evaluate(`const text=${JSON.stringify(accept?'Begin with Leyline of Anticipation on the battlefield':'Keep the remaining cards in hand')};const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===text);if(!b)throw Error('no opening option');b.click();`);
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Resolve (1 / 1)'));if(!b)throw Error('no resolve');b.click();`);
  await cdp.until(`return !window.__chuckle.state.mulliganPhase;`,10000,'first turn');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return ['player','ai','ai2','ai3'].map(side=>s[side+'Battlefield'].filter(c=>c.name==='Leyline of Anticipation').length);`),[accept?1:0,1,1,1]);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.some(c=>c.name==='Leyline of Anticipation');`),!accept);
  console.log('PASS: opening-hand choice '+(accept?'accepted':'declined')+' after Keep Hand; other seats act afterward.');
}
{
  const opp={library:['Forest','Swamp']};
  const scenario={...vrondiss,name:'leyline-response',activePlayer:'ai3',priority:'player',phase:'main1',
    player:{hand:['Anger'],battlefield:['Leyline of Anticipation'],mana:{R:1,C:3},library:['Forest','Swamp']},ai:opp,ai2:opp,ai3:opp,
    stack:[{card:'Sol Ring',controller:'ai3'}]};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
  await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Anger');`,10000,'flash load');
  await cdp.evaluate(`window.__chuckle.do.cast('Anger');`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Anger');`,5000,'flash creature');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),2);
  await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.some(c=>c.name==='Anger'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'flash resolution');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.activePlayer;`),'ai3');
  console.log('PASS: human casts Anger in response to an opponent’s spell on that opponent’s turn.');
}
} finally {cdp.close();}
