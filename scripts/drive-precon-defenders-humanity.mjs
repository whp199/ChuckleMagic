import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Defenders of Humanity',opp={library:['Forest','Swamp','Island']};
const payX=async (x,source=null)=>{
 await cdp.until(`return !!document.querySelector('input[type="number"]');`,5000,'X input');
 await cdp.evaluate(`const input=document.querySelector('input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(String(x))});input.dispatchEvent(new Event('input',{bubbles:true}));`);
 if(source)await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith(${JSON.stringify(source)}));if(!b)throw new Error('Mana source missing');b.click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Pay & (Cast|Activate)/.test(b.innerText));if(!b||b.disabled)throw new Error('Payment unavailable');b.click();`);
};
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'resolve stack');
const tokenCount=()=>cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).length;`);
const load=async(player,phase='main1')=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'defenders-humanity',phase,player,ai:opp,ai2:opp,ai3:opp})});`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await load({...opp,hand:[name],battlefield:['Plains'],mana:{C:12,W:1}});
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await payX(2);
 await cdp.until(`const s=window.__chuckle.state;if(s.stack.length===1&&s.stack[0].isTrigger)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'entry trigger');
 assert.equal(await tokenCount(),0);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await payX(3,'Plains');
 await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'response activation');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.stack[0].card.originalCard.entryX,s.stack[1].xValue,s.playerExile[0]?.name];`),[2,3,name]);
 await resolveAll();assert.equal(await tokenCount(),5);
 assert.equal(await cdp.evaluate(`const {hasKeyword}=await import('/src/services/rules.js');return window.__chuckle.state.playerBattlefield.filter(c=>c.isToken).every(c=>Number(c.power)===2&&Number(c.toughness)===2&&hasKeyword(c,'vigilance'));`),true);
 const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(await tokenCount(),5);
 console.log('PASS: Human casts with X=2, activates with X=3 in response to its entry trigger, and receives five vigilant 2/2s after exiling the source; tokens survive scenario reload.');
 for(const x of [0,2]){
  await load({...opp,battlefield:[name],mana:{C:5,W:1}},'beginCombat');
  await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);await payX(x);await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'activation');
  assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerExile[0]?.name;`),name);await resolveAll();assert.equal(await tokenCount(),x);
  assert.equal(await cdp.evaluate(`return Object.values(window.__chuckle.state.playerManaPool).reduce((n,v)=>n+v,0);`),3-x);
  console.log('PASS: Human activates during beginning of combat with X='+x+', pays all costs, and creates exactly '+x+' tokens.');
 }
 await load({...opp,battlefield:[name,'Sun Titan'],mana:{C:5,W:1}});
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`return document.body.innerText.includes('Activate only if you control no creatures');`,5000,'restriction notice');
 assert.equal(await cdp.evaluate(`return !!document.querySelector('input[type="number"]');`),false);
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.stack.length,s.playerExile.length,s.playerManaPool.C,s.playerManaPool.W];`),[0,0,5,1]);
 console.log('PASS: Controlling a creature prevents activation before the X picker or any cost payment.');
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'defenders-opponent-turn',phase:'main1',activePlayer:'ai3',priority:'player',player:{...opp,battlefield:[name],mana:{C:5,W:1}},ai:opp,ai2:opp,ai3:opp})});`);
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
 await cdp.until(`return document.body.innerText.includes('Activate only during your turn');`,5000,'own-turn restriction');
 assert.equal(await cdp.evaluate(`return !!document.querySelector('input[type="number"]');`),false);
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.stack.length,s.playerExile.length,s.playerManaPool.C,s.playerManaPool.W];`),[0,0,5,1]);
 console.log('PASS: An opposing turn prevents activation even when the human has priority and controls no creatures.');
}finally{cdp.close();}
