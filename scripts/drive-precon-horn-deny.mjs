// Deny the Witch and Herald’s Horn player flows.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const vrondiss=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect();
try{await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(vrondiss)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');

{
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'deny-witch-rider',activePlayer:'ai3',priority:'player',player:{...opp,battlefield:['Anger','Phyrexian Rager'],hand:['Deny the Witch'],mana:{W:1,U:1,B:1,C:1}},ai:opp,ai2:opp,ai3:opp,stack:[{card:'Sol Ring',controller:'ai3'}]};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Deny the Witch');`,10000,'Deny load');
 await cdp.evaluate(`window.__chuckle.do.cast('Deny the Witch');`);
 await cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='zoneTarget'){window.__chuckle.do.zoneTarget(p.candidates[0]);return false;}return window.__chuckle.state.stack.length===2;`,10000,'Deny cast');
 await cdp.until(`const s=window.__chuckle.state;if(s.ai3Life===38&&s.stack.length===0)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Deny resolution');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Graveyard[0].name;`),'Sol Ring');
 console.log('PASS: Deny the Witch counters an opponent’s spell and that opponent loses two life.');
}
{
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'horn-type-discount',player:{...opp,hand:["Herald's Horn",'Phyrexian Rager'],mana:{C:1,B:4}},ai:opp,ai2:opp,ai3:opp};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==="Herald's Horn");`,10000,'Horn load');
 await cdp.evaluate(`window.__chuckle.do.cast("Herald's Horn");`);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingAsEntersChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Horn type choice');
 await cdp.evaluate(`const input=document.querySelector('input[aria-label="Search creature types"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Horror');input.dispatchEvent(new Event('input',{bubbles:true}));`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Horror');if(!b)throw Error('no Horror choice');b.click();`);
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Resolve (1 / 1)'));if(!b)throw Error('no confirm');b.click();`);
 await cdp.until(`return !window.__chuckle.state.pendingAsEntersChoice;`,5000,'type chosen');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].chosenType;`),'Horror');
 await cdp.evaluate(`window.__chuckle.do.cast('Phyrexian Rager');`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Phyrexian Rager');`,5000,'discounted Rager');
 assert.equal(await cdp.evaluate(`const p=window.__chuckle.state.playerManaPool;return (p.C||0)+(p.B||0);`),0);
 console.log('PASS: human chooses Horror for the Horn and spends only two mana on Phyrexian Rager.');
}
for(const choice of [0,1]) {
 const opp={library:['Forest','Swamp','Island']};
 const scenario={...vrondiss,name:'horn-upkeep-'+choice,phase:'upkeep',player:{battlefield:[{name:"Herald's Horn",chosenType:'Horror'}],library:['Phyrexian Rager','Forest','Swamp']},ai:opp,ai2:opp,ai3:opp};
 await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
 await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Horn upkeep choice');
 assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt().labels[0].includes('Phyrexian Rager');`),true);
 await cdp.evaluate(`window.__chuckle.do.choose(${choice});`);
 await cdp.until(`return !window.__chuckle.do.prompt()&&window.__chuckle.state.stack.length===0&&window.__chuckle.state.currentPhase==='main1';`,10000,'Horn upkeep and normal draw');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerHand.length,s.playerLibrary.length];`),choice===0?[2,1]:[1,2]);
 console.log('PASS: Horn upkeep '+(choice===0?'reveals the Horror and takes it':'leaves the Horror on top')+'.');
}
}finally{cdp.close();}
