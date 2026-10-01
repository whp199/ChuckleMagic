// scripts/drive-statics-138.mjs — static power and toughness counts (EDHREC
// cluster 138) through the REAL table. (1) Ethereal Armor: +1/+1 per
// enchantment and first strike; casting Sage's Reverie on the same creature
// draws a card per Aura on a creature. (2) Kor Spiritdancer: Rancor cast on
// it, +2/+2 per Aura, through a capture. (3) Beanstalk Giant grows with a land
// played. (4) Heroes' Podium: the legends shrink when one is Bolted.
// (5) Toxrill's end step: slime on the practice seat's creatures, and the one
// that dies. (6) Mirror Box: two Thalias stay. (7) Wrecking Ball Arm: 7/7, and the
// practice seat's 1-power creature does not block it.
// (8) Super State. (9) Wrenn and Seven's Treefolk, through a capture.
// (10) Porcelain Gallery cast as its half. (11) Maha's base toughness.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/statics-138.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-statics-138')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
// Settle the stack: pass priority, answer a scry by keeping the card on top,
// and click the named target when one is asked for.
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;
 if(p?.kind==='resolutionChoice')window.__chuckle.do.resolutionChoice(p.cards.slice(0,p.min||0).map(c=>c.instanceId));
 else if(p?.kind==='mayGate')window.__chuckle.do.chooseModes(0);
 else if(s.isBrainstorming){const b=[...document.querySelectorAll('button')].find(b=>/Confirm|Done|Keep/.test(b.textContent)&&!b.disabled);if(b)b.click();}
 else if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const many=(name,n)=>Array(n).fill(name);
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
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 const pt=async name=>{const x=await stats(name);return x?`${x.power}/${x.toughness}`:null;};
 const capture=async label=>{const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(label)});`);
  assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true,label+' reloads');};

 // 1. Ethereal Armor, then Sage's Reverie on the same creature.
 await load({hand:["Sage's Reverie"],battlefield:['Grizzly Bears',{name:'Ethereal Armor',attachedToName:'Grizzly Bears'},'Glorious Anthem',...many('Plains',4),'Island'],library:many('Island',10)});
 assert.equal(await pt('Grizzly Bears'),'5/5','2/2 +2/+2 Armor (two enchantments) +1/+1 Anthem');
 assert.equal(await keyword('Grizzly Bears','first strike'),true,'first strike');
 const handBefore=(await raw()).playerHand.length;
 await castAt("Sage's Reverie",'Grizzly Bears');
 let s=await raw();
 assert.equal(s.playerHand.length,handBefore-1+2,'two Auras on a creature: two cards');
 assert.equal(await pt('Grizzly Bears'),'8/8','Armor +3/+3, Reverie +2/+2, Anthem +1/+1');
 noFallback(s);
 console.log("PASS: Ethereal Armor and Sage's Reverie — 5/5 first strike; the Reverie draws two and the Bears are 8/8.");

 // 2. Kor Spiritdancer.
 await load({hand:['Rancor'],battlefield:['Kor Spiritdancer',...many('Forest',2)],library:many('Island',10)});
 await castAt('Rancor','Kor Spiritdancer');
 assert.equal(await pt('Kor Spiritdancer'),'4/4','0/2 +2/+2 per Aura, Rancor +2/+0');
 await capture('kor');
 assert.equal(await pt('Kor Spiritdancer'),'4/4','after the capture round trip');
 console.log('PASS: Kor Spiritdancer — Rancor on it: 4/4, through a capture.');

 // 3. Beanstalk Giant.
 await load({hand:['Forest'],battlefield:['Beanstalk Giant // Fertile Footsteps',...many('Forest',4)]});
 assert.equal(await pt('Beanstalk Giant // Fertile Footsteps'),'4/4','four lands');
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Forest').length===5;",8000,'the land');
 assert.equal(await pt('Beanstalk Giant // Fertile Footsteps'),'5/5','five lands');
 console.log('PASS: Beanstalk Giant — 4/4, then 5/5 with a land played.');

 // 4. Heroes' Podium.
 await load({hand:['Lightning Bolt'],battlefield:["Heroes' Podium",'Thalia, Guardian of Thraben','Ragavan, Nimble Pilferer','Sram, Senior Edificer','Mountain','Mountain']}); // Thalia taxes the Bolt
 assert.equal(await pt('Thalia, Guardian of Thraben'),'4/3','two other legends');
 await castAt('Lightning Bolt','Ragavan, Nimble Pilferer');
 assert.equal(await pt('Thalia, Guardian of Thraben'),'3/2','one other legend');
 console.log("PASS: Heroes' Podium — each legend +2/+2, then +1/+1 when Ragavan is Bolted.");

 // 5. Toxrill's end step.
 await load({battlefield:['Toxrill, the Corrosive']},{phase:'end',ai:{...base.ai,battlefield:['Llanowar Elves','Craterhoof Behemoth']}});
 await cdp.until("const s=window.__chuckle.state;if(s.aiBattlefield.find(c=>c.name==='Craterhoof Behemoth')?.counters?.slime>=1)return true;if(s.priorityPlayer==='player'&&s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;",20000,'the slime');
 await finish();
 s=await raw();
 assert.ok(!s.aiBattlefield.some(c=>c.name==='Llanowar Elves'),'the Elves die at 0/0');
 assert.ok(s.playerBattlefield.some(c=>c.isToken&&/Slug/.test(c.name)),'a Slug');
 console.log("PASS: Toxrill — slime at the end step; the Elves die and a Slug is made.");

 // 6. Mirror Box.
 await load({battlefield:['Mirror Box','Thalia, Guardian of Thraben','Thalia, Guardian of Thraben']});
 await sleep(800);
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Thalia, Guardian of Thraben').length,2,'both Thalias stay');
 assert.equal(await cdp.evaluate('return !!window.__chuckle.do.prompt();'),false,'no legend pick');
 assert.equal(await pt('Thalia, Guardian of Thraben'),'4/3','+1/+1 legendary, +1/+1 same name');
 console.log('PASS: Mirror Box — two Thalias stay, each 4/3.');

 // 7. Wrecking Ball Arm.
 await load({battlefield:['Grizzly Bears',{name:'Wrecking Ball Arm',attachedToName:'Grizzly Bears'}]},{ai:{...base.ai,battlefield:['Llanowar Elves']}});
 assert.equal(await pt('Grizzly Bears'),'7/7','7/7');
 await cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player')return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",25000,'the attack step');
 await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai');");
 await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 const aiLife=(await raw()).aiLife;
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(s.aiLife<${aiLife})return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`,40000,'combat damage');
 s=await raw();
 assert.equal(s.aiLife,aiLife-7,'unblocked: the Elves could not block');
 console.log("PASS: Wrecking Ball Arm — 7/7; the practice seat's Elves do not block it.");

 // 8. Super State.
 await load({battlefield:['Grizzly Bears',{name:'Super State',attachedToName:'Grizzly Bears'}]});
 assert.equal(await pt('Grizzly Bears'),'9/9','9/9');
 for(const kw of ['flying','first strike','trample','haste'])assert.equal(await keyword('Grizzly Bears',kw),true,kw);
 console.log('PASS: Super State — 9/9 with flying, first strike, trample and haste.');

 // 9. Wrenn and Seven's Treefolk.
 await load({hand:['Forest'],battlefield:[{name:'Wrenn and Seven',counters:{loyalty:5}},...many('Forest',5)]});
 await activate('Wrenn and Seven','/Treefolk/');
 await finish();
 s=await raw();
 const tree=s.playerBattlefield.find(c=>c.isToken);
 assert.ok(tree,'the Treefolk');
 const treePt=async()=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;const c=s.playerBattlefield.find(c=>c.isToken);return c?effectiveStats(s,c).power+'/'+effectiveStats(s,c).toughness:null;`);
 assert.equal(await treePt(),'5/5','five lands');
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Forest').length===6;",8000,'the land');
 assert.equal(await treePt(),'6/6','six lands');
 await capture('treefolk');
 assert.equal(await treePt(),'6/6','after the capture round trip');
 console.log("PASS: Wrenn and Seven — a 5/5 reach Treefolk that grows to 6/6, through a capture.");

 // 10. Porcelain Gallery cast as its half.
 await load({hand:["Dollmaker's Shop // Porcelain Gallery"],battlefield:['Grizzly Bears','Llanowar Elves',...many('Plains',6)]});
 await cdp.evaluate(`window.__chuckle.do.cast("Dollmaker's Shop // Porcelain Gallery",1);`);
 await cdp.until("const s=window.__chuckle.state;return s.stack.length>0||s.playerBattlefield.some(c=>/Porcelain Gallery|Dollmaker/.test(c.name));",10000,'the Gallery cast');
 await finish();
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Porcelain Gallery'),'the Gallery face is on the battlefield');
 assert.equal(await pt('Grizzly Bears'),'2/2','two creatures: base 2/2');
 assert.equal(await pt('Llanowar Elves'),'2/2','the Elves too');
 noFallback(s);
 console.log('PASS: Porcelain Gallery — cast as its half, its creatures are base 2/2.');

 // 11. Maha.
 await load({battlefield:['Grizzly Bears','Glorious Anthem']},{ai:{...base.ai,battlefield:['Maha, Its Feathers Night']}});
 assert.equal(await pt('Grizzly Bears'),'3/2','base toughness 1, Anthem on top');
 console.log("PASS: Maha — the human's Bears are base toughness 1: 3/2 under an Anthem.");
}finally{cdp.close();}
