// scripts/drive-halves-149.mjs — EDHREC cluster 149 (halves and life totals)
// through the REAL table.
// (1) Ebonblade Reaper attacks for an engine seat: its controller loses half
//     their life, rounded up, as it attacks; unblocked, it halves the life of
//     the player it hit.
// (2) Master of Cruelties attacks alone and unblocked: that player's life
//     total becomes 1, and it assigns no combat damage.
// (3) The human casts Peer into the Abyss on an opponent, targeted as it is
//     cast (and not asked again as it resolves): that player draws half their
//     library and loses half their life, rounded up.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-halves-149')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const lib=(name,n)=>Array(n).fill(name);
// ai3's action list speaks its VIEW's vocabulary (engine/mirror.js swaps ai3
// and ai): its own card ids read `ai_…`, and the real seat `ai` reads `ai3`.
const asAi3=id=>id.replace(/^ai3_/,'ai_');
const attackFor=(id,defender)=>`{type:'DECLARE_ATTACK',cardId:${JSON.stringify(asAi3(id))},target:${JSON.stringify(defender==='ai'?'ai3':defender)}}`;
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Ebonblade Reaper attacks for ai3 (the human's creatures cannot block).
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Swamp']},{activePlayer:'ai3',priority:'ai3',phase:'declareAttackers',
  ai3:{battlefield:['Ebonblade Reaper'],library:base.ai3.library,life:39},ai:{battlefield:[],library:base.ai.library,life:25}});
 let s=await raw();
 const reaperId=s.ai3Battlefield.find(c=>c.name==='Ebonblade Reaper').instanceId;
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai3',[${attackFor(reaperId,'ai')},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("s.ai3Life===19",'the attack trigger halves its controller (39 → 19)');
 await walk("s.aiLife<=12",'the damage trigger halves the defender',90000);
 s=await raw();
 assert.equal(s.ai3Life,19,'ai3 lost half its life, rounded up');
 assert.equal(s.aiLife,12,'ai took 1 and then lost half of 24');
 assert.ok(!s.logHistory.some(l=>/\[Enactor\]|Could not resolve/.test(l)),'no enactor fallback');
 console.log('PASS: Ebonblade Reaper — its controller lost half (39 → 19), and the player it hit went 25 → 24 → 12.');

 // 2. Master of Cruelties, alone and unblocked.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Swamp']},{activePlayer:'ai3',priority:'ai3',phase:'declareAttackers',
  ai3:{battlefield:['Master of Cruelties','Grizzly Bears'],library:base.ai3.library},ai:{battlefield:[],library:base.ai.library,life:33}});
 s=await raw();
 const masterId=s.ai3Battlefield.find(c=>c.name==='Master of Cruelties').instanceId,bearsId=s.ai3Battlefield.find(c=>c.name==='Grizzly Bears').instanceId;
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai3',[${attackFor(masterId,'ai')},${attackFor(bearsId,'ai')},{type:'PASS_PHASE'}]);`);
 await cdp.until("return window.__chuckle.state.logHistory.some(l=>/Master of Cruelties\" can only attack alone/.test(l));",8000,'the declaration refuses Master with company');
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("s.activePlayer!=='ai3'||s.currentPhase==='main2'",'the combat ends',90000);
 s=await raw();
 assert.equal(s.aiLife,31,'only the Bears connected');
 console.log('PASS: Master of Cruelties can only attack alone — declared with the Bears it was refused; the Bears hit for 2.');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Swamp']},{activePlayer:'ai3',priority:'ai3',phase:'declareAttackers',
  ai3:{battlefield:['Master of Cruelties'],library:base.ai3.library},ai:{battlefield:[],library:base.ai.library,life:33}});
 s=await raw();
 const master2=s.ai3Battlefield.find(c=>c.name==='Master of Cruelties').instanceId;
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai3',[${attackFor(master2,'ai')},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("s.aiLife===1&&(s.activePlayer!=='ai3'||s.currentPhase==='main2')",'the life total becomes 1',90000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/"Master of Cruelties" assigns no combat damage this combat/.test(l)),'no combat damage');
 console.log('PASS: Master of Cruelties — unblocked, the defender went 33 → 1 and took no combat damage.');

 // 3. Peer into the Abyss, cast by the human on an opponent.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:lib('Swamp',7),hand:['Peer into the Abyss'],library:lib('Swamp',9),life:40},{activePlayer:'player',priority:'player',phase:'main1',
  ai:{battlefield:[],library:lib('Island',31),life:7}});
 await cdp.evaluate("window.__chuckle.do.cast('Peer into the Abyss');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",8000,'whom Peer targets, as it is cast');
 const modes=await cdp.evaluate("return document.body.innerText.match(/Target [A-Za-z0-9 ]+/g)||[];");
 const seatModes=await cdp.evaluate("return [...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>/^Target /.test(t));");
 const aiIndex=seatModes.findIndex(t=>/^Target (AI|Liliana)\b/.test(t));
 assert.ok(aiIndex>=0,'the opponent is offered: '+seatModes.join(' | ')+' / '+modes.join(' | '));
 await cdp.evaluate(`window.__chuckle.do.chooseModes(${aiIndex});`);
 await walk("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Peer into the Abyss')",'Peer resolves');
 s=await raw();
 assert.ok(!s.logHistory.some(l=>/chooses/.test(l)&&/Peer into the Abyss/.test(l)),'not asked again as it resolves');
 assert.equal(s.aiLife,3);assert.equal(s.aiHand.length,16);assert.equal(s.aiLibrary.length,15);
 console.log('PASS: Peer into the Abyss — targeted as it was cast; the opponent drew 16 of 31 and went 7 → 3.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
