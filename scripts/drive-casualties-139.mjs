// scripts/drive-casualties-139.mjs — the casualty ledger (EDHREC cluster 139)
// through the REAL table, four seats. (1) Fumigate: a life per creature
// destroyed; a Darksteel Colossus survives and does not count. (2) Noxious
// Gearhulk: an indestructible target pays nothing, a Hill Giant pays 3.
// (3) Terastodon: three announced targets, an Elephant for each controller of
// a permanent put into a graveyard this way (none for the indestructible Darksteel Ingot).
// (4) Winds of Abandon overloaded: each opponent fetches a tapped basic per
// creature exiled. (5) Settle the Wreckage in the AI's combat, at the AI: its
// attackers are exiled and it fetches that many basics. (6) Starfall
// Invocation, the gift promised: the human picks the creature card that
// returns. (7) Rise of the Witch-king: the human sacrifices through the walk,
// then returns another permanent card.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/casualties-139.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-casualties-139')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const seatOf=(extra,seat)=>({...base[seat],...(extra[seat]||{})});
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player},
 ai:seatOf(extra,'ai'),ai2:seatOf(extra,'ai2'),ai3:seatOf(extra,'ai3')})});`);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const waitPrompt=(kind,label=kind)=>cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(p?.kind===${JSON.stringify(kind)})return true;
 if(!p&&s.priorityPlayer==='player'&&s.stack.length&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,15000,label);
// Settle the stack: pass priority while nothing is asked.
const finish=()=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&!s.pendingZoneTarget)return true;
 if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,'resolved stack');
const cast=async spell=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spell)});`);await sleep(250);};
const onStack=spell=>cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name===${JSON.stringify(spell)})||s.playerGraveyard.some(c=>c.name===${JSON.stringify(spell)})||s.playerBattlefield.some(c=>c.name===${JSON.stringify(spell)});`,10000,spell+' cast');
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const named=(s,name,seat='player')=>field(s,seat).filter(c=>c.name===name);
const tokens=(s,re,seat='player')=>field(s,seat).filter(c=>c.isToken&&re.test(c.name));
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const many=(name,n)=>Array(n).fill(name);
const clickButton=re=>cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>${re}.test(b.textContent.trim())&&!b.disabled);if(!b)return false;b.click();return true;`,8000,'button '+re);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Fumigate.
 await load({hand:['Fumigate'],battlefield:[...many('Plains',5),...many('Grizzly Bears',2)]},
  {ai:{battlefield:many('Hill Giant',2)},ai2:{battlefield:['Llanowar Elves']},ai3:{battlefield:['Darksteel Colossus']}});
 let s=await raw();const life0=s.playerLife;
 await cast('Fumigate');await onStack('Fumigate');await finish();
 s=await raw();
 assert.equal(s.playerLife,life0+5,'a life for each of the five creatures destroyed');
 assert.equal(named(s,'Darksteel Colossus','ai3').length,1,'the Colossus survives');
 noFallback(s);
 console.log('PASS: Fumigate — five creatures destroyed, five life; the Darksteel Colossus survives and is not counted.');

 // 2. Noxious Gearhulk.
 for(const [victim,seat,gain] of [['Darksteel Colossus','ai3',0],['Hill Giant','ai',3]]){
  await load({hand:['Noxious Gearhulk'],battlefield:many('Swamp',6)},{ai:{battlefield:['Hill Giant']},ai3:{battlefield:['Darksteel Colossus']}});
  s=await raw();const before=s.playerLife;
  await cast('Noxious Gearhulk');await onStack('Noxious Gearhulk');
  await cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(p?.kind==='targeting'||p?.kind==='zoneTarget')return true;
   if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,15000,'the Gearhulk target');
  if((await prompt()).kind==='zoneTarget')await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(victim)},${JSON.stringify(seat)});`);
  else await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(victim)},${JSON.stringify(seat)});`);
  await finish();
  s=await raw();
  assert.equal(s.playerLife,before+gain,`${victim}: +${gain} life`);
  noFallback(s);
 }
 console.log('PASS: Noxious Gearhulk — an indestructible target pays nothing; a Hill Giant pays its toughness.');

 // 3. Terastodon.
 await load({hand:['Terastodon'],battlefield:[...many('Forest',8),'Sol Ring']},
  {ai:{battlefield:['Arcane Signet']},ai2:{battlefield:['Darksteel Ingot']}});
 await cast('Terastodon');await onStack('Terastodon');
 await waitPrompt('zoneTarget','the Terastodon targets');
 await cdp.evaluate("window.__chuckle.do.zoneTargets('Sol Ring','Arcane Signet','Darksteel Ingot');");
 await finish();
 s=await raw();
 assert.equal(tokens(s,/Elephant/).length,1,'an Elephant for the Sol Ring');
 assert.equal(tokens(s,/Elephant/,'ai').length,1,"an Elephant for the AI's Signet");
 assert.equal(tokens(s,/Elephant/,'ai2').length,0,'nothing for the indestructible Darksteel Ingot');
 assert.equal(named(s,'Darksteel Ingot','ai2').length,1,'the Ingot survives');
 noFallback(s);
 console.log("PASS: Terastodon — three targets; an Elephant each for the player and the AI, none for the indestructible Darksteel Ingot.");

 // 4. Winds of Abandon, overloaded.
 await load({hand:['Winds of Abandon'],battlefield:[...many('Plains',6),'Grizzly Bears']},
  {ai:{battlefield:many('Hill Giant',2)},ai2:{battlefield:['Llanowar Elves']}});
 await cast('Winds of Abandon');
 await clickButton('/^Overload/');
 await onStack('Winds of Abandon');await finish();
 s=await raw();
 const plains=(seat)=>field(s,seat).filter(c=>/^(Plains|Island)$/.test(c.name));
 assert.equal(plains('ai').length,2,'the AI fetches two basics');
 assert.ok(plains('ai').every(c=>c.tapped),'tapped');
 assert.equal(plains('ai2').length,1,'AI2 fetches one');
 assert.equal(plains('ai3').length,0,'AI3 lost nothing, fetches nothing');
 assert.equal(named(s,'Grizzly Bears').length,1,"the caster's own creature stays");
 noFallback(s);
 console.log('PASS: Winds of Abandon overloaded — each opponent fetches a tapped basic per creature it lost; the caster keeps its Bears.');

 // 5. Settle the Wreckage, in the AI's combat.
 await load({hand:['Settle the Wreckage'],battlefield:many('Plains',4)},
  {phase:'declareBlockers',activePlayer:'ai',priority:'player',ai:{battlefield:[{name:'Hill Giant',attacking:'player'},{name:'Grizzly Bears',attacking:'player'},'Llanowar Elves']}});
 // The human declares no blocks first; it then has priority in the step.
 await clickButton('/^Confirm Blocks$/');
 await cdp.until("const s=window.__chuckle.state,b=s.blocksDeclaredBy;return s.priorityPlayer==='player'&&!!(Array.isArray(b)?b.includes('player'):b?.player);",8000,'blocks declared');
 await cast('Settle the Wreckage');
 // A player target is asked as a cast modal, one option per seat in turn order.
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",8000,'the player target');
 const labels=await cdp.evaluate("return [...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>/^Target /.test(t));");
 assert.equal(labels.length,4,'every seat is offered: '+labels.join(' | '));
 await cdp.evaluate('window.__chuckle.do.chooseModes(1);');
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Settle the Wreckage');",8000,'Settle on the stack');
 assert.equal((await raw()).stack.find(i=>i.card.name==='Settle the Wreckage').targetCardId,'ai','aimed at the AI');
 await finish();
 s=await raw();
 assert.deepEqual(s.aiExile.map(c=>c.name).sort(),['Grizzly Bears','Hill Giant'],"the AI's attackers are exiled");
 assert.equal(named(s,'Llanowar Elves','ai').length,1,'the Elves did not attack and stay');
 assert.equal(field(s,'ai').filter(c=>/^(Plains|Island)$/.test(c.name)).length,2,'the AI fetches two basics');
 noFallback(s);
 console.log("PASS: Settle the Wreckage — at the AI in its combat: both attackers exiled, two basics fetched; the Elves stay.");

 // 6. Starfall Invocation, promised.
 await load({hand:['Starfall Invocation'],battlefield:[...many('Plains',5),'Hill Giant','Grizzly Bears']},{ai:{battlefield:['Darksteel Colossus','Hill Giant']}});
 await cast('Starfall Invocation');
 await waitPrompt('giftChoice','the gift prompt');
 let p=await prompt();
 await cdp.evaluate(`window.__chuckle.do.chooseModes(${p.recipients.indexOf('ai')+1});`);
 await onStack('Starfall Invocation');
 await waitPrompt('resolutionChoice','the return pick');
 p=await prompt();
 assert.equal(p.resumeKey,'casualtyReturn');
 assert.deepEqual(p.cards.map(c=>c.name).sort(),['Grizzly Bears','Hill Giant'],'only the caster\'s own creature cards');
 const snapshot=await cdp.evaluate("return window.__chuckle.do.capture('starfall');");
 assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(snapshot)});`)).ok,true,'the pick survives a capture');
 p=await prompt();
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(p.cards.find(c=>c.name==='Grizzly Bears').instanceId)}]);`);
 await finish();
 s=await raw();
 assert.deepEqual(field(s).filter(c=>!/Plains/.test(c.name)).map(c=>c.name),['Grizzly Bears'],'the chosen card returns');
 assert.ok(s.aiGraveyard.some(c=>c.name==='Hill Giant'),"the AI's Giant stays dead");
 assert.equal(named(s,'Darksteel Colossus','ai').length,1,'the Colossus survived the wipe');
 noFallback(s);
 console.log('PASS: Starfall Invocation — the gift promised, the human picks its Bears from its own casualties, through a capture.');

 // 7. Rise of the Witch-king.
 await load({hand:['Rise of the Witch-king'],battlefield:[...many('Swamp',2),...many('Forest',2),'Llanowar Elves','Hill Giant'],graveyard:['Sol Ring','Grave Titan']},
  {ai:{battlefield:['Grizzly Bears']}});
 await cast('Rise of the Witch-king');await onStack('Rise of the Witch-king');
 await waitPrompt('keepSacrifice','the edict');
 await cdp.evaluate("window.__chuckle.do.keepCreatures('Llanowar Elves');");
 await waitPrompt('resolutionChoice','the return');
 p=await prompt();
 assert.equal(p.min,0,'the return is a may');
 assert.deepEqual(p.cards.map(c=>c.name).sort(),['Grave Titan','Sol Ring'],'another permanent card, not the Elves');
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(p.cards.find(c=>c.name==='Grave Titan').instanceId)}]);`);
 await finish();
 s=await raw();
 assert.ok(named(s,'Grave Titan').length===1,'the Titan returns');
 assert.equal(field(s,'ai').filter(c=>!c.isToken).length,0,"the AI sacrificed its Bears");
 noFallback(s);
 console.log('PASS: Rise of the Witch-king — each seat sacrifices; the human returns Grave Titan, not the Elves it sacrificed.');
}finally{cdp.close();}
