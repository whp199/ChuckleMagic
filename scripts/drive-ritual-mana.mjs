import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-ritual-mana')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),state=()=>cdp.evaluate('return window.__chuckle.state;');
const library=Array(12).fill('Forest'),empty={library};
const load=(player,other={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...other})});`);
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'spell on stack');};
const finish=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&!window.__chuckle.do.prompt())return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`,20000,'resolution');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 const tapped={name:'Forest',tapped:true};const foe={library,battlefield:[tapped,tapped,'Forest']};
 await load({hand:['Mana Geyser'],mana:{R:5},battlefield:[tapped]},{ai:foe,ai2:foe,ai3:foe});await cast('Mana Geyser');await finish();assert.equal((await state()).playerManaPool.R,6);
 console.log('PASS: Mana Geyser adds six red mana for tapped lands across all three opponents.');
 await load({hand:['Rite of Flame'],mana:{R:1},graveyard:['Rite of Flame']},{ai:{library,graveyard:['Rite of Flame']},ai3:{library,graveyard:['Rite of Flame']}});await cast('Rite of Flame');await finish();assert.equal((await state()).playerManaPool.R,5);
 console.log('PASS: Rite of Flame counts three existing copies across graveyards and adds five red mana.');
 for(const n of [6,7]){await load({hand:['Cabal Ritual'],mana:{B:2},graveyard:Array(n).fill('Forest')});await cast('Cabal Ritual');await finish();assert.equal((await state()).playerManaPool.B,n===6?3:5);console.log('PASS: Cabal Ritual with '+n+' graveyard cards adds '+(n===6?3:5)+' black mana.');}
 await load({hand:['High Tide'],mana:{U:1},battlefield:['Island','Forest']});await cast('High Tide');await finish();
 const saved=await cdp.evaluate('return window.__chuckle.do.save();');assert.equal(saved.temporaryManaBonuses.length,1);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
 await cdp.evaluate("window.__chuckle.do.tap('Island');");await cdp.until('return window.__chuckle.state.playerManaPool.U===2;',5000,'High Tide mana');
 await cdp.evaluate("window.__chuckle.do.tap('Forest');");await cdp.until('return window.__chuckle.state.playerManaPool.G===1;',5000,'unaffected Forest');
 console.log('PASS: High Tide survives a named scenario save/reload; Island produces two blue and Forest one green.');
 await load({hand:['High Tide','Sol Ring'],mana:{U:1},battlefield:['Island']});await cast('High Tide');await finish();await cast('Sol Ring');assert.equal((await state()).playerManaPool.U,1);await finish();
 console.log('PASS: The autotapper uses High Tide’s extra mana to pay and leaves the unused blue mana floating.');
}finally{cdp.close();}
