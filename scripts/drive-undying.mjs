import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const precons=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const extra=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/undying.json',import.meta.url),'utf8')).cards.map(c=>({
 name:c.name,typeLine:c.type_line,rulesText:c.oracle_text,manaCost:c.mana_cost,keywords:c.keywords,cmc:c.cmc,power:c.power,toughness:c.toughness}));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of [...precons,...extra])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Forest')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'undying-controls',phase:'main1',priority:'player',player:{...empty,hand:['Young Wolf','Terminate','Terminate','Return to Nature'],mana:{G:8,B:8,R:8},...player},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget&&!s.pendingAsEntersChoice&&!window.__chuckleFlags.commanderChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget&&!s.pendingAsEntersChoice','resolved stack');
const cast=async name=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)})||!!window.__chuckle.do.prompt();`,5000,'cast started');};
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const targeted=async(spell,creature)=>{await cast(spell);await prompt('targeting');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(creature)},'player');`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(spell)});`,5000,'target committed');};
const returnPending=()=>progress("s.stack.some(i=>i.card.keywordReturn?.kind==='undying')",'undying waits for priority');
const capture=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('undying-choice');");assert.ok(saved.state);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);};
const chooseName=async value=>{
 if(!await cdp.evaluate(`return !!document.querySelector('[data-card-name-option="${value}"]');`)){
  await cdp.evaluate(`const input=document.querySelector('#card-name-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Check name').click();");
 }
 await cdp.until(`return !!document.querySelector('[data-card-name-option="${value}"]');`,5000,'new name option');
 await cdp.evaluate(`document.querySelector('[data-card-name-option="${value}"]').click();`);
 await cdp.until("return !document.querySelector('#btn-card-name-confirm')?.disabled;",5000,'confirm name enabled');
 await cdp.evaluate("document.querySelector('#btn-card-name-confirm').click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await cast('Young Wolf');await finish();await targeted('Terminate','Young Wolf');await returnPending();await capture();await finish();
 let s=await raw(),wolf=s.playerBattlefield.find(c=>c.name==='Young Wolf');assert.equal(wolf.counters['+1/+1'],1);assert.equal(wolf.tapped,false);assert.equal(wolf.summoningSickness,true);
 await targeted('Terminate','Young Wolf');await finish();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Young Wolf'),false);assert.equal(s.playerGraveyard.filter(c=>c.name==='Young Wolf').length,1);
 console.log('PASS: A human casts Young Wolf, restores its undying trigger, and returns it once; a later death with its counter stays in the graveyard.');
 await load({battlefield:['Doubling Season']});await cast('Young Wolf');await finish();await targeted('Terminate','Young Wolf');await returnPending();await finish();
 assert.equal((await raw()).playerBattlefield.find(c=>c.name==='Young Wolf').counters['+1/+1'],2);
 console.log('PASS: Undying’s counter is placed during entry and Doubling Season doubles it.');
 await load({battlefield:['Young Wolf']});await targeted('Terminate','Young Wolf');await returnPending();await cast('Return to Nature');await prompt('castModalChoice');await cdp.evaluate('window.__chuckle.do.chooseModes(2);');await prompt('zoneTarget');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Young Wolf','player');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Return to Nature');",5000,'graveyard response committed');await finish();
 s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Young Wolf'),false);assert.equal(s.playerExile.some(c=>c.name==='Young Wolf'),true);
 console.log('PASS: A human exiles the card in response; undying cannot return it or choose another card.');
 for(const method of ['capture','resume']){
  await load({battlefield:[{name:'Phyrexian Revoker',chosenCardName:'Sol Ring'}],hand:['Undying Evil','Terminate']});
  await targeted('Undying Evil','Phyrexian Revoker');await finish();await targeted('Terminate','Phyrexian Revoker');
  await progress('!!s.pendingAsEntersChoice','new name before returning');s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Phyrexian Revoker'),false);
  if(method==='capture')await capture();else{
   await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingAsEntersChoice?.deferredMutation?.mutation.keywordReturn==='undying';",10000,'saved new-name choice');
   await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/i.test(b.textContent));",10000,'Resume match button');
   await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/i.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state.pendingAsEntersChoice;',10000,'restored name choice');
  }
  await chooseName('Arcane Signet');await finish();s=await raw();const returned=s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker');assert.equal(returned.chosenCardName,'Arcane Signet');assert.equal(returned.counters['+1/+1'],1);assert.equal(returned.undying,undefined);
  console.log('PASS: '+method+' preserves a new Revoker name choice during undying; one counter enters with it and the old temporary grant expires.');
 }
 for(const keep of [true,false]){
  const name='Zellix, Sanity Flayer';await load({commander:name,commanderInZone:false,battlefield:[{name,isCommander:true}],hand:['Undying Evil','Terminate']});
  await targeted('Undying Evil',name);await finish();await targeted('Terminate',name);await progress('!!window.__chuckleFlags.commanderChoice','commander destination choice');
  await cdp.evaluate(`const buttons=[...document.querySelectorAll('button')];const b=buttons.find(b=>${keep?"/^Leave It$/i":"/Return to Command Zone/i"}.test(b.textContent));if(!b)throw Error('commander choice unavailable: '+buttons.map(b=>b.textContent));b.click();`);
  await cdp.until('return !window.__chuckleFlags.commanderChoice;',5000,'commander choice committed');await finish();s=await raw();
  assert.equal(s.playerBattlefield.some(c=>c.name===name),keep);assert.equal(s.playerCommandZone.inZone,!keep);
  if(keep)assert.equal(s.playerBattlefield.find(c=>c.name===name).counters['+1/+1'],1);
  console.log('PASS: The human '+(keep?'leaves a commander in the graveyard for undying to return.':'returns a commander to the command zone; undying then has no card to return.'));
 }
 await mkdir('tmp/haunted-one',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/haunted-one/undying-table.png',Buffer.from(shot.result.data,'base64'));
}finally{cdp.close();}
