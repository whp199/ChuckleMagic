// scripts/drive-punisher-147.mjs — the punishers and the Courts' monarch
// branch (EDHREC cluster 147) through the REAL table, four seats. (1) The AI's
// Painful Quandary: the human casts Opt and is asked on the table's modal —
// discard a card or lose 5 life — and picks the Island to discard. (2) The
// AI's Mogis at the human's upkeep: the human takes the 2 damage rather than
// sacrifice its Grizzly Bears. (3) The human's Court of Grace while the human
// is the monarch: an Angel. (4) The human's Court of Ambition while the AI is
// the monarch: each AI seat answers 3 life or a card by policy. (5) ai3's
// Court of Ambition, resolved on ai3's own seat view: the human is asked and
// takes the 3 life; every opponent of ai3 pays, ai3 does not.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/punisher-147.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-punisher-147')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})},ai:{...base.ai,...(extra.ai||{})},ai2:{...base.ai2,...(extra.ai2||{})}})});`);
// Walk the table: stop at `until`, keep a scry on top, and pass whenever the
// human holds priority with no question.
const walk=(until,label,ms=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do;
 if(${until})return true;
 if(p?.kind==='resolutionChoice'&&s.pendingResolutionChoice?.resumeKey!=='punisher'){d.resolutionChoice([]);return false;}
 if(s.priorityPlayer==='player'&&!p)d.pass();return false;`,ms,label);
// The options modal (the box around its note): pick the label, then its own Resolve.
const answer=async(note,label)=>{
 const inModal=`const t=[...document.querySelectorAll('*')].filter(e=>e.textContent.includes(${JSON.stringify(note)})&&e.children.length<40).at(-1);
  let box=t;for(let i=0;i<8&&box&&box.querySelectorAll('button').length<2;i++)box=box.parentElement;const bs=[...(box?box.querySelectorAll('button'):[])];`;
 const picked=await cdp.evaluate(`${inModal}const b=bs.find(b=>b.textContent.trim()===${JSON.stringify(label)});if(b)b.click();return !!b;`);
 await new Promise(r=>setTimeout(r,300));
 return picked&&await cdp.evaluate(`${inModal}const b=bs.find(b=>/^Resolve \\(/.test(b.textContent.trim())&&!b.disabled);if(b)b.click();return !!b;`);
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve|cannot read/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const asked="s.pendingResolutionChoice?.resumeKey==='punisher'";
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Painful Quandary: the human discards the Island on the table's modals.
 await load({player:{hand:['Opt','Island','Mountain'],battlefield:['Island']},ai2:{battlefield:['Painful Quandary']}});
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 await walk(asked,'the Quandary question');
 let s=await raw();
 assert.deepEqual(s.pendingResolutionChoice.labels,['Discard a card','Lose 5 life']);
 assert.ok(await answer('unless you discard a card','Discard a card'),'the Discard option on the modal');
 await walk(`${asked}&&s.pendingResolutionChoice.kind==='cards'`,'the card question');
 s=await raw();
 const island=s.pendingResolutionChoice.cards.find(c=>c.name==='Island');
 assert.ok(island,'the Island is offered');
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(island.instanceId)}]);`);
 await walk("!s.stack.length&&!window.__chuckle.do.prompt()",'Opt resolved');
 s=await raw();
 assert.ok(s.playerGraveyard.some(c=>c.name==='Island'),'the Island was discarded');
 assert.equal(s.playerLife,40,'no life lost');
 noFallback(s);
 console.log('PASS: Painful Quandary — the human casts Opt, chooses to discard on the table\'s modal and picks the Island.');

 // 2. Mogis at the human's upkeep: take the 2 damage.
 await load({phase:'end',activePlayer:'ai3',priority:'ai3',player:{battlefield:['Grizzly Bears','Plains']},ai2:{battlefield:['Mogis, God of Slaughter']}});
 await walk(asked,'the Mogis question');
 s=await raw();
 assert.deepEqual(s.pendingResolutionChoice.labels,['Sacrifice a creature','Take 2 damage']);
 assert.ok(await answer('unless you sacrifice a creature','Take 2 damage'),'the Take 2 damage option on the modal');
 await walk("!s.pendingResolutionChoice&&s.playerLife===38",'the damage');
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),'the Bears stayed');
 noFallback(s);
 console.log('PASS: Mogis — at the human\'s upkeep the human takes 2 damage on the modal and keeps its Grizzly Bears.');

 // 3. Court of Grace while the human is the monarch: an Angel.
 await load({phase:'end',activePlayer:'ai3',priority:'ai3',monarch:'player',player:{battlefield:['Court of Grace','Plains']}});
 await walk("s.activePlayer==='player'&&s.currentPhase!=='upkeep'&&!s.stack.length",'the human\'s upkeep');
 s=await raw();
 assert.deepEqual(s.playerBattlefield.filter(c=>c.isToken).map(c=>`${c.power}/${c.toughness}`),['4/4'],'a 4/4 Angel');
 noFallback(s);
 console.log('PASS: Court of Grace — the monarch\'s upkeep makes a 4/4 Angel instead of a Spirit.');

 // 4. Court of Ambition while the AI is the monarch: 3 life or a card each.
 await load({phase:'end',activePlayer:'ai3',priority:'ai3',monarch:'ai',player:{battlefield:['Court of Ambition','Swamp']},ai:{hand:['Island','Island','Island']}});
 s=await raw();const before={ai:s.aiHand.length,ai2:s.ai2Life,ai3:s.ai3Life};
 await walk("s.activePlayer==='player'&&s.currentPhase!=='upkeep'&&!s.stack.length",'the human\'s upkeep');
 s=await raw();
 assert.equal(s.aiHand.length,before.ai-1,'the AI with spare cards discarded');
 assert.equal(s.ai2Life,before.ai2-3,'an AI with an empty hand lost 3');
 assert.equal(s.ai3Life,before.ai3-3,'an AI with an empty hand lost 3');
 noFallback(s);
 console.log('PASS: Court of Ambition — not the monarch: the AI with spare cards discards one, the others lose 3 life.');

 // 5. ai3's Court of Ambition, the human asked on the way.
 await load({phase:'end',activePlayer:'ai2',priority:'ai2',monarch:'player',player:{hand:['Island','Opt']},ai3:{battlefield:['Court of Ambition','Swamp']}});
 await walk(asked,'ai3\'s Court question');
 s=await raw();
 assert.equal(s.pendingResolutionChoice.who,'player');
 assert.ok(await answer('unless you discard a card','Lose 3 life'),'the Lose 3 life option on the modal');
 await walk("!s.pendingResolutionChoice&&s.activePlayer==='ai3'&&s.playerLife===37",'the Court resolved');
 s=await raw();
 assert.deepEqual([s.playerLife,s.aiLife,s.ai2Life,s.ai3Life],[37,37,37,40],'every opponent of ai3 paid, ai3 did not');
 noFallback(s);
 console.log('PASS: Court of Ambition (ai3) — resolved on ai3\'s view, the human takes 3 on the modal; ai and ai2 pay, ai3 does not.');
}finally{cdp.close();}
