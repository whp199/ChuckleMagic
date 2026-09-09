import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';

const corpus=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8'));
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',priority_stops:JSON.stringify({mode:'full'})};
for(const card of corpus.cards)storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
// A local creature isolates an explicit colorless cost from unrelated abilities.
const colorless='Chest Colorless Cost Fixture';
storage['scryfall_card_v3_'+colorless.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:colorless,typeLine:'Creature — Construct',rulesText:'',manaCost:'{C}',cmc:1,power:'1',toughness:'1',keywords:[],imageUrl:null,colors:[],colorIdentity:[]});
const phyrexian='Chest Phyrexian Cost Fixture';
storage['scryfall_card_v3_'+phyrexian.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:phyrexian,typeLine:'Creature — Horror',rulesText:'',manaCost:'{B/P}{B/P}',cmc:2,power:'1',toughness:'1',keywords:[],imageUrl:null,colors:['B'],colorIdentity:['B']});
const phyrexianAbility='Phyrexian Ability Cost Fixture';
storage['scryfall_card_v3_'+phyrexianAbility.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({name:phyrexianAbility,typeLine:'Artifact',rulesText:'{B/P}: Draw a card.',manaCost:'{1}',cmc:1,power:null,toughness:null,keywords:[],imageUrl:null,colors:[],colorIdentity:['B']});
const cdp=await connect(),name="Dead Man's Chest",host='Bosh, Iron Golem';
const empty={library:['Forest','Swamp','Island','Mountain','Plains']};
const spoils=['Phyrexian Rager','Forest','Dusk Mangler',colorless,phyrexian,'Plains','Mountain','Swamp','Sol Ring'];
const player={...empty,hand:[name,'Terminate'],mana:{B:3,R:1,C:1},battlefield:['Burnished Hart']};
const load=(extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'dead-mans-chest-controls',phase:'main1',player,ai:empty,ai2:empty,ai3:{library:spoils,battlefield:[host]},...extra})});`);
const prompt=kind=>cdp.until(`return window.__chuckle.do.prompt()?.kind===${JSON.stringify(kind)};`,5000,kind);
const click=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const waitFor=(condition,label)=>cdp.until(`const s=window.__chuckle.state;if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!s.pendingCardPick&&!s.pendingZoneTarget&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,20000,label);
const resolve=()=>waitFor('!s.stack.length&&!s.pendingCardPick&&!s.pendingZoneTarget','resolution');
const stacked=card=>cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell announced');
const targeted=async(card,target=host,side='ai3')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(card)});`);await prompt('targeting');
 await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(target)},${JSON.stringify(side)});`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(card)});`,5000,'spell announced');
};
const resources=()=>cdp.evaluate(`const s=window.__chuckle.state;return {mana:s.playerManaPool,hand:s.playerHand.map(c=>c.name),stack:s.stack.length};`);
const save=()=>cdp.evaluate(`return window.__chuckle.do.save();`);
const reload=spec=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
const chestDeath=async()=>{
 await targeted('Terminate');
 await waitFor(`s.stack.some(i=>i.card.originalCard?.name===${JSON.stringify(name)}&&i.isTrigger)`,'Chest death trigger');
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length+window.__chuckle.state.playerExile.length;`),0);
 await resolve();
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until(`return !!window.__chuckle?.do;`,10000,'boot');
 await load();const before=await resources();
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await prompt('targeting');
 await cdp.evaluate(`window.__chuckle.do.target('Burnished Hart','player');`);
 assert.deepEqual(await resources(),before);assert.equal(await cdp.evaluate(`return window.__chuckle.do.prompt()?.kind;`),'targeting');
 await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(host)},'ai3');`);await stacked(name);await resolve();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)})?.attachedTo===s.ai3Battlefield[0].instanceId;`),true);
 console.log('PASS: Human rejects a friendly host without payment, then casts and attaches Chest to AI3’s creature.');
 const attached=await save();await reload(attached);
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)})?.attachedTo===s.ai3Battlefield[0].instanceId;`),true);
 console.log('PASS: Scenario reload preserves the cross-seat Aura attachment.');
 await chestDeath();
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.map(c=>c.name);`),spoils.slice(0,6));
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerGraveyard.some(c=>c.name===${JSON.stringify(name)})&&s.ai3Exile.filter(c=>!c.typeLine.includes('Land')).every(c=>c.castPermission?.by==='player'&&c.castPermission.anyType&&!c.castPermission.free&&!c.castPermission.includeLands&&!c.castPermission.expiresTurn);`),true);
 console.log('PASS: Killing the enchanted creature creates a separate trigger, then exiles six owner-library cards with a lasting paid casting permission.');
 const exiled=await save();
 await cdp.evaluate(`window.__chuckle.do.openZone('exile','ai3');`);
 await cdp.until(`return [...document.querySelectorAll('[id^="zone-cast-"]')].length===4;`,5000,'nonland casting buttons');
 const buttons=await cdp.evaluate(`return [...document.querySelectorAll('[id^="zone-cast-"]')].map(b=>({text:b.textContent.trim(),title:b.title}));`);
 assert.ok(buttons.every(b=>b.text==='Cast · Any mana'&&b.title.includes('including colorless requirements')));
 await mkdir('tmp/dead-mans-chest',{recursive:true});await writeFile('tmp/dead-mans-chest/exile-permission.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 await click('Close');
 assert.ok(await cdp.evaluate(`return [...document.querySelectorAll('.hand-fan-card')].some(c=>c.textContent.includes('Exile · Any mana'));`));
 console.log('PASS: The exile browser and hand show the any-mana permission; lands have no casting button.');

 const paid=structuredClone(exiled);paid.player.mana={R:3};paid.turn=8;await reload(paid);
 await cdp.evaluate(`window.__chuckle.do.openZone('exile','ai3');`);
 await cdp.evaluate(`const s=window.__chuckle.state,c=s.ai3Exile.find(c=>c.name==='Phyrexian Rager');document.getElementById('zone-cast-'+c.instanceId).click();`);
 await stacked('Phyrexian Rager');await resolve();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name==='Phyrexian Rager');return !!c&&c.owner==='ai3'&&!c.castPermission&&s.playerManaPool.R===0&&!s.ai3Exile.some(c=>c.name==='Phyrexian Rager');`),true);
 console.log('PASS: A later-turn reload retains permission; the human casts a foreign black spell using only red mana and consumes its exile permission.');

 const explicit=structuredClone(exiled);explicit.player.mana={G:1};await reload(explicit);
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(colorless)});`);await stacked(colorless);await resolve();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerBattlefield.some(c=>c.name===${JSON.stringify(colorless)})&&s.playerManaPool.G===0;`),true);
 console.log('PASS: Any-type permission pays an explicit colorless requirement with green mana through the human casting path.');

 for(const [choices,mana,life,leftover] of [[['mana','mana'],2,40,0],[['life','life'],2,36,2],[['mana','life'],2,38,1],[['auto','auto'],1,38,0]]){
  const spec=structuredClone(exiled);spec.player.mana={R:mana};await reload(spec);
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(phyrexian)});`);await prompt('manaPayment');
  for(let i=0;i<choices.length;i++)await cdp.evaluate(`const s=document.querySelector('[data-phyrexian-choice="${i}"]');s.value=${JSON.stringify(choices[i])};s.dispatchEvent(new Event('change',{bubbles:true}));`);
  if(choices[0]==='life')await writeFile('tmp/dead-mans-chest/phyrexian-payment.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  assert.equal(await cdp.evaluate(`return document.querySelector('[role="dialog"] [role="status"]').textContent;`),`This payment uses ${40-life} life.`);
  await cdp.evaluate(`const b=[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent.includes('& Cast'));if(!b||b.disabled)throw Error('payment unavailable');b.click();`);
  await stacked(phyrexian);await resolve();
  assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.playerManaPool.R,s.playerBattlefield.some(c=>c.name===${JSON.stringify(phyrexian)})];`),[life,leftover,true]);
  console.log('PASS: Human Phyrexian '+choices.join('/')+' choice pays exactly the selected mana and life from exile.');
 }
 const cancelPhyrexian=structuredClone(exiled);cancelPhyrexian.player.mana={R:2};await reload(cancelPhyrexian);const beforePhyrexian=await save();
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(phyrexian)});`);await prompt('manaPayment');
 await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape'});
 await cdp.until(`return !window.__chuckle.do.prompt();`,5000,'Phyrexian cancellation');
 assert.deepEqual((await save()).ai3.exile,beforePhyrexian.ai3.exile);assert.deepEqual((await save()).player,beforePhyrexian.player);
 console.log('PASS: Escape cancels Phyrexian payment without spending mana or life or consuming the exile permission.');

 await load({player:{...empty,battlefield:[phyrexianAbility],mana:{B:1}}});
 await cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(phyrexianAbility)});`);await prompt('manaPayment');
 await cdp.evaluate(`const s=document.querySelector('[data-phyrexian-choice="0"]');s.value='life';s.dispatchEvent(new Event('change',{bubbles:true}));`);
 await click('Pay 2 life & Activate');
 await waitFor('s.playerHand.length===1','Phyrexian ability draw');
 assert.deepEqual(await cdp.evaluate(`const s=window.__chuckle.state;return [s.playerLife,s.playerManaPool.B,s.playerHand[0].name];`),[38,1,'Forest']);
 console.log('PASS: A human activated ability offers its Phyrexian choice even with matching mana available and preserves that mana when life is chosen.');

 const costed=structuredClone(exiled);costed.player.mana={R:7};await reload(costed);
 await cdp.evaluate(`window.__chuckle.do.cast('Dusk Mangler');`);await prompt('castCost');
 await cdp.evaluate(`const b=document.querySelector('[data-additional-cost-option="2"]');if(!b||b.disabled)throw Error('life alternative missing');b.click();`);
 await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Dusk Mangler');`,5000,'additional cost cast');
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerLife===36&&s.playerManaPool.R===0&&!s.ai3Exile.some(c=>c.name==='Dusk Mangler');`),true);
 console.log('PASS: Casting from Chest’s exile permission still pays Dusk Mangler’s additional life cost.');

 const shortage=structuredClone(exiled);shortage.player.mana={};await reload(shortage);const unspent=await save();
 await cdp.evaluate(`window.__chuckle.do.cast('Phyrexian Rager');`);await prompt('manaPayment');await click('Cancel');
 assert.deepEqual((await save()).ai3.exile,unspent.ai3.exile);assert.deepEqual(await resources(),{mana:await cdp.evaluate(`return window.__chuckle.state.playerManaPool;`),hand:[],stack:0});
 console.log('PASS: Cancelling a mana shortage leaves the foreign exiled card and its permission intact.');

 const timing=structuredClone(exiled);timing.activePlayer='ai2';timing.priority='player';timing.player.mana={R:7};await reload(timing);const timed=await resources();
 await cdp.evaluate(`window.__chuckle.do.cast('Phyrexian Rager');`);assert.deepEqual(await resources(),timed);
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.some(c=>c.name==='Phyrexian Rager');`),true);
 console.log('PASS: The lasting permission does not let the human cast a nonflash creature during an opponent’s turn.');

 await load({player:{...player,library:spoils},ai3:{...empty,battlefield:[{name:host,owner:'player',counters:{'+1/+1':2}}]}});
 await targeted(name);await resolve();await chestDeath();
 assert.deepEqual(await cdp.evaluate(`return window.__chuckle.state.playerExile.map(c=>c.name);`),spoils.slice(0,8));
 assert.equal(await cdp.evaluate(`return window.__chuckle.state.ai3Exile.length;`),0);
 console.log('PASS: An opponent-controlled creature owned by the human exiles from the human’s library using its last power including counters.');

 await load({player:{...player,hand:[name,'Mind Flayer'],mana:{B:2,C:5,U:3}}});
 await targeted(name);await resolve();await cdp.evaluate(`window.__chuckle.do.cast('Mind Flayer');`);
 await stacked('Mind Flayer');
 await waitFor("window.__chuckle.do.prompt()?.kind==='targeting'",'control trigger target');await cdp.evaluate(`window.__chuckle.do.target(${JSON.stringify(host)},'ai3');`);await resolve();
 assert.equal(await cdp.evaluate(`const s=window.__chuckle.state;return s.playerBattlefield.some(c=>c.name===${JSON.stringify(host)})&&s.playerGraveyard.some(c=>c.name===${JSON.stringify(name)})&&!s.playerBattlefield.some(c=>c.name===${JSON.stringify(name)})&&!s.ai3Exile.length;`),true);
 console.log('PASS: Gaining control of the host puts the now-illegal Aura in its owner’s graveyard without a death trigger.');
}finally{cdp.close();}
