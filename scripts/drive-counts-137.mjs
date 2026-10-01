// scripts/drive-counts-137.mjs — counts that size an effect (EDHREC cluster
// 137) through the REAL table. (1) Basilisk Gate: the card menu says "X = 3
// now", the activation's target is clicked, the Bears become 5/5, and the
// state survives a capture. (2) Brass's Bounty: the cast item says the count;
// a Treasure per land. (3) The Battle of Bywater: the Foods count the
// creatures left after the wipe. (4) Fists of Flame after an Opt: its own
// draw counts, +2/+0 and trample. (5) Mutilate: -4/-4 for four Swamps.
// (6) Bulk Up doubles a Shivan Dragon; Legion Leadership doubles the Bears and
// gives first strike. (7) Xenagos's beginning-of-combat target, pumped by its
// own power, with haste. (8) Assemble the Legion's upkeep: the new muster
// counter, then three hasty Soldiers. (9) Sanctum Weaver taps for three of one
// colour. (10) Descent into Avernus: four Treasures and four damage for every
// seat.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/counts-137.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-counts-137')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
// Settle the stack: pass priority, answer a scry by keeping the card on top,
// and click the named target when one is asked for.
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;
 if(p?.kind==='resolutionChoice')window.__chuckle.do.resolutionChoice(p.cards.slice(0,p.min||0).map(c=>c.instanceId));
 else if(s.isBrainstorming){const b=[...document.querySelectorAll('button')].find(b=>/Confirm|Done|Keep/.test(b.textContent)&&!b.disabled);if(b)b.click();}
 else if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const many=(name,n)=>Array(n).fill(name);
const onField=(s,name,seat='player')=>(s[seat+'Battlefield']||[]).find(c=>c.name===name);
const tokens=(s,name,seat='player')=>(s[seat+'Battlefield']||[]).filter(c=>c.isToken&&c.name===name);
const stats=name=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;const c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)});return c?effectiveStats(s,c):null;`);
const keyword=(name,kw)=>cdp.evaluate(`const {computeStatics}=await import('/src/engine/statics.js');const {hasKeywordWithStatics}=await import('/src/services/rules.js');const s=window.__chuckle.state;const c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)});return !!c&&hasKeywordWithStatics(c,${JSON.stringify(kw)},computeStatics(s));`);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
// A trigger's target is asked as it resolves when it was not announced, so
// the wait passes priority until the prompt comes.
const target=async(name,side='player')=>{
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='targeting'||p?.kind==='zoneTarget')return true;if(!p&&s.stack.length&&s.priorityPlayer==='player'&&!s.pendingZoneTarget&&s.stack.at(-1)?.card?.isTrigger)window.__chuckle.do.pass();return false;",10000,'the target prompt');
 await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});else window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);
};
const castAt=async(spell,targetName=null,side='player')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spell)});`);
 if(targetName)await target(targetName,side);
 await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name===${JSON.stringify(spell)})||s.playerGraveyard.some(c=>c.name===${JSON.stringify(spell)});`,10000,spell+' cast');
 await finish();
};
const activate=async(name,textRe)=>{
 await sleep(300);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${textRe}.test(b.textContent));if(!b)return false;b.click();return true;`,8000,'the ability');
 await sleep(300);
};
// The card menu, opened by clicking the card as the human does.
const menuText=async(zone,name)=>{
 const id=await cdp.evaluate(`return window.__chuckle.state[${JSON.stringify(zone==='hand'?'playerHand':'playerBattlefield')}].find(c=>c.name===${JSON.stringify(name)})?.instanceId;`);
 assert.ok(id,`${name} is in the ${zone}`);
 await cdp.evaluate(`const el=${zone==='hand'
  ?`[...document.querySelectorAll('.hand-fan-card')].find(e=>e.textContent.includes(${JSON.stringify(name)}))?.querySelector('.mtg-card-container')`
  :`document.querySelector('[data-cm-card=${JSON.stringify(id)}]')?.querySelector('.mtg-card-container')`};if(!el)throw Error('no card element');el.click();`);
 await cdp.until("return !!document.querySelector('[data-cm-card-menu]')&&document.querySelector('[data-cm-card-menu]').style.visibility!=='hidden';",5000,`${name}'s menu`);
 await sleep(200);
 const text=await cdp.evaluate("return document.querySelector('[data-cm-card-menu]').innerText.replace(/\\s+/g,' ');");
 await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");
 await cdp.until("return !document.querySelector('[data-cm-card-menu]');",3000,'menu closed');
 return text;
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Basilisk Gate.
 await load({battlefield:['Basilisk Gate','Azorius Guildgate',"Baldur's Gate",'Grizzly Bears',...many('Island',2)]});
 assert.match(await menuText('battlefield','Basilisk Gate'),/X = 3 now \(gates you control\)/,'the menu says the count');
 await activate('Basilisk Gate','/\\+X/');
 await target('Grizzly Bears');
 await finish();
 assert.deepEqual([(await stats('Grizzly Bears')).power,(await stats('Grizzly Bears')).toughness],[5,5],'Bears 5/5');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('gate');");
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 assert.equal((await stats('Grizzly Bears')).power,5,'still 5/5 after the capture round trip');
 noFallback(await raw());
 console.log('PASS: Basilisk Gate — the menu says X = 3 now; the Bears are 5/5, through a capture.');

 // 2. Brass's Bounty.
 await load({hand:["Brass's Bounty"],battlefield:many('Mountain',7)});
 assert.match(await menuText('hand',"Brass's Bounty"),/X = 7 now/,'the cast item says the count');
 await castAt("Brass's Bounty");
 let s=await raw();
 assert.equal(tokens(s,'Treasure Token').length,7,'seven Treasures');
 noFallback(s);
 console.log("PASS: Brass's Bounty — the hand menu says X = 7 now; seven Treasures.");

 // 3. The Battle of Bywater.
 await load({hand:['The Battle of Bywater'],battlefield:[...many('Plains',4),'Grizzly Bears','Llanowar Elves']},{ai:{...base.ai,battlefield:['Shivan Dragon']}});
 await castAt('The Battle of Bywater');
 s=await raw();
 assert.ok(!onField(s,'Shivan Dragon','ai'),'the Dragon is destroyed');
 assert.equal(tokens(s,'Food Token').length,2,'two Foods for the two survivors');
 noFallback(s);
 console.log('PASS: The Battle of Bywater — the Dragon dies; two Foods for the two creatures left.');

 // 4. Fists of Flame after an Opt.
 await load({hand:['Opt','Fists of Flame'],battlefield:['Grizzly Bears','Island','Mountain','Mountain'],library:many('Island',10)});
 await castAt('Opt');
 await castAt('Fists of Flame','Grizzly Bears');
 s=await raw();
 assert.equal(s.drawsThisTurn.player,2,'two draws this turn');
 assert.equal((await stats('Grizzly Bears')).power,4,'+2/+0');
 assert.equal(await keyword('Grizzly Bears','trample'),true,'trample');
 noFallback(s);
 console.log("PASS: Fists of Flame — after Opt, its own draw counts: the Bears get +2/+0 and trample.");

 // 5. Mutilate.
 await load({hand:['Mutilate'],battlefield:many('Swamp',4)},{ai:{...base.ai,battlefield:['Grizzly Bears','Shivan Dragon']}});
 await castAt('Mutilate');
 s=await raw();
 assert.ok(!onField(s,'Grizzly Bears','ai'),'the Bears die');
 assert.ok(onField(s,'Shivan Dragon','ai'),'the Dragon survives at 1/1');
 noFallback(s);
 console.log('PASS: Mutilate — four Swamps: the Bears die, the Dragon is 1/1.');

 // 6. Bulk Up and Legion Leadership.
 await load({hand:['Bulk Up','Legion Leadership // Legion Stronghold'],battlefield:['Shivan Dragon','Grizzly Bears',...many('Mountain',3),'Plains']});
 await castAt('Bulk Up','Shivan Dragon');
 assert.equal((await stats('Shivan Dragon')).power,10,'Dragon doubled to 10');
 await castAt('Legion Leadership // Legion Stronghold','Grizzly Bears');
 assert.equal((await stats('Grizzly Bears')).power,4,'Bears doubled to 4');
 assert.equal(await keyword('Grizzly Bears','first strike'),true,'first strike');
 noFallback(await raw());
 console.log('PASS: Bulk Up doubles the Dragon to 10; Legion Leadership doubles the Bears to 4 with first strike.');

 // 7. Xenagos.
 await load({battlefield:['Xenagos, God of Revels','Shivan Dragon',...many('Mountain',2)]});
 await cdp.evaluate('window.__chuckle.do.nextStep();');
 await target('Shivan Dragon');
 await finish();
 assert.equal((await stats('Shivan Dragon')).power,10,'the Dragon gets +5/+5');
 assert.equal(await keyword('Shivan Dragon','haste'),true,'haste');
 noFallback(await raw());
 console.log("PASS: Xenagos — the beginning-of-combat target gets +5/+5 (its own power) and haste.");

 // 8. Assemble the Legion.
 await load({battlefield:[{name:'Assemble the Legion',counters:{muster:2}}]},{phase:'upkeep'});
 await progress("s.playerBattlefield.some(c=>c.isToken)&&!s.stack.length",'the Soldiers');
 s=await raw();
 assert.equal(onField(s,'Assemble the Legion').counters.muster,3,'a third muster counter');
 assert.equal(tokens(s,'Soldier Token').length,3,'three Soldiers');
 noFallback(s);
 console.log('PASS: Assemble the Legion — the third muster counter, then three hasty Soldiers.');

 // 9. Sanctum Weaver.
 await load({battlefield:['Sanctum Weaver','Assemble the Legion',"Night of the Sweets' Revenge"]});
 await cdp.evaluate("window.__chuckle.do.tap('Sanctum Weaver');");
 await cdp.until("const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(Object.values(s.playerManaPool||{}).some(v=>v===3))return true;if(p?.kind==='manaColor'||p?.kind==='chooseColor')window.__chuckle.do.chooseColor('G');else{const b=[...document.querySelectorAll('button')].find(b=>/^\\s*(?:G|Green)\\b/.test(b.textContent)&&!b.disabled);if(b)b.click();}return false;",10000,'three mana');
 s=await raw();
 assert.ok(Object.values(s.playerManaPool).includes(3),'three of one colour');
 console.log('PASS: Sanctum Weaver — three enchantments, three mana of one colour.');

 // 10. Descent into Avernus.
 await load({battlefield:[{name:'Descent into Avernus',counters:{descent:2}}]},{phase:'upkeep'});
 await progress("s.playerBattlefield.some(c=>c.isToken)&&!s.stack.length",'the Treasures');
 s=await raw();
 assert.equal(onField(s,'Descent into Avernus').counters.descent,4,'four descent counters');
 for(const seat of ['player','ai','ai2','ai3']){
  assert.equal(tokens(s,'Treasure Token',seat).length,4,`${seat}: four Treasures`);
  assert.equal(s[seat+'Life'],36,`${seat}: four damage`);
 }
 noFallback(s);
 console.log('PASS: Descent into Avernus — four counters; four Treasures and four damage for every seat.');
}finally{cdp.close();}
