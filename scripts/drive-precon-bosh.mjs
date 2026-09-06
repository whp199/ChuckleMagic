import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const cdp=await connect(),opp={library:['Forest','Swamp','Island']},name='Bosh, Iron Golem';
const load=s=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',ai:opp,ai2:opp,ai3:opp,...s})});`);
const begin=async()=>{
 await cdp.evaluate(`window.__chuckle.do.activate('Bosh, Iron Golem');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost';`,5000,'artifact cost choice');
 await cdp.evaluate(`window.__chuckle.do.payCost('Sol Ring');`);await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'announced damage target');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Sol Ring');`),true);
};
const choice=async(label)=>{
 await cdp.until(`return window.__chuckle.state.pendingResolutionChoice?.labels.some(l=>l.includes(${JSON.stringify(label)}));`,5000,label);
 await cdp.evaluate(`const label=window.__chuckle.state.pendingResolutionChoice.labels.find(l=>l.includes(${JSON.stringify(label)}));[...document.querySelectorAll('button')].find(b=>b.innerText===label).click();`);
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();`);
};
const resolveAll=()=>cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&!s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'damage resolves');
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 const player={...opp,battlefield:[name,'Sol Ring'],mana:{C:3,R:1}};
 await load({name:'bosh-cancel',player});await begin();await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Cancel').click();`);
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'cancel target');assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.length;`),2);assert.deepEqual(await cdp.evaluate(`const m=window.__chuckle.state.playerManaPool;return [m.C,m.R];`),[3,1]);
 console.log('PASS: Human cancels Bosh target selection without sacrificing the selected artifact or spending mana.');
 await load({name:'bosh-player-target',player});await begin();await cdp.evaluate(`window.__chuckle.do.zoneTarget('AI3');`);
 await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Bosh on stack');assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack[0].targetCardId;`),'ai3');assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),40);await resolveAll();assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Life;`),39);
 console.log('PASS: Human announces AI3 before payment; Bosh deals the sacrificed artifact’s mana value after priority.');
 await load({name:'bosh-bracers',player:{...player,mana:{C:4,R:1},battlefield:[name,'Sol Ring',{name:"Battlemage's Bracers",attachedToName:name}]}});await begin();await cdp.evaluate(`window.__chuckle.do.zoneTarget('AI');`);
 await cdp.until(`const s=window.__chuckle.state;if(s.pendingResolutionChoice)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Bracers payment');await choice('Pay {1}');await choice('Target AI3');
 await cdp.until(`return !window.__chuckle.state.pendingResolutionChoice;`,5000,'copy target committed');assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.stack.map(i=>i.targetCardId);`),['ai','ai3']);await resolveAll();
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.aiLife,s.ai2Life,s.ai3Life,s.playerGraveyard.filter(c=>c.name==='Sol Ring').length];`),[39,40,39,1]);
 console.log('PASS: Human retargets the Bracers copy to AI3; each announced player takes one damage from one sacrifice.');
}finally{cdp.close();}
