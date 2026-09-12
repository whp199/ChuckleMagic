import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-sacrifice-choices')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const select=async name=>{
 await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].find(c=>c.getAttribute('aria-label')===${JSON.stringify(name)});if(!c)throw Error('Missing choice');c.click();`);
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'selection ready');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const capture=await cdp.evaluate("return window.__chuckle.do.capture('sacrifice-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Lotus Field'],battlefield:['Forest','Mountain']});await cdp.evaluate("window.__chuckle.do.playLand('Lotus Field');");await progress("p?.kind==='keepSacrifice'",'Lotus lands');
 await restore();await cdp.evaluate("window.__chuckle.do.keepCreatures('Forest','Mountain');");await finish();let s=await raw();assert.equal(s.playerBattlefield.length,1);assert.equal(s.playerBattlefield[0].name,'Lotus Field');assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerGraveyard.length,2);
 console.log('PASS: Lotus Field enters tapped, asks for two lands, and restores its pending sacrifice choice.');
 const bears={...empty,battlefield:['Grizzly Bears','Grizzly Bears']};
 await load({hand:['Terminate'],battlefield:['Grave Pact','Grizzly Bears'],mana:{B:1,R:1}},{ai:bears,ai2:bears,ai3:bears});
 await cdp.evaluate("window.__chuckle.do.cast('Terminate');");await progress("p?.kind==='targeting'",'Terminate target');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','player');");await progress('s.stack.length>0','Terminate paid');await finish();s=await raw();
 for(const seat of ['ai','ai2','ai3'])assert.equal(s[seat+'Battlefield'].length,1);assert.equal(s.playerBattlefield[0].name,'Grave Pact');
 console.log('PASS: A creature dying beside Grave Pact makes all three opponents sacrifice one creature.');
 await load({hand:['Plaguecrafter','Forest','Mountain'],mana:{B:3}},{ai:{...empty,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Plaguecrafter');");await progress("s.pendingResolutionChoice?.resumeKey==='opponentSequence'&&s.pendingResolutionChoice.payload.stage==='sacrifice'",'Plaguecrafter sacrifice');
 await select('Plaguecrafter');await finish();s=await raw();assert.equal(s.playerHand.length,2);assert.equal(s.aiBattlefield.length,0);assert.equal(s.playerGraveyard[0].name,'Plaguecrafter');
 console.log('PASS: Plaguecrafter can sacrifice itself; a player who sacrificed keeps their hand.');
 // The same real entry is exercised with a human unable to sacrifice by
 // casting from an otherwise empty board, then removing the source in response.
 await load({hand:['Plaguecrafter','Terminate','Forest','Mountain'],mana:{R:1,B:4}});
 await cdp.evaluate("window.__chuckle.do.cast('Plaguecrafter');");await progress("s.stack.some(i=>i.card.isTrigger&&i.card.originalCard?.name==='Plaguecrafter')",'Plaguecrafter trigger');
 await cdp.evaluate("window.__chuckle.do.cast('Terminate');");await progress("p?.kind==='targeting'",'response target');await cdp.evaluate("window.__chuckle.do.target('Plaguecrafter','player');");
 await progress("s.pendingResolutionChoice?.payload?.stage==='discard'",'unable to sacrifice');await restore();await select('Forest');await finish();s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.playerHand[0].name,'Mountain');
 console.log('PASS: Removing Plaguecrafter in response leaves the human unable to sacrifice; its mandatory discard survives capture and restore.');
}finally{cdp.close();}
