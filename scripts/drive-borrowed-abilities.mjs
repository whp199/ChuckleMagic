import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const printed=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const extras=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/borrowed-abilities.json',import.meta.url),'utf8')).cards.map(c=>({name:c.name,typeLine:c.type_line,rulesText:c.oracle_text,manaCost:c.mana_cost,keywords:c.keywords,cmc:c.cmc}));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const grell='Grell Philosopher',host='Aboleth Spawn',spellbomb='Pyrite Spellbomb';
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...printed,...extras])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=(donor=spellbomb,player={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'borrowed-abilities-controls',phase:'main1',priority:'player',player:{...empty,battlefield:[host],hand:[grell,'Return to Nature'],mana:{U:10,C:12,G:1},...player},ai:empty,ai2:empty,ai3:{...empty,battlefield:[donor]}})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget&&!window.__chuckleFlags.commanderChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolved stack');
const castGrell=async()=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(grell)});`);await progress("s.pendingZoneTarget?.controller==='player'",'Grell artifact target');};
const target=async name=>{await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},'ai3');`);};
const grant=async(donor=spellbomb,player={})=>{await load(donor,player);await castGrell();await target(donor);await finish();};
const pickAbility=async(index=0,name=host)=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await prompt('abilityPicker');await cdp.evaluate(`const buttons=[...document.querySelectorAll('[id^="btn-ability-"]')];if(!buttons[${index}])throw Error('Missing ability button');buttons[${index}].click();`);};
const capture=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('borrowed-abilities');");assert.ok(saved.state);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);};
const resume=async condition=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'saved grant state');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'restored match');};
const shot=async name=>{await mkdir('tmp/grell',{recursive:true});const s=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/grell/'+name+'.png',Buffer.from(s.result.data,'base64'));};
const destroyDonor=async donor=>{await cdp.evaluate("window.__chuckle.do.cast('Return to Nature');");await prompt('castModalChoice');await cdp.evaluate('window.__chuckle.do.chooseModes(0);');await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(donor)},'ai3');`);await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Return to Nature');",5000,'removal spell committed');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await castGrell();await capture();await resume("s.pendingZoneTarget?.controller==='player'");await prompt('zoneTarget');await shot('artifact-target');await target(spellbomb);await finish();
 let s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===host).tempActivatedAbilities.length,2);assert.equal(s.playerBattlefield.find(c=>c.name===grell).tempActivatedAbilities.length,2);
 console.log('PASS: Casting Grell opens an artifact target choice, survives capture and ordinary Resume match, and grants both abilities to the existing Horrors.');

 const blue=s.playerManaPool.U;await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(host)});`);await prompt('abilityPicker');
 assert.match(await cdp.evaluate("return document.querySelector('[role=dialog]').textContent;"),/From Pyrite Spellbomb[\s\S]*blue mana as any color/);await shot('borrowed-picker');
 await cdp.evaluate("document.querySelector('[id^=btn-ability-]').click();");await prompt('zoneTarget');await cdp.evaluate("const p=window.__chuckle.do.prompt();window.__chuckle.do.zoneTarget(p.candidates.find(n=>/AI3/.test(n))); ");
 await cdp.until('return window.__chuckle.state.stack.some(i=>i.card.isAbility);',5000,'borrowed damage paid');s=await raw();assert.equal(s.playerManaPool.U,blue-1);assert.equal(s.playerGraveyard.some(c=>c.name===host),true);assert.equal(s.ai3Battlefield[0].name,spellbomb);assert.equal(s.ai3Life,40);
 await capture();await resume('s.stack.some(i=>i.card.isAbility)');await finish();assert.equal((await raw()).ai3Life,38);
 console.log('PASS: The human pays Pyrite Spellbomb’s red cost with blue, sacrifices Aboleth Spawn, and resumes the paid damage ability without touching the donor.');

 await grant('Staff of Domination');await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(host)});`);await prompt('abilityPicker');assert.equal(await cdp.evaluate("return document.querySelectorAll('[id^=btn-ability-]').length;"),5);await shot('five-abilities');
 await cdp.evaluate("document.querySelectorAll('[id^=btn-ability-]')[4].click();");await finish();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===host).tapped,true);assert.equal(s.playerHand.length,2);
 console.log('PASS: The chooser exposes all five Staff abilities and the human can pay for, tap, and resolve its draw ability.');

 await grant('Universal Solvent');await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(host)});`);await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Universal Solvent','ai3');");await progress('s.playerGraveyard.some(c=>c.name==="Aboleth Spawn")','borrowed sacrifice paid');assert.equal((await raw()).ai3Battlefield.length,1);await finish();s=await raw();assert.equal(s.ai3Battlefield.length,0);assert.equal(s.playerGraveyard.find(c=>c.name===host).tempActivatedAbilities,undefined);
 console.log('PASS: Universal Solvent’s tap-and-sacrifice cost consumes the Horror before its announced destruction resolves and cleans up the grant on departure.');

 await load();await castGrell();await target(spellbomb);await destroyDonor(spellbomb);await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.tempActivatedAbilities?.length),false);assert.equal(s.ai3Battlefield.length,0);
 console.log('PASS: Removing the announced artifact in response makes Grell’s trigger fail without granting abilities.');

 await grant();await destroyDonor(spellbomb);await finish();await resume('s.playerBattlefield.some(c=>c.tempActivatedAbilities?.length)&&s.ai3Graveyard.length===1');
 await pickAbility(1);await finish();s=await raw();assert.equal(s.playerGraveyard.some(c=>c.name===host),true);assert.equal(s.playerHand.length,1);
 console.log('PASS: A resolved grant remains usable after its donor leaves and ordinary Resume match preserves the separate draw-and-sacrifice ability.');

 await grant('Sol Ring');const oldColorless=(await raw()).playerManaPool.C;await cdp.evaluate(`window.__chuckle.do.tap(${JSON.stringify(host)});`);await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Aboleth Spawn').tapped;",5000,'borrowed mana tap');s=await raw();assert.equal(s.playerManaPool.C,oldColorless+2);assert.equal(s.stack.length,0);await capture();
 console.log('PASS: The normal tap-for-mana control produces two mana from a borrowed Sol Ring ability without using the stack.');

 await grant('Staff of Domination');await pickAbility(4,grell);await cdp.until("return window.__chuckle.state.logHistory.some(l=>/summoning sickness/.test(l))||document.body.textContent.includes('summoning sickness');",5000,'summoning sickness rejection');s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerBattlefield.find(c=>c.name===grell).tapped,false);
 console.log('PASS: A newly entered Grell cannot pay a borrowed tap-symbol cost, while its older Horrors can.');

 await load('Arcane Signet');const colorless=await cdp.evaluate("return window.__chuckle.do.capture('colorless-commander-fixture');");
 colorless.state.playerCommandZone={commander:{name:'Colorless commander fixture',instanceId:'player_colorlessCommander',owner:'player',colorIdentity:[],typeLine:'Legendary Artifact Creature — Golem',power:'4',toughness:'4',manaCost:'{4}'},inZone:true,taxCount:0};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(colorless)});`);await castGrell();await target('Arcane Signet');await finish();
 const beforePool=(await raw()).playerManaPool;await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(host)});`);
 await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Aboleth Spawn').tapped;",5000,'zero-mana activation');
 s=await raw();assert.deepEqual(s.playerManaPool,beforePool);assert.equal(s.stack.length,0);
 console.log('PASS: With an explicitly colorless commander fixture, manually activating a borrowed Arcane Signet taps the Horror and produces no colored mana.');
}finally{cdp.close();}
