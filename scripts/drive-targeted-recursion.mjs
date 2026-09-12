import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-targeted-recursion')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,ai3={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:{...empty,...ai3}})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const target=async(name,chosen,seat='player')=>{
 await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await progress("p?.kind==='zoneTarget'",'graveyard target');
 await cdp.evaluate(`window.__chuckle.do.zoneTarget(${JSON.stringify(chosen)},${JSON.stringify(seat)});`);
 if(name==='Noxious Revival'){
  await progress("p?.kind==='manaPayment'",'Phyrexian payment');
  await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Pay 2 life & Cast').click();");
 }
 await progress(`s.stack.some(i=>i.card.name===${JSON.stringify(name)})`,'spell paid and announced');
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:['Noxious Revival']},{graveyard:['Grizzly Bears']});
 await target('Noxious Revival','Grizzly Bears','ai3');let s=await raw();assert.equal(s.playerLife,38);assert.equal(s.ai3Graveyard.length,1);assert.ok(s.stack[0].targetGraveyardObjectId);
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('announced-revival');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await finish();s=await raw();assert.equal(s.ai3Library[0].name,'Grizzly Bears');assert.equal(s.ai3Graveyard.length,0);assert.equal(s.playerGraveyard[0].name,'Noxious Revival');
 console.log('PASS: Noxious Revival pays two life, announces an opposing graveyard target, survives capture, and places that card on its owner’s library.');
 await load({hand:['Unearth'],graveyard:['Grizzly Bears','Anger','Forest'],mana:{B:1}},{graveyard:['Llanowar Elves']});
 await cdp.evaluate("window.__chuckle.do.cast('Unearth');");await progress("p?.kind==='zoneTarget'",'Unearth targets');assert.deepEqual((await cdp.evaluate('return window.__chuckle.do.prompt();')).candidates,['Grizzly Bears']);
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Grizzly Bears');");await progress('s.stack.length===1','announced Unearth');await finish();s=await raw();assert.equal(s.playerBattlefield[0].name,'Grizzly Bears');assert.ok(s.playerGraveyard.some(c=>c.name==='Anger'));
 console.log('PASS: Unearth’s target picker excludes expensive creatures, lands and other graveyards; the chosen creature returns after priority.');
 await load({hand:['Unearth'],mana:{C:2}});await cdp.evaluate("window.__chuckle.do.cycle('Unearth');");await progress('s.stack.length===1','cycling ability');await finish();s=await raw();assert.equal(s.playerHand[0].name,'Forest');assert.equal(s.playerGraveyard[0].name,'Unearth');
 console.log('PASS: Unearth still cycles for two mana when there is no creature to return.');
}finally{cdp.close();}
