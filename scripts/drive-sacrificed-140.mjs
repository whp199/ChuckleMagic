// scripts/drive-sacrificed-140.mjs — what a sacrifice took (EDHREC cluster
// 140) through the REAL table, four seats. (1) Fling: the damage target is
// chosen as it is cast, the Hill Giant is sacrificed, and the AI takes its
// power under Glorious Anthem (4). (2) Momentous Fall: the Bears (3/3 under
// the Anthem) draw three and gain three. (3) Nasty End: a legendary creature
// draws three. (4) Birthing Pod: the Elves (mana value 1) find only the
// Bears (2). (5) Neoform: the Elves find the Bears, which enter with a
// +1/+1 counter. (6) Disciple of Freyalise: the gate asks as it resolves;
// the Hill Giant goes, four cards and four life under the Anthem.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/sacrificed-140.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-sacrificed-140')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const prompt=()=>cdp.evaluate('return window.__chuckle.do.prompt();');
// Answer the cast's own questions (a damage target, a sacrifice), then pass
// priority until the stack is empty; `answers` maps a prompt kind to a call.
const settle=(answers={},label='the stack',timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),A=${JSON.stringify(answers)};
 if(p&&A[p.kind]){eval(A[p.kind]);return false;}
 if(s.isSearchingLibrary)return 'search';
 if(!s.stack.length&&!p&&!s.pendingZoneTarget)return true;
 if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,timeout,label);
// Answer until the library search opens (a payment or cost prompt can close
// and the next open a moment later, so an empty stack is no signal here).
const untilSearch=(answers,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt(),A=${JSON.stringify(answers)};
 if(s.isSearchingLibrary)return true;
 if(p&&A[p.kind]){eval(A[p.kind]);return false;}
 if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,label);
const confirmSearch=async name=>{
 const finds=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');
 await cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);await sleep(100);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent));if(!b||b.disabled)throw Error('no confirm');b.click();`);
 await cdp.until('return !window.__chuckle.state.isSearchingLibrary;',5000,'search done');
 return finds;
};
const field=(s,seat='player')=>s[seat+'Battlefield']||[];
const named=(s,name,seat='player')=>field(s,seat).filter(c=>c.name===name);
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const many=(name,n)=>Array(n).fill(name);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Fling.
 await load({hand:['Fling'],battlefield:[...many('Mountain',2),'Hill Giant','Glorious Anthem']});
 let s=await raw();const aiLife=s.aiLife;
 await cdp.evaluate("window.__chuckle.do.cast('Fling');");
 await settle({zoneTarget:"window.__chuckle.do.zoneTarget('AI')",castCost:"window.__chuckle.do.payCost('Hill Giant')"},'Fling');
 s=await raw();
 assert.equal(s.aiLife,aiLife-4,'four damage: the Giant\'s power under the Anthem');
 assert.ok(s.playerGraveyard.some(c=>c.name==='Hill Giant'),'the Giant was sacrificed');
 noFallback(s);
 console.log('PASS: Fling — the target chosen as it is cast; the Hill Giant\'s 4 power (Anthem included) to the AI.');

 // 2. Momentous Fall.
 await load({hand:['Momentous Fall'],battlefield:[...many('Forest',4),'Grizzly Bears','Glorious Anthem'],library:many('Island',6)});
 s=await raw();const life0=s.playerLife,hand0=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.cast('Momentous Fall');");
 await settle({castCost:"window.__chuckle.do.payCost('Grizzly Bears')"},'Momentous Fall');
 s=await raw();
 assert.equal(s.playerHand.length,hand0-1+3,'three cards');
 assert.equal(s.playerLife,life0+3,'three life');
 noFallback(s);
 console.log('PASS: Momentous Fall — the 3/3 Bears: three cards, three life.');

 // 3. Nasty End.
 await load({hand:['Nasty End'],battlefield:[...many('Swamp',2),'Isamaru, Hound of Konda','Grizzly Bears'],library:many('Island',6)});
 s=await raw();const hand1=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.cast('Nasty End');");
 await settle({castCost:"window.__chuckle.do.payCost('Isamaru, Hound of Konda')"},'Nasty End');
 s=await raw();
 assert.equal(s.playerHand.length,hand1-1+3,'three cards for a legend');
 noFallback(s);
 console.log('PASS: Nasty End — a legendary creature sacrificed: three cards.');

 // 4. Birthing Pod.
 await load({battlefield:['Birthing Pod',...many('Forest',3),'Llanowar Elves'],library:['Hill Giant','Grizzly Bears','Craterhoof Behemoth']});
 await cdp.evaluate("window.__chuckle.do.activate('Birthing Pod');");
 await untilSearch({abilityCost:"window.__chuckle.do.payCost('Llanowar Elves')",manaPayment:"window.__chuckle.do.payX(0)"},'the Pod search');
 assert.deepEqual(await confirmSearch('Grizzly Bears'),['Grizzly Bears'],'only mana value 2');
 await settle({},'Pod done');
 s=await raw();
 assert.equal(named(s,'Grizzly Bears').length,1,'the Bears enter');
 noFallback(s);
 console.log('PASS: Birthing Pod — the Elves (1) find only the Bears (2).');

 // 5. Neoform.
 await load({hand:['Neoform'],battlefield:['Forest','Island','Llanowar Elves'],library:['Hill Giant','Grizzly Bears']});
 await cdp.evaluate("window.__chuckle.do.cast('Neoform');");
 await untilSearch({castCost:"window.__chuckle.do.payCost('Llanowar Elves')",manaPayment:"window.__chuckle.do.payX(0)"},'Neoform search');
 await confirmSearch('Grizzly Bears');
 await settle({},'Neoform done');
 s=await raw();
 assert.equal(named(s,'Grizzly Bears')[0]?.counters?.['+1/+1'],1,'with a +1/+1 counter');
 noFallback(s);
 console.log('PASS: Neoform — the Elves find the Bears, which enter with a +1/+1 counter.');

 // 6. Disciple of Freyalise.
 await load({hand:['Disciple of Freyalise // Garden of Freyalise'],battlefield:[...many('Forest',6),'Hill Giant','Glorious Anthem'],library:many('Island',6)});
 s=await raw();const life1=s.playerLife,hand2=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.cast('Disciple of Freyalise // Garden of Freyalise');");
 await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='resolutionChoice')return true;if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;",20000,'the gate');
 const gate=await prompt();
 assert.equal(gate.resumeKey,'sacrificeGate');
 assert.equal(gate.min,0,'a may');
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(gate.cards.find(c=>c.name==='Hill Giant').instanceId)}]);`);
 await settle({},'Disciple done');
 s=await raw();
 assert.equal(s.playerHand.length,hand2-1+4,'four cards (the Giant was 4/4)');
 assert.equal(s.playerLife,life1+4,'four life');
 noFallback(s);
 console.log('PASS: Disciple of Freyalise — asked as it resolves; the Hill Giant: four cards and four life.');
}finally{cdp.close();}
