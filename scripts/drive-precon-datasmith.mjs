// Two different player targets chosen before the Datasmith's activation costs.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']},name='Cybernetica Datasmith';
const cdp=await connect();
try{
  await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
  for(const [first,second] of [['player','ai3'],['ai3','player'],['ai2','cancel']]){
    const scenario={...base,name:'datasmith-'+first+second,phase:'main1',player:{...opp,battlefield:[name],mana:{U:1}},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'first target');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`)).sort(),['AI','AI2','AI3','PLAYER']);
    await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(first.toUpperCase())});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.candidates?.length===3;`,5000,'second target');
    assert.ok(!(await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`)).includes(first.toUpperCase()));
    assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield[0].tapped;`),false);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.U;`),1);
    if(second==='cancel'){
      await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText==='Cancel');if(!b)throw new Error('Cancel not found');b.click();`);
      await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'cancel');
      assert.equal(await cdp.evaluate(`return window.__chuckle.state.stack.length;`),0);assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield[0].tapped;`),false);assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerManaPool.U;`),1);
      console.log('PASS: Cancelling the second player target spends no mana and leaves Datasmith untapped.');continue;
    }
    await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(second.toUpperCase())});`);
    await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'activation');
    assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.stack[0].targetCardIds;`),[first,second]);
    await cdp.until(`const s=window.__chuckle.state;if(s[${JSON.stringify(second+'Battlefield')}].some(c=>c.name==='Robot Token'))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'draw and robot');
    const done=await cdp.evaluate(`const s=window.__chuckle.state;return {hand:s[${JSON.stringify(first+'Hand')}],robot:s[${JSON.stringify(second+'Battlefield')}].find(c=>c.name==='Robot Token'),source:s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)})};`);
    assert.equal(done.hand.length,1);assert.equal(done.robot.owner,second);assert.ok(done.robot.rulesText.includes("can't block"));assert.equal(done.source.tapped,true);
    console.log('PASS: Human announces '+first.toUpperCase()+' to draw and '+second.toUpperCase()+' to create a Robot, then pays U and taps.');
  }
}finally{cdp.close();}
