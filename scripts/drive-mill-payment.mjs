import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-mill-payment.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const empty={library:Array(15).fill('Forest')},scenario={...base,phase:'draw',player:{battlefield:['Ripples of Undeath','Forest'],graveyard:['Ox of Agonas'],library:['Six','Mountain','Grizzly Bears','Forest']},ai:empty,ai2:empty,ai3:empty};
const cdp=await connect(),read=()=>cdp.evaluate('return window.__chuckle.state;');
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const restore=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Ripples payment and choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(scenario)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');await cdp.evaluate('window.__chuckle.do.nextStep();');
 await progress("s.pendingResolutionChoice?.payload?.stage==='payment'",'Ripples payment');let s=await read();assert.equal(s.playerLibrary.length,1);assert.equal(s.playerLife,40);await restore();
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Pay {1} and 3 life');if(!b)throw Error('No payment button');b.click();");await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)'));if(!b||b.disabled)throw Error('Cannot confirm payment');b.click();");
 await progress("s.pendingResolutionChoice?.kind==='cards'",'paid card choice');s=await read();assert.equal(s.playerLife,37);assert.equal(s.playerBattlefield.find(c=>c.name==='Forest').tapped,true);await restore();
 await cdp.until("return !!document.querySelector('[role=dialog] [role=button][aria-label=Six]');",10000,'restored picker');await cdp.evaluate("document.querySelector('[role=dialog] [role=button][aria-label=Six]').click();");await cdp.until("return document.querySelector('[role=dialog] [aria-label=Six]').getAttribute('aria-pressed')==='true';",5000,'Six selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await progress('!s.pendingResolutionChoice&&!s.stack.length','Ripples finishes');s=await read();assert.equal(s.playerLibrary.length,1);assert.equal(s.playerLife,37);assert.equal(s.playerHand[0].name,'Six');assert.equal(s.playerGraveyard.length,3);
 console.log('PASS: Ripples triggers on first main, mills before payment, restores both choices, pays real mana and three life once, then recovers the chosen card.');
}catch(e){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do?.prompt(),tail:window.__chuckle?.state?.logHistory?.slice(-12)};'));throw e;}finally{cdp.close();}
