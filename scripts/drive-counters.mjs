// scripts/drive-counters.mjs — the counters family (EDHREC cluster 108)
// through the REAL table. The human activates The Earth Crystal at two of its
// creatures (one counter each, which the Crystal's own line doubles), then
// Midnight Clock's twelfth hour (the eleventh-to-twelfth hour counter: hand
// and graveyard shuffled into the library, seven drawn, the Clock exiled),
// then, with Innkeeper's Talent at level 3 and Terrasymbiosis on the board,
// the Crystal at one creature: two counters doubled by the Crystal and again
// by the Talent land as eight, and Terrasymbiosis asks the human whether to
// draw that many.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/counters.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-counters')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...base.player,...player},...extra})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const pickAbility=async(name,re)=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing');b.click();return true;}return window.__chuckle.state.stack.length>0||(p&&p.kind!=='abilityPicker');`,10000,'the ability picker');};
const onField=(s,name)=>s.playerBattlefield.find(c=>c.name===name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The Earth Crystal at two creatures: one counter each, doubled by the Crystal's own line.
 await load({battlefield:['The Earth Crystal','Grizzly Bears','Llanowar Elves'],mana:{G:6}});
 await pickAbility('The Earth Crystal',/Distribute two/);
 await progress("p&&p.kind!=='abilityPicker'",'the target choice');
 let p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.ok(p&&/target/i.test(p.kind),'a target prompt opened: '+JSON.stringify(p));
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Grizzly Bears','Llanowar Elves');");
 await progress("s.stack.some(i=>/Earth Crystal/.test(i.card.name)&&i.targetCardIds?.length===2)",'the Crystal on the stack with two targets');
 await finish();
 let s=await raw();
 assert.equal(onField(s,'Grizzly Bears').counters['+1/+1'],2,'the Bears: one counter, doubled');
 assert.equal(onField(s,'Llanowar Elves').counters['+1/+1'],2,'the Elves: one counter, doubled');
 assert.equal(s.playerManaPool.G,0,'the six mana were paid');
 assert.ok(s.logHistory.some(l=>/"The Earth Crystal": 1 \+1\/\+1 counter on "Grizzly Bears", 1 \+1\/\+1 counter on "Llanowar Elves"\./.test(l)),'the split is logged');
 noFallback(s);
 console.log('PASS: The Earth Crystal — the human picks two creatures and each gets one counter (the Crystal doubles it to two).');

 // 2. Midnight Clock at eleven: the twelfth hour shuffles hand and graveyard away, draws seven, exiles the Clock.
 await load({battlefield:[{name:'Midnight Clock',counters:{hour:11}}],hand:['Grizzly Bears','Llanowar Elves'],graveyard:['Serra Angel'],mana:{U:3},library:Array(8).fill('Forest')});
 await pickAbility('Midnight Clock',/Put an hour counter/);
 await progress("s.stack.some(i=>/Midnight Clock/.test(i.card.name))",'the hour ability on the stack');
 await finish();
 s=await raw();
 assert.equal(s.playerHand.length,7,'seven cards drawn from the shuffled library');
 assert.deepEqual(s.playerGraveyard.map(c=>c.name),[],'the graveyard went into the library');
 assert.ok(!onField(s,'Midnight Clock')&&s.playerExile.some(c=>c.name==='Midnight Clock'),'the Clock is exiled');
 assert.equal(s.playerLibrary.length,8+2+1-7,'the library holds the rest');
 assert.ok(s.logHistory.some(l=>/PLAYER shuffles their hand and graveyard into their library \(3 cards\)/.test(l)),'the shuffle is logged');
 noFallback(s);
 console.log('PASS: Midnight Clock — the twelfth hour counter shuffles the hand and graveyard away, draws seven and exiles the Clock.');

 // 3. Innkeeper's Talent (level 3) + Terrasymbiosis: the Crystal at one creature — 2 × 2 × 2 = 8 counters, then the may-draw of eight.
 await load({battlefield:['The Earth Crystal',{name:"Innkeeper's Talent",classLevel:3},'Terrasymbiosis','Grizzly Bears'],mana:{G:6},library:Array(10).fill('Forest')});
 await pickAbility('The Earth Crystal',/Distribute two/);
 await progress("p&&p.kind!=='abilityPicker'",'the target choice');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Grizzly Bears');");
 await progress("s.stack.some(i=>/Earth Crystal/.test(i.card.name))",'the Crystal on the stack');
 await progress("p?.kind==='mayGate'",'the Terrasymbiosis may-draw',30000);
 p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.equal(p.source,'Terrasymbiosis');
 s=await raw();
 assert.equal(onField(s,'Grizzly Bears').counters['+1/+1'],8,'two counters, doubled by the Crystal and again by the Talent');
 await cdp.evaluate('window.__chuckle.do.chooseModes(0);');
 await finish();
 s=await raw();
 assert.equal(s.playerHand.length,8,'eight cards drawn — that many');
 assert.ok(s.logHistory.some(l=>/\[May\] "Terrasymbiosis": PLAYER takes it/.test(l)),'the may is logged');
 noFallback(s);
 console.log("PASS: Innkeeper's Talent doubles the Crystal's doubled counters to eight, and Terrasymbiosis draws that many on the human's yes.");
}finally{cdp.close();}
