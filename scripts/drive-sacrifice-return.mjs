import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
const name='It That Betrays';
const extra=[{name,typeLine:'Creature — Eldrazi',manaCost:'{12}',cmc:12,power:'11',toughness:'11',
 rulesText:'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)\nWhenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.'},
 {name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'}];
for(const card of [...corpus.cards,...extra])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(victim='Anger',player={},extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'sacrifice-return',phase:'main2',activePlayer:'player',priority:'player',player:{...empty,battlefield:[name],...player},ai:empty,ai2:empty,
 ai3:{...empty,battlefield:[victim]},stack:[{card:name,controller:'player',triggerEvent:'attack',defender:'ai3'}],...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick','resolved stack');
const returnedTrigger=()=>progress("s.stack.some(i=>i.card.sacrificedReturn)&&s.priorityPlayer==='player'",'sacrifice return on stack');
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async condition=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return !!s&&(${condition});`,10000,'autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until(`const s=window.__chuckle?.state;return !!s&&(${condition});`,10000,'restored choice');
};
const nameChoice=async()=>{
 await cdp.evaluate("const b=document.querySelector('[data-card-name-option=\"Sol Ring\"]');if(!b)throw Error('name unavailable');b.click();");
 await cdp.evaluate("document.getElementById('btn-card-name-confirm').click();");await finish();
};
const shot=async label=>{await mkdir('tmp/sacrifice-return',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});
 await writeFile('tmp/sacrifice-return/'+label+'.png',Buffer.from(shot.result.data,'base64'));};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await returnedTrigger();let s=await raw();assert.equal(s.ai3Graveyard[0].name,'Anger');assert.equal(s.playerBattlefield.length,1);
 assert.equal(!!s.pendingZoneTarget,false);await restore();await resume('s.stack?.some(i=>i.card.sacrificedReturn)');await shot('return-trigger');await finish();s=await raw();
 assert.equal(s.ai3Graveyard.length,0);assert.equal(s.playerBattlefield.find(c=>c.name==='Anger').owner,'ai3');
 console.log('PASS: A separate nontargeted sacrifice-return trigger survives capture and ordinary Resume, then returns the opponent’s card under human control.');

 await load('Anger',{battlefield:[name,'Island'],hand:['Stifle']});await returnedTrigger();await cdp.evaluate("window.__chuckle.do.cast('Stifle');");
 await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'counter committed');await finish();s=await raw();
 assert.equal(s.ai3Graveyard[0].name,'Anger');assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);
 console.log('PASS: Stifle counters collection after the sacrifice has already happened.');

 await load('Anger',{battlefield:[name,'Forest','Mountain'],hand:['Return to Nature']});await returnedTrigger();await cdp.evaluate("window.__chuckle.do.cast('Return to Nature');");
 await progress("p?.kind==='castModalChoice'",'exile mode');await cdp.evaluate('window.__chuckle.do.chooseModes(2);');
 await progress("p?.kind==='zoneTarget'",'graveyard target');await cdp.evaluate("window.__chuckle.do.zoneTarget('Anger','ai3');");
 await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Return to Nature';",5000,'exile committed');await finish();s=await raw();
 assert.equal(s.ai3Exile[0].name,'Anger');assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);
 console.log('PASS: Exiling the sacrificed card in response invalidates collection; the trigger does not follow it into a second zone.');

 await load('Phyrexian Revoker');await progress("s.pendingAsEntersChoice?.kind==='cardName'",'returned name choice');
 s=await raw();assert.equal(s.ai3Graveyard[0].name,'Phyrexian Revoker');await restore();await resume("s.pendingAsEntersChoice?.kind==='cardName'");await shot('name-choice');await nameChoice();s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker').chosenCardName,'Sol Ring');assert.equal(s.ai3Graveyard.length,0);
 console.log('PASS: Returned Revoker stays in the owner’s graveyard through capture and ordinary Resume until the human names a card.');

 await load({name:'Darksteel Mutation',attachedToName:'Anger',attachedToSeat:'ai2'},{},{ai2:{...empty,battlefield:['Anger']}});
 await progress("s.pendingAsEntersChoice?.kind==='auraAttachment'",'returned Aura attachment');await restore();await resume("s.pendingAsEntersChoice?.kind==='auraAttachment'");
 await cdp.evaluate("const h=window.__chuckle.state.ai2Battlefield.find(c=>c.name==='Anger');document.getElementById('cost-pick-'+h.instanceId).click();");
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");await finish();s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Darksteel Mutation').attachedTo,s.ai2Battlefield[0].instanceId);assert.equal(s.ai3Graveyard.length,0);
 console.log('PASS: Returned Aura attachment survives capture and ordinary Resume, then enters under the new controller attached to the chosen legal host.');

 await load('Sculpting Steel',{},{ai2:{...empty,battlefield:[{name:'Phyrexian Revoker',chosenCardName:'Island'}]}});
 await progress("s.pendingCardPick?.action==='enterAsCopy'",'returned clone');await restore();await resume("s.pendingCardPick?.action==='enterAsCopy'");
 await cdp.evaluate("window.__chuckle.do.pickCards('Phyrexian Revoker');");await progress("s.pendingAsEntersChoice?.kind==='cardName'",'copied Revoker name');
 await restore();await resume("s.pendingAsEntersChoice?.kind==='cardName'");await nameChoice();s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker').chosenCardName,'Sol Ring');assert.equal(s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker').owner,'ai3');
 assert.equal(s.ai3Graveyard.length,0);
 console.log('PASS: Returning Sculpting Steel preserves both the copy choice and subsequent copied Revoker name choice across capture and ordinary Resume.');

 await load({name:'Anger',unearthed:{id:'prior-unearth',sourceName:'Anger'}});await returnedTrigger();s=await raw();assert.equal(s.ai3Exile[0].name,'Anger');
 assert.equal(s.stack.at(-1).card.sacrificedReturn.zoneKey,'ai3Exile');await finish();s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Anger').unearthed,undefined);assert.equal(s.ai3Exile.length,0);
 console.log('PASS: An unearthed sacrifice is collected from its first exile zone and enters as a fresh permanent.');
 assert.equal(s.logHistory.some(l=>l.includes('Could not resolve')),false);
}finally{cdp.close();}
