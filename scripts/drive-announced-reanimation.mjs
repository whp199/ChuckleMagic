import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
 priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const priestName='Priest of Fell Rites',gixName='The Cruelty of Gix';
const priest={name:priestName,typeLine:'Creature — Human Warlock',manaCost:'{W}{B}',cmc:2,power:'2',toughness:'2',
 rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B}'};
const gix={name:gixName,typeLine:'Enchantment — Saga',manaCost:'{3}{B}{B}',cmc:5,
 rulesText:'Read ahead\nI — Target opponent reveals their hand. You choose a creature or planeswalker card from it. That player discards that card.\nII — Search your library for a card, put that card into your hand, then shuffle. You lose 3 life.\nIII — Put target creature card from a graveyard onto the battlefield under your control.'};
const stifle={name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'};
for(const card of [priest,gix,stifle])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'announced-reanimation',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const cards=async names=>{
 const used={};for(const name of names){const index=used[name]||0;used[name]=index+1;
  await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].filter(c=>c.getAttribute('aria-label')===${JSON.stringify(name)})[${index}];if(!c)throw Error('Missing choice card');c.click();`);}
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'cards ready');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async key=>{
 await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return ${key==='zoneTarget'?"!!(await loadMatch())?.pendingZoneTarget":`(await loadMatch())?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)}`};`,10000,'choice autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until(`return ${key==='zoneTarget'?"!!window.__chuckle?.state?.pendingZoneTarget":`window.__chuckle?.state?.pendingResolutionChoice?.resumeKey===${JSON.stringify(key)}`};`,10000,'choice restored');
};
const shot=async name=>{await mkdir('tmp/announced-reanimation',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/announced-reanimation/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
const chooseTarget=async(name,side='player')=>{await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
 await cdp.until("return window.__chuckle.do.prompt()?.kind!=='zoneTarget';",5000,'target announced');};
const firstChapter=async()=>{
 await progress("s.pendingAsEntersChoice?.kind==='chapter'",'Gix starting chapter');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Chapter 1 —')).click();");
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);",5000,'chapter selected');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
};
const activate=async()=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(priestName)});`);await prompt('zoneTarget');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:[priestName],graveyard:['Anger','Mountain']});await activate();let s=await raw();
 assert.equal(s.playerLife,40);assert.equal(s.playerBattlefield.some(c=>c.name===priestName),true);assert.equal(s.stack.length,0);
 await shot('priest-target');await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/Cancel/.test(b.textContent)).click();");
 s=await raw();assert.equal(s.playerLife,40);assert.equal(s.playerBattlefield.some(c=>c.name===priestName),true);
 await activate();await chooseTarget('Anger');s=await raw();
 assert.equal(s.playerLife,37);assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerGraveyard.some(c=>c.name===priestName),true);
 assert.ok(s.stack.at(-1).targetGraveyardObjectId);await restore();await finish();s=await raw();
 assert.equal(s.playerBattlefield[0].name,'Anger');assert.equal(s.playerLife,37);
 console.log('PASS: Priest chooses or cancels its graveyard target before payment, then restores the paid ability and reanimates once.');

 await load({battlefield:[priestName,'Island'],graveyard:['Anger'],hand:['Stifle']});await activate();await chooseTarget('Anger');
 await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'counter committed');
 await finish();s=await raw();assert.equal(s.playerLife,37);assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),false);
 assert.equal(s.playerGraveyard.some(c=>c.name===priestName),true);
 console.log('PASS: Stifle counters the paid reanimation without refunding Priest’s life or sacrifice.');

 await load({hand:[gixName],mana:{B:2,C:3}},{ai3:{...empty,hand:['Anger','Daretti, Scrap Savant','Mountain']}});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(gixName)});`);await firstChapter();await chooseTarget('AI3','ai3');
 await progress("s.pendingResolutionChoice?.resumeKey==='revealedHandDiscard'",'revealed hand');s=await raw();
 assert.deepEqual(s.pendingResolutionChoice.cards.map(c=>c.name),['Anger','Daretti, Scrap Savant']);
 assert.ok(s.pendingResolutionChoice.prompt.includes('Mountain'));assert.equal(s.ai3Hand.length,3);
 await restore();await resume('revealedHandDiscard');await shot('gix-hand-choice');await cards(['Daretti, Scrap Savant']);await finish();s=await raw();
 assert.deepEqual(s.ai3Hand.map(c=>c.name),['Anger','Mountain']);assert.equal(s.ai3Graveyard[0].name,'Daretti, Scrap Savant');
 console.log('PASS: Gix chapter I announces an opponent, reveals the entire hand and restores the controller’s legal discard choice through ordinary Resume.');

 await load({battlefield:[{name:gixName,counters:{lore:2}}]},{phase:'draw',ai3:{...empty,graveyard:['Anger','Mountain']}});
 await cdp.evaluate('window.__chuckle.do.nextStep();');await prompt('zoneTarget');await restore();await chooseTarget('Anger','ai3');
 s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name===gixName),true);assert.ok(s.stack.at(-1).targetGraveyardObjectId);
 await restore();await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Anger');assert.equal(s.playerBattlefield[0].owner,'ai3');
 assert.equal(s.playerGraveyard.some(c=>c.name===gixName),true);assert.equal(s.ai3Graveyard.some(c=>c.name==='Anger'),false);
 console.log('PASS: Gix chapter III targets the third opponent’s graveyard before priority and preserves ownership on return, then sacrifices the completed Saga.');

 await load({hand:[gixName],mana:{B:2,C:3}},{ai3:{...empty,hand:['Mountain']}});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(gixName)});`);await firstChapter();await chooseTarget('AI3','ai3');await finish();s=await raw();
 assert.equal(s.ai3Hand.length,1);assert.ok(s.logHistory.some(l=>l.startsWith('[Reveal]')&&l.includes('Mountain')));
 console.log('PASS: A revealed hand with no eligible discard finishes without an impossible choice.');
}finally{cdp.close();}
