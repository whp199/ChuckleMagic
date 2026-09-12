// Human search choices, paid X and sacrifice-derived limits through real controls.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const cards=[...await fixture('included-precons'),...await fixture('edhrec-search-finish')];
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(), state=()=>cdp.evaluate('return window.__chuckle.state;');
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player})});`);
const cast=name=>cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
const search=()=>cdp.until(`const s=window.__chuckle.state;if(s.isSearchingLibrary)return true;if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`,20000,'search choices');
const finds=()=>cdp.evaluate('return [...document.querySelectorAll("[data-search-card]")].map(c=>c.dataset.searchCard);');
const confirm=async(name)=>{
  if(name){await cdp.evaluate(`document.querySelector('[data-search-card="${name}"]').click();`);await sleep(100);}
  await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent));if(!b||b.disabled)throw Error('Search confirmation unavailable');b.click();`);
  await cdp.until('return !window.__chuckle.state.isSearchingLibrary;',5000,'completed search');
};
const shot=async name=>{await mkdir(new URL('../tmp/search-finish/',import.meta.url),{recursive:true});const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(new URL('../tmp/search-finish/'+name+'.png',import.meta.url),Buffer.from(r.result.data,'base64'));};
try{
  await openApp(cdp,storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
  for(const pick of ['Grizzly Bears',null]){
    await load({hand:["Green Sun's Zenith"],battlefield:['Forest','Forest','Forest'],library:['Grizzly Bears','Prodigal Sorcerer','Sun Titan','Forest']});
    await cast("Green Sun's Zenith");
    await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'X payment');
    await cdp.evaluate(`const input=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,2);input.dispatchEvent(new Event('input',{bubbles:true}));`);
    await sleep(100);
    for(let i=0;i<3;i++){await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button[aria-pressed="false"]')].find(b=>/^Forest/.test(b.textContent.trim()));if(!b)throw Error('Missing Forest');b.click();`);await sleep(60);}
    await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(!b||b.disabled)throw Error('Payment unavailable');b.click();`);
    await search();assert.deepEqual(await finds(),['Grizzly Bears']);
    if(pick)await shot('zenith-legal-find');
    await confirm(pick);
    const s=await state();
    assert.equal(s.playerBattlefield.some(c=>c.name==='Grizzly Bears'),!!pick);
    assert.ok(s.playerLibrary.some(c=>c.name==="Green Sun's Zenith"));
    assert.ok(!s.playerGraveyard.some(c=>c.name==="Green Sun's Zenith"));
    console.log('PASS: Zenith X=2 offers only the green creature, '+(pick?'enters it':'allows failing to find')+', then shuffles itself into the library.');
  }
  await load({hand:['Eldritch Evolution'],battlefield:['Grizzly Bears'],mana:{G:3},library:['Anger','Sun Titan','Forest']});
  await cast('Eldritch Evolution');
  await cdp.until("return window.__chuckle.do.prompt()?.mode==='sacrifice';",5000,'sacrifice cost');
  await cdp.evaluate(`const c=window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears');document.getElementById('cost-pick-'+c.instanceId).click();`);
  await sleep(100);
  await cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');if(!b||b.disabled)throw Error('Sacrifice unavailable');b.click();`);
  await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Eldritch Evolution');`,5000,'paid Evolution on stack');
  const paid=await state();assert.deepEqual(paid.stack.find(i=>i.card.name==='Eldritch Evolution').costPaid.sacrificed.map(c=>c.manaValue),[2]);
  assert.ok(paid.playerGraveyard.some(c=>c.name==='Grizzly Bears'));
  await search();assert.deepEqual(await finds(),['Anger']);await shot('evolution-paid-limit');await confirm('Anger');
  const result=await state();assert.ok(result.playerBattlefield.some(c=>c.name==='Anger'));assert.ok(result.playerExile.some(c=>c.name==='Eldritch Evolution'));assert.ok(!result.playerGraveyard.some(c=>c.name==='Eldritch Evolution'));
  await writeFile(new URL('../tmp/search-finish/result.json',import.meta.url),JSON.stringify(result,null,2));
  console.log('PASS: Evolution sacrifices before responses, searches up to paid mana value +2, enters the find and exiles itself.');
}finally{cdp.close();}
