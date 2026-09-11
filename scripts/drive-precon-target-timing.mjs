import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),alibou='Alibou, Ancient Witness',gargoyle='Sanctum Gargoyle',empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'precon-target-timing',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const target=async(name,side='player')=>{await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Button unavailable: '+${JSON.stringify(label)});b.click();`);
const option=async label=>{await click(label);await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Resolve/.test(b.textContent.trim())&&!b.disabled);",5000,'answer ready');await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent.trim())).click();");};
const cards=async names=>{
 for(const name of names)await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].find(c=>c.getAttribute('aria-label')===${JSON.stringify(name)});if(!c)throw Error('Missing choice card');c.click();`);
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'cards ready');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resumeScry=async()=>{
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey==='scryOrder';",10000,'scry autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until("return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey==='scryOrder';",10000,'scry restored');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Anger',alibou,...['Sol Ring','Mind Stone','Hedron Archive'].map(name=>({name,tapped:true}))],library:['Forest','Swamp','Island','Mountain','Plains']},{phase:'declareAttackers'});
 await cdp.evaluate(`window.__chuckle.do.mark('Anger','ai3');`);await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(alibou)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');
 await target('AI2','ai2');let s=await raw();assert.equal(s.stack.filter(i=>i.card.originalCard?.name===alibou).length,1);assert.equal(s.ai2Life,40);
 await progress("s.pendingResolutionChoice?.resumeKey==='scryOrder'",'scry group');s=await raw();assert.equal(s.ai2Life,36);assert.equal(s.pendingResolutionChoice.cards.length,4);
 await resumeScry();await mkdir('tmp/precon-target-timing',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/precon-target-timing/scry.png',Buffer.from(shot.result.data,'base64'));
 await cards(['Forest','Island']);await progress("s.pendingResolutionChoice?.payload.stage==='top'",'top order');await restore();await cards(['Mountain']);
 await progress("s.pendingResolutionChoice?.payload.stage==='bottom'",'bottom order');await restore();await cards(['Island']);await finish();s=await raw();
 assert.deepEqual(s.playerLibrary.map(c=>c.name),['Mountain','Swamp','Plains','Island','Forest']);assert.equal(s.ai2Life,36);
 console.log('PASS: A mixed attack announces Alibou’s target, deals four once, and privately orders both scry piles through ordinary Resume and two captures.');

 await load({battlefield:[alibou,'Plains'],hand:['Swords to Plowshares']},{phase:'declareAttackers',ai3:{...empty,battlefield:['Anger']}});
 await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(alibou)},'ai3');`);await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await target('Anger','ai3');
 await cdp.evaluate("window.__chuckle.do.cast('Swords to Plowshares');");await prompt('targeting');await cdp.evaluate("window.__chuckle.do.target('Anger','ai3');");
 await finish();s=await raw();assert.equal(s.ai3Exile.some(c=>c.name==='Anger'),true);assert.ok(!s.pendingResolutionChoice);
 assert.equal(s.logHistory.some(l=>l.startsWith('[Scry]')),false);
 console.log('PASS: Removing Alibou’s announced target in response prevents damage and the entire scry.');

 for(const accept of [false,true]){
  await load({hand:[gargoyle],graveyard:['Sol Ring','Mountain'],mana:{W:1,C:3}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(gargoyle)});`);
  await target('Sol Ring');await progress("s.pendingResolutionChoice?.resumeKey==='graveyardReturn'",'Gargoyle optional return');await restore();
  await option(accept?'Return Sol Ring':'Do not return');await finish();s=await raw();assert.equal(s.playerHand.some(c=>c.name==='Sol Ring'),accept);
  assert.equal(s.playerBattlefield.filter(c=>c.name==='Sol Ring').length,0);
 }
 console.log('PASS: Sanctum Gargoyle announces the artifact, restores its optional choice, and supports both declining and returning to hand.');

 await load({battlefield:['Scrap Trawler','Hedron Archive'],graveyard:['Sol Ring','Mind Stone','Mountain'],mana:{C:2}});
 await cdp.evaluate("window.__chuckle.do.activate('Hedron Archive');");
 await target('Mind Stone');s=await raw();assert.equal(s.stack.at(-1).card.originalCard.name,'Scrap Trawler');assert.equal(s.playerHand.length,0);await restore();await finish();s=await raw();
 assert.equal(s.playerHand.some(c=>c.name==='Mind Stone'),true);assert.equal(s.playerHand.length,3);assert.equal(s.playerGraveyard.some(c=>c.name==='Hedron Archive'),true);
 console.log('PASS: Sacrificing Hedron Archive announces Trawler’s lesser target above the draw ability and returns it once before drawing two.');

 await load({battlefield:['Mindcrank','Bosh, Iron Golem','Sol Ring'],mana:{C:3,R:1}},{ai3:{...empty,life:1}});
 await cdp.evaluate("window.__chuckle.do.activate('Bosh, Iron Golem');");await prompt('abilityCost');
 await cdp.evaluate("window.__chuckle.do.payCost('Sol Ring');");await target('AI3','ai3');
 await progress("s.seats.ai3.eliminated&&s.stack.some(i=>i.card.originalCard?.name==='Mindcrank')",'lethal loss mill trigger');
 await restore();await finish();s=await raw();assert.ok(s.seats.ai3.eliminated);assert.equal(s.aiLibrary.length,20);assert.equal(s.ai2Library.length,20);
 assert.equal(s.logHistory.some(l=>/Could not resolve.*Mindcrank/.test(l)),false);
 console.log('PASS: Bosh eliminates the affected opponent; Mindcrank’s captured trigger resolves as a no-op without a dynamic fallback or milling anyone else.');
}finally{cdp.close();}
