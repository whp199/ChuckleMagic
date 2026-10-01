// scripts/drive-grants-142.mjs — quoted granted abilities (EDHREC cluster
// 142) through the REAL table, four seats. (1) The human casts Undying Malice
// on its Hill Giant, then Murder on it: the Giant returns tapped with a +1/+1
// counter. (2) The human's Bears wear Combat Research and hit the AI: one card
// drawn. (3) With Sedgemoor Witch out the human casts Opt: a Pest token with
// "When this token dies, you gain 1 life." — bolted, it gains the human 1.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/grants-142.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-grants-142')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})}})});`);
const combat={phase:'declareBlockers',blocksDeclared:true,blocksDeclaredBy:{ai:true,ai2:true,ai3:true,player:true}};
const walk=(until,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${until})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,label);
const castAt=async(spell,target,side='player')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spell)});`);
 await cdp.until("const k=window.__chuckle.do.prompt()?.kind;return k==='targeting'||k==='zoneTarget';",8000,spell+' target');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 await cdp.evaluate(p.kind==='zoneTarget'?`window.__chuckle.do.zoneTarget(${JSON.stringify(target)},${JSON.stringify(side)});`:`window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(side)});`);
 await walk('!s.stack.length',spell+' resolves');
};
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Undying Malice, then Murder.
 await load({player:{hand:['Undying Malice','Murder'],battlefield:['Swamp','Swamp','Swamp','Swamp','Hill Giant']}});
 await castAt('Undying Malice','Hill Giant');
 await castAt('Murder','Hill Giant');
 await walk('!s.stack.length&&s.playerBattlefield.some(c=>c.name===\'Hill Giant\')','the Giant returns');
 let s=await raw();
 const giant=field(s).find(c=>c.name==='Hill Giant');
 assert.ok(giant.tapped,'tapped');
 assert.equal(giant.counters?.['+1/+1'],1,'with a +1/+1 counter');
 noFallback(s);
 console.log('PASS: Undying Malice — Murdered, the Hill Giant returns tapped with a +1/+1 counter.');

 // 2. Combat Research.
 // The scenario attaches an Aura by its host's NAME (`attachedToName`).
 await load({...combat,player:{battlefield:[{name:'Grizzly Bears',attacking:'ai',tapped:true},{name:'Combat Research',attachedToName:'Grizzly Bears'}]}});
 s=await raw();
 assert.ok(field(s).find(c=>c.name==='Combat Research')?.attachedTo,'the Aura is on the Bears');
 const hand0=s.playerHand.length;
 await walk('s.combatDamageComplete&&!s.stack.length','combat damage');
 s=await raw();
 assert.equal(s.aiLife,38);
 assert.equal(s.playerHand.length,hand0+1,'Combat Research drew a card');
 noFallback(s);
 console.log('PASS: Combat Research — its creature hits the AI and the human draws a card.');

 // 3. Sedgemoor Witch's Pest.
 await load({player:{hand:['Opt','Lightning Bolt'],battlefield:['Island','Mountain','Sedgemoor Witch']}});
 await cdp.evaluate("window.__chuckle.do.cast('Opt');");
 // Opt's scry asks as it resolves: keep the card on top.
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
  if(p?.kind==='resolutionChoice'){window.__chuckle.do.resolutionChoice([]);return false;}
  if(!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken))return true;
  if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,'the Pest');
 s=await raw();
 const pest=field(s).find(c=>c.isToken);
 assert.match(pest.rulesText,/When this token dies, you gain 1 life\./);
 const life0=s.playerLife;
 await castAt('Lightning Bolt',pest.name);
 s=await raw();
 // The Bolt is an instant too: the Witch makes a second Pest as it is cast.
 assert.ok(!field(s).some(c=>c.instanceId===pest.instanceId),'the first Pest died');
 assert.equal(field(s).filter(c=>c.isToken).length,1,'the second Pest stands');
 assert.equal(s.playerLife,life0+1,'one life');
 noFallback(s);
 console.log('PASS: Sedgemoor Witch — the Pest carries its quoted ability, and dying gains the human 1 life.');
}finally{cdp.close();}
