// scripts/drive-token-counts-154.mjs — EDHREC cluster 154 (token counts)
// through the REAL table.
// (1) Secure the Wastes, X = 3: the human pays X and gets three Warriors.
// (2) White Sun's Twilight, X = 5: the human gains 5, an opponent's Dreadmaw
//     is destroyed, and the five Mites minted after the wipe survive it.
// (3) The human Murders their own Wurmcoil Engine: a deathtouch Wurm and a
//     lifelink Wurm.
// (4) ai2's Cavern-Hoard Dragon connects with the human, who controls two
//     artifacts: ai2 gets two Treasures (the damaged player's, not its own).
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/token-counts-154.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-token-counts-154')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const tokens=(s,side)=>(s[side+'Battlefield']||[]).filter(c=>c.isToken);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l)),'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Secure the Wastes, X = 3.
 await load({battlefield:many('Plains',4),hand:['Secure the Wastes']});
 await cdp.evaluate("window.__chuckle.do.cast('Secure the Wastes');");
 await progress("window.__chuckle.do.prompt()?.kind==='manaPayment'",'the X payment');
 await cdp.evaluate('window.__chuckle.do.payX(3);');
 await progress("!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Secure the Wastes')",'Secure the Wastes resolves');
 let s=await raw();
 assert.deepEqual(names(tokens(s,'player')),many('Warrior Token',3));
 noFallback(s);
 console.log('PASS: Secure the Wastes — X = 3 made three 1/1 Warriors.');

 // 2. White Sun's Twilight, X = 5.
 await load({battlefield:many('Plains',7),hand:["White Sun's Twilight"],life:40},{ai:{...base.ai,battlefield:['Colossal Dreadmaw']}});
 await cdp.evaluate("window.__chuckle.do.cast(\"White Sun's Twilight\");");
 await progress("window.__chuckle.do.prompt()?.kind==='manaPayment'",'the X payment');
 await cdp.evaluate('window.__chuckle.do.payX(5);');
 await progress("!s.stack.length&&s.playerGraveyard.some(c=>c.name===\"White Sun's Twilight\")",'the Twilight resolves');
 s=await raw();
 assert.equal(s.playerLife,45,'X life gained');
 assert.deepEqual(names(s.aiBattlefield),[],'the Dreadmaw was destroyed');
 assert.deepEqual(names(tokens(s,'player')),many('Phyrexian Mite Token',5),'the Mites survive the wipe');
 noFallback(s);
 console.log("PASS: White Sun's Twilight — X = 5: 45 life, the Dreadmaw destroyed, five Mites minted after the wipe.");

 // 3. Wurmcoil Engine dies.
 await load({battlefield:['Wurmcoil Engine',...many('Swamp',3)],hand:['Murder']});
 await cdp.evaluate("window.__chuckle.do.cast('Murder');");
 await progress("window.__chuckle.do.prompt()?.kind==='targeting'||!!window.__chuckleFlags?.targeting",'the Murder target');
 await cdp.evaluate("window.__chuckle.do.target('Wurmcoil Engine','player');");
 await progress("!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Wurmcoil Engine')&&s.playerBattlefield.some(c=>c.isToken)",'the Wurms arrive',30000);
 s=await raw();
 const wurms=tokens(s,'player');
 assert.equal(wurms.length,2);
 assert.deepEqual(wurms.map(t=>t.rulesText).sort(),['3/3 colorless Phyrexian Wurm creature token with deathtouch.','3/3 colorless Phyrexian Wurm creature token with lifelink.']);
 noFallback(s);
 console.log('PASS: Wurmcoil Engine — a deathtouch Wurm and a lifelink Wurm.');

 // 4. ai2's Cavern-Hoard Dragon hits the human, who controls two artifacts.
 await load({battlefield:['Sol Ring','Mind Stone','Plains']},{activePlayer:'ai2',priority:'ai2',phase:'declareAttackers',
  ai2:{battlefield:['Cavern-Hoard Dragon','Arcane Signet',...many('Island',2)],library:base.ai2.library}});
 s=await raw();
 const dragon=s.ai2Battlefield.find(c=>c.name==='Cavern-Hoard Dragon').instanceId.replace(/^ai2_/,'ai_');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai2',[{type:'DECLARE_ATTACK',cardId:${JSON.stringify(dragon)},target:'player'},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("s.currentPhase==='declareBlockers'&&s.ai2Battlefield.some(c=>c.attacking)",'the Dragon attacks',60000);
 // The human has no creatures: confirm no blocks.
 await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Blocks|No Blocks|Declare Blockers|Resolve Damage/i.test(b.textContent)&&!b.disabled);if(!b)return false;b.click();return true;",10000,'the no-blocks button');
 await walk("(s.ai2Battlefield||[]).filter(c=>c.name==='Treasure Token').length>=2&&!s.stack.length",'the Treasures',90000);
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 s=await raw();
 assert.equal(s.ai2Battlefield.filter(c=>c.name==='Treasure Token').length,2,'one per artifact the human controls');
 assert.ok(s.playerLife<40,'the Dragon connected');
 noFallback(s);
 console.log(`PASS: Cavern-Hoard Dragon — hit the human (${s.playerLife} life) and made two Treasures, one per artifact the human controls.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
