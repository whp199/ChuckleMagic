// scripts/drive-split-halves.mjs — the half choice (EDHREC cluster 114) through
// the REAL table. The human casts Wear // Tear: the table asks which half;
// Tear is chosen, costs {W}, targets an enchantment and destroys it, and the
// whole card reaches the graveyard. Cancel on the same question casts nothing.
// Assault // Battery as Battery makes the Elephant for {3}{G}. Then an engine
// seat casts Wear // Tear as Tear by naming the half on its action.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/split-halves.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-split-halves')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const progress=(condition,label,timeout=25000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingZoneTarget','resolved stack');
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const tapped=(s,side='player')=>(s[side+'Battlefield']||[]).filter(c=>c.tapped).length;
const noFallback=s=>assert.ok(!s.logHistory.some(l=>/\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length,'no fallback, no refusal');
const halfButtons=()=>cdp.evaluate("return [...document.querySelectorAll('[id^=\"btn-split-face-\"]')].map(b=>[b.id,b.textContent.trim().slice(0,60)]);");
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Wear // Tear: the question, then Tear at an enchantment for {W}.
 const scene=()=>load({battlefield:['Plains','Plains','Mountain','Mountain'],hand:['Wear // Tear']},{ai:{battlefield:['Ghostly Prison','Sol Ring'],library:base.ai.library}});
 await scene();
 await cdp.evaluate("window.__chuckle.do.cast('Wear // Tear');");
 await cdp.until("return !!document.querySelector('#btn-split-face-1');",5000,'the half question');
 let buttons=await halfButtons();
 assert.deepEqual(buttons.map(b=>b[0]).sort(),['btn-split-face-0','btn-split-face-1','btn-split-face-cancel'],'both halves and Cancel are offered');
 assert.match(buttons.find(b=>b[0]==='btn-split-face-1')[1],/^Tear/,'the second button is Tear');
 // Cancel first: nothing is cast.
 await cdp.evaluate("document.querySelector('#btn-split-face-cancel').click();");
 await cdp.until("return !document.querySelector('#btn-split-face-1');",5000,'the question closed');
 let s=await raw();
 assert.equal(s.stack.length,0);assert.deepEqual(names(s.playerHand),['Wear // Tear'],'Cancel keeps the card in hand');
 // Now Tear.
 await cdp.evaluate("window.__chuckle.do.cast('Wear // Tear');");
 await cdp.until("return !!document.querySelector('#btn-split-face-1');",5000,'the half question again');
 await cdp.evaluate("document.querySelector('#btn-split-face-1').click();");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting'&&window.__chuckle.do.prompt()?.card==='Tear';",5000,'Tear asks for its target');
 // The artifact is not a target for Tear; the enchantment is.
 await cdp.evaluate("window.__chuckle.do.target('Sol Ring','ai');");
 await cdp.evaluate('await new Promise(r=>setTimeout(r,300));');
 s=await raw();
 assert.equal(s.stack.length,0,'the artifact is refused as a target for Tear');
 await cdp.evaluate("window.__chuckle.do.target('Ghostly Prison','ai');");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Tear');",5000,'Tear on the stack');
 s=await raw();
 assert.equal(s.stack[0].card.manaCost,'{W}');
 assert.equal(tapped(s),1,'one land paid for Tear');
 assert.ok(s.logHistory.some(l=>/PLAYER casts "Tear"/.test(l)),'the cast names the half');
 await finish();
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),['Sol Ring'],'the enchantment died');
 assert.deepEqual(names(s.aiGraveyard),['Ghostly Prison']);
 const filed=s.playerGraveyard.find(c=>c.name==='Wear // Tear');
 assert.ok(filed&&filed.layout==='split'&&filed.cardFaces?.length===2,'the whole card is filed');
 noFallback(s);
 console.log('PASS: Wear // Tear — the table asks which half; Cancel casts nothing; Tear costs {W}, aims at the enchantment and the whole card is filed.');

 // 2. Assault // Battery as Battery: the Elephant for {3}{G}.
 await load({battlefield:[...many('Forest',4),'Mountain'],hand:['Assault // Battery']});
 await cdp.evaluate("window.__chuckle.do.cast('Assault // Battery');");
 await cdp.until("return !!document.querySelector('#btn-split-face-1');",5000,'the half question');
 await cdp.evaluate("document.querySelector('#btn-split-face-1').click();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Battery');",5000,'Battery on the stack');
 s=await raw();
 assert.equal(tapped(s),4,'four lands paid for Battery');
 await finish();
 s=await raw();
 assert.ok(s.playerBattlefield.some(c=>c.isToken&&/Elephant/.test(c.name)),'the Elephant is here');
 assert.deepEqual(names(s.playerGraveyard),['Assault // Battery']);
 noFallback(s);
 console.log('PASS: Assault // Battery — Battery chosen, four mana paid, the Elephant made, the whole card filed.');

 // 3. An engine seat names the half on its action: Tear at the human's enchantment.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Ghostly Prison','Sol Ring']},{activePlayer:'ai',priority:'ai',ai:{battlefield:['Plains'],hand:['Wear // Tear'],mana:{W:1,R:1,C:1},library:base.ai.library}});
 s=await raw();
 const wt=s.aiHand.find(c=>c.name==='Wear // Tear'),study=s.playerBattlefield.find(c=>c.name==='Ghostly Prison');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(wt.instanceId)},castFace:1,targetCardId:${JSON.stringify(study.instanceId)}}]);`);
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Tear'&&i.controller==='ai');",5000,"the AI's Tear on the stack");
 await finish();
 s=await raw();
 assert.deepEqual(names(s.playerBattlefield),['Sol Ring'],"the human's enchantment died");
 assert.ok(s.aiGraveyard.some(c=>c.name==='Wear // Tear'&&c.cardFaces?.length===2),"the AI's whole card is filed");
 noFallback(s);
 console.log("PASS: an engine seat's Wear // Tear — the half named on the action, cast as Tear.");
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
