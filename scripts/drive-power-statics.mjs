import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-power-statics')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const power=()=>cdp.evaluate("const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,c).power;");
const choose=async label=>{await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b)throw Error('Missing option');b.click();`);await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('Choice unavailable');b.click();");};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const accept of [true,false]){
  await load({battlefield:[{name:'Beastmaster Ascension',counters:{quest:6}},'Grizzly Bears']},{phase:'declareAttackers'});await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears','ai3');");await progress("s.pendingResolutionChoice?.resumeKey==='counterChange'",'quest counter choice');assert.equal(await power(),2);
  if(accept)await cdp.evaluate("const capture=window.__chuckle.do.capture('quest-counter');await window.__chuckle.do.load(capture);");
  await choose(accept?'Add a counter':'Leave counters');await finish();assert.equal(await power(),accept?7:2);
 }
 console.log('PASS: Beastmaster Ascension offers the seventh quest counter after attacking; accepting survives capture and enables +5/+5, while declining keeps the anthem inactive.');
 await load({battlefield:['Grizzly Bears','Scrap Trawler']},{phase:'declareBlockers',activePlayer:'ai3',ai3:{...empty,battlefield:[{name:'Champion of Lambholt',counters:{'+1/+1':2}},{name:'Grizzly Bears',attacking:'player'}]}});
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Grizzly Bears');");let s=await raw();assert.ok(!s.playerBattlefield.find(c=>c.name==='Grizzly Bears').blocking);
 await cdp.evaluate("window.__chuckle.do.block('Scrap Trawler','Grizzly Bears');");await cdp.until("return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Scrap Trawler').blocking;",5000,'equal-power legal block');
 console.log('PASS: A nonattacking Champion of Lambholt prevents a two-power block but permits a blocker equal to its three power.');
 await load({battlefield:['Grizzly Bears','Scrap Trawler']},{phase:'declareBlockers',activePlayer:'ai3',ai3:{...empty,battlefield:['Delney, Streetwise Lookout',{name:'Grizzly Bears',attacking:'player'}]}});
 await cdp.evaluate("window.__chuckle.do.block('Scrap Trawler','Grizzly Bears');");s=await raw();assert.ok(!s.playerBattlefield.find(c=>c.name==='Scrap Trawler').blocking);
 await cdp.evaluate("window.__chuckle.do.block('Grizzly Bears','Grizzly Bears');");await cdp.until("return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears').blocking;",5000,'small blocker legal');
 console.log('PASS: Delney prevents the three-power blocker and allows a two-power blocker against the same attacking Bear.');
 await load({battlefield:['Delney, Streetwise Lookout'],hand:['Baleful Strix'],mana:{U:1,B:1}});await cdp.evaluate("window.__chuckle.do.cast('Baleful Strix');");await progress("s.stack.filter(i=>i.card.originalCard?.name==='Baleful Strix').length===2",'two Strix entry triggers');await finish();assert.equal((await raw()).playerHand.length,2);
 console.log('PASS: Delney creates two distinct draw triggers when Baleful Strix is cast and enters.');
}finally{cdp.close();}
