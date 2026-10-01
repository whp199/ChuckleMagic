// scripts/drive-digs-134.mjs — library digs (EDHREC cluster 134) through the
// REAL table. (1) Grisly Salvage: only the creature and the land are
// selectable; the Dragon is picked by clicking it and the rest go to the
// graveyard; the open choice can be captured. (2) Experimental Augury: the
// pick, then the bottom order in the order modal, then the proliferate.
// (3) Planar Genesis: confirming no land opens the mandatory second slot; a
// picked land enters tapped with no second question. (4) Professor Onyx's +1:
// 1 life, then the pick; the rest go to the graveyard. (5) Heroes' Podium with
// X = 3. (6) Genesis Wave X = 4 with Pacifism picked: the dig, then the Aura's
// host. (7) Gishath's combat damage: any number of Dinosaurs.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/digs-134.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-digs-134')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const digOpen=(label,stage='slot0')=>progress(`s.pendingResolutionChoice?.resumeKey==='libraryDig'&&s.pendingResolutionChoice.payload.stage===${JSON.stringify(stage)}&&document.getElementById('btn-cost-confirm')`,label);
// Click cards in the open choice modal by name, then Confirm.
const pick=async (...cardNames)=>{
 for(const name of cardNames)await cdp.evaluate(`const s=window.__chuckle.state,r=s.pendingResolutionChoice,c=r.cards.find(c=>c.name===${JSON.stringify(name)});const b=document.getElementById('cost-pick-'+c?.instanceId);if(!b)throw Error('no card ${name}');b.click();`);
 await sleep(100);
 await cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('Confirm unavailable');b.click();");
 await sleep(200);
};
const selectable=()=>cdp.evaluate("return [...document.querySelectorAll('[id^=\"cost-pick-\"]')].filter(e=>e.getAttribute('aria-disabled')!=='true').map(e=>e.getAttribute('aria-label'));");
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Grisly Salvage.
 await load({battlefield:['Swamp','Forest'],hand:['Grisly Salvage'],library:['Opt','Shivan Dragon','Lightning Bolt','Forest','Sol Ring','Island']});
 await cdp.evaluate("window.__chuckle.do.cast('Grisly Salvage');");
 await digOpen('the Grisly Salvage choice');
 assert.deepEqual((await selectable()).sort(),['Forest','Shivan Dragon'],'only the creature and the land can be chosen');
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('grisly-dig');");
 assert.ok(saved?.state?.pendingResolutionChoice,'the open dig can be captured');
 await pick('Shivan Dragon');
 await progress("!s.pendingResolutionChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Grisly Salvage')",'Grisly resolves');
 let s=await raw();
 assert.deepEqual(names(s.playerHand),['Shivan Dragon']);
 assert.deepEqual(names(s.playerGraveyard),['Opt','Lightning Bolt','Forest','Sol Ring','Grisly Salvage']);
 assert.deepEqual(names(s.playerLibrary),['Island']);
 assert.ok(s.logHistory.some(l=>/reveals "Opt", "Shivan Dragon", "Lightning Bolt", "Forest", "Sol Ring"/.test(l)),'the reveal is logged');
 noFallback(s);
 console.log('PASS: Grisly Salvage — only creatures and lands selectable, the Dragon clicked into hand, the rest in the graveyard; the open choice captures.');

 // 2. Experimental Augury.
 await load({battlefield:[...many('Island',2),{name:'Grizzly Bears',counters:{'+1/+1':1}}],hand:['Experimental Augury'],library:['Opt','Island','Shivan Dragon','Forest','Mountain']});
 await cdp.evaluate("window.__chuckle.do.cast('Experimental Augury');");
 await digOpen('the Augury pick');
 await pick('Shivan Dragon');
 await progress("s.pendingResolutionChoice?.payload?.stage==='order'&&document.querySelector('[data-choice-card-id]')",'the bottom order');
 for(const name of ['Island','Opt'])await cdp.evaluate(`const s=window.__chuckle.state,c=s.pendingResolutionChoice.cards.find(c=>c.name===${JSON.stringify(name)});document.querySelector('[data-choice-card-id="'+c.instanceId+'"]').click();`);
 await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/Confirm Order/.test(b.textContent));if(!b||b.disabled)return false;b.click();return true;",5000,'Confirm Order');
 await progress("s.pendingResolutionChoice?.resumeKey==='proliferate'&&document.getElementById('btn-cost-confirm')",'the proliferate');
 await pick('Grizzly Bears');
 await progress("!s.pendingResolutionChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Experimental Augury')",'Augury resolves');
 s=await raw();
 assert.deepEqual(names(s.playerHand),['Shivan Dragon']);
 assert.deepEqual(names(s.playerLibrary),['Forest','Mountain','Island','Opt'],'the chosen bottom order');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters['+1/+1'],2,'proliferated');
 noFallback(s);
 console.log('PASS: Experimental Augury — the pick, the chosen bottom order, then the proliferate.');

 // 3. Planar Genesis, twice.
 await load({battlefield:['Forest','Island'],hand:['Planar Genesis'],library:['Opt','Forest','Shivan Dragon','Island','Swamp']});
 await cdp.evaluate("window.__chuckle.do.cast('Planar Genesis');");
 await digOpen('the land slot');
 assert.deepEqual((await selectable()).sort(),['Forest','Island']);
 await cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('cannot confirm none');b.click();");
 await digOpen('the second slot','slot1');
 await pick('Shivan Dragon');
 await progress("!s.pendingResolutionChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Planar Genesis')",'Genesis resolves');
 s=await raw();
 assert.deepEqual(names(s.playerHand),['Shivan Dragon']);
 assert.equal(s.playerLibrary[0].name,'Swamp');
 await load({battlefield:['Forest','Island'],hand:['Planar Genesis'],library:['Opt','Forest','Shivan Dragon','Island','Swamp']});
 await cdp.evaluate("window.__chuckle.do.cast('Planar Genesis');");
 await digOpen('the land slot again');
 await pick('Forest');
 await progress("!s.pendingResolutionChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Planar Genesis')",'Genesis resolves with a land');
 s=await raw();
 assert.ok(s.playerBattlefield.filter(c=>c.name==='Forest').some(c=>c.tapped&&c.instanceId!==s.playerBattlefield[0].instanceId),'the new Forest entered tapped');
 assert.deepEqual(names(s.playerHand),[],'no second question after a land');
 noFallback(s);
 console.log('PASS: Planar Genesis — no land opens the mandatory second slot; a land enters tapped and ends the choice.');

 // 4. Professor Onyx +1.
 await load({battlefield:[{name:'Professor Onyx',counters:{loyalty:5}}],library:['Opt','Shivan Dragon','Grizzly Bears','Island']});
 await cdp.evaluate("window.__chuckle.do.activate('Professor Onyx');");
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/You lose 1 life/.test(b.textContent));if(!b)throw Error('no +1 button');b.click();return true;}return window.__chuckle.state.stack.length>0;`,10000,'the ability picker');
 await digOpen('the Onyx pick');
 await pick('Grizzly Bears');
 await progress("!s.pendingResolutionChoice&&!s.stack.length",'Onyx resolves');
 s=await raw();
 assert.equal(s.playerLife,39);
 assert.deepEqual(names(s.playerHand),['Grizzly Bears']);
 assert.deepEqual(names(s.playerGraveyard),['Opt','Shivan Dragon']);
 noFallback(s);
 console.log("PASS: Professor Onyx's +1 — 1 life, the Bears to hand, the rest to the graveyard.");

 // 5. Heroes' Podium, X = 3.
 await load({battlefield:["Heroes' Podium",...many('Plains',3)],library:['Opt','Harald, King of Skemfar','Island','Gonti, Lord of Luxury']});
 await cdp.evaluate("window.__chuckle.do.activate(\"Heroes' Podium\");");
 await progress("window.__chuckle.do.prompt()?.kind==='manaPayment'",'the X payment');
 await cdp.evaluate('window.__chuckle.do.payX(3);');
 await digOpen('the Podium pick');
 assert.deepEqual(await selectable(),['Harald, King of Skemfar']);
 await pick('Harald, King of Skemfar');
 await progress("!s.pendingResolutionChoice&&!s.stack.length",'Podium resolves');
 s=await raw();
 assert.deepEqual(names(s.playerHand),['Harald, King of Skemfar']);
 assert.equal(s.playerLibrary[0].name,'Gonti, Lord of Luxury','the fourth card was not looked at');
 noFallback(s);
 console.log("PASS: Heroes' Podium — X = 3 looks at three; the legendary creature is taken.");

 // 6. Genesis Wave X = 4 with Pacifism.
 await load({battlefield:many('Forest',7),hand:['Genesis Wave'],library:['Pacifism','Grizzly Bears','Opt','Shivan Dragon','Island']},
  {ai:{...base.ai,battlefield:['Serra Angel']}});
 await cdp.evaluate("window.__chuckle.do.cast('Genesis Wave');");
 await progress("window.__chuckle.do.prompt()?.kind==='manaPayment'",'the X payment');
 await cdp.evaluate('window.__chuckle.do.payX(4);');
 await digOpen('the Wave pick');
 assert.deepEqual((await selectable()).sort(),['Grizzly Bears','Pacifism']);
 await pick('Pacifism','Grizzly Bears');
 await progress("window.__chuckle.do.prompt()?.kind==='auraAttachment'",'the Aura host');
 await cdp.evaluate("const c=window.__chuckle.state.aiBattlefield.find(c=>c.name==='Serra Angel');const b=document.getElementById('cost-pick-'+c.instanceId);if(!b)throw Error('host not offered');b.click();");
 await cdp.evaluate("const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('no host confirm');b.click();");
 await progress("!s.pendingResolutionChoice&&!s.pendingAsEntersChoice&&!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Genesis Wave')",'the Wave resolves');
 s=await raw();
 const angel=s.aiBattlefield.find(c=>c.name==='Serra Angel');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Pacifism')?.attachedTo,angel.instanceId,'Pacifism on the Angel');
 assert.ok(names(s.playerBattlefield).includes('Grizzly Bears'));
 assert.deepEqual(names(s.playerGraveyard),['Opt','Shivan Dragon','Genesis Wave']);
 noFallback(s);
 console.log('PASS: Genesis Wave — X = 4, Pacifism and the Bears picked, the Aura waits for its host, the rest to the graveyard.');

 // 7. Gishath's combat damage.
 await load({battlefield:["Gishath, Sun's Avatar"],library:['Regisaur Alpha','Forest','Carnage Tyrant','Grizzly Bears','Opt','Island','Island','Island']},{phase:'main1'});
 await cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player')return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt()){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",25000,'the attack step');
 await cdp.evaluate("window.__chuckle.do.attack(\"Gishath, Sun's Avatar\",'ai');");
 await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(s.pendingResolutionChoice?.resumeKey==='libraryDig'&&document.getElementById('btn-cost-confirm'))return true;
  if(p||document.querySelector('[role="dialog"]'))return false;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  const b=buttons.find(b=>/^(Pass to Damage|Resolve Damage)/.test(b.textContent.trim()))||buttons.find(b=>/^AI Declare Blockers$/.test(b.textContent.trim()));
  if(b){b.click();return false;}
  if(s.priorityPlayer==='player'){ if(s.stack.length) window.__chuckle.do.pass(); else window.__chuckle.do.nextStep(); }
  return false;`,40000,'the Gishath dig');
 s=await raw();
 assert.equal(s.pendingResolutionChoice.cards.length,7,'that many: seven damage, seven cards');
 assert.deepEqual((await selectable()).sort(),['Carnage Tyrant','Regisaur Alpha']);
 await pick('Regisaur Alpha','Carnage Tyrant');
 await progress("!s.pendingResolutionChoice&&s.playerBattlefield.some(c=>c.name==='Carnage Tyrant')",'the Dinosaurs enter');
 s=await raw();
 assert.ok(names(s.playerBattlefield).includes('Regisaur Alpha'));
 assert.equal(s.playerLibrary[0].name,'Island','the eighth card stays on top');
 noFallback(s);
 console.log("PASS: Gishath — seven combat damage reveals seven; both Dinosaurs enter; the rest go to the bottom.");
}finally{cdp.close();}
