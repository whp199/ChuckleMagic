// scripts/drive-ninjutsu.mjs — ninjutsu (EDHREC cluster 124) through the REAL
// table. (1) The human's Grizzly Bears attack an engine seat unblocked; in the
// declare blockers step the human activates Ninja of the Deep Hours' ninjutsu
// from hand, returns the Bears in the cost picker, and the Ninja enters tapped
// and attacking that seat and deals its 2 damage. (2) Yuriko's commander
// ninjutsu through the command zone button, the Bears returned the same way.
// (3) An engine seat whose Bears are unblocked swaps them for its own Ninja.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/ninjutsu.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-ninjutsu')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const islands=n=>Array.from({length:n},()=>'Island');
// Attack with the Bears, then walk to the declare blockers step with blocks made.
const attackToBlocks=async()=>{
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears','ai');");
 await cdp.until("return !!document.getElementById('btn-confirm-attackers');",8000,'Confirm Attackers');
 await cdp.evaluate("document.getElementById('btn-confirm-attackers').click();");
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.currentPhase==='declareBlockers'&&s.blocksDeclared&&s.priorityPlayer==='player'&&!s.stack.length)return true;
  if(s.priorityPlayer==='player'&&!p&&s.currentPhase==='declareAttackers')window.__chuckle.do.pass();return false;`,30000,'the declare blockers step, blocks made');
};
const payReturn=async(name)=>{
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='abilityCost';",8000,'the cost picker');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.deepEqual(p.candidates,[name],'only the unblocked attacker is offered');
 await cdp.evaluate(`window.__chuckle.do.payCost(${JSON.stringify(name)});`);
};
const toDamage=()=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.combatDamageComplete&&!s.stack.length)return true;
 if(p&&p.kind==='mayGate'){window.__chuckle.do.chooseModes(0);return false;}
 if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,'combat damage');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Ninja of the Deep Hours from hand.
 await load({player:{...base.player,battlefield:['Grizzly Bears',...islands(2)],hand:['Ninja of the Deep Hours']}});
 await attackToBlocks();
 await cdp.evaluate("window.__chuckle.do.cycle('Ninja of the Deep Hours');");
 await payReturn('Grizzly Bears');
 await cdp.until("return window.__chuckle.state.stack.some(i=>/Ninja of the Deep Hours/.test(i.card.name));",8000,'the ability on the stack');
 let s=await raw();
 assert.ok(s.playerHand.some(c=>c.name==='Grizzly Bears'),'the Bears are back in hand as the cost');
 assert.ok(s.logHistory.some(l=>/\[Cost\] PLAYER returns "Grizzly Bears" to hand\./.test(l)));
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,20000,'the ability resolves');
 s=await raw();
 const ninja=s.playerBattlefield.find(c=>c.name==='Ninja of the Deep Hours');
 assert.ok(ninja&&ninja.attacking&&ninja.tapped&&ninja.attackingPlayer==='ai','the Ninja enters tapped and attacking the AI');
 assert.ok(s.logHistory.some(l=>/\[Ninjutsu\] "Ninja of the Deep Hours" enters the Battlefield tapped and attacking AI\./.test(l)));
 await toDamage();
 s=await raw();
 assert.equal(s.aiLife,38,'the Ninja deals its 2 damage');
 noFallback(s);
 console.log('PASS: Ninja of the Deep Hours — ninjutsu from hand returns the unblocked Bears; the Ninja enters attacking and deals 2.');

 // 2. Yuriko from the command zone.
 await load({player:{...base.player,commander:"Yuriko, the Tiger's Shadow",battlefield:['Grizzly Bears','Island','Swamp'],hand:[]}});
 await attackToBlocks();
 const yurikoId=await cdp.evaluate("return window.__chuckle.state.playerCommandZone.commander.instanceId;");
 await cdp.until(`return !document.getElementById(${JSON.stringify('commander-'+yurikoId)})?.disabled;`,8000,'the command zone button');
 await cdp.evaluate(`document.getElementById(${JSON.stringify('commander-'+yurikoId)}).click();`);
 await payReturn('Grizzly Bears');
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&s.playerBattlefield.some(c=>c.name==="Yuriko, the Tiger's Shadow"))return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Yuriko enters');
 s=await raw();
 const yuriko=s.playerBattlefield.find(c=>c.name==="Yuriko, the Tiger's Shadow");
 assert.ok(yuriko.attacking&&yuriko.attackingPlayer==='ai','Yuriko attacks the AI');
 assert.equal(s.playerCommandZone.inZone,false,'Yuriko left the command zone');
 assert.equal(s.playerCommandZone.taxCount||0,0,'with no commander tax');
 noFallback(s);
 console.log("PASS: Yuriko — commander ninjutsu from the command zone button; she enters attacking, no tax.");

 // 3. The engine seat's own ninjutsu.
 await load({phase:'declareAttackers',activePlayer:'ai',priority:'ai',player:{...base.player,battlefield:[],hand:[]},
  ai:{...base.ai,battlefield:['Grizzly Bears',...islands(2)],hand:['Ninja of the Deep Hours']}});
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiBattlefield.some(c=>c.name==='Ninja of the Deep Hours'))return true;
  if(p&&p.kind==='blockers'){return false;}if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,60000,'the engine seat ninjutsus');
 s=await raw();
 assert.ok(s.logHistory.some(l=>/AI activates ninjutsu of "Ninja of the Deep Hours"/.test(l)),'the engine seat activated it');
 assert.ok(s.aiHand.some(c=>c.name==='Grizzly Bears'),'its Bears went back to hand');
 noFallback(s);
 console.log('PASS: an engine seat swaps its unblocked Bears for its Ninja of the Deep Hours.');
}finally{cdp.close();}
