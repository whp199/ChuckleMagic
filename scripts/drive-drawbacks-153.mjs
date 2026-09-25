// scripts/drive-drawbacks-153.mjs — EDHREC cluster 153 (drawback creatures)
// through the REAL table.
// (1) The Beamtown Bullies put Eater of Days under ai3's control on ai3's
//     turn: its entry makes ai3 skip its next two turns — when ai3's turn
//     would come around again, the next seat takes it.
// (2) Breaker of Armies attacks the human: declaring no blocks is refused,
//     and blocking it with every creature able to is accepted.
// (3) ai2's Bane of Bala Ged attacks the human, who chooses the two
//     permanents to exile.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('opponent-reanimation'),...await fixture('edhrec-drawbacks-153')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Eater of Days, handed to ai3: ai3 skips its next two turns.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['The Beamtown Bullies',...many('Swamp',2)],graveyard:['Eater of Days']},{ai3:{battlefield:['Mountain'],library:base.ai3.library}});
 await cdp.evaluate("window.__chuckle.do.activate('The Beamtown Bullies');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the graveyard target');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Eater of Days');");
 await cdp.until("return window.__chuckle.state.stack.length===1;",8000,'the ability on the stack');
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("!s.stack.length&&!p&&s.turnSkips?.ai3===2",'ai3 is to skip two turns');
 let s=await raw();
 assert.ok(s.ai3Battlefield.some(c=>c.name==='Eater of Days'),'ai3 controls the Eater');
 console.log('PASS: Eater of Days under ai3 — ai3 will skip its next two turns.');
 // Walk the table on: after the human's turn comes ai (not ai3's again) — the
 // skips are spent when ai3's turn would begin.
 await walk("s.activePlayer==='ai'",'the turn reaches ai',240000);
 await walk("s.activePlayer==='player'||s.turnSkips?.ai3===1",'ai3 skips',240000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>l==='[Turn] AI3 skips their turn.'),'the skip is logged');
 assert.notEqual(s.activePlayer,'ai3');
 console.log(`PASS: the turn after ai2's went to ${s.activePlayer === 'player' ? 'the human' : s.activePlayer}; ai3 skipped (${s.turnSkips?.ai3 ?? 0} skip(s) left).`);

 // 2. Breaker of Armies attacks the human: every creature able to block it must.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Grizzly Bears','Colossal Dreadmaw']},{activePlayer:'ai3',priority:'ai3',phase:'declareAttackers',
  ai3:{battlefield:['Breaker of Armies',...many('Mountain',2)],library:base.ai3.library}});
 s=await raw();
 const breaker=s.ai3Battlefield.find(c=>c.name==='Breaker of Armies').instanceId.replace(/^ai3_/,'ai_');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai3',[{type:'DECLARE_ATTACK',cardId:${JSON.stringify(breaker)},target:'player'},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("s.currentPhase==='declareBlockers'&&s.ai3Battlefield.some(c=>c.attacking)",'the Breaker attacks',60000);
 s=await raw();
 assert.equal(s.ai3Battlefield.find(c=>c.name==='Breaker of Armies').attackingPlayer,'player');
 // The human confirms no blocks: refused.
 const before=s.logHistory.length;
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|No Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
 await sleep(400);
 s=await raw();
 assert.ok(!s.blocksDeclaredBy?.player,'a plan without the required blocks is refused');
 for(const blocker of ['Grizzly Bears','Colossal Dreadmaw'])
  await cdp.evaluate(`window.__chuckle.do.block(${JSON.stringify(blocker)},'Breaker of Armies');`);
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|Declare Blockers/i.test(b.textContent)&&!b.disabled);if(b)b.click();return b?.textContent||null;");
 await walk("s.blocksDeclaredBy?.player||s.currentPhase!=='declareBlockers'",'the blocks are accepted',30000);
 s=await raw();
 console.log(`PASS: Breaker of Armies — no blocks was refused; the Bears and the Dreadmaw blocking it were accepted (${s.logHistory.slice(before).filter(l=>/block/i.test(l)).slice(-2).join(' / ')}).`);

 // 3. Bane of Bala Ged, ai2's, attacks the human, who chooses what to exile.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Colossal Dreadmaw','Forest','Sol Ring']},{activePlayer:'ai2',priority:'ai2',phase:'declareAttackers',
  ai2:{battlefield:['Bane of Bala Ged',...many('Plains',2)],library:base.ai2.library}});
 s=await raw();
 const bane=s.ai2Battlefield.find(c=>c.name==='Bane of Bala Ged').instanceId.replace(/^ai2_/,'ai_');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai2',[{type:'DECLARE_ATTACK',cardId:${JSON.stringify(bane)},target:'player'},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("p?.kind==='resolutionChoice'&&p.choiceKind==='cards'",'the human chooses two permanents',60000);
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.equal(p.min,2);assert.equal(p.max,2);
 s=await raw();
 const give=s.playerBattlefield.filter(c=>c.name!=='Colossal Dreadmaw').map(c=>c.instanceId);
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(give)});`);
 await walk("!p&&s.playerExile.length===2",'the two are exiled');
 s=await raw();
 assert.deepEqual(names(s.playerExile),['Forest','Sol Ring']);
 assert.ok(s.playerBattlefield.some(c=>c.name==='Colossal Dreadmaw'));
 console.log('PASS: Bane of Bala Ged — the human exiled Forest and Sol Ring and kept the Dreadmaw.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
