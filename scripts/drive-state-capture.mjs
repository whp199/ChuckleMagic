import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const practice={provider:'practice',apiKey:''};
const storage={ai_config:JSON.stringify(practice),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const unknown='Capture Resolution Fixture';
storage['scryfall_card_v3_'+unknown.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:unknown,typeLine:'Sorcery',rulesText:'Perform the unimplemented capture fixture instruction.',manaCost:'',cmc:0,keywords:[],imageUrl:null});
const cdp=await connect(),empty={library:Array.from({length:24},(_,i)=>['Forest','Swamp','Island','Mountain','Plains'][i%5])};
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'state-capture-controls',phase:'main1',player:empty,ai:empty,ai2:empty,ai3:empty,...extra})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingAsEntersChoice&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>waitFor('!s.stack.length&&!s.pendingAsEntersChoice&&!s.pendingResolutionChoice&&!s.pendingZoneTarget','resolution');
const stacked=card=>cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'cast on stack');
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await stacked(card);};
const targeted=async(card,target,side='ai3')=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(side)});`);await stacked(card);};
const capture=()=>cdp.evaluate(`return window.__chuckle.do.capture('browser-capture');`);
const restore=saved=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
const raw=()=>cdp.evaluate(`return JSON.parse(JSON.stringify(window.__chuckle.state));`);
const chooseName=async name=>{await cdp.evaluate(`const b=document.querySelector('[data-card-name-option="${name}"]');if(!b)throw Error('card name unavailable');b.click();`);await cdp.evaluate(`document.getElementById('btn-card-name-confirm').click();`);await finish();};
const browserResume=async condition=>{
 await cdp.until(`const saved=JSON.parse(localStorage.getItem('chucklemagic_save_v1')||'null')?.gameState;return saved&&(${condition});`,5000,'autosave contains pending choice');
 await cdp.navigate(APP_URL);await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Resume match');`,10000,'Resume match');
 await click('Resume match');await cdp.until(`return !!window.__chuckle?.do;`,10000,'resumed game');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await load({player:{...empty,hand:["Dead Man's Chest",'Terminate'],mana:{B:3,R:1,C:1}},ai3:{...empty,battlefield:[{name:'Bosh, Iron Golem',counters:{'+1/+1':2}}]}});
 await targeted("Dead Man's Chest",'Bosh, Iron Golem');await finish();await targeted('Terminate','Bosh, Iron Golem');
 await waitFor(`s.stack.some(i=>i.card.originalCard?.name==="Dead Man's Chest")`,'Chest death trigger');
 const death=await capture();assert.equal(death.format,'chucklemagic-state');assert.equal(death.state.stack.at(-1).triggerContext.subject.lastKnownPower,8);assert.equal(death.state.ai3Library.length,24);
 await restore(death);assert.deepEqual(await raw(),death.state);await finish();assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),8);
 console.log('PASS: Exact capture restores Chest’s pending death snapshot, all 24 library cards and unchanged object IDs; its trigger then exiles eight cards.');

 await load({player:{...empty,hand:['Collective Effort'],mana:{W:2,C:1},battlefield:['Burnished Hart']},ai3:{...empty,battlefield:['Bosh, Iron Golem']}});
 await cdp.evaluate(`window.__chuckle.do.cast('Collective Effort');`);await prompt('castModalChoice');await cdp.evaluate(`window.__chuckle.do.chooseModes(0,2);`);
 await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target('Bosh, Iron Golem','ai3');`);await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTargets('PLAYER');`);
 await prompt('castCost');await cdp.evaluate(`window.__chuckle.do.payCost('Burnished Hart');`);await stacked('Collective Effort');
 const modal=await capture();await restore(modal);assert.deepEqual(await raw(),modal.state);await finish();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return !s.ai3Battlefield.length&&s.playerBattlefield[0].tapped&&s.playerBattlefield[0].counters['+1/+1']===1;`),true);
 console.log('PASS: Captured Collective Effort retains modes, player/permanent targets and its already-paid Escalate cost.');

 await load({player:{...empty,hand:['Phyrexian Revoker'],battlefield:['Sol Ring'],graveyard:['Arcane Signet'],mana:{C:2}}});await cast('Phyrexian Revoker');await waitFor('!!s.pendingAsEntersChoice','as-enters choice');
 const naming=await capture();assert.equal(typeof naming.state.pendingAsEntersChoice.cardId,'string');assert.ok(naming.state.pendingAsEntersChoice.cardId.length);
 await cdp.evaluate(`document.querySelector('[data-card-name-option="Arcane Signet"]').click();`);
 await cdp.until(`return document.querySelector('[data-card-name-option="Arcane Signet"]')?.getAttribute('aria-pressed')==='true'&&!document.getElementById('btn-card-name-confirm').disabled;`,5000,'unconfirmed name selection');
 assert.deepEqual(await raw(),naming.state);await restore(naming);assert.deepEqual(await raw(),naming.state);
 await cdp.until(`return document.getElementById('btn-card-name-confirm')?.disabled&&!document.querySelector('[data-card-name-option][aria-pressed="true"]');`,5000,'same-ID name choice reset');
 await chooseName('Sol Ring');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Phyrexian Revoker')?.chosenCardName;`),'Sol Ring');
 console.log('PASS: Exact capture resumes Revoker’s same-ID mandatory name choice, clears an unconfirmed selection, and neither enters early nor pays twice.');

 await load({player:{...empty,hand:['Phyrexian Revoker'],battlefield:['Sol Ring'],mana:{C:2}}});await cast('Phyrexian Revoker');await waitFor('!!s.pendingAsEntersChoice','name before autosave');
 const pendingId=await cdp.evaluate(`return window.__chuckle.state.pendingAsEntersChoice.cardId;`);
 assert.equal(typeof pendingId,'string');assert.ok(pendingId.length);
 await browserResume(`saved.pendingAsEntersChoice?.cardId===${JSON.stringify(pendingId)}`);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.pendingAsEntersChoice?.cardId;`),pendingId);await chooseName('Sol Ring');
 console.log('PASS: Ordinary autosave and the home-screen Resume match restore an unanswered Revoker choice.');

 await load({player:{...empty,battlefield:['Burnished Hart'],hand:['Forest']},stack:[{card:'Dusk Mangler',controller:'ai',etbTrigger:true}]});
 await waitFor(`s.pendingResolutionChoice?.payload.stage==='sacrifice'`,'Dusk sacrifice');
 const sacrifice=await capture(),sequenceId=sacrifice.state.pendingResolutionChoice.payload.item.instanceId;
 assert.equal(typeof sequenceId,'string');assert.ok(sequenceId.length);
 await cdp.evaluate(`document.getElementById('cost-pick-'+window.__chuckle.state.playerBattlefield[0].instanceId).click();`);
 await cdp.until(`return !document.getElementById('btn-cost-confirm')?.disabled;`,5000,'unconfirmed sacrifice selection');
 assert.deepEqual(await raw(),sacrifice.state);await restore(sacrifice);assert.deepEqual(await raw(),sacrifice.state);
 await cdp.until(`return document.getElementById('btn-cost-confirm')?.disabled&&!document.querySelector('[id^="cost-pick-"][aria-pressed="true"]');`,5000,'same-ID sacrifice choice reset');
 console.log('PASS: Restoring the same Dusk request clears an unconfirmed sacrifice selection and preserves every card and life total.');
 await browserResume(`saved.pendingResolutionChoice?.resumeKey==='opponentSequence'&&saved.pendingResolutionChoice.payload.stage==='sacrifice'&&saved.pendingResolutionChoice.payload.item.instanceId===${JSON.stringify(sequenceId)}`);
 await cdp.evaluate(`document.getElementById('cost-pick-'+window.__chuckle.state.playerBattlefield[0].instanceId).click();`);await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.payload.stage==='discard';`,5000,'Dusk discard');
 await cdp.evaluate(`document.getElementById('cost-pick-'+window.__chuckle.state.playerHand[0].instanceId).click();`);await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await finish();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.playerBattlefield.length,s.playerHand.length,s.playerGraveyard.map(c=>c.name).sort()];`),[36,0,0,['Burnished Hart','Forest']]);
 console.log('PASS: Ordinary autosave resumes Dusk Mangler’s sacrifice/discard sequence once, preserving its remaining effects.');

 await load({player:{...empty,hand:['Terminate'],mana:{B:1,R:1}},ai3:{...empty,battlefield:['Bosh, Iron Golem']}});await cdp.evaluate(`window.__chuckle.do.cast('Terminate');`);await prompt('targeting');
 const beforeRefusal=await raw();
 assert.match(await cdp.evaluate(`try{window.__chuckle.do.capture();return '';}catch(error){return error.message;}`),/Finish or cancel/);
 assert.deepEqual(await raw(),beforeRefusal);await click('Scenario');await click('Capture game');
 assert.match(await cdp.evaluate(`return [...document.querySelectorAll('[role="status"]')].map(n=>n.textContent).join(' ');`),/Finish or cancel/);
 console.log('PASS: An unfinished cast cannot produce a misleading capture; the panel reports the reason and leaves all resources intact.');

 await load({player:{...empty,battlefield:['Sol Ring']}});await click('Capture game');
 const panelCapture=await cdp.evaluate(`return JSON.parse(document.querySelector('textarea[aria-label="Scenario or game capture JSON"]').value);`);assert.equal(panelCapture.format,'chucklemagic-state');
 await mkdir('tmp/state-capture',{recursive:true});await writeFile('tmp/state-capture/panel.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 console.log('PASS: The Scenario panel captures full game JSON and displays success without dropping library cards.');

 const invalid=structuredClone(panelCapture);invalid.version=999;const unchanged=await raw();
 assert.match(await cdp.evaluate(`try{await window.__chuckle.do.load(${JSON.stringify(invalid)});return '';}catch(error){return error.message;}`),/version/i);assert.deepEqual(await raw(),unchanged);
 console.log('PASS: Unsupported capture versions fail clearly without replacing the current game.');

 // Hold one card lookup locally so an older named-scenario load completes
 // after a newer exact capture. No Scryfall request leaves this browser.
 const ring=corpus.cards.find(card=>card.name==='Sol Ring');
 const lookupCard={name:ring.name,type_line:ring.typeLine,oracle_text:ring.rulesText,mana_cost:ring.manaCost,cmc:ring.cmc,keywords:ring.keywords};
 const slowScenario={...base,name:'older-delayed-load',phase:'main1',player:{...empty,hand:['Sol Ring']},ai:empty,ai2:empty,ai3:empty};
 try{
  await cdp.evaluate(`const originalFetch=window.fetch;window.__restoreCaptureLoadFetch=()=>{window.fetch=originalFetch;};
    window.__releaseCaptureLoad=null;localStorage.removeItem('scryfall_card_v3_solring');
    window.fetch=(url,...args)=>{
      const parsed=new URL(String(url),location.href);
      if(parsed.hostname!=='api.scryfall.com')return originalFetch(url,...args);
      if(parsed.pathname==='/cards/named'&&parsed.searchParams.get('exact')==='Sol Ring')return new Promise(resolve=>{
        window.__releaseCaptureLoad=()=>resolve(new Response(${JSON.stringify(JSON.stringify(lookupCard))},{status:200,headers:{'Content-Type':'application/json'}}));
      });
      throw Error('Unexpected Scryfall request in local capture fixture: '+parsed.pathname);
    };
    window.__olderCaptureLoad=window.__chuckle.do.load(${JSON.stringify(slowScenario)});`);
  await cdp.until(`return typeof window.__releaseCaptureLoad==='function';`,5000,'held older scenario lookup');
  await restore(panelCapture);assert.deepEqual(await raw(),panelCapture.state);
  assert.deepEqual(await cdp.evaluate(`window.__releaseCaptureLoad();return await window.__olderCaptureLoad;`),{ok:false,superseded:true});
  assert.deepEqual(await raw(),panelCapture.state);
  console.log('PASS: A delayed older scenario load cannot overwrite the newer exact capture; the latest load keeps every object ID.');
 }finally{
  await cdp.evaluate(`window.__releaseCaptureLoad?.();window.__restoreCaptureLoadFetch?.();`);
 }

 await load({player:{...empty,hand:[unknown]}});await cast(unknown);const waiting=await capture();
 await cdp.evaluate(`localStorage.setItem('ai_config',JSON.stringify({provider:'openrouter',baseUrl:location.origin+'/__capture_mock',apiKey:'',model:'local-fixture'}));
 const originalFetch=window.fetch;window.__restoreCaptureFetch=()=>{window.fetch=originalFetch;};window.fetch=(url,...args)=>String(url).includes('/__capture_mock/')?new Promise(resolve=>{window.__releaseCaptureReply=()=>{resolve(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({mutations:[{type:'CHANGE_LIFE',target:'Player',amount:-9}]})}}]}),{status:200,headers:{'Content-Type':'application/json'}}));};}):originalFetch(url,...args);`);
 await waitFor('!!window.__releaseCaptureReply&&window.__chuckleFlags.isResolvingSpell','held local enactor response');
 await restore(waiting);await cdp.evaluate(`localStorage.setItem('ai_config',${JSON.stringify(JSON.stringify(practice))});window.__releaseCaptureReply();`);
 await cdp.until(`return !window.__chuckleFlags.isResolvingSpell;`,5000,'old resolution stopped');
 await cdp.evaluate(`await new Promise(resolve=>setTimeout(resolve,100));`);assert.deepEqual(await raw(),waiting.state);
 await cdp.evaluate(`window.__restoreCaptureFetch();`);
 console.log('PASS: A reply from the previous board cannot resolve or mutate a restored game even when its stack object IDs are identical.');
}finally{cdp.close();}
