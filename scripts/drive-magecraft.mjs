import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-magecraft')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(30).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.pendingResolutionChoice?.resumeKey==='triggerOrder'){const req=s.pendingResolutionChoice,confirm=document.getElementById('btn-cost-confirm');if(confirm&&!confirm.disabled)confirm.click();else document.getElementById('cost-pick-'+req.cards[0].instanceId)?.click();return false;}if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const cast=name=>cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
const power=()=>cdp.evaluate("const s=window.__chuckle.state;const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,s.playerBattlefield.find(c=>c.name==='Veyran, Voice of Duality')).power;");
const choose=async label=>{
 await progress("s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'",'copy target');
 await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)});if(!b)throw Error('Missing copy choice');b.click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);",5000,'selected copy');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['Veyran, Voice of Duality','Storm-Kiln Artist','Archmage Emeritus'],hand:['Explore'],mana:{G:2}});await cast('Explore');await progress('s.stack.filter(i=>i.isTrigger).length===6','six magecraft triggers');assert.equal(await power(),2);
 await finish();let s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,2);assert.equal(s.playerHand.length,3);assert.equal(await power(),4);assert.equal(s.spellsCastThisTurn.player.all,1);
 console.log('PASS: A paid Explore creates six separate magecraft triggers; Veyran grows, Artist makes two Treasures and Emeritus draws twice.');
 await load({battlefield:['Veyran, Voice of Duality','Storm-Kiln Artist','Archmage Emeritus'],hand:['Sol Ring','Arcane Signet','Grapeshot'],mana:{C:8,R:1}});
 for(const name of ['Sol Ring','Arcane Signet']){await cast(name);await progress('s.stack.length>0','setup cast');await finish();}
 assert.equal(await power(),2);await cast('Grapeshot');await progress("p?.kind==='zoneTarget'",'Grapeshot target');await cdp.evaluate("window.__chuckle.do.zoneTarget('AI');");await choose('Target AI2 (AI2)');await progress('s.pendingResolutionChoice?.payload.remainingCopies===1','second Storm copy');
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('Magecraft between Storm copies');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await choose('Target AI3 (AI3)');await finish();s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.isToken).length,6);assert.equal(s.playerHand.length,6);assert.equal(await power(),8);assert.equal(s.spellsCastThisTurn.player.all,3);assert.deepEqual([s.aiLife,s.ai2Life,s.ai3Life],[39,39,39]);
 console.log('PASS: Two real setup casts create two Storm copies; each copy triggers magecraft exactly once per ability after restoring the partial choice.');
 await load({battlefield:['Archmage Emeritus'],hand:["Narset's Reversal"],mana:{U:2}},{activePlayer:'ai3',priority:'ai3',ai3:{...empty,battlefield:['Veyran, Voice of Duality','Storm-Kiln Artist'],hand:['Explore'],mana:{G:2}}});
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Explore')&&window.__chuckle.state.priorityPlayer==='player';",20000,'opposing Explore');
 // Resolve the opposing magecraft first, retaining its spell for the response.
 await progress("s.stack.length===1&&s.stack[0].card.name==='Explore'&&s.priorityPlayer==='player'",'opposing spell response');await cast("Narset's Reversal");await progress(`s.stack.some(i=>i.card.name===${JSON.stringify("Narset's Reversal")})`,'Reversal cast');await finish();s=await raw();
 assert.equal(s.playerHand.filter(c=>c.name==='Forest').length,3);assert.equal(s.ai3Hand.filter(c=>c.name==='Explore').length,1);assert.equal(s.ai3Battlefield.filter(c=>c.isToken).length,2);assert.equal(s.spellsCastThisTurn.player.all,1);assert.equal(s.spellsCastThisTurn.ai3.all,1);
 console.log('PASS: Reversal copies the fourth seat’s Explore; the human draws for casting and copying, while opposing cast triggers do not replay.');
}finally{cdp.close();}
