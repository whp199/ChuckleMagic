// scripts/drive-banding.mjs — banding (EDHREC cluster 121, a user's request)
// through the REAL table. (1) The human marks Benalish Hero and Shivan Dragon,
// presses Band, and confirms: the two attack as a band. (2) A band blocked by
// an engine seat's Serra Angel: the damage modal asks the human to divide the
// Angel's 4 damage, which goes all on the Dragon — the Hero lives, the Angel
// dies to both. (3) The human's Shield Bearer and Grizzly Bears block an
// engine seat's Craw Wurm: the human divides the Wurm's 6 damage, 5 on the
// Bearer and 1 on the Bears, and the Bears live. (1b, 0.51.0)
// The band formed with Band survives "Attack with all", which used to drop
// it: the Hero and the Dragon attack as a band, the Bears beside them.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/banding.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-banding')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra)=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const onField=(s,side,name)=>s[side+'Battlefield'].find(c=>c.name===name);
// Walk combat: pass priority until the damage modal opens or damage is done.
const toDamage=(until)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${until})return true;if(s.priorityPlayer==='player'&&!p&&!document.getElementById('btn-damage-confirm'))window.__chuckle.do.pass();return false;`,30000,'combat damage');
const divide=async(pairs)=>{
 for(const [source,target,amount] of pairs)await cdp.evaluate(`{const el=document.querySelector('input[data-damage-source="${source}"][data-damage-target="${target}"]');
  const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'${amount}');el.dispatchEvent(new Event('input',{bubbles:true}));}`);
 await cdp.until("return !document.getElementById('btn-damage-confirm')?.disabled;",5000,'a valid division');
 await cdp.evaluate("document.getElementById('btn-damage-confirm').click();");
};
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 let s;
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Mark, Band, confirm.
 await load({player:{...base.player,battlefield:['Benalish Hero','Shivan Dragon','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.mark('Benalish Hero','ai');window.__chuckle.do.mark('Shivan Dragon','ai');");
 await cdp.until("return !!document.getElementById('btn-band-attackers');",8000,'the Band button');
 assert.match(await cdp.evaluate("return document.getElementById('btn-band-attackers').innerText;"),/Band \(2\)/);
 await cdp.evaluate("document.getElementById('btn-band-attackers').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.proposedBandId).length===2;",8000,'the proposed band');
 await cdp.evaluate("document.getElementById('btn-confirm-attackers').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.attacking).length===2;",8000,'the declaration');
 s=await raw();
 const hero=onField(s,'player','Benalish Hero'),dragon=onField(s,'player','Shivan Dragon');
 assert.ok(hero.bandId&&hero.bandId===dragon.bandId,'one band');
 assert.ok(!onField(s,'player','Grizzly Bears').attacking,'the Bears stayed home');
 assert.ok(s.logHistory.some(l=>/\[Banding\] "Benalish Hero", "Shivan Dragon" attack as a band\./.test(l)));
 noFallback(s);
 console.log('PASS: the human marks Benalish Hero and Shivan Dragon, presses Band, and they attack as a band.');

 // 1b. Band, then "Attack with all".
 await load({player:{...base.player,battlefield:['Benalish Hero','Shivan Dragon','Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.mark('Benalish Hero','ai');window.__chuckle.do.mark('Shivan Dragon','ai');");
 await cdp.until("return !!document.getElementById('btn-band-attackers');",8000,'the Band button (1b)');
 await cdp.evaluate("document.getElementById('btn-band-attackers').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.proposedBandId).length===2;",8000,'the proposed band (1b)');
 assert.equal(await cdp.evaluate("return document.getElementById('btn-attack-all')?.innerText;"),'Attack with all (3)');
 await cdp.evaluate("document.getElementById('btn-attack-all').click();");
 // At a pod the unmarked Bears need a defender: the one bulk question.
 await cdp.until("return !!document.getElementById('btn-attack-target-ai')||window.__chuckle.state.playerBattlefield.filter(c=>c.attacking).length===3;",8000,'the bulk target or the declaration');
 if(await cdp.evaluate("return !!document.getElementById('btn-attack-target-ai');"))await cdp.evaluate("document.getElementById('btn-attack-target-ai').click();");
 await cdp.until("return window.__chuckle.state.playerBattlefield.filter(c=>c.attacking).length===3;",8000,'all three attack');
 s=await raw();
 const hero1b=onField(s,'player','Benalish Hero'),dragon1b=onField(s,'player','Shivan Dragon');
 assert.ok(hero1b.bandId&&hero1b.bandId===dragon1b.bandId,'"Attack with all" keeps the band');
 assert.ok(!onField(s,'player','Grizzly Bears').bandId,'the Bears attack outside it');
 assert.ok(s.logHistory.some(l=>/\[Banding\] "Benalish Hero", "Shivan Dragon" attack as a band\./.test(l)));
 noFallback(s);
 console.log('PASS: Band, then "Attack with all" — the Hero and the Dragon still attack as a band, the Bears beside them.');

 // 2. The band blocked by Serra Angel: the human divides the Angel's damage.
 await load({phase:'declareBlockers',blocksDeclared:true,blocksDeclaredBy:{ai:true,ai2:true,ai3:true,player:true},
  player:{...base.player,battlefield:[{name:'Benalish Hero',attacking:'ai',bandId:'band_x',tapped:true},{name:'Shivan Dragon',attacking:'ai',bandId:'band_x',tapped:true,blockedBy:['Serra Angel']}]},
  ai:{...base.ai,battlefield:['Serra Angel']}});
 await toDamage("!!document.getElementById('btn-damage-confirm')||s.combatDamageComplete");
 s=await raw();
 const angel=onField(s,'ai','Serra Angel'),h2=onField(s,'player','Benalish Hero'),d2=onField(s,'player','Shivan Dragon');
 assert.ok(h2.blockedBy.includes(angel.instanceId),'the band is blocked as a group');
 assert.match(await cdp.evaluate("return document.body.innerText;"),/Banding: you divide this blocking creature’s damage among your band\./);
 await divide([[angel.instanceId,h2.instanceId,0],[angel.instanceId,d2.instanceId,4]]);
 await toDamage('s.combatDamageComplete');
 s=await raw();
 assert.ok(!onField(s,'ai','Serra Angel'),'the Angel dies to the band');
 assert.ok(onField(s,'player','Benalish Hero'),'the Hero lives');
 assert.equal(onField(s,'player','Shivan Dragon').damageMarked,4);
 noFallback(s);
 console.log("PASS: a band blocked by Serra Angel — the human divides the Angel's 4 damage onto the Dragon; the Hero lives, the Angel dies.");

 // 3. Blocking with banding: the human divides the Craw Wurm's damage.
 await load({activePlayer:'ai',priority:'player',phase:'declareBlockers',blocksDeclared:true,blocksDeclaredBy:{ai:true,ai2:true,ai3:true,player:true},
  ai:{...base.ai,battlefield:[{name:'Craw Wurm',attacking:'player',tapped:true,blockedBy:['Shield Bearer','Grizzly Bears']}]},
  player:{...base.player,battlefield:['Shield Bearer','Grizzly Bears']}});
 await toDamage("!!document.getElementById('btn-damage-confirm')||s.combatDamageComplete");
 s=await raw();
 const wurm=onField(s,'ai','Craw Wurm'),bearer=onField(s,'player','Shield Bearer'),bears=onField(s,'player','Grizzly Bears');
 assert.match(await cdp.evaluate("return document.body.innerText;"),/Banding: you divide this attacking creature’s damage among your blockers\./);
 await divide([[wurm.instanceId,bearer.instanceId,5],[wurm.instanceId,bears.instanceId,1]]);
 await toDamage('s.combatDamageComplete');
 s=await raw();
 assert.ok(onField(s,'player','Grizzly Bears'),'the Bears live');
 assert.ok(!onField(s,'player','Shield Bearer'),'the Bearer took the damage');
 assert.equal(s.playerLife,40);
 noFallback(s);
 console.log("PASS: the human's Shield Bearer and Bears block Craw Wurm — the human divides its 6 damage and the Bears live.");
}finally{cdp.close();}
