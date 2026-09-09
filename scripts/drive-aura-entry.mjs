// Human noncast Aura entry controls using the included public card records.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const extras=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/aura-entry-extras.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of [...corpus.cards,...extras.cards])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
// Isolate the library-to-battlefield continuation from unrelated card abilities.
const search='Aura Library Entry Fixture';
storage['scryfall_card_v3_'+search.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:search,typeLine:'Sorcery',rulesText:'Search your library for an enchantment card, put it onto the battlefield, then shuffle.',manaCost:'{W}',cmc:1,keywords:[],imageUrl:null});
const cdp=await connect(),chest="Dead Man's Chest",host='Bosh, Iron Golem';
const empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'aura-entry-controls',phase:'main1',player:empty,ai:empty,ai2:empty,ai3:empty,...extra})});`);
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p?.kind==='mayGate'){window.__chuckle.do.chooseModes(0);return false;}if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick&&!s.isSearchingLibrary)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick&&!s.isSearchingLibrary','completed effect');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'spell on stack');};
const titan=async aura=>{
 await cast('Sun Titan');await progress(`p?.kind==='zoneTarget'`,'Sun Titan target announcement');
 await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(aura)},'player');`);
 await progress(`s.pendingResolutionChoice?.resumeKey==='graveyardReturn'`,'Sun Titan optional return');
 await click('Return '+aura);await click('Resolve (1 / 1)');
};
const chooseHost=async(name=host,seat='ai3')=>{
 await progress(`p?.kind==='auraAttachment'`,'attachment choice');
 await cdp.evaluate(`const s=window.__chuckle.state,c=s[${JSON.stringify(seat+'Battlefield')}].find(c=>c.name===${JSON.stringify(name)});const b=document.getElementById('cost-pick-'+c?.instanceId);if(!b)throw Error('attachment not offered');b.click();`);
 await cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('attachment confirmation unavailable');b.click();`);await finish();
};
const selectLibraryAura=async aura=>{
 await progress(`p?.kind==='librarySearch'`,'library selection');
 await cdp.evaluate(`const cards=[...document.querySelectorAll('.mtg-card-container')];const c=cards.find(c=>[...c.querySelectorAll('span')].some(n=>n.textContent.trim()===${JSON.stringify(aura)}));if(!c)throw Error('library Aura unavailable');c.click();`);
 await click('Confirm Selection (1 card)');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const aura of [chest,'Shiny Impetus','Darksteel Mutation','Endless Evil']){
  await load({player:{...empty,hand:['Sun Titan'],graveyard:[aura],mana:{W:2,C:4}},ai3:{...empty,battlefield:[host]}});
  const before=await raw(),id=before.playerGraveyard[0].instanceId;
  await titan(aura);await progress(`p?.kind==='auraAttachment'`,'Aura before entry');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.some(c=>c.instanceId===${JSON.stringify(id)});`),true);
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.instanceId===${JSON.stringify(id)});`),false);
  await chooseHost(aura==='Endless Evil'?'Sun Titan':host,aura==='Endless Evil'?'player':'ai3');
  assert.equal(await cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(id)});return !!c?.attachedTo&&!s.playerGraveyard.some(c=>c.instanceId===${JSON.stringify(id)});`),true);
  console.log('PASS: Human reanimates '+aura+' through Sun Titan and chooses its legal host before it leaves the graveyard.');
 }
 await load({player:{...empty,hand:['Sun Titan'],graveyard:['Maddening Hex'],mana:{W:2,C:4}}});
 await titan('Maddening Hex');await progress(`p?.kind==='auraAttachment'`,'Curse player choice');
 await cdp.evaluate(`document.getElementById('cost-pick-aura-player-ai3').click();`);await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await finish();
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Maddening Hex')?.attachedToPlayer;`),'ai3');
 console.log('PASS: A reanimated Curse lets the human choose AI3 and enters attached to that player.');

 await load({player:{...empty,hand:['Sun Titan'],graveyard:[chest],mana:{W:2,C:4}}});
 const noHostId=(await raw()).playerGraveyard[0].instanceId;await titan(chest);await finish();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerGraveyard.some(c=>c.instanceId===${JSON.stringify(noHostId)})&&!s.playerBattlefield.some(c=>c.name===${JSON.stringify(chest)});`),true);
 console.log('PASS: Chest with no opposing creature stays in its original graveyard; Sun Titan finishes resolving normally.');

 await load({player:{...empty,hand:['Sun Titan'],graveyard:[chest],mana:{W:2,C:4}},ai3:{...empty,battlefield:[{name:host,keywords:['Shroud','Hexproof']}]}});
 await titan(chest);await chooseHost();
 assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(chest)})?.attachedTo;`),true);
 console.log('PASS: Noncast attachment can choose a host with shroud and hexproof without targeting it.');

 await load({player:{...empty,hand:['Copy Enchantment'],mana:{U:1,C:2}},ai3:{...empty,battlefield:[host,{name:'Shiny Impetus',attachedToName:host}]}});
 await cast('Copy Enchantment');await progress(`p?.kind==='cardPick'`,'copy enchantment choice');
 await cdp.evaluate(`window.__chuckle.do.pickCards('Shiny Impetus');`);await chooseHost();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerBattlefield.some(c=>c.name==='Shiny Impetus'&&c.attachedTo===s.ai3Battlefield.find(c=>c.name===${JSON.stringify(host)}).instanceId);`),true);
 console.log('PASS: A cast Copy Enchantment copies an Aura and asks for its attachment before entering.');

 await load({player:{...empty,hand:[search],library:['Forest','Indomitable Might','Swamp'],mana:{W:1}},ai3:{...empty,battlefield:[host]}});
 await cast(search);await selectLibraryAura('Indomitable Might');await progress(`p?.kind==='auraAttachment'`,'searched Aura attachment');
 const pending=await cdp.evaluate(`return window.__chuckle.do.capture('library-aura-choice');`);
 assert.ok(pending.state.playerLibrary.some(c=>c.name==='Indomitable Might'));
 assert.equal(pending.state.playerBattlefield.some(c=>c.name==='Indomitable Might'),false);
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(pending)});`);assert.deepEqual(await raw(),pending.state);
 await mkdir('tmp/aura-entry',{recursive:true});await writeFile('tmp/aura-entry/attachment-picker.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 await chooseHost();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerLibrary.length===2&&s.playerBattlefield.some(c=>c.name==='Indomitable Might'&&c.attachedTo)&&s.playerGraveyard.filter(c=>c.name===${JSON.stringify(search)}).length===1;`),true);
 console.log('PASS: A searched Aura stays in the library while choosing; exact restore preserves the choice, library completion and one spell disposal.');

 await load({player:{...empty,hand:[search],library:['Forest',chest,'Swamp'],mana:{W:1}}});
 await cast(search);await selectLibraryAura(chest);await finish();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerLibrary.length===3&&s.playerLibrary.some(c=>c.name===${JSON.stringify(chest)})&&!s.playerBattlefield.length&&s.playerGraveyard.filter(c=>c.name===${JSON.stringify(search)}).length===1;`),true);
 console.log('PASS: A searched Aura with no legal host remains in the shuffled library and the spell finishes once.');

 for(const copiedAura of ['Shiny Impetus','Endless Evil']){
  await load({player:{...empty,hand:[search],library:['Forest','Copy Enchantment','Swamp'],mana:{W:1}},ai3:{...empty,battlefield:[host,{name:copiedAura,attachedToName:host}]}});
  const sourceId=(await raw()).playerLibrary.find(c=>c.name==='Copy Enchantment').instanceId;
  await cast(search);await selectLibraryAura('Copy Enchantment');await progress(`p?.kind==='cardPick'`,'searched copy choice');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerLibrary.some(c=>c.instanceId===${JSON.stringify(sourceId)});`),true);
  await cdp.evaluate(`window.__chuckle.do.pickCards(${JSON.stringify(copiedAura)});`);
  if(copiedAura==='Shiny Impetus')await chooseHost();else await finish();
  const done=await raw();
  assert.equal(done.playerGraveyard.filter(c=>c.name===search).length,1);
  if(copiedAura==='Shiny Impetus'){
   assert.equal(done.playerLibrary.length,2);
   assert.equal(done.playerBattlefield.find(c=>c.instanceId===sourceId)?.attachedTo,done.ai3Battlefield.find(c=>c.name===host).instanceId);
  }else{
   assert.equal(done.playerLibrary.length,3);
   assert.equal(done.playerLibrary.find(c=>c.instanceId===sourceId)?.name,'Copy Enchantment');
   assert.equal(done.playerBattlefield.length,0);
  }
  console.log('PASS: A searched Copy Enchantment preserves its library identity through copying '+copiedAura+' and '+(copiedAura==='Shiny Impetus'?'attachment':'failed entry')+'.');
 }

 await load({player:{...empty,hand:['Sun Titan'],graveyard:[chest],mana:{W:2,C:4}},ai3:{...empty,battlefield:[host]}});
 await titan(chest);await progress(`p?.kind==='auraAttachment'`,'attachment before host removal');
 const hostGone=await cdp.evaluate(`return window.__chuckle.do.capture('aura-host-gone');`);
 const strandedId=hostGone.state.playerGraveyard.find(c=>c.name===chest).instanceId;
 hostGone.state.ai3Graveyard.push(...hostGone.state.ai3Battlefield);hostGone.state.ai3Battlefield=[];
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(hostGone)});`);
 await cdp.until(`return document.body.textContent.includes('No legal attachment remains.')&&!document.getElementById('btn-cost-confirm')?.disabled;`,5000,'empty attachment choice');
 await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await finish();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerGraveyard.filter(c=>c.instanceId===${JSON.stringify(strandedId)}).length===1&&!s.playerBattlefield.some(c=>c.instanceId===${JSON.stringify(strandedId)});`),true);
 console.log('PASS: Restoring an attachment request whose last host has left shows an empty chooser; confirmation keeps the Aura in its source zone.');

 await load({player:{...empty,hand:['Sun Titan'],graveyard:[chest],mana:{W:2,C:4}},ai3:{...empty,battlefield:[host]}});
 await titan(chest);await progress(`p?.kind==='auraAttachment'`,'attachment before autosave');
 const beforeResume=await raw(),choiceId=beforeResume.pendingAsEntersChoice.cardId;
 const resumedAuraId=beforeResume.playerGraveyard.find(c=>c.name===chest).instanceId,resumedHostId=beforeResume.ai3Battlefield.find(c=>c.name===host).instanceId;
 await cdp.until(`return JSON.parse(localStorage.getItem('chucklemagic_save_v1')||'null')?.gameState.pendingAsEntersChoice?.cardId===${JSON.stringify(choiceId)};`,5000,'saved attachment request');
 await cdp.navigate(APP_URL);await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Resume match');`,10000,'resume button');await click('Resume match');
 await cdp.until(`return window.__chuckle?.state.pendingAsEntersChoice?.cardId===${JSON.stringify(choiceId)};`,10000,'resumed attachment request');await chooseHost();
 const resumed=await raw();
 assert.equal(resumed.playerBattlefield.find(c=>c.instanceId===resumedAuraId)?.attachedTo,resumedHostId);
 assert.equal(resumed.playerGraveyard.some(c=>c.instanceId===resumedAuraId),false);
 assert.deepEqual(resumed.playerManaPool,beforeResume.playerManaPool);
 assert.equal(resumed.playerLife,beforeResume.playerLife);
 console.log('PASS: Ordinary autosave and Resume match continue an unanswered Aura attachment without moving or paying twice.');
}finally{cdp.close();}
