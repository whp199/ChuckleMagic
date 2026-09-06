// Multiplayer recipients through the real activation, casting and target controls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},purse="Bucknard's Everfull Purse";
const cdp=await connect();
try{
  await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
  {
    const scenario={...base,name:'purse-recipient',phase:'main1',player:{...opp,battlefield:[purse],mana:{C:1}},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(purse)});`);
    await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'Purse activated');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield[0].tapped;`),true);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerBattlefield.length;`),1);
    await cdp.until(`const s=window.__chuckle.state;if(s.ai3Battlefield.some(c=>c.name===${JSON.stringify(purse)}))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Purse passes right');
    const done=await cdp.evaluate(`const s=window.__chuckle.state;return {tokens:s.playerBattlefield.filter(c=>c.isToken),purse:s.ai3Battlefield[0],others:s.aiBattlefield.length+s.ai2Battlefield.length};`);
    assert.ok(done.tokens.length>=1&&done.tokens.length<=4);assert.ok(done.tokens.every(c=>c.name==='Treasure Token'&&c.owner==='player'));assert.equal(done.purse.tapped,true);assert.equal(done.purse.owner,'player');assert.equal(done.others,0);
    console.log('PASS: Human pays one and taps the Purse; after priority the d4 creates their Treasures and AI3 receives the tapped Purse.');
  }
  for(const side of ['ai','ai3']){
    const scenario={...base,name:'horror-'+side,phase:'main1',player:{...opp,hand:['Hunted Horror'],mana:{B:2}},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.evaluate(`window.__chuckle.do.cast('Hunted Horror');`);
    await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='zoneTarget')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Horror recipient');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`)).sort(),['AI','AI2','AI3']);
    await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(side.toUpperCase())});`);
    await cdp.until(`const s=window.__chuckle.state;if(s[${JSON.stringify(side+'Battlefield')}].length===2)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Centaurs');
    const done=await cdp.evaluate(`const s=window.__chuckle.state;return {own:s.playerBattlefield.map(c=>c.name),tokens:s[${JSON.stringify(side+'Battlefield')}]};`);
    assert.deepEqual(done.own,['Hunted Horror']);assert.ok(done.tokens.every(c=>c.isToken&&c.owner===side&&c.rulesText.includes('protection from black')));
    console.log('PASS: Human announces '+side.toUpperCase()+' for Hunted Horror; that opponent receives both Centaurs with protection from black.');
  }
}finally{cdp.close();}
