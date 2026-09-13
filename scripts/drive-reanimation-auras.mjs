import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const base=await read('../scenarios/reanimation-auras.json'),fixture=await read('../src/engine/__tests__/fixtures/edhrec-reanimation-auras.json');
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture.cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra})});`);
const progress=(condition,label,advance=false)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else if(${advance})window.__chuckle.do.nextStep();}return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const choose=async(name,side)=>{await progress("p?.kind==='targeting'||p?.kind==='zoneTarget'",'target choice');await cdp.evaluate(`const p=window.__chuckle.do.prompt();if(p.kind==='zoneTarget')window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});else window.__chuckle.do.target(${JSON.stringify(name)},${JSON.stringify(side)});`);};
const save=async(label,condition)=>{
 const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(label)});`);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s&&(${condition});`,10000,'autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until(`const s=window.__chuckle?.state;return s&&(${condition});`,10000,'resumed');
};
const find=(s,seat,name)=>s[seat+'Battlefield'].find(c=>c.name===name);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cdp.evaluate("window.__chuckle.do.cast('Animate Dead');");await choose('Colossal Dreadmaw','ai2');await progress("s.stack.some(i=>i.card.name==='Animate Dead')",'Animate Dead paid');
 let s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name==='Swamp'&&c.tapped).length,2);
 await progress("s.stack.some(i=>i.card.isTrigger)&&find(s,'player','Animate Dead')".replace("find(s,'player','Animate Dead')","s.playerBattlefield.some(c=>c.name==='Animate Dead'&&c.attachedToGraveyardCardId)"),'Aura entered, trigger waiting');
 await save('Animate Dead trigger pending',"s.stack.some(i=>i.card.isTrigger)&&s.playerBattlefield.some(c=>c.name==='Animate Dead'&&c.attachedToGraveyardCardId)");
 await finish();s=await raw();const maw=find(s,'player','Colossal Dreadmaw'),aura=find(s,'player','Animate Dead');assert.ok(maw);assert.equal(aura.attachedTo,maw.instanceId);assert.equal(s.ai2Graveyard.length,0);
 await cdp.evaluate("window.__chuckle.do.cast('Naturalize');");await choose('Animate Dead','player');await progress("s.stack.some(i=>i.card.name==='Naturalize')",'Naturalize paid');await finish();s=await raw();
 assert.equal(find(s,'player','Colossal Dreadmaw'),undefined);assert.equal(s.ai2Graveyard.some(c=>c.name==='Colossal Dreadmaw'),true);assert.equal(s.playerGraveyard.some(c=>c.name==='Animate Dead'),true);clean(s);
 console.log('PASS: Animate Dead is cast at a creature card in an opponent’s graveyard, enters attached to it through capture/Resume, returns it under the human’s control, and a paid Naturalize on the Aura makes the creature’s controller sacrifice it.');
 await load({turn:5,phase:'main1',activePlayer:'ai',priority:'player',player:{battlefield:['Swamp','Swamp','Swamp','Forest'],hand:['Necromancy'],library:Array(5).fill('Forest')},ai2:{graveyard:['Grizzly Bears'],library:Array(5).fill('Forest')}});
 await cdp.evaluate("window.__chuckle.do.cast('Necromancy');");await progress("s.stack.some(i=>i.card.name==='Necromancy')",'Necromancy cast on an opponent’s turn');s=await raw();assert.equal(s.stack[0].card.instantTimingCast,true);
 // The registry's reanimation pick is the zone-browser modal: click the pointer card named Grizzly Bears.
 await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();const img=document.querySelector('img[alt="Grizzly Bears"]');const byText=[...document.querySelectorAll('div')].find(d=>d.style&&d.style.cursor==='pointer'&&/Grizzly Bears/.test(d.textContent||''));const el=(img&&img.closest('div[style*="cursor: pointer"]'))||byText;if(el){el.click();return true;}if(s.priorityPlayer==='player'&&!p&&s.stack.length)window.__chuckle.do.pass();return false;`,25000,'reanimation pick modal');
 await progress("s.playerBattlefield.some(c=>c.name==='Grizzly Bears')&&!s.stack.length",'Bears returned');s=await raw();assert.equal(find(s,'player','Necromancy').attachedTo,find(s,'player','Grizzly Bears').instanceId);assert.equal((s.delayedDepartures||[]).some(r=>r.at==='cleanup'&&r.sourceName==='Necromancy'),true);
 await progress("s.playerBattlefield.every(c=>c.name!=='Necromancy')&&!s.stack.length",'cleanup sacrifice',true);s=await raw();
 assert.equal(s.playerGraveyard.some(c=>c.name==='Necromancy'),true);assert.equal(find(s,'player','Grizzly Bears'),undefined);assert.equal(s.ai2Graveyard.some(c=>c.name==='Grizzly Bears'),true);clean(s);
 console.log('PASS: Necromancy cast with its own flash on an opponent’s turn reanimates and attaches, then is sacrificed at the beginning of the next cleanup step, taking the creature with it.');
}catch(error){console.error(await cdp.evaluate('return {prompt:window.__chuckle?.do.prompt(),tail:window.__chuckle?.state.logHistory.slice(-8)};'));throw error;}finally{cdp.close();}
