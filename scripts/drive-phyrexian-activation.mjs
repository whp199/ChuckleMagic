import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const extras=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/phyrexian-activation.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const combined={...extras.cards.find(c=>c.name==='Immolating Souleater'),name:'Combined life costs fixture',rulesText:'{R/P}, Pay 3 life: This creature gets +1/+0 until end of turn.'};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'})};
for(const card of [...corpus.cards,...extras.cards,combined])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(name,life=40,mana={},extra=[])=>{await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'phyrexian-activation-controls',phase:'main1',player:{...empty,life,battlefield:[name,...extra],mana},ai:empty,ai2:empty,ai3:empty})});`);};
const activate=async name=>{await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'Phyrexian payment chooser');};
const choice=async(index,value)=>{await cdp.evaluate(`const el=document.querySelector('[data-phyrexian-choice="${index}"]');if(!el)throw Error('missing Phyrexian selector');el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));`);await cdp.until(`return document.querySelector('[data-phyrexian-choice="${index}"]')?.value===${JSON.stringify(value)};`,5000,'payment choice selected');};
const paymentStatus=()=>cdp.evaluate("return [...document.querySelectorAll('[role=status]')].map(e=>e.textContent).join(' ');");
const enabled=()=>cdp.evaluate("return ![...document.querySelectorAll('button')].find(b=>/Pay.*Activate/.test(b.textContent))?.disabled;");
const button=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const pay=async()=>{await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/Pay.*Activate/.test(b.textContent));if(!b||b.disabled)throw Error('payment disabled');b.click();");await cdp.until("return window.__chuckle.do.prompt()?.kind!=='manaPayment';",5000,'payment accepted');};
const waitStack=()=>cdp.until('return window.__chuckle.state.stack.some(i=>i.card.isAbility);',5000,'ability on stack');
const finish=()=>cdp.until("const s=window.__chuckle.state;if(!s.stack.length&&!window.__chuckle.do.prompt())return true;if(s.priorityPlayer==='player'&&s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;",20000,'activation resolved');
const power=async name=>cdp.evaluate(`const {effectiveStats}=await import('/src/engine/statics.js');const s=window.__chuckle.state;return effectiveStats(s,s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)})).power;`);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load('Immolating Souleater');await activate('Immolating Souleater');await choice(0,'life');
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Pay 2 life & Activate'&&!b.disabled);",5000,'two-life confirmation');
 await pay();await waitStack();assert.equal((await raw()).playerLife,38);assert.equal(await power('Immolating Souleater'),1);await finish();assert.equal(await power('Immolating Souleater'),2);assert.equal((await raw()).playerLife,38);
 console.log('PASS: Souleater pays two life when activated and gains its power only when the ability resolves.');

 for(const value of ['mana','life']){
  await load('Moltensteel Dragon',40,{R:1});await activate('Moltensteel Dragon');await choice(0,value);await pay();await waitStack();await finish();
  const s=await raw();assert.equal(s.playerLife,value==='life'?38:40);assert.equal(s.playerManaPool.R||0,value==='life'?1:0);assert.equal(await power('Moltensteel Dragon'),5);
  console.log('PASS: Human chooses '+(value==='life'?'life while preserving available red mana':'red mana without spending life')+' for Moltensteel Dragon.');
 }

 await load('Lashwrithe',4,{B:1},['Anger']);await activate('Lashwrithe');await choice(0,'mana');await choice(1,'life');await pay();
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='targeting';",5000,'equip target');assert.equal((await raw()).playerLife,4);
 await cdp.evaluate("window.__chuckle.do.target('Anger','player');");await waitStack();assert.equal((await raw()).playerLife,2);await finish();
 let s=await raw();assert.equal(s.playerManaPool.B||0,0);assert.equal(s.playerBattlefield.find(c=>c.name==='Lashwrithe').attachedTo,s.playerBattlefield.find(c=>c.name==='Anger').instanceId);
 console.log('PASS: Lashwrithe pays one black mana and two life for its two symbols after the human chooses an equip target.');

 await load('Lashwrithe',4,{B:1},['Anger']);await activate('Lashwrithe');await choice(0,'mana');await choice(1,'life');await button('Cancel');
 await cdp.until('return !window.__chuckle.do.prompt();',5000,'payment canceled');s=await raw();assert.equal(s.playerLife,4);assert.equal(s.playerManaPool.B,1);assert.equal(s.stack.length,0);
 console.log('PASS: Canceling a mixed Phyrexian payment spends neither mana nor life.');

 await load('Immolating Souleater',1);await activate('Immolating Souleater');await choice(0,'life');assert.equal(await enabled(),false);assert.match(await paymentStatus(),/not have 2 life/i);await button('Cancel');assert.equal((await raw()).playerLife,1);
 console.log('PASS: A one-life player cannot confirm a two-life payment.');

 await load('Immolating Souleater',2);await activate('Immolating Souleater');assert.equal(await enabled(),false);await choice(0,'life');await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Pay 2 life & Activate'&&!b.disabled);",5000,'explicit last-life choice');await button('Cancel');
 console.log('PASS: Automatic payment avoids the last life, while an explicit two-life choice remains available to the human.');

 await load('Immolating Souleater',40,{R:1});const capture=await cdp.evaluate("return window.__chuckle.do.capture('life-lock-payment-fixture');");capture.state.playerProtection={player:{lifeLocked:true,source:'Life-lock fixture'}};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`);await activate('Immolating Souleater');await choice(0,'life');assert.equal(await enabled(),false);assert.match(await paymentStatus(),/life total can't change/i);
 await choice(0,'mana');await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Pay & Activate'&&!b.disabled);",5000,'locked-life mana alternative');
 await mkdir('tmp/phyrexian-activation',{recursive:true});const screen=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/phyrexian-activation/payment-picker.png',Buffer.from(screen.result.data,'base64'));
 await pay();await waitStack();await finish();s=await raw();assert.equal(s.playerLife,40);assert.equal(s.playerManaPool.R||0,0);assert.equal(await power('Immolating Souleater'),2);
 console.log('PASS: A life lock forbids the life payment while still allowing an actual red-mana activation.');

 await load(combined.name,4);await activate(combined.name);await choice(0,'life');assert.equal(await enabled(),false);assert.match(await paymentStatus(),/not have 2 life/i);await button('Cancel');assert.equal((await raw()).playerLife,4);
 console.log('PASS: The human payment chooser reserves a separate three-life cost before offering life for a Phyrexian symbol.');
}finally{cdp.close();}
