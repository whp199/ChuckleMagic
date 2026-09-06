// Orazca Relic ascend and persistent city blessing.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');


for(const unlocked of [false,true]) {
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'orazca-'+unlocked,player:{...opp,battlefield:['Orazca Relic',...Array(8).fill('Forest')],hand:['Sol Ring'],mana:{C:1}},ai:opp,ai2:opp,ai3:opp};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerBattlefield.length===9;`,10000,'Relic load');
 if(unlocked) {
   await cdp.evaluate(`window.__chuckle.do.cast('Sol Ring');`);
   await cdp.until(`const s=window.__chuckle.state;if(s.cityBlessing?.player)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'ascend');
   assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-city-blessing-seat="player"]');`),true);
 }
 await cdp.evaluate(`window.__chuckle.do.activate('Orazca Relic');`);
 if(!unlocked) {
   await cdp.until(`return document.body.innerText.includes("Activate only if you have the city's blessing");`,5000,'blessing restriction');
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.length;`),9);
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);
   console.log('PASS: Relic explains its blessing restriction and cannot be sacrificed early.');continue;
 }
 await cdp.until(`const s=window.__chuckle.state;if(s.playerLife===43&&s.playerHand.some(c=>c.name==='Forest'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Relic sacrifice resolves');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.length;`),9);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.cityBlessing.player;`),true);
 assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-city-blessing-seat="player"]');`),true);
 console.log('PASS: Tenth permanent grants the blessing; Relic sacrifices, gains three life, draws one, and the blessing stays visible.');
}
}finally{cdp.close();}
