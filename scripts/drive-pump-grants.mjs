import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-pump-grants')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(), state=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,over={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player,...over})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const cast=name=>cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
const target=()=>cdp.evaluate(`window.__chuckle.do.target('Grizzly Bears','player');`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`,30000,label);
const finish=()=>progress('!s.stack.length&&!s.pendingResolutionChoice','resolution');
const x=async n=>{await prompt('manaPayment');await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${n});input.dispatchEvent(new Event('input',{bubbles:true}));`);await sleep(100);await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & (Cast|Activate)/.test(b.textContent));if(!b||b.disabled)throw Error('Payment unavailable');b.click();`);};
const bear=()=>cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name==='Grizzly Bears');const {effectiveStats,computeStatics}=await import('/src/engine/statics.js');const {hasKeywordWithStatics}=await import('/src/services/rules.js');return {stats:effectiveStats(s,c),keywords:['trample','hexproof','indestructible'].filter(k=>hasKeywordWithStatics(c,k,computeStatics(s)))};`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 for(const amount of [0,3]){
  await load({hand:["Tyvar's Stand"],battlefield:['Grizzly Bears'],mana:{G:4},library:['Forest','Forest','Forest']});
  await cast("Tyvar's Stand");await prompt('targeting');await target();await x(amount);await progress(`s.stack.some(i=>i.card.name==="Tyvar's Stand")`,'Stand on stack');await finish();
  assert.deepEqual(await bear(),{stats:{power:2+amount,toughness:2+amount},keywords:['hexproof','indestructible']});
  console.log('PASS: Tyvar’s Stand X='+amount+' targets the human creature, pays X and grants both protections.');
 }
 for(const amount of [0,2]){
  await load({battlefield:['Kessig Wolf Run','Grizzly Bears'],mana:{R:1,G:3},library:['Forest','Forest','Forest']});
  await cdp.evaluate(`window.__chuckle.do.activate('Kessig Wolf Run');`);
  if(await cdp.evaluate("return window.__chuckle.do.prompt()?.kind==='abilityPicker';"))await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Target creature gets/.test(b.textContent));if(!b)throw Error('Activation missing');b.click();`);
  await x(amount);await prompt('targeting');await target();await progress('s.stack.some(i=>i.card.isAbility)','Wolf Run on stack');const s=await state();assert.equal(s.stack.at(-1).xValue,amount);assert.equal(s.playerBattlefield.find(c=>c.name==='Kessig Wolf Run').tapped,true);await finish();
  assert.deepEqual(await bear(),{stats:{power:2+amount,toughness:2},keywords:['trample']});
  console.log('PASS: Kessig Wolf Run X='+amount+' pays, taps, targets and grants trample.');
 }
 await load({battlefield:['Grizzly Bears'],hand:['Craterhoof Behemoth'],mana:{G:8},library:['Forest','Forest','Forest']});await cast('Craterhoof Behemoth');
 await progress("s.stack.some(i=>i.card.isTrigger&&i.card.originalCard?.name==='Craterhoof Behemoth')",'Craterhoof entry response window');
 assert.equal((await bear()).stats.power,2);await finish();assert.equal((await bear()).stats.power,4);assert.deepEqual((await bear()).keywords,['trample']);
 await mkdir(new URL('../tmp/pump-grants/',import.meta.url),{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(new URL('../tmp/pump-grants/craterhoof.png',import.meta.url),Buffer.from(shot.result.data,'base64'));
 console.log('PASS: Craterhoof resolves, stacks its entry trigger, then counts and pumps the two creatures.');
 await load({battlefield:['Goreclaw, Terror of Qal Sisma'],hand:['Craterhoof Behemoth'],mana:{G:6},library:['Forest','Forest','Forest']});await cast('Craterhoof Behemoth');await progress("s.stack.some(i=>i.card.name==='Craterhoof Behemoth')",'discounted creature cast');assert.equal((await state()).playerManaPool.G,0);await finish();
 console.log('PASS: Goreclaw allows an eight-mana creature to be cast for six mana.');
}finally{cdp.close();}
