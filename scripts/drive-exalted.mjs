import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-exalted')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=field=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'declareAttackers',player:{...empty,battlefield:field},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const power=name=>cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)});const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,c).power;`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load(['Noble Hierarch','Grizzly Bears']);await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai3');");await progress("s.stack.some(i=>i.card.ability?.keyword==='exalted')",'exalted response window');assert.equal(await power('Grizzly Bears'),2);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Exalted attacker');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);await finish();assert.equal(await power('Grizzly Bears'),3);assert.equal(await power('Noble Hierarch'),0);
 console.log('PASS: A lone Bear attacking the fourth seat receives Noble Hierarch’s bonus after a saved response window.');
 await load(['Noble Hierarch','Ignoble Hierarch']);await cdp.evaluate("window.__chuckle.do.attack('Noble Hierarch','ai3');");await progress("s.stack.filter(i=>i.card.ability?.keyword==='exalted').length===2",'both exalted triggers');await finish();assert.equal(await power('Noble Hierarch'),2);
 console.log('PASS: Both Hierarchs trigger when Noble Hierarch attacks alone, including its own exalted ability.');
 await load(['Noble Hierarch','Grizzly Bears']);await cdp.evaluate("window.__chuckle.do.attack('Noble Hierarch','Grizzly Bears','ai3');");await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.attacking).length===2;",5000,'two declared attackers');const s=await raw();assert.equal(s.stack.length,0);assert.equal(await power('Grizzly Bears'),2);assert.equal(await power('Noble Hierarch'),0);
 console.log('PASS: Declaring two attackers creates no exalted triggers.');
}finally{cdp.close();}
