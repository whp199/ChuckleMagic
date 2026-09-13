import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/poison.json'),fixture=await read('../src/engine/__tests__/fixtures/edhrec-poison.json'),transform=await read('../src/engine/__tests__/fixtures/edhrec-transform.json');
const name=transform.cards[1].name,back='Etali, Primal Sickness';
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...fixture.cards,transform.cards[1]])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const advance=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async condition=>{
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('Poison and proliferate');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'autosaved poison state');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until(`const s=window.__chuckle?.state;return s&&(${condition});`,10000,'poison state resumed');
};
const attack=async()=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'Phyrexian payment');
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Pay & Activate'&&!b.disabled);",5000,'mana payment ready');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Pay & Activate'&&!b.disabled).click();");await cdp.until("return window.__chuckle.state.stack.length>0;",5000,'transformation paid');await finish();
 await advance("s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'",'attack step');await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(back)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await advance("s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='combatPoison')&&s.priorityPlayer==='player'",'poison trigger response');
};
const proliferate=async()=>{await cdp.evaluate("window.__chuckle.do.activate(\"Karn's Bastion\");");await cdp.until("return window.__chuckle.state.stack.length>0;",5000,'Bastion paid');await progress("p?.resumeKey==='proliferate'",'proliferate choices');};
const pick=async ids=>{for(const id of ids)await cdp.evaluate(`document.getElementById(${JSON.stringify('cost-pick-'+id)}).click();`);await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await cdp.until("return !window.__chuckle.state.pendingResolutionChoice;",5000,'proliferate confirmed');};
const proPlayer={battlefield:["Karn's Bastion",'Forest','Forest','Forest','Forest',{name:'Grizzly Bears',counters:{'+1/+1':1}}],library:Array(8).fill('Forest')};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await attack();let s=await raw();assert.equal(s.ai3Life,34);assert.equal(s.playerCounters?.ai3?.poison,undefined);await save("s.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='combatPoison')");await finish();s=await raw();assert.equal(s.playerCounters.ai3.poison,6);assert.equal(s.ai3Life,34);assert.match(await cdp.evaluate("return document.querySelector('[data-cm-poison=ai3]')?.textContent;"),/Poison 6\/10/);await save('s.playerCounters?.ai3?.poison===6');clean(await raw());
 console.log('PASS: Paid transformation and actual combat deal six ordinary damage, then a separate poison trigger; trigger, counters and displayed poison survive capture and ordinary Resume.');
 await load();await attack();await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Stifle');",5000,'Stifle paid');await finish();s=await raw();assert.equal(s.ai3Life,34);assert.equal(s.playerCounters?.ai3?.poison,undefined);clean(s);
 console.log('PASS: Stifle stops the back face’s poison trigger while its six combat damage remains.');
 await load({player:proPlayer,playerCounters:{ai2:{poison:9,energy:2},player:{experience:2}}});await proliferate();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name==="Karn's Bastion").tapped,true);assert.equal(s.playerBattlefield.filter(c=>c.name==='Forest'&&c.tapped).length,4);await save("s.pendingResolutionChoice?.resumeKey==='proliferate'");s=await raw();const bear=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');await pick([bear.instanceId,'ai2_player_counters']);s=await raw();assert.equal(s.playerCounters.ai2.poison,10);assert.equal(s.playerCounters.ai2.energy,3);assert.equal(s.playerCounters.player.experience,2);assert.equal(s.playerBattlefield.find(c=>c.name==='Grizzly Bears').counters['+1/+1'],2);assert.equal(s.seats.ai2.eliminated.reason,'poison');clean(s);
 console.log('PASS: Four-mana Bastion payment opens real player/permanent choices, survives Resume, grows all selected counter kinds once, and removes a poisoned opponent from the pod.');
 await load({seats:base.seats.slice(0,2),player:proPlayer,playerCounters:{ai:{poison:9}}});await proliferate();await pick(['ai_player_counters']);await cdp.until("return window.__chuckle.state.gameOver?.reason==='poison';",5000,'duel poison win');assert.match(await cdp.evaluate('return document.body.innerText;'),/ten or more poison counters/i);clean(await raw());
 console.log('PASS: The tenth poison counter ends a duel and the result screen gives the poison loss reason.');
}finally{cdp.close();}
