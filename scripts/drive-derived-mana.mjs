import assert from 'node:assert/strict';
import{readFile}from'node:fs/promises';
import{connect,openApp}from'./lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-derived-mana.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Derived mana');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Bloom Tender','Faeburrow Elder','Wulfgar of Icewind Dale']});await cdp.evaluate("window.__chuckle.do.tap('Bloom Tender');");await cdp.until("return window.__chuckle.state.playerManaPool.R===1;",5000,'all mana colors');await save();let s=await raw();assert.equal(s.playerManaPool.W,1);assert.equal(s.playerManaPool.G,1);assert.equal(s.playerManaPool.R,1);assert.equal(s.playerBattlefield[0].tapped,true);clean(s);
 console.log('PASS: Bloom Tender floats white, red and green in a single activation and preserves the complete bundle through capture.');
 await load({battlefield:['Priest of Titania'],hand:['Song of the Dryads'],mana:{G:1,C:2}},{ai2:{...empty,battlefield:[{name:'Realmwalker',chosenType:'Elf'}]},ai3:{...empty,battlefield:['Elvish Mystic']}});
 await cdp.evaluate("window.__chuckle.do.cast('Song of the Dryads');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'Aura target');await cdp.evaluate("window.__chuckle.do.target('Elvish Mystic','ai3');");await cdp.until("return window.__chuckle.state.stack.length>0;",5000,'paid Aura');await finish();await cdp.evaluate("window.__chuckle.do.tap('Priest of Titania');");await cdp.until("return window.__chuckle.state.playerManaPool.G>0;",5000,'Priest mana');s=await raw();assert.equal(s.playerManaPool.G,2);clean(s);
 console.log('PASS: Priest counts an opposing changeling and excludes an opposing Elf transformed by a paid Song of the Dryads.');
 await load({battlefield:['Cabal Coffers',...Array(5).fill('Swamp')],hand:['Decree of Savagery'],mana:{G:2}});await cdp.evaluate("window.__chuckle.do.cast('Decree of Savagery');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Decree of Savagery');",5000,'Coffers pays Decree');s=await raw();assert.equal(s.playerBattlefield[0].tapped,true);assert.equal(s.playerManaPool.G,0);assert.equal(s.playerManaPool.B,1);await save();await finish();clean(await raw());
 console.log('PASS: The solver pays Cabal Coffers’ activation cost, produces five black mana and casts the nine-mana Decree with one black left.');
 await load({battlefield:["Gaea's Cradle",'Grizzly Bears','Steel Overseer']});await cdp.evaluate(`window.__chuckle.do.tap("Gaea's Cradle");`);await cdp.until("return window.__chuckle.state.playerManaPool.G===2;",5000,'Cradle mana');clean(await raw());
 console.log('PASS: Gaea’s Cradle produces one green mana per creature through the normal tap control.');
}finally{cdp.close();}
