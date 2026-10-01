// scripts/drive-conditional-148.mjs — statics that hold "as long as"
// something is true (EDHREC cluster 148) through the REAL table, four seats.
// (1) The human's Serra Ascendant: 1/1 at 29 life, 6/6 with flying at 30, as
// the table's hover preview shows it. (2) The human's Bloodghast, just arrived,
// attacks while an opponent is at 10 life (haste). (3) ai3's Dragon's Rage
// Channeler facing a 5/6 flier at every seat: held back without delirium, made
// to attack with it — the practice seat passes and the declaration adds it.
// (4) The human's delirious Channeler when the human skips to the end step:
// the walk declares, the Channeler attacks, and the walk stops there.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/conditional-148.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-conditional-148')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})},ai3:{...base.ai3,...(extra.ai3||{})}})});`);
const walk=(until,label,ms=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do;
 if(${until})return true;
 if(s.priorityPlayer==='player'&&!p)d.pass();return false;`,ms,label);
// The P/T the table's hover preview shows for a card ("now 6/6" once buffed,
// else its printed numbers), and its "Has now: …" line: hover it as the human
// would.
let grantedLine=null;
const shown=async name=>{
 const at=await cdp.evaluate(`const el=[...document.querySelectorAll('.mtg-card-container')].find(e=>e.textContent.includes(${JSON.stringify(name)}));
  if(!el)return null;el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};`);
 if(!at)return '?';
 await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:Math.round(at.x),y:Math.round(at.y)});
 await new Promise(r=>setTimeout(r,400));
 const read=await cdp.evaluate(`const t=document.body.innerText;const now=t.match(/now (\\d+)\\/(\\d+)/);if(now)return now[1]+'/'+now[2];
  const s=window.__chuckle.state;const c=[...s.playerBattlefield].find(c=>c.name===${JSON.stringify(name)});return c?c.power+'/'+c.toughness:'?';`);
 grantedLine=await cdp.evaluate(`return document.querySelector('[data-granted-keywords]')?.textContent||null;`);
 await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});
 return read;
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve|cannot read/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Serra Ascendant at 29, then 30 life.
 await load({player:{life:29,battlefield:['Serra Ascendant','Plains']}});
 await new Promise(r=>setTimeout(r,500));
 assert.equal(await shown('Serra Ascendant'),'1/1','1/1 at 29 life');
 assert.equal(grantedLine,null,'no granted keyword at 29 life');
 await load({player:{life:30,battlefield:['Serra Ascendant','Plains']}});
 await new Promise(r=>setTimeout(r,500));
 assert.equal(await shown('Serra Ascendant'),'6/6','6/6 at 30 life');
 assert.equal(grantedLine,'Has now: flying','flying at 30 life');
 console.log('PASS: Serra Ascendant — the hover preview shows 1/1 at 29 life, and "now 6/6" with "Has now: flying" at 30.');

 // 2. Bloodghast attacks the turn it arrives while ai3 is at 10.
 await load({player:{battlefield:[{name:'Bloodghast',summoningSickness:true},'Swamp']},ai3:{life:10}});
 await walk("s.currentPhase==='declareAttackers'&&s.activePlayer==='player'",'the declare attackers step');
 await cdp.evaluate("window.__chuckle.do.attack('Bloodghast','ai3');");
 await walk("s.playerBattlefield.some(c=>c.name==='Bloodghast'&&c.attacking)||s.ai3Life<10",'the attack');
 let s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.name==='Bloodghast'&&(c.attacking||s.ai3Life<10)),'Bloodghast attacked');
 noFallback(s);
 console.log('PASS: Bloodghast — summoning sick, but with an opponent at 10 it has haste and attacks.');

 // 3. ai3's Dragon's Rage Channeler facing a Shimmer Dragon at every seat.
 const walled={player:{battlefield:['Shimmer Dragon']},ai:{...base.ai,battlefield:['Shimmer Dragon']},ai2:{...base.ai2,battlefield:['Shimmer Dragon']}};
 await load({...walled,phase:'main1',activePlayer:'ai3',priority:'ai3',ai3:{battlefield:['Dragon\'s Rage Channeler'],graveyard:['Forest','Opt','Grizzly Bears']}});
 await walk("s.logHistory.some(l=>/AI3 declares (no )?attackers/.test(l))",'ai3\'s declaration without delirium');
 s=await raw();
 assert.ok(s.logHistory.some(l=>l==='Combat: AI3 declares no attackers.'),'held back without delirium');
 await load({...walled,phase:'main1',activePlayer:'ai3',priority:'ai3',ai3:{battlefield:['Dragon\'s Rage Channeler'],graveyard:['Forest','Opt','Grizzly Bears','Sol Ring']}});
 await walk("s.logHistory.some(l=>/AI3 declares (no )?attackers/.test(l))",'ai3\'s declaration with delirium');
 s=await raw();
 assert.ok(s.logHistory.includes('Combat: "Dragon\'s Rage Channeler" attacks each combat if able.'),'the requirement added it');
 assert.ok(s.logHistory.some(l=>/^Combat: AI3 declares attackers: "Dragon's Rage Channeler"/.test(l)),'the Channeler attacked');
 noFallback(s);
 console.log('PASS: Dragon\'s Rage Channeler — ai3 holds a 1/1 back from three 5/6 fliers; with delirium the pass declares it anyway.');

 // 4. The human skips to the end step with a delirious Channeler.
 await load({player:{battlefield:['Dragon\'s Rage Channeler','Plains'],graveyard:['Forest','Opt','Grizzly Bears','Sol Ring']}});
 await new Promise(r=>setTimeout(r,500));
 await cdp.evaluate(`document.querySelector('button[title="Skip ahead to your end step"]').click();`);
 await cdp.until("const s=window.__chuckle.state;return s.logHistory.some(l=>/PLAYER declares (no )?attackers/.test(l));",20000,'the walk\'s declaration');
 s=await raw();
 // At four seats the human's line also names whom it attacks.
 assert.ok(s.logHistory.some(l=>/^Combat: "Dragon's Rage Channeler" attacks each combat if able/.test(l)),'the requirement added it');
 assert.ok(s.playerBattlefield.some(c=>c.name==='Dragon\'s Rage Channeler'&&c.attacking),'the Channeler is attacking');
 assert.ok(['declareAttackers','declareBlockers'].includes(s.currentPhase),`the walk stopped in combat (${s.currentPhase})`);
 const stoppedIn=s.currentPhase,life=s.aiLife;
 // The combat then plays out as any other: the defender blocks or not, and the table moves on.
 await walk("s.currentPhase==='main2'||s.currentPhase==='end'",'the combat played out');
 s=await raw();
 assert.ok(s.aiLife===life-3||s.logHistory.some(l=>/Dragon's Rage Channeler/.test(l)&&/block/i.test(l)),'the attack was dealt with');
 noFallback(s);
 console.log(`PASS: Dragon's Rage Channeler — "End Step" declares it as an attacker, stops in ${stoppedIn}, and the combat plays out (AI ${life} → ${s.aiLife}).`);
}finally{cdp.close();}
