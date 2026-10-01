// scripts/drive-modal-135.mjs — modal spells and triggers, second pass (EDHREC
// cluster 135), through the REAL table. (1) Kogla and Yidaro: its fight mode
// is chosen as the trigger is put on the stack, the target clicked, both
// creatures deal damage. (2) Aether Channeler: the bounce refuses Channeler
// itself and returns an opponent's Sol Ring. (3) Silverback Elder: a creature
// spell's trigger takes the look mode and a land enters tapped from the dig.
// (4) Gala Greeters: the second trigger offers only the unused modes. (5)
// Jeska's Will with a commander: both modes, {R} per card in the target's
// hand and three cards to play. (6) Insatiable Avarice, both modes: the search
// puts the card on top, then three are drawn and 3 life lost. (7) Thirsting
// Roots' search. (8) Prismari Command: 2 damage to a face and a Treasure for
// the caster. (9) Restoration Magic's Curaga tier charges {3}{W}.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/modal-135.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-modal-135')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
const many=(name,n)=>Array(n).fill(name);
const names=cards=>(cards||[]).map(c=>c.name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const castWithModes=async (name,modes,targets=[])=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='castModalChoice';",5000,'the mode chooser');
 await cdp.evaluate(`window.__chuckle.do.chooseModes(${modes.join(',')});`);
 for(const t of targets){
  await cdp.until("const k=window.__chuckle.do.prompt()?.kind;return k==='zoneTarget'||k==='targeting'||k==='manaPayment';",6000,'a target prompt for '+t.name);
  const k=(await prompt()).kind;
  if(k==='zoneTarget')await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(t.name)}${t.side?`,${JSON.stringify(t.side)}`:''});`);
  else if(k==='targeting')await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(t.name)},${JSON.stringify(t.side||'ai')});`);
  await sleep(150);
 }
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||window.__chuckle.do.prompt()?.kind==='manaPayment';`,6000,name+' cast');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Kogla and Yidaro: the fight mode, announced; the Bears clicked at resolution.
 await load({battlefield:[...many('Mountain',3),...many('Forest',3)],hand:['Kogla and Yidaro']},{ai:{...base.ai,battlefield:['Grizzly Bears']}});
 await cdp.evaluate("window.__chuckle.do.cast('Kogla and Yidaro');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the mode prompt',30000);
 let p=await prompt();
 assert.deepEqual(p.candidates,["It gains trample and haste until end of turn.","It fights target creature you don't control."],'both modes offered');
 await cdp.evaluate(`window.__chuckle.do.zoneTarget("It fights target creature you don't control.");`);
 await progress("window.__chuckle.do.prompt()?.kind==='targeting'||!s.stack.length",'the fight target',30000);
 if((await prompt())?.kind==='targeting')await cdp.evaluate("window.__chuckle.do.target('Grizzly Bears','ai');");
 await finish();
 let s=await raw();
 assert.ok(names(s.aiGraveyard).includes('Grizzly Bears'),'the Bears died');
 assert.equal(s.playerBattlefield.find(c=>c.name==='Kogla and Yidaro').damageMarked,2,'Kogla took 2');
 assert.ok(s.logHistory.some(l=>/\[Mode\] PLAYER chooses “It fights/.test(l)),'the mode is logged');
 noFallback(s);
 console.log('PASS: Kogla and Yidaro — the fight mode is chosen as the trigger goes on the stack; the Bears die and Kogla takes 2.');

 // 2. Aether Channeler: the bounce refuses Channeler itself.
 await load({battlefield:many('Island',3),hand:['Aether Channeler']},{ai:{...base.ai,battlefield:['Sol Ring']}});
 await cdp.evaluate("window.__chuckle.do.cast('Aether Channeler');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the mode prompt',30000);
 await cdp.evaluate(`window.__chuckle.do.zoneTarget("Return another target nonland permanent to its owner's hand.");`);
 await progress("window.__chuckle.do.prompt()?.kind==='targeting'",'the bounce target',30000);
 const refused=await cdp.evaluate("try{window.__chuckle.do.target('Aether Channeler','player');}catch(e){return 'threw';}return window.__chuckle.do.prompt()?.kind;");
 assert.ok(refused==='threw'||refused==='targeting','Channeler itself is not accepted: '+refused);
 s=await raw();
 assert.ok(names(s.playerBattlefield).includes('Aether Channeler'),'Channeler stays');
 await cdp.evaluate("window.__chuckle.do.target('Sol Ring','ai');");
 await finish();
 s=await raw();
 assert.ok(names(s.aiHand).includes('Sol Ring'),'Sol Ring returned');
 noFallback(s);
 console.log("PASS: Aether Channeler — the bounce does not take Channeler itself; the opponent's Sol Ring returns to hand.");

 // 3. Silverback Elder: the look mode digs a land.
 await load({battlefield:['Silverback Elder',...many('Forest',2)],hand:['Grizzly Bears'],library:['Opt','Forest','Shivan Dragon','Island','Swamp','Opt']});
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await progress("window.__chuckle.do.prompt()?.kind==='modalChoice'||s.pendingResolutionChoice",'the Silverback mode',30000);
 if((await prompt())?.kind==='modalChoice')await cdp.evaluate('window.__chuckle.do.chooseModes(1);');
 await progress("s.pendingResolutionChoice?.resumeKey==='libraryDig'&&document.getElementById('btn-cost-confirm')",'the dig',30000);
 await cdp.evaluate("const r=window.__chuckle.state.pendingResolutionChoice,c=r.cards.find(c=>c.name==='Forest');document.getElementById('cost-pick-'+c.instanceId).click();");
 await sleep(100);
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
 await finish();
 s=await raw();
 assert.ok(s.playerBattlefield.filter(c=>c.name==='Forest').some(c=>c.tapped),'the dug Forest entered tapped');
 noFallback(s);
 console.log('PASS: Silverback Elder — a creature spell triggers it; the look mode digs a Forest onto the battlefield tapped.');

 // 4. Gala Greeters: the second trigger offers only the unused modes.
 await load({battlefield:['Gala Greeters',...many('Forest',4)],hand:['Grizzly Bears','Llanowar Elves']});
 await cdp.evaluate("window.__chuckle.do.cast('Llanowar Elves');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the first Gala prompt',30000);
 assert.equal((await prompt()).candidates.length,3);
 await cdp.evaluate("window.__chuckle.do.zoneTarget('You gain 2 life.');");
 await finish();
 await cdp.evaluate("window.__chuckle.do.cast('Grizzly Bears');");
 await progress("window.__chuckle.do.prompt()?.kind==='zoneTarget'",'the second Gala prompt',30000);
 p=await prompt();
 assert.deepEqual(p.candidates,['Put a +1/+1 counter on this creature.','Create a tapped Treasure token.'],'only the unused modes');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Create a tapped Treasure token.');");
 await finish();
 s=await raw();
 assert.equal(s.playerLife,42);
 assert.ok(s.playerBattlefield.some(c=>/Treasure/.test(c.name)&&c.tapped));
 noFallback(s);
 console.log('PASS: Gala Greeters — 2 life first, then the second trigger offers only the counter and the Treasure.');

 // 5. Jeska's Will with a commander: both modes.
 await load({battlefield:[...many('Mountain',3),{name:'Krenko, Mob Boss',isCommander:true}],hand:["Jeska's Will"],library:['Opt','Island','Mountain','Island']},
  {ai2:{...base.ai2,hand:many('Island',5)}});
 await castWithModes("Jeska's Will",[0,1],[{name:'AI2',side:'ai2'}]);
 await finish();
 s=await raw();
 assert.equal(s.playerManaPool?.R,5,'{R} per card in AI2\'s hand');
 assert.equal(s.playerExile.filter(c=>c.castPermission).length,3,'three to play this turn');
 noFallback(s);
 console.log("PASS: Jeska's Will — with a commander, both modes: {R}{R}{R}{R}{R} for AI2's five cards and three cards exiled to play.");

 // 6. Insatiable Avarice, both modes: search to the top, draw three, lose 3.
 await load({battlefield:many('Swamp',5),hand:['Insatiable Avarice'],library:['Island','Island','Island','Shivan Dragon','Island','Island']});
 await castWithModes('Insatiable Avarice',[0,1],[{name:'PLAYER',side:'player'}]);
 await progress("window.__chuckle.do.prompt()?.kind==='librarySearch'||document.querySelector('[data-search-card]')",'the search',30000);
 await cdp.evaluate(`document.querySelector('[data-search-card="Shivan Dragon"]').click();`);
 await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(!b||b.disabled)return false;b.click();return true;",5000,'confirm the search');
 await finish();
 s=await raw();
 assert.ok(names(s.playerHand).includes('Shivan Dragon'),'the searched card was drawn');
 assert.equal(s.playerHand.length,3);
 assert.equal(s.playerLife,37);
 noFallback(s);
 console.log('PASS: Insatiable Avarice — both modes: the Dragon searched to the top, three cards drawn (the Dragon among them), 3 life lost.');

 // 7. Thirsting Roots: a basic land to hand.
 await load({battlefield:['Forest'],hand:['Thirsting Roots'],library:['Opt','Opt','Forest','Opt']});
 await castWithModes('Thirsting Roots',[0]);
 await progress("document.querySelector('[data-search-card]')",'the search',30000);
 await cdp.evaluate(`document.querySelector('[data-search-card="Forest"]').click();`);
 await cdp.until("const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(!b||b.disabled)return false;b.click();return true;",5000,'confirm the search');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerHand),['Forest']);
 assert.ok(names(s.playerGraveyard).includes('Thirsting Roots'));
 console.log('PASS: Thirsting Roots — the search mode puts a basic land into hand.');

 // 8. Prismari Command: 2 damage to AI2's face and a Treasure for the caster.
 await load({battlefield:['Island',...many('Mountain',2)],hand:['Prismari Command']});
 await castWithModes('Prismari Command',[0,2],[{name:'AI2',side:'ai2'},{name:'PLAYER',side:'player'}]);
 await finish();
 s=await raw();
 assert.equal(s.ai2Life,38);
 assert.ok(s.playerBattlefield.some(c=>/Treasure/.test(c.name)));
 noFallback(s);
 console.log("PASS: Prismari Command — 2 damage to AI2's face and a Treasure for the caster.");

 // 9. Restoration Magic's Curaga tier.
 await load({battlefield:[...many('Plains',5),'Grizzly Bears'],hand:['Restoration Magic']});
 await castWithModes('Restoration Magic',[2]);
 await finish();
 s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>/Plains/.test(c.name)&&c.tapped).length,5,'{W} plus {3}{W}');
 assert.equal(s.playerLife,46);
 noFallback(s);
 console.log('PASS: Restoration Magic — the Curaga tier adds {3}{W} and gives 6 life.');
}finally{cdp.close();}
