import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-damage-tokens.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
const sacrificeCards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-token-sacrifice.json',import.meta.url),'utf8')).cards;
for(const c of [...fixture,...sacrificeCards])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'declareAttackers',player:empty,ai:empty,ai2:empty,ai3:empty,...spec})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const done=()=>progress('s.combatDamageComplete','combat damage');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({player:{...empty,battlefield:['Grizzly Bears','Forest'],hand:['Fog']}});
 await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai3');");
 await progress("s.currentPhase==='declareBlockers'&&s.blocksDeclared&&s.priorityPlayer==='player'",'post-block response');
 let s=await raw();assert.equal(s.ai3Life,40);assert.equal(!!s.combatDamageComplete,false);
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('After blockers, before damage');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.evaluate("window.__chuckle.do.cast('Fog');");await progress('s.combatPreventionEffects?.length>0','Fog resolves');await done();assert.equal((await raw()).ai3Life,40);
 console.log('PASS: A saved post-block priority window allows Fog before normal passes advance to damage.');
 await load({phase:'declareBlockers',activePlayer:'ai3',priority:'player',player:{...empty,battlefield:['Grizzly Bears']},ai3:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'player',tapped:true}]}});
 await cdp.evaluate("window.__chuckle.do.pass();");s=await raw();assert.equal(s.currentPhase,'declareBlockers');assert.equal(s.playerLife,40);
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Grizzly Bears');");
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText==='Confirm Blocks'&&!b.disabled);",5000,'Confirm Blocks');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText==='Confirm Blocks').click();");await done();s=await raw();assert.equal(s.playerLife,40);assert.ok(s.playerGraveyard.some(c=>c.name==='Grizzly Bears'));assert.ok(s.ai3Graveyard.some(c=>c.name==='Grizzly Bears'));
 console.log('PASS: Passing cannot skip owed human blocks; confirming a legal block allows the response round and simultaneous damage.');
 await load({player:{...empty,battlefield:['Old Gnawbone','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.mark('Old Gnawbone');");await cdp.until("return !!document.querySelector('#btn-attack-target-ai');",5000,'first defender');await cdp.evaluate("document.querySelector('#btn-attack-target-ai').click();");
 await cdp.evaluate("window.__chuckle.do.mark('Grizzly Bears');");await cdp.until("return !!document.querySelector('#btn-attack-target-ai3');",5000,'second defender');await cdp.evaluate("document.querySelector('#btn-attack-target-ai3').click();");await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.proposedAttack;",5000,'second attack marked');await cdp.evaluate("window.__chuckle.do.confirmAttackers();");await done();s=await raw();assert.equal(s.aiLife,33);assert.equal(s.ai3Life,38);assert.ok(s.blocksDeclaredBy.ai&&s.blocksDeclaredBy.ai3);
 assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
 console.log('PASS: Two defending AI seats declare separately, and normal priority deals damage to both recipients.');

 await load({phase:'declareBlockers',activePlayer:'ai2',priority:'ai2',seats:base.seats.map(s=>({...s,kind:'ai'})),ai2:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'ai',tapped:true}]}});
 await cdp.until('return window.__chuckle.state.aiLife<=38;',15000,'AI block timer yields to priority');s=await raw();assert.ok(s.logHistory.some(l=>/combat damage resolved/i.test(l)));
 console.log('PASS: An all-AI table advances after its asynchronous block timer without manual passes or damage shortcuts.');

 const treasure={name:'Grizzly Bears',isToken:true,tokenCopy:{name:'Treasure Token',typeLine:'Token Artifact — Treasure',rulesText:'{T}, Sacrifice this artifact: Add one mana of any color.',power:null,toughness:null,keywords:[]}};
 await load({phase:'declareBlockers',activePlayer:'player',priority:'player',seats:base.seats.map(s=>({...s,kind:'ai'})),blockTaxes:[{controller:'player',amount:1,sourceName:'War Cadence'}],
  player:{...empty,battlefield:[{name:'Grizzly Bears',attacking:'ai',tapped:true},{name:'Old Gnawbone',attacking:'ai3',tapped:true}]},
  ai:{...empty,battlefield:['Mirkwood Bats','Grizzly Bears',treasure]},ai3:{...empty,battlefield:[{name:'Mirkwood Bats',counters:{'+1/+1':8}}],mana:{C:1}}});
 await cdp.until("const s=window.__chuckle.state;return s.logHistory.some(l=>/combat damage resolved/i.test(l));",20000,'blocking costs and later defenders');s=await raw();
 assert.ok(s.logHistory.some(l=>/blocking cost/i.test(l)));assert.ok(s.logHistory.some(l=>/Mirkwood Bats/.test(l)&&/Trigger/.test(l)));assert.ok(s.logHistory.some(l=>/AI3.*pays/i.test(l)));assert.ok(s.logHistory.findIndex(l=>/AI3.*pays/i.test(l))<s.logHistory.findIndex(l=>/Sacrifice Trigger.*resolves/i.test(l)));assert.equal(s.logHistory.some(l=>/could not resolve|enactor/i.test(l)),false);
 console.log('PASS: A Treasure sacrifice during the first defender’s blocking payment does not stall later declarations or resolve damage early.');
}finally{cdp.close();}
