import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Inquisitorial Rosette',empty={library:['Forest','Island','Swamp','Mountain','Forest']};
const load=extra=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'equip-stack',phase:'main1',player:{...empty,battlefield:[name,'Anger','Steel Hellkite'],mana:{C:3}},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const equip=async(equipment=name,target='Anger')=>{
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(equipment)});`);
 await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Equip target');
 await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},'player');`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.ability?.keyword==='equip');`,5000,'Equip on stack');
};
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,label);
const attachment=equipment=>cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(equipment)});return {host:c?.attachedToName||null,mana:Object.values(s.playerManaPool).filter(v=>typeof v==='number').reduce((n,v)=>n+v,0),stack:s.stack.length};`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await load({});await equip();assert.equal((await attachment(name)).host,null);assert.equal((await attachment(name)).mana,0);
 await waitFor('!s.stack.length','Equip resolved');assert.equal((await attachment(name)).host,'Anger');
 console.log('PASS: Human announces Rosette’s target, pays three once, and receives a response window before attachment.');

 await load({player:{...empty,battlefield:[{name,attachedToName:'Steel Hellkite'},'Anger','Steel Hellkite','Plains'],hand:['Swords to Plowshares'],mana:{C:3}}});
 await equip();assert.equal((await attachment(name)).host,'Steel Hellkite');
 await cdp.until(`return window.__chuckle.state.priorityPlayer==='player';`,5000,'response priority');await cdp.evaluate(`window.__chuckle.do.cast('Swords to Plowshares');`);
 await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'response target');await cdp.evaluate(`window.__chuckle.do.target('Anger','player');`);
 await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'response stacked');await waitFor('!s.stack.length','fizzle');
 assert.equal((await attachment(name)).host,'Steel Hellkite');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile.some(c=>c.name==='Anger');`),true);
 console.log('PASS: Exiling the announced creature in response fizzles Equip and preserves the old attachment.');

 await load({player:{...empty,battlefield:[{name:'Lightning Greaves',attachedToName:'Anger'},'Anger','Steel Hellkite']}});
 await equip('Lightning Greaves','Steel Hellkite');assert.equal((await attachment('Lightning Greaves')).host,'Anger');await waitFor('!s.stack.length','free Equip resolved');
 assert.equal((await attachment('Lightning Greaves')).host,'Steel Hellkite');
 console.log('PASS: Zero-cost Equip still uses the stack and can move Greaves away from its shrouded host.');

 await load({});await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'cancel choice');
 await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Cancel (Esc)');`,5000,'rendered cancel control');
 await cdp.evaluate(`await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));`);
 await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'cancelled');assert.deepEqual(await attachment(name),{host:null,mana:3,stack:0});
 console.log('PASS: Cancelling the target choice spends no mana and creates no stack item.');

 await load({player:{...empty,battlefield:['Skullclamp',"Pilgrim's Eye"],mana:{C:1}}});await equip('Skullclamp',"Pilgrim's Eye");
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==="Pilgrim's Eye");`),true);
 await waitFor(`s.stack.some(i=>i.card.isTrigger&&i.card.originalCard?.name==='Skullclamp')`,'Skullclamp draw trigger');
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerHand.length===0&&s.playerGraveyard.some(c=>c.name==="Pilgrim's Eye");`),true);
 await waitFor('!s.stack.length','draw resolved');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),2);
 console.log('PASS: Skullclamp’s host dies after Equip resolves; a separate response window precedes drawing two cards.');
}finally{cdp.close();}
