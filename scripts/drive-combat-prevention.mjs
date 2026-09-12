import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-combat-prevention')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'declareBlockers',activePlayer:'ai3',priority:'player',blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{player:true},player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'player',tapped:true}]},...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const shield=()=>progress('s.combatPreventionEffects?.length>0','prevention resolves');
const combatDone=()=>progress("s.currentPhase==='main2'||s.activePlayer!=='ai3'",'combat completes');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Fog'],mana:{G:1}});await cdp.evaluate("window.__chuckle.do.cast('Fog');");await shield();let s=await raw();assert.equal(s.playerManaPool.G,0);assert.ok(s.playerGraveyard.some(c=>c.name==='Fog'));await combatDone();s=await raw();assert.equal(s.playerLife,40);assert.equal(s.ai3Life,40);
 console.log('PASS: Fog is cast during the combat response window and prevents the fourth seat’s attack damage.');
 await load({battlefield:['Maze of Ith']});await cdp.evaluate("window.__chuckle.do.activate('Maze of Ith');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Maze target');await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai3');");await shield();s=await raw();assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.ai3Battlefield[0].tapped,false);assert.ok(s.ai3Battlefield[0].attacking);await combatDone();assert.equal((await raw()).playerLife,40);
 console.log('PASS: Maze of Ith taps, targets an attacking creature, untaps it, and prevents its combat damage while it remains attacking.');
 await load({battlefield:['Maze of Ith']},{phase:'main1',activePlayer:'player',priority:'player',ai3:{...empty,battlefield:['Grizzly Bears']}});await cdp.evaluate("window.__chuckle.do.activate('Maze of Ith');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting'||window.__chuckle.state.logHistory.some(l=>l.includes('legal target'));",5000,'Maze without attackers');
 await cdp.evaluate("if(window.__chuckle.do.prompt()?.kind==='targeting')window.__chuckle.do.target('Grizzly Bears','ai3');");s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerBattlefield[0].tapped,false);
 console.log('PASS: Maze refuses a nonattacking creature before paying its tap cost.');
}finally{cdp.close();}
