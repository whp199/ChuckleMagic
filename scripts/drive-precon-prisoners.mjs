// Modal opponent targeting and one-of-three exile play permission.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');


for(const pick of ['artifact','Forest','Phyrexian Rager']) {
 const opp={library:['Forest','Swamp','Island','Mountain']};
 const scenario={...vrondiss,name:'prisoners-'+pick,player:{...opp,hand:['You Find Some Prisoners'],mana:{R:5}},ai:opp,ai2:opp,
   ai3:{library:['Forest','Phyrexian Rager','Swamp','Island'],battlefield:['Sol Ring']}};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='You Find Some Prisoners');`,10000,'Prisoners load');
 await cdp.evaluate(`window.__chuckle.do.cast('You Find Some Prisoners');`);
 await cdp.until(`return window.__chuckle.do.prompt()?.kind==='castModalChoice';`,5000,'mode choice');
 await cdp.evaluate(`window.__chuckle.do.chooseModes(${pick==='artifact'?0:1});`);
 if(pick==='artifact') {
   await cdp.evaluate(`window.__chuckle.do.target('Sol Ring','ai3');`);
   await cdp.until(`const s=window.__chuckle.state;if(s.ai3Graveyard.some(c=>c.name==='Sol Ring'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'artifact destroyed');
   assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),0);
   console.log('PASS: Break Their Chains destroys the announced artifact.');continue;
 }
 await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'opponent target');
 assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates.includes('PLAYER');`),false);
 await cdp.evaluate(`document.getElementById('cost-pick-ai3').click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'exiled card choice');
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.map(c=>c.name);`),['Forest','Phyrexian Rager','Swamp']);
 await cdp.evaluate(`window.__chuckle.do.choose(${pick==='Forest'?0:1});`);
 await cdp.until(`return window.__chuckle.state.stack.length===0;`,5000,'Prisoners finishes');
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.filter(c=>c.castPermission).map(c=>c.name);`),[pick]);
 if(pick==='Forest')await cdp.evaluate(`window.__chuckle.do.playLand('Forest');`);
 else await cdp.evaluate(`window.__chuckle.do.cast('Phyrexian Rager');`);
 await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.some(c=>c.name===${JSON.stringify(pick)}))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'foreign card played');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),2);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(pick)}).owner;`),'ai3');
 if(pick==='Phyrexian Rager')assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.R;`),0);
 console.log('PASS: Interrogate Them targets AI3, chooses '+pick+', and plays it with correct ownership and permission.');
}
}finally{cdp.close();}
