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
const season={name:'Doubling Season',typeLine:'Enchantment',manaCost:'{4}{G}',cmc:5,
 rulesText:'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.'};
const copy={name:'Copy Enchantment',typeLine:'Enchantment',manaCost:'{2}{U}',cmc:3,
 rulesText:'You may have this enchantment enter as a copy of any enchantment on the battlefield.'};
const stifle={name:'Stifle',typeLine:'Instant',manaCost:'{U}',cmc:1,rulesText:'Counter target activated or triggered ability. (Mana abilities can’t be targeted.)'};
for(const card of [priest,gix,season,copy,stifle])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(player,extra={})=>{const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,
 name:'read-ahead',phase:'main1',activePlayer:'player',priority:'player',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);assert.equal(r.ok,true);};
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice','resolved stack');
const prompt=kind=>progress(`p?.kind===${JSON.stringify(kind)}`,kind);
const cards=async names=>{
 const used={};for(const name of names){const index=used[name]||0;used[name]=index+1;
  await cdp.evaluate(`const c=[...document.querySelectorAll('[role=dialog] [role=button]')].filter(c=>c.getAttribute('aria-label')===${JSON.stringify(name)})[${index}];if(!c)throw Error('Missing choice card');c.click();`);}
 await cdp.until("return !!document.getElementById('btn-cost-confirm')&&!document.getElementById('btn-cost-confirm').disabled;",5000,'cards ready');
 await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const restore=async()=>{const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const r=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(r.ok,true);};
const resume=async()=>{
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingAsEntersChoice?.kind==='chapter';",10000,'chapter autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until("return window.__chuckle?.state?.pendingAsEntersChoice?.kind==='chapter';",10000,'chapter restored');
};
const shot=async name=>{await mkdir('tmp/read-ahead',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/read-ahead/'+name+'.png',Buffer.from(shot.result.data,'base64'));};
const chooseTarget=async(name,side='player')=>{await prompt('zoneTarget');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(name)},${JSON.stringify(side)});`);
 await cdp.until("return window.__chuckle.do.prompt()?.kind!=='zoneTarget';",5000,'target announced');};
const chapter=()=>progress("s.pendingAsEntersChoice?.kind==='chapter'",'starting chapter');
const chooseChapter=async n=>{
 await chapter();await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify('Chapter ')}+${n}+' —'));if(!b)throw Error('chapter unavailable');b.click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>/^Resolve/.test(b.textContent)&&!b.disabled);",5000,'chapter confirmed');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/^Resolve/.test(b.textContent)&&!b.disabled).click();");
 await cdp.until("return !window.__chuckle.state.pendingAsEntersChoice;",5000,'entered');
};
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await chapter();};
const search=async()=>{
 await progress("s.pendingResolutionChoice?.resumeKey==='searchThenLife'",'library selection');assert.equal((await raw()).playerLife,40);
 await restore();await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey==='searchThenLife';",10000,'search autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume search');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until("return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey==='searchThenLife';",10000,'search restored');
 assert.equal((await raw()).playerLife,40);await shot('search-choice');await cards(['Sol Ring']);await finish();
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[gixName],mana:{B:2,C:3}},{ai3:{...empty,graveyard:['Anger']}});await cast(gixName);let s=await raw();
 assert.equal(s.playerBattlefield.length,0);assert.equal(s.playerManaPool.B||0,0);await restore();await resume();await shot('starting-chapter');await chooseChapter(3);
 await chooseTarget('Anger','ai3');s=await raw();assert.equal(s.playerBattlefield[0].counters.lore,3);assert.equal(s.stack.at(-1).card.ability.stage.n,3);
 await restore();await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Anger');assert.equal(s.playerBattlefield[0].owner,'ai3');
 assert.equal(s.playerGraveyard.some(c=>c.name===gixName),true);assert.equal(s.playerLife,40);assert.equal(s.playerHand.length,0);
 console.log('PASS: Casting Gix pauses before entry, restores Read Ahead through capture and ordinary Resume, then starts at III with a separate target and response window.');

 await load({hand:[gixName],mana:{B:2,C:3},library:['Sol Ring',...empty.library]});await cast(gixName);await chooseChapter(2);await search();s=await raw();
 assert.equal(s.playerHand[0].name,'Sol Ring');assert.equal(s.playerLife,37);assert.equal(s.playerBattlefield[0].counters.lore,2);
 console.log('PASS: Starting at II restores its mandatory search through capture and Resume, then takes the card, shuffles and loses three life.');

 await load({hand:[gixName],mana:{B:2,C:3}},{ai3:{...empty,hand:['Anger','Mountain']}});await cast(gixName);await chooseChapter(1);await chooseTarget('AI3','ai3');
 await progress("s.pendingResolutionChoice?.resumeKey==='revealedHandDiscard'",'Gix reveal');await cards(['Anger']);await finish();s=await raw();
 assert.equal(s.ai3Graveyard[0].name,'Anger');assert.equal(s.playerBattlefield[0].counters.lore,1);assert.equal(s.playerLife,40);
 console.log('PASS: Starting at I preserves the announced opponent and controller-chosen revealed-hand discard.');

 await load({battlefield:['Doubling Season'],hand:[gixName],mana:{B:2,C:3},library:['Sol Ring',...empty.library]});await cast(gixName);await chooseChapter(1);
 await search();s=await raw();assert.equal(s.playerBattlefield.find(c=>c.name===gixName).counters.lore,2);assert.equal(s.playerLife,37);
 console.log('PASS: Doubling Season modifies the chosen entry count; only the chapter matching the actual two counters fires.');

 await load({battlefield:['Doubling Season'],hand:[gixName],mana:{B:2,C:3}});await cast(gixName);await chooseChapter(2);await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===gixName),false);assert.equal(s.playerLife,40);assert.equal(s.playerGraveyard.some(c=>c.name===gixName),true);
 console.log('PASS: Entering with four counters skips all printed chapters and sacrifices Gix without a phantom trigger.');

 await load({battlefield:['Island'],hand:[gixName,'Stifle'],mana:{B:2,C:3}},{ai3:{...empty,graveyard:['Anger']}});await cast(gixName);await chooseChapter(3);await chooseTarget('Anger','ai3');
 await cdp.evaluate("window.__chuckle.do.cast('Stifle');");await cdp.until("return window.__chuckle.state.stack.at(-1)?.card.name==='Stifle';",5000,'counter committed');await finish();s=await raw();
 assert.equal(s.playerBattlefield.some(c=>c.name===gixName),false);assert.equal(s.ai3Graveyard[0].name,'Anger');
 console.log('PASS: Stifle counters chapter III and the completed Saga is sacrificed without reanimating anything.');

 await load({battlefield:[{name:gixName,counters:{lore:1}}],hand:['Copy Enchantment'],mana:{U:1,C:2}},{phase:'main2',ai3:{...empty,graveyard:['Anger']}});
 await cdp.evaluate("window.__chuckle.do.cast('Copy Enchantment');");await progress("s.pendingCardPick?.action==='enterAsCopy'",'copy choice');await cdp.evaluate(`window.__chuckle.do.pickCards(${JSON.stringify(gixName)});`);
 await chapter();await chooseChapter(3);await chooseTarget('Anger','ai3');await finish();s=await raw();
 assert.equal(s.playerBattlefield.filter(c=>c.name===gixName).length,1);assert.equal(s.playerBattlefield.find(c=>c.name===gixName).counters.lore,1);
 assert.equal(s.playerBattlefield.some(c=>c.name==='Anger'),true);
 console.log('PASS: Copy Enchantment makes a fresh Read Ahead choice independently of the original Saga’s lore counters.');
}finally{cdp.close();}
