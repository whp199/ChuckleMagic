// Arcane Denial delayed draw choices in a four-seat game.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const denial={name:'Arcane Denial',typeLine:'Instant',manaCost:'{1}{U}',cmc:2,keywords:[],rulesText:"Counter target spell. Its controller may draw up to two cards at the beginning of the next turn's upkeep.\nYou draw a card at the beginning of the next turn's upkeep."};
storage.scryfall_card_v3_arcanedenial=JSON.stringify(denial);
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');

for(const amount of [0,2]) {
 const opp={library:['Forest','Swamp','Island','Mountain']};
 const scenario={...vrondiss,name:'denial-delayed-'+amount,phase:'end',player:opp,ai:opp,ai2:opp,ai3:opp,
  stack:[{card:'Anger',controller:'player'},{card:'Arcane Denial',controller:'ai2'}]};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.stack.length===2;`,10000,'Denial load');
 await cdp.until(`const s=window.__chuckle.state;if(s.delayedDraws?.length===2)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,15000,'Denial counter');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand.length,s.ai2Hand.length,s.playerGraveyard[0]?.name];`),[0,0,'Anger']);
 await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'delayed choice');
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.do.prompt().labels;`),['Do not draw','Draw 1 card','Draw 2 cards']);
 await cdp.evaluate(`window.__chuckle.do.choose(${amount});`);
 await cdp.until(`return !window.__chuckle.do.prompt()&&window.__chuckle.state.stack.length===0;`,10000,'draw chosen');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand.length,s.ai2Hand.length,s.delayedDraws.length,s.activePlayer];`),[amount,1,0,'ai']);
 console.log('PASS: Arcane Denial counters immediately, waits for the next turn, and the human chooses '+amount+' cards.');
}
}finally{cdp.close();}
