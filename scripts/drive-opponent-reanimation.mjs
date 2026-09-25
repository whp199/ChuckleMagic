// scripts/drive-opponent-reanimation.mjs — an engine seat's main phase with
// its action queue parked behind the human's instant-speed play, through the
// REAL table.
// (1) Necromancy cast at instant speed in ai3's main phase opens the graveyard
//     pick while ai3's plan is parked on the busy stack. Answering it must
//     wake the plan: ai3's parked pass runs and the turn walks on. It used to
//     freeze there — "queue owns it" with nothing scheduled to wake the queue.
// (2) The Beamtown Bullies, wearing Illusionist's Bracers, activated on ai3's
//     turn: the graveyard target is asked at activation (a legendary creature
//     card is not offered), the Bracers copy it for free and ask only the
//     copy's target, and ai3 takes both creature cards — hasty, goaded by the
//     human, exiled into the human's exile at the end step. Its parked plan
//     resumes after the resolution.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('opponent-reanimation')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
// Pass for the human whenever it holds priority with nothing open, until the condition holds.
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),f=window.__chuckleFlags;if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const flags=()=>cdp.evaluate('return window.__chuckleFlags;');
// A card in the open graveyard picker, clicked the way the player clicks it.
// (The picker frames each pickable card in its violet border; without art the
// card renders its name first.)
const pickInModal=name=>cdp.evaluate(`const hit=[...document.querySelectorAll('div')].find(d=>(d.getAttribute('style')||'').includes('2px solid rgba(167, 139, 250, 0.5)')&&d.textContent.startsWith(${JSON.stringify(name)}));
 if(!hit)throw new Error('no pickable '+${JSON.stringify(name)});hit.click();return true;`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The graveyard pick answered in ai3's main phase wakes ai3's parked plan.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:many('Swamp',3),hand:['Necromancy'],graveyard:['Ebonblade Reaper']},{ai3:{battlefield:['Mountain'],library:base.ai3.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Necromancy');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Necromancy');",8000,'Necromancy on the stack');
 await cdp.evaluate("return window.__chuckle.do.aiActions('ai3',[{type:'PASS_PHASE'}]);");
 await cdp.until('return window.__chuckleFlags.isAiExecuting===true;',5000,"ai3's plan parked on the busy stack");
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("p?.kind==='graveyardPick'",'the graveyard pick');
 let s=await raw();
 assert.equal(s.currentPhase,'main1');assert.equal(s.activePlayer,'ai3');
 assert.equal((await flags()).isAiExecuting,true,"ai3's plan is still parked while the pick is open");
 const before=s.logHistory.length;
 await pickInModal('Ebonblade Reaper');
 await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Ebonblade Reaper');",8000,'the Reaper returned');
 await cdp.until(`const s=window.__chuckle.state;return s.logHistory.slice(${before}).some(l=>/^AI3 passes priority/.test(l));`,20000,"ai3's parked pass ran after the pick");
 await cdp.until('return window.__chuckleFlags.isAiExecuting===false;',10000,"ai3's queue drained");
 s=await raw();
 assert.ok(s.playerBattlefield.find(c=>c.name==='Necromancy')?.attachedTo,'Necromancy attached to the Reaper');
 console.log('PASS: Necromancy — the graveyard pick answered in ai3\'s main phase woke ai3\'s parked plan; the turn walked on.');

 // 2. The Beamtown Bullies with Illusionist's Bracers on ai3's turn.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['The Beamtown Bullies',{name:"Illusionist's Bracers",attachedToName:'The Beamtown Bullies'},...many('Swamp',2)],
  graveyard:['Ebonblade Reaper','Phyrexian Negator','Teysa Karlov']},{ai3:{battlefield:['Mountain'],library:base.ai3.library}});
 await cdp.evaluate("window.__chuckle.do.activate('The Beamtown Bullies');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the graveyard target, asked at activation');
 const offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual([...offered].sort(),['Ebonblade Reaper','Phyrexian Negator'],'a legendary creature card is not offered');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Ebonblade Reaper');");
 await cdp.until("return window.__chuckle.state.stack.length===2;",8000,'the ability and the Bracers trigger');
 s=await raw();
 assert.deepEqual(s.stack.map(i=>i.card.name),['The Beamtown Bullies Ability',"Illusionist's Bracers Trigger"]);
 assert.ok(s.playerBattlefield.find(c=>c.name==='The Beamtown Bullies').tapped,'the {T} cost is paid');
 await cdp.evaluate("return window.__chuckle.do.aiActions('ai3',[{type:'PASS_PHASE'}]);");
 await cdp.until('return window.__chuckleFlags.isAiExecuting===true;',5000,"ai3's plan parked behind the activation");
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("p?.kind==='resolutionChoice'",'the copy asks only its target');
 const labels=(await cdp.evaluate('return window.__chuckle.do.prompt();')).labels;
 assert.ok(!labels.some(l=>/Do not copy/.test(l)),'the copy is not optional: '+labels.join(' | '));
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${labels.findIndex(l=>/Phyrexian Negator/.test(l))});`);
 await walk("!s.stack.length&&!p&&s.ai3Battlefield.filter(c=>['Ebonblade Reaper','Phyrexian Negator'].includes(c.name)).length===2",'both creatures under ai3');
 s=await raw();
 const taken=s.ai3Battlefield.filter(c=>['Ebonblade Reaper','Phyrexian Negator'].includes(c.name));
 assert.ok(taken.every(c=>c.owner==='player'&&c.putHaste&&(c.goads||[]).some(g=>g.controller==='player')),'hasty, goaded by the human, still the human\'s cards');
 assert.equal((s.delayedDepartures||[]).filter(d=>d.action==='exile').length,2,'both are exiled at the next end step');
 assert.deepEqual(names(s.playerGraveyard),['Teysa Karlov']);
 console.log('PASS: The Beamtown Bullies + Illusionist\'s Bracers — ai3 took two creature cards, hasty and goaded, and the copy asked only its target.');
 // The parked plan resumes; the turn reaches its end step, where both are exiled into the human's exile.
 await walk("s.currentPhase==='end'||s.activePlayer!=='ai3'",'ai3 reaches its end step',120000);
 await walk("s.activePlayer!=='ai3'",'the turn passes',120000);
 s=await raw();
 assert.deepEqual(names(s.playerExile).filter(n=>['Ebonblade Reaper','Phyrexian Negator'].includes(n)),['Ebonblade Reaper','Phyrexian Negator'].filter(n=>
  !s.playerGraveyard.some(c=>c.name===n)),'what survived combat was exiled into its owner\'s exile');
 assert.ok(!s.ai3Battlefield.some(c=>['Ebonblade Reaper','Phyrexian Negator'].includes(c.name)),'nothing stays with ai3');
 console.log(`PASS: the end step — ${names(s.playerExile).join(', ') || 'nothing'} in the human's exile, ${names(s.playerGraveyard).join(', ')} in its graveyard.`);
 const attackLines=s.logHistory.filter(l=>/declares attackers/.test(l)&&/AI3/.test(l));
 console.log('ai3 combat:',attackLines.join(' / ')||'(no attack line)');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
