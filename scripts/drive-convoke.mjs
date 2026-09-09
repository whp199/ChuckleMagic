import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const extra=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/convoke.json',import.meta.url),'utf8')).cards;
const counters=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/psionic-ritual.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const name='Hour of Reckoning',kasla='Kasla, the Broken Halo',empty={library:Array(20).fill('Island')};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...cards,...extra,...counters])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const soldiers=(count=7,color='W')=>Array.from({length:count},(_,i)=>({name:'Anger',isToken:true,summoningSickness:true,
 tokenCopy:{name:`Soldier ${i+1}`,typeLine:'Token Creature — Soldier',power:'1',toughness:'1',colors:[color],manaCost:'',rulesText:'',keywords:[]}}));
const cdp=await connect(),raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async({player={},ai={},ai2={},ai3={},...rest}={})=>{
 const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'convoke-controls',phase:'main1',priority:'player',player:{...empty,battlefield:soldiers(),hand:[name],mana:{},...player},ai:{...empty,battlefield:['Anger'],...ai},ai2:{...empty,battlefield:['Bastion Protector'],...ai2},ai3:{...empty,battlefield:['Acidic Slime'],...ai3},...rest})});`);assert.equal(result.ok,true);
};
const prompt=async(spellName=name)=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(spellName)});`);await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'convoke payment');};
const pick=async count=>{const ids=await cdp.evaluate('return [...document.querySelectorAll("[data-convoke-card]")].map(b=>b.dataset.convokeCard);');
 for(const id of ids.slice(0,count)){await cdp.evaluate(`document.querySelector('[data-convoke-card="'+${JSON.stringify(id)}+'"]')?.click();`);await sleep(50);}
};
const pay=async()=>{await cdp.evaluate("const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b.disabled)throw new Error('Payment disabled');b.click();");await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)}||i.card.name===${JSON.stringify(kasla)}||i.card.name==='Chord of Calling');`,5000,'paid convoke spell');};
const finish=()=>cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;",25000,'convoke spell resolved');
const shot=async file=>{await mkdir('tmp/convoke',{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(`tmp/convoke/${file}.png`,Buffer.from(r.result.data,'base64'));};
const resume=async()=>{await cdp.until(`const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.stack?.some(i=>i.card.name===${JSON.stringify(name)});`,10000,'paid spell saved');await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'table restored');};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await prompt();await pick(7);await shot('payment');await pay();let s=await raw();assert.equal(s.stack[0].card.convokedBy.length,7);assert.equal(s.playerBattlefield.every(c=>c.tapped),true);await finish();s=await raw();assert.equal(s.playerBattlefield.length,7);assert.equal(s.aiBattlefield.length+s.ai2Battlefield.length+s.ai3Battlefield.length,0);
 console.log('PASS: Human selects seven summoning-sick creatures to convoke Hour, pays no mana, and keeps all tokens while destroying nontoken creatures in every opposing seat.');
 await load({player:{mana:{W:3,C:4}}});await prompt();await pay();s=await raw();assert.equal(s.playerBattlefield.some(c=>c.tapped),false);assert.equal(s.stack[0].card.convokedBy,undefined);await finish();
 console.log('PASS: Human can pay entirely with mana and leave every creature untapped.');
 await load({player:{battlefield:[...soldiers(3),'Sol Ring'],mana:{C:2}}});await prompt();await pick(3);await pay();s=await raw();assert.equal(s.stack[0].card.convokedBy.length,3);assert.equal(s.playerBattlefield.find(c=>c.name==='Sol Ring').tapped,true);assert.equal(s.playerManaPool.C,0);await finish();
 console.log('PASS: The picker combines three white convokers, floating mana and an actual mana source without minting surplus.');
 await load({player:{battlefield:soldiers(7,'G')}});await prompt();await pick(7);assert.equal(await cdp.evaluate("return [...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent)).disabled;"),true);await cdp.evaluate("document.querySelector('[aria-label=\"Cancel payment\"]').click();");s=await raw();assert.equal(s.playerBattlefield.some(c=>c.tapped),false);assert.equal(s.playerHand[0].name,name);
 console.log('PASS: Seven wrong-color creatures cannot pay the white pips, and cancelling spends no resources.');
 await load({player:{battlefield:soldiers(8)}});await prompt();await pick(8);assert.equal(await cdp.evaluate("return [...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent)).disabled;"),true);await cdp.evaluate("[...document.querySelectorAll('[data-convoke-card]')].at(-1).click();");await sleep(100);await pay();assert.equal((await raw()).playerBattlefield.filter(c=>c.tapped).length,7);await finish();
 console.log('PASS: Overpaying by tapping an eighth creature is refused; deselecting it permits the exact payment.');
 await load();await prompt();await pick(7);await cdp.evaluate("document.querySelector('[aria-label=\"Cancel payment\"]').click();");s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerBattlefield.some(c=>c.tapped),false);
 console.log('PASS: Cancelling a fully payable convoke selection leaves the spell in hand and all creatures untapped.');
 await load({player:{hand:[name,'Negate'],mana:{U:2}}});await prompt();await pick(7);await pay();await cdp.evaluate("window.__chuckle.do.cast('Negate');");await cdp.until('return window.__chuckle.state.stack.length===2;',5000,'counterspell');await finish();s=await raw();assert.equal(s.aiBattlefield.length,1);assert.equal(s.playerBattlefield.every(c=>c.tapped),true);
 console.log('PASS: Countering a convoked Hour prevents its wipe while preserving the paid creature taps.');
 for(const restore of ['capture','resume']){
  await load();await prompt();await pick(7);await pay();if(restore==='capture'){const c=await cdp.evaluate("return window.__chuckle.do.capture('paid-convoke');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(c)});`)).ok,true);}else await resume();
  s=await raw();assert.equal(s.stack[0].card.convokedBy.length,7);await finish();assert.equal((await raw()).playerBattlefield.length,7);
  console.log('PASS: '+restore+' preserves the paid spell and its convokers, then resolves without paying a second time.');
 }
 await load({player:{battlefield:[...soldiers(4),'Sanctum Gargoyle','Bastion Protector','Sun Titan']}});await prompt();await pick(7);await pay();await finish();s=await raw();assert.equal(s.playerBattlefield.length,4);assert.equal(s.playerGraveyard.filter(c=>c.typeLine.includes('Creature')).length,3);
 console.log('PASS: Nontoken creatures used to convoke are destroyed too; only the actual tokens survive Hour.');
 await load({player:{hand:[],exile:[{name,castPermission:{by:'player',anyColor:true}}],battlefield:soldiers(7,'G'),mana:{R:3}}});await prompt();await pick(7);assert.equal(await cdp.evaluate("return [...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent)).disabled;"),true);
 await cdp.evaluate("[...document.querySelectorAll('[data-convoke-card]')].slice(4).forEach(b=>b.click());");await sleep(150);await pay();assert.equal((await raw()).playerManaPool.R,0);await finish();
 console.log('PASS: Exile’s any-color mana permission pays white pips with red mana but does not let green creatures convoke those pips.');
 for(const tax of [0,1]){
  const army=soldiers(6+2*tax);army[0].tokenCopy.colors=['U'];army[1].tokenCopy.colors=['R'];
  await load({player:{commander:kasla,commanderTax:tax,hand:[],battlefield:army}});
  await cdp.evaluate("const c=window.__chuckle.state.playerCommandZone.commander;document.getElementById('commander-'+c.instanceId).click();");await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'commander convoke prompt');
  await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Suggest payment').click();");await sleep(100);await pay();s=await raw();assert.equal(s.stack[0].card.convokedBy.length,6+2*tax);assert.equal(s.playerCommandZone.taxCount,tax+1);await finish();assert.ok((await raw()).playerBattlefield.some(c=>c.name===kasla));
  console.log('PASS: Human convokes Kasla from the command zone with tax count '+tax+', including the extra generic commander cost.');
 }
 for(const x of [3,0]){
  await load({player:{hand:['Chord of Calling'],battlefield:soldiers(6,'G'),library:['Burnished Hart','Sun Titan','Forest']}});await prompt('Chord of Calling');
  await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${x});input.dispatchEvent(new Event('input',{bubbles:true}));`);await sleep(100);await pick(3+x);await pay();
  await cdp.until("const s=window.__chuckle.state;if(s.isSearchingLibrary)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;",20000,'Chord search');
  const visible=await cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(el=>el.dataset.searchCard);');
  assert.deepEqual(visible,x===3?['Burnished Hart']:[]);
  if(x===3)await cdp.evaluate("document.querySelector('[data-search-card=\"Burnished Hart\"]').click();");await sleep(100);
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
  await cdp.until('return !window.__chuckle.state.isSearchingLibrary;',5000,'Chord search completed');
  s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Burnished Hart'),x===3);assert.equal(s.playerLibrary.some(c=>c.name==='Sun Titan'),true);
  console.log('PASS: Human convokes Chord at X='+x+' and the tutor enforces its creature and mana-value restrictions.');
 }
}finally{cdp.close();}
