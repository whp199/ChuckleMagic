import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-attack-requirements.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'main1',player:{...empty,battlefield:['Bident of Thassa','Island','Forest','Grizzly Bears']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate("window.__chuckle.do.activate('Bident of Thassa');");await progress('s.stack.length===1','Bident activation');let s=await read();assert.equal(s.playerBattlefield.filter(c=>c.tapped).length,3);assert.equal(s.attackRequirements,undefined);await progress('!s.stack.length&&!p','Bident resolves');
 let saved=await cdp.evaluate("return window.__chuckle.do.capture('Bident lasting attack rule');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);s=await read();assert.deepEqual(s.attackRequirements,[{controller:'player',duration:'thisTurn',otherPlayer:false}]);
 console.log('PASS: Bident pays mana and tap through Activate, waits on the stack, and its turn-long rule survives exact restore.');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 const opponentCast={...scenario,activePlayer:'ai',priority:'ai',player:{...empty,battlefield:['Grizzly Bears']},ai:{...empty,hand:['Kardur, Doomscourge'],mana:{B:1,R:1,C:2}}};
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(opponentCast)});`)).ok,true);
 await cdp.evaluate("const s=window.__chuckle.state;return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:s.aiHand[0].instanceId}]);");await progress("s.attackRequirements?.some(r=>r.controller==='ai')&&!s.stack.length",'AI Kardur trigger resolves');
 saved=await cdp.evaluate("return window.__chuckle.do.capture('Kardur rule after actual AI cast');");
 // Start a controlled human-combat scenario from that resolved state. The
 // preceding cast/trigger came through the real validated AI action queue.
 saved.state.activePlayer='player';saved.state.priorityPlayer='player';saved.state.currentPhase='declareAttackers';saved.state.turnNumber+=1;saved.state.attackersDeclared=false;
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.attacking);",10000,'Forced human attacker');s=await read();const bear=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');assert.notEqual(bear.attackingPlayer,'ai');assert.equal(bear.tapped,true);assert.equal(bear.goads,undefined);
 console.log('PASS: Kardur’s validated AI cast creates a lasting rule; a restored human combat with no selected attackers must send the Bear at another opponent, without goading it.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-15)};'));throw e;}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);');cdp.close();}
