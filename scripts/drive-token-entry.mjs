// Human token creation, copy replacement, and exact-resume controls.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL} from './lib/cdp.mjs';
const records=[];
for(const file of ['included-precons','aura-entry-extras','token-entry-extras'])records.push(...JSON.parse(await readFile(new URL(`../src/engine/__tests__/fixtures/${file}.json`,import.meta.url),'utf8')).cards);
records.push({name:'Treasure',typeLine:'Token Artifact — Treasure',rulesText:'{T}, Sacrifice this artifact: Add one mana of any color.',manaCost:'',cmc:0},
 {name:'Food',typeLine:'Token Artifact — Food',rulesText:'{2}, {T}, Sacrifice this artifact: You gain 3 life.',manaCost:'',cmc:0});
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of records)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Island','Swamp','Mountain','Plains']},host='Bosh, Iron Golem';
const token=(name,extra={})=>({name,isToken:true,...extra});
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'token-entry-controls',phase:'main1',player:empty,ai:empty,ai2:empty,ai3:empty,...extra})});`);
const state=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p?.kind==='mayGate'){window.__chuckle.do.chooseModes(0);return false;}if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick)window.__chuckle.do.pass();return false;`,20000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingAsEntersChoice&&!s.pendingCardPick','finished token creation');
const harvest=async()=>{await cdp.evaluate(`window.__chuckle.do.cast('Second Harvest');`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Second Harvest');`,5000,'Second Harvest on stack');};
const pick=async name=>{await progress(`p?.kind==='cardPick'`,'copy replacement choice');await cdp.evaluate(name?`window.__chuckle.do.pickCards(${JSON.stringify(name)});`:`window.__chuckle.do.declinePick();`);};
const choose=async(kind,value)=>{await progress(`s.pendingAsEntersChoice?.kind===${JSON.stringify(kind)}`,'entry '+kind);await click(value);await click('Resolve (1 / 1)');};
const chooseHost=async()=>{await progress(`s.pendingAsEntersChoice?.kind==='auraAttachment'`,'token attachment');await cdp.evaluate(`const s=window.__chuckle.state,h=s.ai3Battlefield.find(c=>c.name===${JSON.stringify(host)});document.getElementById('cost-pick-'+h.instanceId).click();`);await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);await finish();};
const restore=async()=>{const saved=await cdp.evaluate(`return window.__chuckle.do.capture('token-entry-resume');`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.deepEqual(await state(),saved.state);return saved;};
const player=(battlefield)=>({...empty,battlefield,hand:['Second Harvest'],mana:{G:2,C:2}});
const spellOnce=s=>assert.equal(s.playerGraveyard.filter(c=>c.name==='Second Harvest').length,1);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({player:player([token('Copy Enchantment'),'Warlock Class'])});await harvest();await progress(`p?.kind==='cardPick'`,'token clone');await restore();
 await pick('Warlock Class');await finish();let done=await state();assert.deepEqual(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name),['Copy Enchantment','Warlock Class']);spellOnce(done);
 console.log('PASS: Second Harvest copies an uncopied Copy Enchantment token through a restored human choice.');

 await load({player:player([token('Copy Enchantment')]),ai3:{...empty,battlefield:[host,{name:'Shiny Impetus',attachedToName:host}]}});await harvest();await pick('Shiny Impetus');await progress(`p?.kind==='auraAttachment'`,'copied Aura');await restore();await chooseHost();done=await state();
 assert.equal(done.playerBattlefield.find(c=>c.name==='Shiny Impetus')?.attachedTo,done.ai3Battlefield[0].instanceId);spellOnce(done);
 console.log('PASS: A copied token chooses its Aura attachment before entering and resumes that choice exactly.');

 await load({player:player([token('Copy Enchantment')]),ai3:{...empty,battlefield:[host,{name:'Endless Evil',attachedToName:host}]}});await harvest();await pick('Endless Evil');await finish();done=await state();
 assert.deepEqual(done.playerBattlefield.map(c=>c.name),['Copy Enchantment']);spellOnce(done);
 console.log('PASS: A token copying Endless Evil without a friendly creature is not created; Second Harvest finishes once.');

 await load({player:player([token('Copy Enchantment'),'Parallel Lives','Warlock Class']),ai3:{...empty,battlefield:[host,{name:'Indomitable Might',attachedToName:host}]}});await harvest();await pick('Warlock Class');
 assert.equal((await state()).playerBattlefield.filter(c=>c.isToken).length,1);await pick('Indomitable Might');await chooseHost();done=await state();
 assert.deepEqual(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name),['Copy Enchantment','Warlock Class','Indomitable Might']);spellOnce(done);
 console.log('PASS: Parallel Lives creates two token copies that choose different forms before either new token enters.');

 for(const takeCopy of [true,false]){
  await load({player:player([token('Treasure'),token('Food'),'Esix, Fractal Bloom','Burnished Hart'])});await harvest();await progress(`p?.kind==='cardPick'&&p.action==='esixCopy'`,'Esix replacement');await restore();
  await pick(takeCopy?'Burnished Hart':null);await finish();done=await state();const names=done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name);spellOnce(done);
  assert.deepEqual(names,takeCopy?['Treasure','Food','Burnished Hart','Burnished Hart']:['Treasure','Food','Treasure','Food']);
  console.log('PASS: One restored Esix choice '+(takeCopy?'replaces both different tokens with Burnished Hart copies.':'declines replacement and preserves both original token definitions.'));
 }

 await load({player:player([token('Roaming Throne',{chosenType:'Dragon'}),token('Roaming Throne',{chosenType:'Wurm'})])});await harvest();await progress(`s.pendingAsEntersChoice?.kind==='creatureType'`,'first type choice');
 const saved=await cdp.evaluate(`return window.__chuckle.do.capture('token-type-choice');`);await click('Elf');await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
 assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Elf')?.getAttribute('aria-pressed');`),'false');
 await choose('creatureType','Elf');assert.equal((await state()).playerBattlefield.filter(c=>c.isToken).length,2);await restore();
 await mkdir('tmp/token-entry',{recursive:true});await writeFile('tmp/token-entry/type-picker.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 await choose('creatureType','Astartes');await finish();done=await state();assert.deepEqual(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.chosenType),['Dragon','Wurm','Elf','Astartes']);spellOnce(done);
 console.log('PASS: Both Roaming Throne copies choose fresh types before entry; exact reload clears an unconfirmed selection and preserves a confirmed one.');

 for(const [name,kind,value,field] of [['Coldsteel Heart','color','Blue','chosenColor'],['Outpost Siege','mode','Dragons','chosenMode']]){
  await load({player:player([token(name)])});await harvest();await progress(`s.pendingAsEntersChoice?.kind===${JSON.stringify(kind)}`,'token '+kind);await restore();await choose(kind,value);await finish();done=await state();
  assert.equal(done.playerBattlefield.filter(c=>c.name===name).at(-1)[field],value);if(name==='Coldsteel Heart')assert.equal(done.playerBattlefield.at(-1).tapped,true);spellOnce(done);
  console.log('PASS: A restored '+name+' token chooses '+value+' before entering.');
 }

 await load({player:player([token('Copy Enchantment'),'Warlock Class'])});await harvest();await progress(`p?.kind==='cardPick'`,'clone before autosave');
 const id=(await state()).pendingCardPick.pickId;
 await cdp.until(`return JSON.parse(localStorage.getItem('chucklemagic_save_v1')||'null')?.gameState.pendingCardPick?.pickId===${JSON.stringify(id)};`,5000,'saved token copy request');
 await cdp.navigate(APP_URL);await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Resume match');`,10000,'resume button');await click('Resume match');
 await cdp.until(`return window.__chuckle?.state.pendingCardPick?.pickId===${JSON.stringify(id)};`,10000,'resumed token choice');await pick('Warlock Class');await finish();done=await state();
 assert.equal(done.playerBattlefield.filter(c=>c.isToken).length,2);spellOnce(done);
 console.log('PASS: Ordinary autosave and Resume match preserve an unanswered token copy without repeating payment or creation.');
}finally{cdp.close();}
