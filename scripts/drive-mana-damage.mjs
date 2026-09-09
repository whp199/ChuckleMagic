import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp,APP_URL,sleep} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const talisman='Talisman of Indulgence',host='Aboleth Spawn',grell='Grell Philosopher';
const reflection={name:'Mana Reflection fixture',typeLine:'Enchantment',rulesText:'If you tap a permanent for mana, it produces twice as much of that mana instead.'};
const gisela={name:'Damage prevention fixture',typeLine:'Enchantment',rulesText:'If a source would deal damage to you or a permanent you control, prevent half that damage, rounded up.'};
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const card of [...cards,reflection,gisela])storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),empty={library:Array(20).fill('Island')};
const raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const load=async({borrow=true,extra=[]}={})=>{
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'mana-damage-timing',phase:'main1',priority:'player',player:{...empty,battlefield:[borrow?host:talisman,...extra],hand:borrow?[grell]:[],mana:{U:10,C:12}},ai:empty,ai2:empty,ai3:{...empty,battlefield:borrow?[talisman]:[]}})});`);
 if(borrow){await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(grell)});`);await progress("s.pendingZoneTarget?.controller==='player'",'Grell target');await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(talisman)},'ai3');`);await progress('!s.stack.length&&!p','Grell grant');}
};
const pick=async(index=1)=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(host)});`);await prompt('abilityPicker');
 await cdp.evaluate(`document.querySelectorAll('[id^=btn-ability-]')[${index}].click();`);
};
const colored=async color=>{await pick();await prompt('manaColor');await cdp.evaluate(`window.__chuckle.do.chooseColor(${JSON.stringify(color)});`);await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(host)}).tapped;`,5000,'immediate mana');};
const tap=async color=>{
 const pending=cdp.evaluate(`window.__chuckle.do.tap(${JSON.stringify(talisman)});`);
 let accepted=false;
 for(let i=0;i<30;i++){await sleep(100);const r=await cdp.send('Page.handleJavaScriptDialog',{accept:true,promptText:color});if(!r.error){accepted=true;break;}}
 assert.equal(accepted,true,'normal tap prompts for mana color');await pending;
 await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(talisman)}).tapped;`,5000,'Talisman tap');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await colored('B');let s=await raw();assert.equal(s.playerManaPool.B,1);assert.equal(s.playerLife,39);assert.equal(s.stack.length,0);
 await mkdir('tmp/mana-timing',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/mana-timing/immediate.png',Buffer.from(shot.result.data,'base64'));
 const saved=await cdp.evaluate("return window.__chuckle.do.capture('mana-damage-paid');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);assert.deepEqual(await raw(),saved.state);
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');const s=await loadMatch();return s?.playerLife===39&&s.playerManaPool.B===1;",10000,'saved mana');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");await cdp.until('return !!window.__chuckle?.state;',10000,'restored mana');s=await raw();assert.equal(s.playerLife,39);assert.equal(s.playerManaPool.B,1);assert.equal(s.stack.length,0);
 console.log('PASS: Borrowed black mana and its one damage resolve immediately and survive exact capture and ordinary Resume match.');
 await load({extra:[reflection.name]});await colored('R');s=await raw();assert.equal(s.playerManaPool.R,2);assert.equal(s.playerLife,39);assert.equal(s.stack.length,0);
 console.log('PASS: The manual color chooser respects Mana Reflection and deals only one damage.');
 await load({extra:[gisela.name]});await colored('B');s=await raw();assert.equal(s.playerManaPool.B,1);assert.equal(s.playerLife,40);assert.equal(s.stack.length,0);
 console.log('PASS: Damage prevention stops the rider while the borrowed mana is still produced.');
 await load();const before=(await raw()).playerManaPool.C;await pick(0);await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(host)}).tapped;`,5000,'colorless tap');s=await raw();assert.equal(s.playerManaPool.C,before+1);assert.equal(s.playerLife,40);assert.equal(s.stack.length,0);
 console.log('PASS: The separate colorless ability produces mana without damage or a stack item.');
 await load({borrow:false});await tap('R');s=await raw();assert.equal(s.playerManaPool.R,1);assert.equal(s.playerLife,39);assert.equal(s.stack.length,0);
 console.log('PASS: The ordinary Talisman tap control selects red mana and applies its damage once.');
 await load({borrow:false});const colorless=(await raw()).playerManaPool.C;await tap('C');s=await raw();assert.equal(s.playerManaPool.C,colorless+1);assert.equal(s.playerLife,40);assert.equal(s.stack.length,0);
 console.log('PASS: The ordinary Talisman tap control selects painless colorless mana.');
}finally{cdp.close();}
