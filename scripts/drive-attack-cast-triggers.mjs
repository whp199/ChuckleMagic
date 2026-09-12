import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of await fixture('pod-attack-cast-triggers'))storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const WULF='Wulfgar of Icewind Dale',BANNER="Vanquisher's Banner";
const load=(player,phase='main1')=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const power=name=>cdp.evaluate(`const s=window.__chuckle.state,c=s.playerBattlefield.find(c=>c.name===${JSON.stringify(name)});const {effectiveStats}=await import('/src/engine/statics.js');return effectiveStats(s,c).power;`);
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Attack and cast triggers');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:[WULF,'Grizzly Bears','Steel Overseer']},'declareAttackers');
 for(const [name,defender] of [[WULF,'ai'],['Grizzly Bears','ai2'],['Steel Overseer','ai3']]){await cdp.evaluate(`window.__chuckle.do.mark(${JSON.stringify(name)},${JSON.stringify(defender)});`);await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name===${JSON.stringify(name)}).proposedAttack;`,5000,'attack marked');}
 await cdp.evaluate('window.__chuckle.do.confirmAttackers();');await progress("s.stack.filter(i=>i.card.ability?.keyword==='melee').length===2",'doubled melee response window');assert.equal(await power(WULF),4);await save();await finish();assert.equal(await power(WULF),10);clean(await raw());
 console.log('PASS: Three opponents attacked through the real declaration controls; both saved melee triggers give Wulfgar a total +6/+6.');
 await load({battlefield:[WULF,'Grizzly Bears']},'declareAttackers');await cdp.evaluate(`window.__chuckle.do.attack(${JSON.stringify(WULF)},'Grizzly Bears','ai3');`);await progress("s.stack.filter(i=>i.card.ability?.keyword==='melee').length===2",'melee against one opponent');await finish();assert.equal(await power(WULF),6);clean(await raw());
 console.log('PASS: Two creatures attacking one opponent still count that opponent only once per melee trigger.');
 for(const name of ['Elvish Mystic','Eternal Witness']){
  await load({battlefield:[{name:BANNER,chosenType:'Elf'}],hand:[name],mana:{G:3,C:2}});await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name===${JSON.stringify(name)});`,5000,'creature paid');let s=await raw();assert.equal(s.playerHand.length,0);assert.equal(s.stack.length,name==='Elvish Mystic'?2:1);await save();await finish();s=await raw();assert.equal(s.playerHand.length,name==='Elvish Mystic'?1:0);clean(s);
  console.log(`PASS: A paid ${name} cast ${name==='Elvish Mystic'?'puts Banner’s draw on the stack before the creature resolves':'creates no phantom Banner trigger'}.`);
 }
}finally{cdp.close();}
