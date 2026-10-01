// scripts/drive-clones-162.mjs — EDHREC cluster 162 (clones, becoming a copy,
// activation conditions) through the REAL table.
// (1) Chameleon, Master of Disguise: the human casts it beside their Serra
//     Angel and picks the Angel — a flying 4/4 still named Chameleon.
// (2) Mirage Mirror: the human's Mirror becomes a copy of AI's Rhystic Study.
// (3) Rivendell: its scry is refused without a legendary creature, and
//     resolves beside Isamaru.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/clones-162.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-clones-162')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');

 // 1. Chameleon copies the Angel under its own name.
 await load({battlefield:['Serra Angel','Island','Island','Island','Island'],hand:['Chameleon, Master of Disguise'],life:40});
 await cdp.evaluate("window.__chuckle.do.cast('Chameleon, Master of Disguise');");
 await progress("p?.kind==='cardPick'",'the copy pick',30000);
 await cdp.evaluate("window.__chuckle.do.pickCards('Serra Angel');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.cloneOf==='Serra Angel')",'Chameleon enters as the Angel',30000);
 let s=await raw();
 const chameleon=s.playerBattlefield.find(c=>c.cloneOf==='Serra Angel');
 assert.equal(chameleon.name,'Chameleon, Master of Disguise');
 assert.equal(Number(chameleon.power),4);
 assert.match(chameleon.rulesText,/Flying/);
 noFallback(s);
 console.log(`PASS: Chameleon — entered as a ${chameleon.power}/${chameleon.toughness} copy of Serra Angel named "${chameleon.name}".`);

 // 2. Mirage Mirror becomes Rhystic Study.
 await load({battlefield:['Mirage Mirror','Plains','Plains'],life:40},{ai:{...base.ai,battlefield:['Rhystic Study'],life:40}});
 await cdp.evaluate("window.__chuckle.do.activate('Mirage Mirror');");
 await progress("p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||s.stack.length>0",'the copy target');
 s=await raw();
 if(!s.stack.length)await cdp.evaluate("window.__chuckle.do.target('Rhystic Study','ai');");
 await progress("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Rhystic Study')",'the Mirror becomes the Study',30000);
 s=await raw();
 const mirror=s.playerBattlefield.find(c=>c.name==='Rhystic Study');
 assert.ok(mirror.temporaryCopy||mirror.originalName==='Mirage Mirror','an until-end-of-turn copy');
 noFallback(s);
 console.log('PASS: Mirage Mirror — became a copy of Rhystic Study until end of turn.');

 // 3. Rivendell: refused, then allowed.
 await load({battlefield:['Rivendell','Island','Island'],library:['Plains','Plains','Plains'],life:40});
 await cdp.evaluate("window.__chuckle.do.activate('Rivendell');");
 await sleep(800);
 s=await raw();
 assert.ok(!s.stack.length&&!s.logHistory.some(l=>/Rivendell.*[Ss]cry/.test(l)&&!/Activate only/.test(l)),'no scry without a legendary creature');
 await load({battlefield:['Rivendell','Isamaru, Hound of Konda','Island','Island'],library:['Plains','Plains','Plains'],life:40});
 await cdp.evaluate("window.__chuckle.do.activate('Rivendell');");
 await progress("s.stack.length>0||p?.kind==='scry'||s.logHistory.some(l=>/Rivendell/.test(l)&&/activates/.test(l))",'the scry is activated',30000);
 s=await raw();
 assert.ok(s.logHistory.some(l=>/activates "Rivendell"/.test(l)),'Rivendell activated beside Isamaru');
 console.log('PASS: Rivendell — refused alone, activated beside a legendary creature.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
