// scripts/drive-events-141.mjs — event amounts (EDHREC cluster 141) through
// the REAL table, four seats. (1) Cold-Eyed Selkie with two +1/+1 counters
// hits the AI: the may is asked, and yes draws the three it dealt. (2)
// Questing Beast hits the AI: its trigger takes only a planeswalker the AI
// controls (AI2's Jace is refused) and the AI's Jace dies. (3) The human
// bolts their own Shivan Dragon under Wrathful Red Dragon: the choice offers
// no Dragon, and the Shivan deals three to the AI. (4) Balefire Dragon hits
// the AI: its trigger waits on the stack, then kills every creature the AI
// controls and none of AI2's.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/events-141.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-events-141')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...(extra.player||{})}})});`);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const combat={phase:'declareBlockers',blocksDeclared:true,blocksDeclaredBy:{ai:true,ai2:true,ai3:true,player:true}};
// Pass priority until `until` holds (a prompt or an outcome).
const walk=(until,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${until})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,30000,label);
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Cold-Eyed Selkie.
 await load({...combat,player:{battlefield:[{name:'Cold-Eyed Selkie',attacking:'ai',tapped:true,counters:{'+1/+1':2}}]}});
 let s=await raw();const hand0=s.playerHand.length;
 await walk("p?.kind==='mayGate'",'the Selkie may');
 assert.equal((await prompt()).source,'Cold-Eyed Selkie');
 await cdp.evaluate('window.__chuckle.do.chooseModes(0);');
 await walk("!s.stack.length&&s.playerHand.length>"+hand0,'the draw');
 s=await raw();
 assert.equal(s.playerHand.length,hand0+3,'three cards: the damage it dealt');
 assert.equal(s.aiLife,37);
 noFallback(s);
 console.log('PASS: Cold-Eyed Selkie — the may is asked with the damage it dealt; yes draws three.');

 // 2. Questing Beast.
 await load({...combat,player:{battlefield:[{name:'Questing Beast',attacking:'ai',tapped:true}]},
  ai:{...base.ai,battlefield:[{name:'Jace Beleren',counters:{loyalty:3}}]},ai2:{...base.ai2,battlefield:[{name:'Jace Beleren',counters:{loyalty:3}}]}});
 await walk("p?.kind==='targeting'",'the Beast\'s target');
 let refused=false;
 try{await cdp.evaluate("window.__chuckle.do.target('Jace Beleren','ai2');");}catch{refused=true;}
 s=await raw();
 assert.ok(refused||field(s,'ai2').some(c=>c.name==='Jace Beleren'),"AI2's Jace is not a legal target");
 if((await prompt())?.kind==='targeting')await cdp.evaluate("window.__chuckle.do.target('Jace Beleren','ai');");
 await walk('!s.stack.length&&s.combatDamageComplete','the Beast resolves');
 s=await raw();
 assert.ok(!field(s,'ai').some(c=>c.name==='Jace Beleren'),"the AI's Jace took four and died");
 assert.ok(field(s,'ai2').some(c=>c.name==='Jace Beleren'),"AI2's Jace is untouched");
 noFallback(s);
 console.log("PASS: Questing Beast — only a planeswalker the damaged player controls; the AI's Jace dies, AI2's stays.");

 // 3. Wrathful Red Dragon.
 await load({player:{hand:['Lightning Bolt'],battlefield:['Mountain','Wrathful Red Dragon','Shivan Dragon']},ai:{...base.ai,battlefield:['Hill Giant','Shivan Dragon']}});
 s=await raw();const aiLife=s.aiLife;
 await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting'||window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the Bolt target');
 const bp=await prompt();
 if(bp.kind==='zoneTarget')await cdp.evaluate("window.__chuckle.do.zoneTarget('Shivan Dragon','player');");else await cdp.evaluate("window.__chuckle.do.target('Shivan Dragon','player');");
 await walk("p?.kind==='chooseOne'",'the Dragon\'s choice');
 const choice=await prompt();
 assert.equal(choice.source,'Wrathful Red Dragon');
 assert.ok(!choice.labels.some(l=>/Shivan|Wrathful/.test(l)),'no Dragon is offered: '+choice.labels.join(' | '));
 assert.ok(choice.labels.some(l=>/Hill Giant/.test(l)),'a non-Dragon creature is');
 const face=choice.labels.findIndex(l=>/^Deal 3 to /.test(l)&&!/"/.test(l)&&!/yourself/.test(l));
 await cdp.evaluate(`window.__chuckle.do.choose(${face});`);
 await walk('!s.stack.length','the Dragon resolves');
 s=await raw();
 assert.equal([s.aiLife,s.ai2Life,s.ai3Life].reduce((a,b)=>a+b,0),3*40-3-(40-aiLife),'three damage to one opponent');
 noFallback(s);
 console.log('PASS: Wrathful Red Dragon — the bolted Shivan deals three to an opponent; no Dragon was offered.');

 // 4. Balefire Dragon.
 await load({...combat,player:{battlefield:[{name:'Balefire Dragon',attacking:'ai',tapped:true}]},
  ai:{...base.ai,battlefield:['Hill Giant','Craterhoof Behemoth']},ai2:{...base.ai2,battlefield:['Grizzly Bears']}});
 await walk("s.stack.some(i=>/Balefire/.test(i.card?.name||''))||s.combatDamageComplete",'the Balefire trigger');
 s=await raw();
 assert.ok(s.stack.some(i=>/Balefire/.test(i.card?.name||'')),'the trigger waits on the stack');
 await walk('!s.stack.length','Balefire resolves');
 s=await raw();
 assert.equal(field(s,'ai').length,0,"every creature the AI controls took six");
 assert.equal(field(s,'ai2').length,1,"AI2's Bears are untouched");
 noFallback(s);
 console.log("PASS: Balefire Dragon — from the stack, six to each creature the AI controls; AI2's Bears stay.");
}finally{cdp.close();}
