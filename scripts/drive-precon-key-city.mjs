// Key to the City: human discard, optional target, and upkeep payment.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const opp={library:['Forest','Swamp','Island']};
const cdp=await connect();
try {
  await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
  for(const target of [true,false]) {
    const scenario={...base,name:'key-target-'+target,player:{...opp,battlefield:['Key to the City','Anger'],hand:['Forest']},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Forest');`,10000,'Key load');
    await cdp.evaluate(`window.__chuckle.do.activate('Key to the City');`);
    await cdp.until(`return !!document.getElementById('btn-cost-confirm');`,5000,'discard picker');
    await cdp.evaluate(`document.getElementById('cost-pick-'+window.__chuckle.state.playerHand[0].instanceId).click();`);
    await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind==='zoneTarget';`,5000,'optional target');
    assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield[0].tapped;`),false);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),1);
    assert.equal(await cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`),false);
    if(target)await cdp.evaluate(`const c=window.__chuckle.state.playerBattlefield.find(c=>c.name==='Anger');document.getElementById('cost-pick-'+c.instanceId).click();`);
    await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await cdp.until(`return window.__chuckle.state.stack.length===1;`,5000,'activation');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerGraveyard[0].name;`),'Forest');
    await cdp.until(`const s=window.__chuckle.state;if(!s.stack.length)return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'unblockable resolves');
    assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Anger').unblockable;`),target);
    console.log('PASS: Human discards and chooses '+(target?'one creature':'zero targets')+' before the Key’s costs are paid.');
  }
  for(const pay of [false,true]) {
    const scenario={...base,name:'key-untap-'+pay,activePlayer:'ai3',phase:'end',priority:'player',
      player:{battlefield:[{name:'Key to the City',tapped:true},'Sol Ring'],library:['Anger','Forest','Swamp','Island']},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='payGate')return true;if(s.currentPhase==='untap')window.__chuckle.do.nextStep();else if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'untap trigger payment');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),0);
    await cdp.evaluate(`window.__chuckle.do.chooseModes(${pay?0:1});`);
    await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='payGate';`,5000,'payment answered');
    await cdp.until(`const s=window.__chuckle.state;if(s.currentPhase==='main1')return true;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,20000,'main phase');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.playerHand.length;`),pay?2:1);
    assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Sol Ring').tapped;`),pay);
    console.log('PASS: Key untaps during the turn transition, waits for upkeep, and lets the human '+(pay?'pay two for an extra draw':'decline without paying or drawing an extra card')+'.');
  }
} finally {cdp.close();}
