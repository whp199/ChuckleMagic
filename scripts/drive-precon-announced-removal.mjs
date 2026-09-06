// Primaris modes, optional Angel targets, and Plainscycling.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');

for(const mode of [0,1]) {
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'primaris-mode-'+mode,player:{...opp,hand:['Primaris Eliminator'],mana:{W:5,B:5,C:10}},ai:opp,ai2:opp,ai3:{...opp,battlefield:['Anger','Earth-Cult Elemental']}};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Primaris Eliminator');`,10000,'Eliminator load');
 await cdp.evaluate(`window.__chuckle.do.cast('Primaris Eliminator');`);
 await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='zoneTarget')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Eliminator modes');
 await cdp.evaluate(`document.getElementById('cost-pick-mode_${mode}').click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='zoneTarget'&&!p.candidates.some(n=>n.includes('Round'));`,5000,'mode target');
 assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),true);
 await cdp.evaluate(`const s=window.__chuckle.state;const id=${mode}===0?s.ai3Battlefield.find(c=>c.name==='Earth-Cult Elemental').instanceId:'ai3';document.getElementById('cost-pick-'+id).click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`return !window.__chuckle.state.pendingZoneTarget;`,5000,'target locked');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.length;`),2);
 await cdp.until(`const s=window.__chuckle.state;if(s.stack.length===0)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Eliminator trigger resolves');
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.map(c=>c.name);`),mode===0?['Anger']:['Earth-Cult Elemental']);
 console.log('PASS: Primaris '+(mode===0?'Executioner':'Hyperfrag')+' mode and target are chosen before responses; only its chosen effect resolves.');
}
for(const count of [0,2]) {
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'angel-targets-'+count,player:{...opp,hand:['Angel of the Ruins'],mana:{W:10}},ai:{...opp,battlefield:['Sol Ring']},ai2:opp,ai3:{...opp,battlefield:['Black Market']}};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Angel of the Ruins');`,10000,'Angel load');
 await cdp.evaluate(`window.__chuckle.do.cast('Angel of the Ruins');`);
 await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='zoneTarget')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Angel targets');
 assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),false);
 if(count) await cdp.evaluate(`const s=window.__chuckle.state;for(const c of [s.aiBattlefield[0],s.ai3Battlefield[0]])document.getElementById('cost-pick-'+c.instanceId).click();`);
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`return !window.__chuckle.state.pendingZoneTarget;`,5000,'Angel targets locked');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack[0].targetCardIds.length;`),count);
 await cdp.until(`const s=window.__chuckle.state;if(s.stack.length===0)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Angel trigger resolves');
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.aiExile.length+s.ai3Exile.length;`),count);
 console.log('PASS: Angel chooses '+count+' targets and exiles only those selected.');
}
{
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'angel-plainscycling',player:{hand:['Angel of the Ruins'],mana:{C:2},library:['Forest','Plains','Swamp']},ai:opp,ai2:opp,ai3:opp};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Angel of the Ruins');`,10000,'cycle load');
 await cdp.evaluate(`window.__chuckle.do.cycle('Angel of the Ruins');`);
 await cdp.until(`const s=window.__chuckle.state;if(s.isSearchingLibrary)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Plains search');
 assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-search-card="Forest"]');`),false);
 await cdp.evaluate(`document.querySelector('[data-search-card="Plains"]').click();`);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Confirm Selection')).click();`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Plains');`,5000,'Plains found');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard[0].name;`),'Angel of the Ruins');
 console.log('PASS: Angel Plainscycles from hand, pays two mana, and lets the human search for a Plains.');
}
}finally{cdp.close();}
