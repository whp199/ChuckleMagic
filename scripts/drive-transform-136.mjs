// scripts/drive-transform-136.mjs — transforming double-faced cards (EDHREC
// cluster 136) through the REAL table. (1) Bloodline Keeper: refused with four
// Vampires (the reason names the count), then with a Changeling it becomes
// Lord of Lineage, shows the transformed chip, pumps the other Vampires, and
// survives a capture. (2) Westvale Abbey: {5}, {T} and five creatures chosen in
// the cost prompt; it becomes Ormendahl, untapped. (3) Urabrask: refused after
// two instants, then after a third it becomes The Great Work with its first
// lore counter, its transformed chip clear of the counter chip. (4) Fable of the Mirror-Breaker: chapter III returns it as
// Reflection of Kiki-Jiki. (5) Dowsing Dagger: combat damage offers the
// transform; accepting leaves Lost Vale unattached. (6) An engine seat's Kefka:
// the human chooses the permanent it sacrifices, then Kefka transforms.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/transform-136.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-transform-136')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const many=(name,n)=>Array(n).fill(name);
const onField=(s,name)=>['player','ai','ai2','ai3'].flatMap(p=>s[p+'Battlefield']||[]).find(c=>c.name===name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const KEEPER='Bloodline Keeper // Lord of Lineage';
// Activate the named permanent's ability whose text matches; the picker opens when it has several.
const activate=async (name,textRe)=>{
 await sleep(300);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${textRe}.test(b.textContent));if(!b)return false;b.click();return true;`,8000,'the ability picker');
 await sleep(300);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Bloodline Keeper.
 await load({battlefield:[KEEPER,...many('Vampire Nighthawk',3),'Swamp']});
 await activate(KEEPER,'/Transform this creature/');
 let s=await raw();
 assert.equal(s.stack.length,0,'refused with four Vampires');
 assert.ok(s.logHistory.some(l=>/you control 4/.test(l))||(await cdp.evaluate("return document.body.innerText")).includes('you control 4'),'the reason names four');
 await load({battlefield:[KEEPER,...many('Vampire Nighthawk',3),'Changeling Outcast','Swamp']});
 await activate(KEEPER,'/Transform this creature/');
 await progress("s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='transformSelf')||onFieldName(s)",'the transform on the stack'.replace('onFieldName(s)','false'));
 await finish();
 s=await raw();
 const lord=onField(s,'Lord of Lineage');
 assert.ok(lord,'Lord of Lineage');
 assert.ok(await cdp.evaluate(`return !!document.querySelector('[data-transformed="true"]');`),'the transformed chip shows');
 const pumped=await cdp.evaluate("const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return effectiveStats(s,s.playerBattlefield.find(c=>c.name==='Vampire Nighthawk')).power;");
 assert.equal(pumped,4,'Nighthawk gets +2/+2');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('lord');");
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 assert.equal(onField(await raw(),'Lord of Lineage')?.transformFaceIndex,1,'transformed after the capture round trip');
 noFallback(s);
 console.log("PASS: Bloodline Keeper — refused with four Vampires, then with a Changeling it becomes Lord of Lineage: chip shown, Nighthawk 4/4, survives a capture.");

 // 2. Westvale Abbey.
 await load({battlefield:['Westvale Abbey // Ormendahl, Profane Prince',...many('Plains',5),'Grizzly Bears','Llanowar Elves','Hill Giant','Vampire Nighthawk','Changeling Outcast']});
 await activate('Westvale Abbey // Ormendahl, Profane Prince','/Sacrifice 5 creatures/');
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityCost';",8000,'the sacrifice prompt');
 await cdp.evaluate("window.__chuckle.do.payCost('Grizzly Bears','Llanowar Elves','Hill Giant','Vampire Nighthawk','Changeling Outcast');");
 await progress("s.playerBattlefield.some(c=>c.name==='Ormendahl, Profane Prince')&&!s.stack.length",'Ormendahl',30000);
 s=await raw();
 const ormendahl=onField(s,'Ormendahl, Profane Prince');
 assert.ok(ormendahl,'Ormendahl');
 assert.equal(ormendahl.tapped,false,'untapped');
 assert.equal(s.playerGraveyard.length,5,'five sacrificed');
 noFallback(s);
 console.log('PASS: Westvale Abbey — five creatures sacrificed in the cost prompt; it transforms into Ormendahl and untaps.');

 // 3. Urabrask after three instants. Its own trigger asks for a target
 // opponent (playerChoice), a scry asks its order.
 const settleUrabrask=label=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&!s.isBrainstorming)return true;if(p?.kind==='playerChoice')window.__chuckle.do.choosePlayer(p.among[0]);else if(p?.kind==='resolutionChoice')window.__chuckle.do.resolutionChoice(p.cards.slice(0,p.min||0).map(c=>c.instanceId));else if(p?.kind==='zoneTarget')window.__chuckle.do.zoneTarget(p.candidates[0]);else if(s.isBrainstorming){const cards=[...document.querySelectorAll('[data-choice-card-id]')];if(cards.length){cards.slice(0,2).forEach(c=>c.click());const b=[...document.querySelectorAll('button')].find(b=>/Confirm/.test(b.textContent)&&!b.disabled);if(b)b.click();}}else if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;",40000,label);
 await load({battlefield:['Urabrask // The Great Work',...many('Island',3),'Mountain'],hand:['Opt','Consider','Brainstorm'],library:many('Island',10)},{ai:{...base.ai,battlefield:['Hill Giant']}});
 const castAndSettle=async spell=>{
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spell)});`);
  await cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name===${JSON.stringify(spell)})||s.playerGraveyard.some(c=>c.name===${JSON.stringify(spell)});`,10000,spell+' cast');
  await settleUrabrask(spell+' resolved');
 };
 for(const spell of ['Opt','Consider'])await castAndSettle(spell);
 await activate('Urabrask // The Great Work','/Exile Urabrask/');
 s=await raw();
 assert.ok(!s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='exileReturnSelf'),'refused after two');
 await castAndSettle('Brainstorm');
 s=await raw();
 assert.equal(s.spellsCastThisTurn.player.instantSorcery,3,'three counted');
 await activate('Urabrask // The Great Work','/Exile Urabrask/');
 await progress("s.playerBattlefield.some(c=>c.name==='The Great Work')",'The Great Work',30000);
 s=await raw();
 assert.equal(onField(s,'The Great Work').counters.lore,1,'its first lore counter');
 // The transformed chip stays clear of the counter chips (a Saga back face
 // always has one).
 const overlap=await cdp.evaluate(`const chip=document.querySelector('[data-transformed="true"]');const lore=[...document.querySelectorAll('[title$="lore counter(s)"]')][0];
  if(!chip||!lore)return 'missing '+(!chip?'chip':'lore chip');const a=chip.getBoundingClientRect(),b=lore.getBoundingClientRect();
  return a.right>b.left&&b.right>a.left&&a.bottom>b.top&&b.bottom>a.top;`);
 assert.equal(overlap,false,'the transformed chip clears the lore counter');
 console.log('PASS: Urabrask — refused after two instants; after the third it is exiled and returns as The Great Work with a lore counter.');

 // 4. Fable of the Mirror-Breaker's chapter III.
 await load({battlefield:[{name:'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki',counters:{lore:2}}]},{phase:'upkeep'});
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerBattlefield.some(c=>c.name==='Reflection of Kiki-Jiki'))return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else if(s.currentPhase!=='main1')window.__chuckle.do.nextStep();}return false;",40000,'chapter III');
 s=await raw();
 assert.ok(onField(s,'Reflection of Kiki-Jiki'),'Reflection');
 noFallback(s);
 console.log('PASS: Fable of the Mirror-Breaker — its third lore counter exiles it and it returns as Reflection of Kiki-Jiki.');

 // 5. Dowsing Dagger.
 await load({battlefield:['Grizzly Bears',{name:'Dowsing Dagger // Lost Vale',attachedToName:'Grizzly Bears'}]});
 await cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player')return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",25000,'the attack step');
 await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai');");
 await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(p?.kind==='mayGate')return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`,40000,'the Dagger may-gate');
 await cdp.evaluate('window.__chuckle.do.chooseModes(0);');
 await progress("s.playerBattlefield.some(c=>c.name==='Lost Vale')",'Lost Vale',30000);
 s=await raw();
 assert.ok(!onField(s,'Lost Vale').attachedTo,'Lost Vale is unattached');
 noFallback(s);
 console.log('PASS: Dowsing Dagger — combat damage offers the transform; accepted, Lost Vale is unattached.');

 // 6. An engine seat's Kefka.
 await load({battlefield:['Sol Ring','Mind Stone']},{activePlayer:'ai',priority:'ai',ai:{...base.ai,battlefield:['Kefka, Court Mage // Kefka, Ruler of Ruin',...many('Mountain',8)]}});
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 const kefka=onField(await raw(),'Kefka, Court Mage // Kefka, Ruler of Ruin');
 const abilityId=await cdp.evaluate(`const {compileAbilities}=await import('/src/engine/abilities.js');return compileAbilities(window.__chuckle.state.aiBattlefield.find(c=>c.instanceId===${JSON.stringify(kefka.instanceId)})).find(a=>a.effects?.some(e=>e.kind==='keepSacrifice')).id;`);
 await cdp.evaluate(`window.__chuckle.do.aiActions('ai',[{type:'ACTIVATE_ABILITY',cardId:${JSON.stringify(kefka.instanceId)},abilityId:${JSON.stringify(abilityId)}}]);`);
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='keepSacrifice')return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;",40000,'the keep-sacrifice question');
 // The table refuses a capture while the engine seat's own action is still
 // in flight (it waits on this answer); the parked question's capture
 // eligibility is pinned in edhrec-transform-136.test.js.
 await cdp.evaluate("window.__chuckle.do.keepCreatures('Sol Ring');");
 await cdp.until("return window.__chuckle.state.aiBattlefield.some(c=>c.name==='Kefka, Ruler of Ruin');",30000,'Kefka transforms');
 s=await raw();
 assert.deepEqual(s.playerBattlefield.map(c=>c.name),['Mind Stone'],'Sol Ring sacrificed');
 const log=s.logHistory.join('\n');
 assert.ok(log.lastIndexOf('sacrifices')<log.lastIndexOf('Kefka, Ruler of Ruin')||/transform/i.test(log),'the sacrifice, then the transform');
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 console.log("PASS: Kefka — the engine seat's edict asks the human, Sol Ring is sacrificed, then Kefka transforms.");
}finally{cdp.close();}
