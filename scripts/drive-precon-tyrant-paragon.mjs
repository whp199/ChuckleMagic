// Hellkite Tyrant combat/upkeep triggers and Grey Knight Paragon flash targets.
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
  {
    const scenario={...base,name:'tyrant-steal',phase:'declareBlockers',player:{...opp,battlefield:[{name:'Hellkite Tyrant',attacking:'ai3'}]},ai:{...opp,battlefield:['Sol Ring']},ai2:opp,ai3:{...opp,battlefield:['Sol Ring','Arcane Signet','Black Market']}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`const b=document.querySelector('[data-cm-combat-primary=passToDamage] .combat-bar__btn--primary,[data-cm-combat-primary=resolveDamage] .combat-bar__btn--primary');if(b&&!b.disabled){b.click();return true;}return false;`,5000,'combat damage');
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='gainDamagedPlayerArtifacts');`,5000,'Tyrant trigger');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.length;`),3);
    await cdp.until(`const s=window.__chuckle.state;if(s.playerBattlefield.length===3)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'artifact theft');
    assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Battlefield.map(c=>c.name);`),['Black Market']);
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.aiBattlefield.length;`),1);
    console.log('PASS: Human Hellkite Tyrant hits AI3, then its stack trigger steals only AI3’s artifacts.');
  }
  {
    const scenario={...base,name:'tyrant-win',phase:'upkeep',player:{...opp,battlefield:['Hellkite Tyrant',...Array(20).fill('Sol Ring')]},ai:opp,ai2:opp,ai3:opp};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.ability?.interveningIf?.kind==='boardCondition');`,10000,'win trigger');
    assert.equal(await cdp.evaluate(`return !!window.__chuckle.state.gameOver;`),false);
    await cdp.until(`const s=window.__chuckle.state;if(s.gameOver)return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'win resolves');
    assert.equal(await cdp.evaluate(`return window.__chuckle.state.gameOver.winner;`),'player');
    console.log('PASS: Twenty artifacts create a counterable upkeep trigger; the human wins only after it resolves.');
  }
  for(const target of ['Bloodgift Demon','Anger']) {
    const scenario={...base,name:'paragon-'+target,activePlayer:'ai3',priority:'player',phase:'declareBlockers',player:{...opp,hand:['Grey Knight Paragon'],mana:{W:5}},ai:opp,ai2:opp,
      ai3:{...opp,battlefield:[{name:'Bloodgift Demon',attacking:'player'},{name:'Anger',attacking:'player'},'Earth-Cult Elemental']}};
    await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(scenario)});`);
    await cdp.until(`return window.__chuckle.state.playerHand.some(c=>c.name==='Grey Knight Paragon');`,10000,'Paragon load');
    await cdp.evaluate(`window.__chuckle.do.cast('Grey Knight Paragon');`);
    await cdp.until(`const s=window.__chuckle.state;if(window.__chuckle.do.prompt()?.kind==='zoneTarget')return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Paragon target');
    assert.deepEqual((await cdp.evaluate(`return window.__chuckle.do.prompt().candidates;`)).sort(),['Anger','Bloodgift Demon']);
    await cdp.evaluate(`const id=window.__chuckle.state.ai3Battlefield.find(c=>c.name===${JSON.stringify(target)}).instanceId;document.getElementById('cost-pick-'+id).click();`);
    await cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    const zone=target==='Bloodgift Demon'?'ai3Exile':'ai3Graveyard';
    await cdp.until(`const s=window.__chuckle.state;if(s[${JSON.stringify(zone)}].some(c=>c.name===${JSON.stringify(target)}))return true;if(s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`,20000,'Paragon removal');
    console.log('PASS: Human flashes Paragon during AI3’s combat, announces '+target+', then '+(target==='Bloodgift Demon'?'exiles the Demon':'destroys the non-Demon')+'.');
  }
} finally {cdp.close();}
