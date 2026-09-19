import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-creature-land.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,hand:['Dryad Arbor','Forest']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.cast('Dryad Arbor');");await cdp.until("return window.__chuckle.state.logHistory.some(l=>l.includes('land cannot be cast'));",5000,'spell rejected');let s=await read();assert.equal(s.stack.length,0);assert.equal(s.playerHand.length,2);
 await cdp.evaluate("window.__chuckle.do.playLand('Dryad Arbor');");await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Dryad Arbor');",5000,'land entry');
 s=await read();assert.equal(s.landsPlayedThisTurn,1);assert.equal(s.stack.length,0);assert.equal(s.playerBattlefield[0].summoningSickness,true);
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");assert.equal((await read()).playerHand.some(c=>c.name==='Forest'),true);
 await cdp.evaluate("window.__chuckle.do.tap('Dryad Arbor');");await cdp.until('return window.__chuckle.state.playerBattlefield[0].tapped;',5000,'sick creature tap');assert.equal((await read()).playerManaPool.G,0);
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.activePlayer==='player'&&s.currentPhase==='main1'&&!s.playerBattlefield[0].summoningSickness)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",25000,'next own turn');
 await cdp.evaluate("window.__chuckle.do.tap('Dryad Arbor');");await cdp.until('return window.__chuckle.state.playerManaPool.G===1;',5000,'ready creature mana');s=await read();assert.equal(s.playerBattlefield[0].tapped,true);
 console.log('PASS: A creature land cannot be cast as a spell, consumes the land drop, produces no mana while sick, and taps for green on the next turn.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
