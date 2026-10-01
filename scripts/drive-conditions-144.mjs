// scripts/drive-conditions-144.mjs — intervening conditions (EDHREC cluster
// 144) through the REAL table, four seats. (1) The human's Queen Marchesa
// makes an Assassin at the human's upkeep while the AI is the monarch. (2) The
// human's Kederekt Parasite, with a red Hill Giant out, pings the AI when the
// AI draws for its turn. (3) The human's Felidar Sovereign wins at the human's
// upkeep with 40 life.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/conditions-144.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-conditions-144')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})},ai:{...base.ai,...(extra.ai||{})}})});`);
// Walk the table: answer a may with "yes", aim at the AI's Grizzly Bears, keep
// a scry on top, and pass whenever the human holds priority with no question.
const walk=(until,label,ms=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),d=window.__chuckle.do;
 if(${until})return true;
 if(p?.kind==='mayGate'){d.chooseModes(0);return false;}
 if(p?.kind==='resolutionChoice'){d.resolutionChoice([]);return false;}
 if(p?.kind==='zoneTarget'){d.zoneTarget('Grizzly Bears','ai');return false;}
 if(p?.kind==='targeting'){d.target('Grizzly Bears','ai');return false;}
 if(p?.kind==='chooseOne'){const i=(p.labels||[]).findIndex(l=>/Grizzly Bears/.test(l));d.choose(i<0?0:i);return false;}
 if(s.priorityPlayer==='player'&&!p)d.pass();return false;`,ms,label);
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Queen Marchesa while the AI is the monarch.
 await load({phase:'end',activePlayer:'ai3',priority:'ai3',monarch:'ai',player:{battlefield:['Queen Marchesa','Plains']}});
 await walk("s.activePlayer==='player'&&s.currentPhase!=='upkeep'&&!s.stack.length",'the human\'s upkeep');
 let s=await raw();
 assert.ok(field(s).some(c=>c.isToken&&/Assassin/.test(c.name)),'an Assassin token');
 noFallback(s);
 console.log('PASS: Queen Marchesa — the AI is the monarch, and the human\'s upkeep makes an Assassin.');

 // 2. Kederekt Parasite on the AI's draw.
 await load({phase:'upkeep',activePlayer:'ai',priority:'ai',player:{battlefield:['Kederekt Parasite','Hill Giant','Mountain']},ai:{battlefield:['Island']}});
 await walk("window.__chuckle.state.aiLife<40&&!s.stack.length",'the ping',60000);
 s=await raw();
 assert.equal(s.aiLife,39,'the AI took 1 when it drew');
 noFallback(s);
 console.log('PASS: Kederekt Parasite — the AI draws for its turn and takes 1, a red Hill Giant on the human\'s side.');

 // 3. Felidar Sovereign at the human's upkeep.
 await load({phase:'end',activePlayer:'ai3',priority:'ai3',player:{life:40,battlefield:['Felidar Sovereign','Plains']}});
 await walk('!!s.gameOver','the win',60000);
 s=await raw();
 assert.equal(s.gameOver?.winner,'player','the human wins');
 assert.match(s.gameOver.detail||'',/Felidar Sovereign/);
 console.log('PASS: Felidar Sovereign — the human wins at its upkeep with 40 life.');
}finally{cdp.close();}
