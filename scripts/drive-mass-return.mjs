import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
const clone={name:'Clone',typeLine:'Creature — Shapeshifter',manaCost:'{3}{U}',cmc:4,power:'0',toughness:'0',keywords:[],colors:['U'],colorIdentity:['U'],rulesText:'You may have this creature enter as a copy of any creature on the battlefield.'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-mass-return'),clone])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),state=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,over={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...over})});`);
const cast=name=>cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!window.__chuckle.do.prompt()','resolution');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Rise of the Dark Realms'],mana:{B:9},graveyard:['Grizzly Bears','Forest']},{ai:{...empty,graveyard:['Anger']},ai2:{...empty,graveyard:['Prodigal Sorcerer']},ai3:{...empty,graveyard:['Llanowar Elves']}});
 await cast('Rise of the Dark Realms');await progress("s.stack.some(i=>i.card.name==='Rise of the Dark Realms')",'Rise on stack');await finish();let s=await state();assert.equal(s.playerBattlefield.length,4);assert.deepEqual(s.playerBattlefield.map(c=>c.owner).sort(),['ai','ai2','ai3','player']);assert.equal(s.playerGraveyard.some(c=>c.name==='Forest'),true);
 console.log('PASS: Rise of the Dark Realms brings creatures from every graveyard under human control and preserves their owners.');
 for(const name of ['Splendid Reclamation','Aftermath Analyst']){
  await load({hand:name==='Splendid Reclamation'?[name]:[],battlefield:name==='Aftermath Analyst'?[name]:[],mana:{G:4},graveyard:['Forest','Command Tower','Grizzly Bears']},{ai:{...empty,graveyard:['Forest']}});
  if(name==='Splendid Reclamation')await cast(name);else await cdp.evaluate(`window.__chuckle.do.activate('Aftermath Analyst');`);
  await progress('s.stack.length>0','return on stack');await finish();s=await state();assert.deepEqual(s.playerBattlefield.map(c=>c.name).sort(),['Command Tower','Forest']);assert.equal(s.playerBattlefield.every(c=>c.tapped),true);assert.equal(s.aiGraveyard.length,1);assert.ok(s.playerGraveyard.some(c=>c.name===name));
  console.log('PASS: '+name+' returns both lands tapped; the creature and opposing land remain in graveyards.');
 }
 await load({hand:['Rise of the Dark Realms'],battlefield:['Grizzly Bears'],mana:{B:9}},{ai:{...empty,graveyard:['Anger']},ai3:{...empty,graveyard:['Clone']}});
 await cast('Rise of the Dark Realms');await progress("s.pendingCardPick?.action==='enterAsCopy'",'clone entry choice');s=await state();assert.equal(s.aiGraveyard.length,1);assert.equal(s.ai3Graveyard.length,1);
 await cdp.evaluate("window.__chuckle.do.pickCards('Grizzly Bears');");await finish();s=await state();assert.equal(s.playerBattlefield.length,3);assert.equal(s.playerBattlefield.filter(c=>c.name==='Grizzly Bears').length,2);assert.equal(s.ai3Graveyard.length,0);
 console.log('PASS: A human clone choice pauses the entire return and resumes the batch after the chosen copy is confirmed.');
}finally{cdp.close();}
