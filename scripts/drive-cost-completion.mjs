import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-cost-completion')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await progress(`s.stack.some(i=>i.card.name===${JSON.stringify(name)})`,'paid spell');};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Thoughtcast'],battlefield:Array.from({length:4},()=>({name:'Sol Ring',tapped:true})),mana:{U:1}});
 await cast('Thoughtcast');await finish();let s=await raw();assert.equal(s.playerHand.length,2);assert.equal(s.playerManaPool.U,0);assert.equal(s.playerGraveyard[0].name,'Thoughtcast');
 console.log('PASS: Thoughtcast pays one blue beside four tapped artifacts, then draws two cards.');
 const bears={...empty,battlefield:['Grizzly Bears','Grizzly Bears']};
 await load({hand:['Vanquish the Horde'],mana:{W:2}},{ai:bears,ai2:bears,ai3:bears});await cast('Vanquish the Horde');await finish();s=await raw();
 for(const seat of ['ai','ai2','ai3'])assert.equal(s[seat+'Battlefield'].length,0);assert.equal(s.playerManaPool.W,0);
 console.log('PASS: Six opposing creatures reduce Vanquish the Horde to two white mana, and its destruction resolves across the pod.');
 await load({hand:['Grizzly Bears'],battlefield:['Goblin Anarchomancer'],mana:{G:1}});await cast('Grizzly Bears');await finish();s=await raw();assert.equal(s.playerBattlefield.length,2);assert.equal(s.playerManaPool.G,0);
 console.log('PASS: Goblin Anarchomancer makes a single green mana sufficient to cast Grizzly Bears.');
 await load({hand:['Explore'],battlefield:['The Earth Crystal'],mana:{G:1}});await cast('Explore');await finish();s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.playerManaPool.G,0);
 console.log('PASS: The Earth Crystal’s green-spell discount pays for Explore; the other Crystal abilities remain separately audited.');
}finally{cdp.close();}
