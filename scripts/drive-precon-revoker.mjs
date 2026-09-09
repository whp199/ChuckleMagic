import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';

const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),name='Phyrexian Revoker',opp={library:['Forest','Swamp','Island','Mountain','Plains']};
const load=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'revoker-controls',player:{...opp,hand:[name],mana:{C:6,W:4}},ai:opp,ai2:opp,ai3:opp,...spec})});`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,20000,label);
const resolveAll=()=>waitFor('!s.stack.length&&!s.pendingAsEntersChoice&&!s.pendingCardPick','stack resolves');
const cast=async card=>{await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell cast');};
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable: '+${JSON.stringify(label)});b.click();`);
const confirm=async()=>{await cdp.evaluate(`const b=document.querySelector('#btn-card-name-confirm');if(!b||b.disabled)throw Error('confirmation unavailable');b.click();`);await cdp.until(`return !window.__chuckle.state.pendingAsEntersChoice;`,5000,'name chosen');};
const choose=async value=>{await cdp.evaluate(`const b=[...document.querySelectorAll('[data-card-name-option]')].find(b=>b.dataset.cardNameOption===${JSON.stringify(value)});if(!b)throw Error('name unavailable');b.click();`);await confirm();};
const query=async value=>{await cdp.evaluate(`const input=document.querySelector('#card-name-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));`);await click('Check name');};
const bodies=()=>cdp.evaluate(`return window.__chuckle.state.playerBattlefield.filter(c=>c.name===${JSON.stringify(name)}).map(c=>c.chosenCardName);`);
const resources=()=>cdp.evaluate(`const s=window.__chuckle.state;return {mana:s.playerManaPool,stack:s.stack.length,hand:s.playerHand.map(c=>c.name),grave:s.playerGraveyard.map(c=>c.name),board:s.playerBattlefield.map(c=>[c.name,!!c.tapped,c.attachedTo||null])};`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 // Name inspection is served from the public fixture cache. Autocomplete is
 // irrelevant to these deterministic controls and must not make network calls.
 await cdp.evaluate(`const originalFetch=window.fetch;window.fetch=(url,...args)=>String(url).startsWith('https://api.scryfall.com/cards/autocomplete')?Promise.resolve(new Response(JSON.stringify({data:[]}),{headers:{'Content-Type':'application/json'}})):originalFetch(url,...args);`);
 await load({player:{...opp,battlefield:['Sol Ring'],hand:[name],mana:{C:2}}});
 await cast(name);await waitFor('!!s.pendingAsEntersChoice','name before entry');assert.deepEqual(await bodies(),[]);
 await mkdir('tmp/revoker',{recursive:true});
 await writeFile('tmp/revoker/name-picker.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 await choose('Sol Ring');await resolveAll();assert.deepEqual(await bodies(),['Sol Ring']);
 assert.equal(await cdp.evaluate(`return document.querySelector('[data-chosen-card-name]')?.getAttribute('data-chosen-card-name');`),'Sol Ring');
 const before=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Sol Ring');`);assert.deepEqual(await resources(),before);
 console.log('PASS: Human names Sol Ring before entry, sees its name, and cannot tap it for mana.');
 const saved=await cdp.evaluate(`return window.__chuckle.do.save();`);await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.deepEqual(await bodies(),['Sol Ring']);
 const loaded=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Sol Ring');`);assert.deepEqual(await resources(),loaded);
 console.log('PASS: Scenario reload preserves the chosen name and mana prohibition.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Lightning Greaves'},'Lightning Greaves','Solemn Simulacrum'],mana:{C:5}}});
 const equip=await resources();await cdp.evaluate(`window.__chuckle.do.activate('Lightning Greaves');`);assert.deepEqual(await resources(),equip);
 assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.pendingTarget;`),false);
 console.log('PASS: Named Equipment cannot start an equip activation or spend resources.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Death Tyrant'}],graveyard:['Death Tyrant'],mana:{C:5,B:1}}});
 const grave=await resources();await cdp.evaluate(`window.__chuckle.do.activate('Death Tyrant','graveyard');`);assert.deepEqual(await resources(),grave);
 console.log('PASS: Human graveyard activation is blocked without moving the card or paying mana.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Solemn Simulacrum'},'Solemn Simulacrum'],mana:{C:3}}});
 const manual=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Solemn Simulacrum');`);
 await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Solemn Simulacrum').tapped;`,5000,'manual tap remains available');
 assert.deepEqual(await resources(),{...manual,board:manual.board.map(c=>c[0]==='Solemn Simulacrum'?[c[0],true,c[2]]:c)});
 await cdp.evaluate(`window.__chuckle.do.tap('Solemn Simulacrum');`);await cdp.until(`return !window.__chuckle.state.playerBattlefield.find(c=>c.name==='Solemn Simulacrum').tapped;`,5000,'manual untap');assert.deepEqual(await resources(),manual);
 console.log('PASS: A named nonmana permanent can still be tapped and untapped manually without spending or adding mana.');
 await load({player:{...opp,battlefield:[{name,chosenCardName:'Rakdos Signet'},'Rakdos Signet'],mana:{C:3}}});
 const signet=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Rakdos Signet');`);
 await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Rakdos Signet').tapped;`,5000,'manual costed-source tap');
 assert.deepEqual(await resources(),{...signet,board:signet.board.map(c=>c[0]==='Rakdos Signet'?[c[0],true,c[2]]:c)});
 console.log('PASS: Tapping a named Signet manually produces no mana and does not pay its activation cost.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Sol Ring'},'Sol Ring'],hand:['Terminate'],mana:{B:1,R:1}}});
 const locked=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Sol Ring');`);assert.deepEqual(await resources(),locked);
 await cdp.evaluate(`window.__chuckle.do.cast('Terminate');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Revoker removal target');
 await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(name)},'player');`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Terminate');`,5000,'removal cast');await resolveAll();
 assert.deepEqual(await bodies(),[]);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard.some(c=>c.name===${JSON.stringify(name)});`),true);
 await cdp.evaluate(`window.__chuckle.do.tap('Sol Ring');`);
 await cdp.until(`const s=window.__chuckle.state;return s.playerBattlefield.find(c=>c.name==='Sol Ring').tapped&&s.playerManaPool.C===2;`,5000,'mana activation released');
 console.log('PASS: Destroying Revoker immediately restores the named Sol Ring’s mana ability.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Reconnaissance Mission'}],hand:['Reconnaissance Mission'],mana:{C:2}}});
 const cycling=await resources();await cdp.evaluate(`window.__chuckle.do.cycle('Reconnaissance Mission');`);assert.deepEqual(await resources(),cycling);
 assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt();`),null);
 console.log('PASS: Naming a card blocks cycling from hand without discarding the card, spending mana, or opening a choice.');

 await load({player:{...opp,hand:[name],mana:{C:2}}});await cast(name);await waitFor('!!s.pendingAsEntersChoice','offboard choice');
 await query('Forest');await cdp.until(`return document.querySelector('[role=status]')?.textContent.includes('Choose a nonland');`,5000,'land refused');
 assert.equal(await cdp.evaluate(`return document.querySelector('#btn-card-name-confirm').disabled;`),true);assert.deepEqual(await bodies(),[]);
 await query('Bosh, Iron Golem');await cdp.until(`return !document.querySelector('#btn-card-name-confirm').disabled;`,5000,'outside name verified');await confirm();await resolveAll();assert.deepEqual(await bodies(),['Bosh, Iron Golem']);
 console.log('PASS: Search rejects a land and accepts a verified card absent from every game zone.');

 await load({player:{...opp,battlefield:[{name,chosenCardName:'Sol Ring'},'Sol Ring','Mind Stone'],hand:['Cursed Mirror'],mana:{C:2,R:1}}});
 await cast('Cursed Mirror');await waitFor("s.pendingCardPick?.action==='enterAsCopy'",'Mirror copy');await cdp.evaluate(`window.__chuckle.do.pickCards(${JSON.stringify(name)});`);
 await waitFor('!!s.pendingAsEntersChoice','fresh copied choice');assert.deepEqual(await bodies(),['Sol Ring']);await choose('Mind Stone');await resolveAll();assert.deepEqual(await bodies(),['Sol Ring','Mind Stone']);
 const copies=await resources();await cdp.evaluate(`window.__chuckle.do.tap('Mind Stone');`);assert.deepEqual(await resources(),copies);
 console.log('PASS: Cursed Mirror chooses a fresh name and both independent prohibitions apply.');

 await load({player:{...opp,battlefield:['Sol Ring'],hand:[name,'Mind Stone'],mana:{C:2}}});
 await cast(name);await cdp.evaluate(`window.__chuckle.do.tap('Sol Ring');`);
 await cdp.until(`return window.__chuckle.state.playerManaPool.C===2&&window.__chuckle.state.playerBattlefield[0].floatingFrom?.C===2;`,5000,'mana floated before entry');
 await waitFor('!!s.pendingAsEntersChoice','name after floating');await choose('Sol Ring');await resolveAll();
 await cast('Mind Stone');await resolveAll();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerManaPool.C===0&&!s.playerBattlefield.find(c=>c.name==='Sol Ring').floatingFrom&&s.playerBattlefield.some(c=>c.name==='Mind Stone');`),true);
 console.log('PASS: Human spends mana floated before Revoker entered without activating the locked source again.');
}finally{cdp.close();}
