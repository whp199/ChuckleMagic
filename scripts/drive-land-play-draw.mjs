import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-land-play-draw')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p&&!s.pendingCardPick&&!s.pendingAsEntersChoice)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p&&!s.pendingCardPick&&!s.pendingAsEntersChoice','resolved stack');
const restore=async()=>{const capture=await cdp.evaluate("return window.__chuckle.do.capture('land-play-choice');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({},{phase:'upkeep',ai3:{...empty,battlefield:['Howling Mine']}});await progress('s.stack.length>0','opposing Mine draw trigger');let s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.ai3Hand.length,0);await finish();await cdp.until("return window.__chuckle.state.currentPhase==='main1';",10000,'main phase');s=await raw();assert.equal(s.playerHand.length,2);assert.equal(s.ai3Hand.length,0);
 console.log('PASS: A fourth-seat Howling Mine gives the human the additional draw, after the ordinary draw and a response window.');
 await load({},{phase:'upkeep',ai3:{...empty,battlefield:[{name:'Howling Mine',tapped:true}]}});await cdp.until("return window.__chuckle.state.currentPhase==='main1';",10000,'tapped Mine draw step');s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.stack.length,0);
 console.log('PASS: An opposing tapped Mine does not trigger or draw an extra card.');
 await load({hand:['Forest']},{ai3:{...empty,battlefield:['Burgeoning'],hand:['Island']}});await cdp.evaluate("window.__chuckle.do.playLand('Forest');");await progress('s.stack.length>0','Burgeoning observes human land play');await finish();s=await raw();assert.ok(s.ai3Battlefield.some(c=>c.name==='Island'));assert.equal(s.landsPlayedThisTurn,1);
 console.log('PASS: A human land play gives the fourth-seat AI its optional land, without consuming another ordinary land play.');
 await load({battlefield:['Burgeoning'],hand:['Island']},{activePlayer:'ai3',priority:'ai3',ai3:{...empty,hand:['Forest']}});await progress("s.pendingCardPick?.sourceCardName==='Burgeoning'",'human optional land');await cdp.evaluate("window.__chuckle.do.pickCards('Island');");await cdp.until("return !window.__chuckle.state.pendingCardPick&&window.__chuckle.state.playerBattlefield.some(c=>c.name==='Island');",10000,'chosen land enters');
 console.log('PASS: The AI’s land play opens the human land picker and the selected land enters.');
 await load({hand:['Cavern of Souls']},{ai3:{...empty,battlefield:['Burgeoning'],hand:['Island']}});await cdp.evaluate("window.__chuckle.do.playLand('Cavern of Souls');");await progress('!!s.pendingAsEntersChoice','Cavern type choice');s=await raw();assert.equal(s.stack.length,0);assert.equal(s.playerBattlefield.length,0);await restore();
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>b.innerText==='Elf');if(!b)throw Error('Missing Elf option');b.click();");await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);",5000,'type selected');await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");await progress('s.stack.length>0','Burgeoning after entry choice');await finish();s=await raw();assert.equal(s.playerBattlefield[0].chosenType,'Elf');assert.ok(s.ai3Battlefield.some(c=>c.name==='Island'));
 console.log('PASS: Cavern’s creature type is chosen before entry or Burgeoning triggers, including across capture and restore.');
 assert.ok(!s.logHistory.some(line=>line.includes('Could not resolve')));
}finally{cdp.close();}
