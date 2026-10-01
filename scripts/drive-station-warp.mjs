// scripts/drive-station-warp.mjs — Station and Warp (EDHREC cluster 119)
// through the REAL table. (1) The human activates Evendo, Waking Haven's
// Station from the ability picker, picks the Shivan Dragon to tap in the cost
// picker, and the Planet gets five charge counters — twelve with the seven it
// had — and with them its 12+ mana ability. (2) Exploration Broodship at 3 is
// stationed to 8 and attacks as a 4/4 flying artifact creature. (3) Exalted
// Sunborn is cast for its warp cost from the Warp / Cast normally choice, is
// exiled at the beginning of the end step, and is cast from exile on the
// human's next turn for its mana cost.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/station-warp.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'auto'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-station-warp')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...base.player,...player},...extra})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const pickAbility=async(name,re)=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityPicker'){const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${re}.test(b.textContent));if(!b)throw Error('ability button missing: '+[...document.querySelectorAll('[id^="btn-ability-"]')].map(b=>b.textContent).join(' | '));b.click();return true;}return window.__chuckle.state.stack.length>0||(p&&p.kind!=='abilityPicker');`,10000,'the ability picker');};
const station=async(name,creature)=>{
 await pickAbility(name,/Station|charge counters/);
 await progress("p?.kind==='abilityCost'",'the Station cost picker');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.ok(p.candidates.includes(creature),'the creature is offered: '+JSON.stringify(p.candidates));
 assert.ok(!p.candidates.includes(name),'never the Station itself');
 await cdp.evaluate(`window.__chuckle.do.payCost(${JSON.stringify(creature)});`);
 await progress(`s.stack.some(i=>/${name.split(',')[0]}/.test(i.card.name))||s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)})?.counters?.charge>0`,'Station on the stack');
 await finish();
};
const onField=(s,name)=>s.playerBattlefield.find(c=>c.name===name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Evendo at seven: Station with the Dragon — twelve, and the 12+ mana ability.
 await load({battlefield:[{name:'Evendo, Waking Haven',counters:{charge:7}},{name:'Shivan Dragon',summoningSickness:true},'Grizzly Bears']});
 await station('Evendo, Waking Haven','Shivan Dragon');
 let s=await raw();
 assert.equal(onField(s,'Evendo, Waking Haven').counters.charge,12,'seven plus the Dragon\'s five');
 assert.equal(onField(s,'Shivan Dragon').tapped,true,'the Dragon paid the tap');
 await cdp.evaluate("window.__chuckle.do.activate('Evendo, Waking Haven');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityPicker';",10000,'the picker');
 const buttons=await cdp.evaluate("return [...document.querySelectorAll('[id^=\"btn-ability-\"]')].map(b=>b.textContent);");
 assert.ok(buttons.some(t=>/for each creature you control/.test(t)),'the 12+ mana ability is offered now: '+buttons.join(' | '));
 await cdp.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));");
 noFallback(s);
 console.log('PASS: Evendo — the human stations it with the Dragon (5 charge, 12 in all) and its 12+ ability appears.');

 // 2. Exploration Broodship at 3, stationed to 8: a 4/4 flying artifact creature that attacks.
 await load({battlefield:[{name:'Exploration Broodship',counters:{charge:3}},{name:'Shivan Dragon',summoningSickness:true}]});
 await station('Exploration Broodship','Shivan Dragon');
 s=await raw();
 assert.equal(onField(s,'Exploration Broodship').counters.charge,8);
 await cdp.evaluate("window.__chuckle.do.nextStep();");
 await cdp.until("return ['beginCombat','declareAttackers'].includes(window.__chuckle.state.currentPhase);",10000,'combat');
 await cdp.evaluate("window.__chuckle.do.attack('Exploration Broodship','ai');");
 await cdp.until("return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Exploration Broodship')?.attacking;",10000,'the Broodship attacks');
 s=await raw();
 assert.equal(onField(s,'Exploration Broodship').attacking,true,'it attacks as a creature');
 assert.equal(onField(s,'Exploration Broodship').attackingPlayer,'ai','at the seat named');
 noFallback(s);
 console.log('PASS: Exploration Broodship — stationed to 8, it attacks as a 4/4 flying artifact creature.');

 // 3. Exalted Sunborn for its warp cost, exiled at the end step, cast from exile next turn.
 // Two Plains pay the warp; three more, tapped now, untap for the recast.
 await load({battlefield:['Plains','Plains',{name:'Plains',tapped:true},{name:'Plains',tapped:true},{name:'Plains',tapped:true}],hand:['Exalted Sunborn']});
 await cdp.evaluate("window.__chuckle.do.cast('Exalted Sunborn');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='evokeChoice';",10000,'the Warp / Cast normally choice');
 const p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.equal(p.keyword,'warp');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Warp \\{1\\}\\{W\\}$/.test(b.innerText.trim())).click();");
 await progress("s.playerBattlefield.some(c=>c.name==='Exalted Sunborn')",'the warped Sunborn resolves');
 s=await raw();
 const sun=onField(s,'Exalted Sunborn');
 assert.ok(sun.warpId,'the warp stamp');
 assert.ok(s.logHistory.some(l=>/PLAYER casts "Exalted Sunborn" onto the Stack \[Warp\]/.test(l)),'the cast is logged as a warp');
 assert.ok(s.delayedDepartures.some(r=>r.warpId===sun.warpId&&r.action==='exile'),'the end-step exile is scheduled');
 // To the end step: the warp exile resolves there.
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.playerExile.some(c=>c.name==='Exalted Sunborn'))return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;",30000,'the end-step exile');
 s=await raw();
 const exiled=s.playerExile.find(c=>c.name==='Exalted Sunborn');
 assert.equal(exiled.castPermission.by,'player');
 assert.ok(Number.isFinite(exiled.castPermission.notBeforeTurn),'a later-turn permission');
 // The practice seats play their turns; back on the human's turn it is castable from exile.
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.activePlayer==='player'&&s.currentPhase==='main1'&&s.turnNumber>5)return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length)window.__chuckle.do.pass();else if(s.activePlayer==='player')window.__chuckle.do.nextStep();else window.__chuckle.do.pass();}return false;",120000,'the human\'s next turn');
 s=await raw();
 assert.ok(s.playerExile.some(c=>c.name==='Exalted Sunborn'),'still in exile on the next turn');
 await cdp.evaluate("window.__chuckle.do.cast('Exalted Sunborn');");
 await progress("s.playerBattlefield.some(c=>c.name==='Exalted Sunborn')",'the Sunborn cast from exile resolves',30000);
 s=await raw();
 assert.ok(!onField(s,'Exalted Sunborn').warpId,'cast from exile, it is not warped');
 assert.equal(s.playerBattlefield.filter(c=>c.name==='Plains'&&c.tapped).length,5,'its full mana cost was paid');
 assert.ok(!s.playerExile.some(c=>c.name==='Exalted Sunborn'));
 noFallback(s);
 console.log('PASS: Exalted Sunborn — warped for {1}{W} from the choice, exiled at the end step, and cast from exile for {3}{W}{W} on the human\'s next turn.');
}finally{cdp.close();}
