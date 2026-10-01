// scripts/drive-grants-143.mjs — quoted mana and activated grants and quoted
// emblems (EDHREC cluster 143) through the REAL table, four seats. (1) The
// human's tapped Hill Giant wears Umbral Mantle: its granted "{3}, {Q}"
// untaps it and it gets +2/+2. (2) With Bootleggers' Stash out a Forest's
// granted "{T}: Create a Treasure token." makes a Treasure. (3) Chandra's −7
// gives the human an emblem; casting Opt stacks its 5 damage, which kills
// the AI's Serra Angel. (4) Liliana's −6: the lone Swamp taps for {B}{B}{B}{B}
// and pays for Phyrexian Obliterator; a Paradise Mantle creature pays for Opt.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/grants-143.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-grants-143')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})},ai:{...base.ai,...(extra.ai||{})}})});`);
const walk=(until,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='resolutionChoice'){window.__chuckle.do.resolutionChoice([]);return false;}if(${until})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,label);
// Activate `name`'s ability whose picker row matches `textRe` (a lone ability
// activates without the picker).
const activate=async(name,textRe)=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${textRe}.test(b.textContent));if(!b)return false;b.click();return true;`,8000,name+' ability');
 await sleep(300);
};
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Umbral Mantle.
 await load({player:{battlefield:[{name:'Hill Giant',tapped:true},{name:'Umbral Mantle',attachedToName:'Hill Giant'},'Forest','Forest','Forest']}});
 let s=await raw();
 assert.ok(field(s).find(c=>c.name==='Umbral Mantle')?.attachedTo,'the Mantle is on the Giant');
 await activate('Hill Giant','/\\+2\\/\\+2/');
 await walk('!s.stack.length','the pump resolves');
 s=await raw();
 const giant=field(s).find(c=>c.name==='Hill Giant');
 assert.equal(giant.tapped,false,'the Giant untapped');
 assert.equal(field(s).filter(c=>c.name==='Forest'&&c.tapped).length,3,'three Forests paid');
 assert.ok(s.logHistory.some(l=>/Hill Giant/.test(l)&&/\+2\/\+2/.test(l)),'the pump is logged');
 noFallback(s);
 console.log('PASS: Umbral Mantle — the tapped Giant pays {3}, untaps and gets +2/+2.');

 // 2. Bootleggers' Stash.
 await load({player:{battlefield:["Bootleggers' Stash",'Forest']}});
 await activate('Forest','/Treasure/');
 await walk('!s.stack.length','the Treasure');
 s=await raw();
 assert.ok(field(s).find(c=>c.name==='Forest').tapped,'the Forest tapped');
 assert.equal(field(s).filter(c=>/Treasure/.test(c.typeLine||'')).length,1,'a Treasure');
 noFallback(s);
 console.log("PASS: Bootleggers' Stash — the Forest taps for a Treasure.");

 // 3. Chandra's emblem.
 await load({player:{hand:['Opt'],battlefield:[{name:'Chandra, Torch of Defiance',counters:{loyalty:7}},'Island']},ai:{battlefield:['Serra Angel']}});
 await activate('Chandra, Torch of Defiance','/emblem/i');
 await walk('!s.stack.length&&(s.emblems||[]).length','the emblem');
 s=await raw();
 assert.deepEqual(s.emblems.map(e=>[e.kind,e.controller,e.name]),[['quoted','player','Chandra, Torch of Defiance Emblem']]);
 assert.ok(!field(s).some(c=>c.name==='Chandra, Torch of Defiance'),'Chandra went to 0 loyalty');
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 await cdp.until("const k=window.__chuckle.do.prompt()?.kind;return k==='targeting'||k==='zoneTarget';",8000,'the emblem target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 await cdp.evaluate(p.kind==='zoneTarget'?"window.__chuckle.do.zoneTarget('Serra Angel','ai');":"window.__chuckle.do.target('Serra Angel','ai');");
 await walk('!s.stack.length','Opt and the emblem resolve');
 s=await raw();
 assert.ok(!field(s,'ai').some(c=>c.name==='Serra Angel'),'the emblem killed Serra Angel');
 assert.ok(s.aiGraveyard.some(c=>c.name==='Serra Angel'));
 noFallback(s);
 console.log("PASS: Chandra's emblem — casting Opt stacks 5 damage, which kills the AI's Serra Angel.");

 // 4. Liliana's emblem and Paradise Mantle.
 await load({player:{hand:['Phyrexian Obliterator','Opt'],battlefield:[{name:'Liliana of the Dark Realms',counters:{loyalty:6}},'Swamp','Grizzly Bears',{name:'Paradise Mantle',attachedToName:'Grizzly Bears'}]}});
 await activate('Liliana of the Dark Realms','/emblem/i');
 await walk('!s.stack.length&&(s.emblems||[]).length','the emblem');
 await cdp.evaluate("window.__chuckle.do.cast('Phyrexian Obliterator');");
 await walk("!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Phyrexian Obliterator')",'the Obliterator');
 s=await raw();
 assert.ok(field(s).find(c=>c.name==='Swamp').tapped,'the lone Swamp paid {B}{B}{B}{B}');
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 await walk("!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Opt')",'Opt');
 s=await raw();
 assert.ok(field(s).find(c=>c.name==='Grizzly Bears').tapped,'the Bears paid {U}');
 noFallback(s);
 console.log("PASS: Liliana's emblem — the lone Swamp pays {B}{B}{B}{B}; Paradise Mantle's Bears pay {U} for Opt.");
}finally{cdp.close();}
