// Local browser regressions for ward, counter removal, and target/attack triggers.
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
  const empty={battlefield:[],library:['Forest','Swamp']};
  for (const pay of [true,false]) {
    const scenario={...vrondiss,name:'ward-'+pay,phase:'main1',player:{hand:['Terminate'],mana:{B:1,R:1,C:2},library:['Forest']},ai:empty,ai2:empty,ai3:{...empty,battlefield:['Bronze Guardian']}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Terminate');`,10000,'ward load');
    await cdp.evaluate(`window.__chuckle.do.cast('Terminate');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Terminate target');
    await cdp.evaluate(`window.__chuckle.do.target('Bronze Guardian','ai3');`);
    await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'separate ward trigger');
    assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return {B:s.playerManaPool.B,R:s.playerManaPool.R,C:s.playerManaPool.C,ward:s.stack[1].ward.cost};`),{B:0,R:0,C:2,ward:2});
    await cdp.until(`if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;const s=window.__chuckle.state;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'ward payment');
    await cdp.evaluate(`window.__chuckle.do.choose(${pay?0:1});`);
    await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Terminate'))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'ward outcome');
    assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return {present:s.ai3Battlefield.some(c=>c.name==='Bronze Guardian'),mana:s.playerManaPool.C};`),{present:!pay,mana:pay?0:2});
    console.log('PASS: human Terminate '+(pay?'pays ward and destroys Guardian':'declines ward and is countered after spending casting mana')+'.');
  }
  const regent={...vrondiss,name:'regent-target',phase:'main1',player:{hand:['Terminate'],mana:{B:1,R:1},library:['Forest']},ai:empty,ai2:empty,ai3:{...empty,battlefield:['Thunderbreak Regent']}};
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(regent)});`);
  await cdp.until(`return window.__chuckle.state.ai3Battlefield.some(c=>c.name==='Thunderbreak Regent');`,10000,'Regent load');
  await cdp.evaluate(`window.__chuckle.do.cast('Terminate');`);
  await cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`,5000,'Regent target');
  await cdp.evaluate(`window.__chuckle.do.target('Thunderbreak Regent','ai3');`);
  await cdp.until(`return window.__chuckle.state.stack.length===2;`,5000,'Regent trigger');
  await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length&&s.playerGraveyard.some(c=>c.name==='Terminate'))return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Regent resolves');
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return {life:s.playerLife,regent:s.ai3Graveyard.some(c=>c.name==='Thunderbreak Regent')};`),{life:37,regent:true});
  console.log('PASS: Thunderbreak triggers on the announced Dragon target and deals three before Terminate resolves.');
}
{
  const opp={battlefield:[],library:['Forest','Swamp']};
  for (const mode of [0,1]) {
    const scenario={...vrondiss,name:'tectonic-mode-'+mode,phase:'declareAttackers',player:{battlefield:['Tectonic Giant'],library:['Forest','Sol Ring','Swamp','Island']},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Tectonic Giant');`,10000,'Tectonic load');
    await cdp.evaluate(`window.__chuckle.do.attack('Tectonic Giant','ai3');`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'mode announcement');
    assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.aiLife,s.ai2Life,s.ai3Life,s.playerLibrary.length];`),[40,40,40,4]);
    await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(mode?'Exile two cards and choose one to play through your next turn':'Deal 3 damage to each opponent')});`);
    await cdp.until(`return !window.__chuckle.state.pendingZoneTarget;`,5000,'mode committed');
    if(mode){
      await cdp.until(`if(window.__chuckle.do.prompt()?.kind==='chooseOne')return true;const s=window.__chuckle.state;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'exiled card choice');
      assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerExile.map(c=>c.name);`),['Forest','Sol Ring']);
      await cdp.evaluate(`window.__chuckle.do.choose(0);`);
      await cdp.until(`return !window.__chuckle.do.prompt()&&!window.__chuckle.state.stack.length;`,5000,'exile choice resolves');
      assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerExile.map(c=>!!c.castPermission);`),[true,false]);
      await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main2')return true;const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(s.currentPhase==='declareBlockers'&&b&&!b.disabled)b.click();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,30000,'Tectonic second main');
      await cdp.evaluate(`window.__chuckle.do.playLand('Forest');`);
      await cdp.until(`return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Forest');`,5000,'play exiled Forest');
      console.log('PASS: Tectonic attack announces exile mode, exiles two before choosing, permits exactly one, and plays the chosen land in main two.');
    }else{
      await cdp.until(`const s=window.__chuckle.state;if(s.aiLife===37&&s.ai2Life===37&&s.ai3Life===37)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'Tectonic damage');
      console.log('PASS: Tectonic attack announces damage mode before priority, then deals three to each of three opponents.');
    }
  }
}
} finally {cdp.close();}
