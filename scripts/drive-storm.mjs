import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-storm')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(20).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&s.stack.length&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const finish=()=>progress('!s.stack.length&&!p','resolved stack');
const cast=name=>cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)});`);
const choice=async label=>{
 await progress("s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'",'copy targets');
 await cdp.evaluate(`const button=[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)});if(!button)throw Error('Missing copy target');button.click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1 / 1)')&&!b.disabled);",5000,'selected target');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1 / 1)')).click();");
};
const setupStorm=async name=>{
 await load({hand:['Sol Ring','Arcane Signet',name],mana:{C:10,U:3,R:3}});
 for(const spell of ['Sol Ring','Arcane Signet']){await cast(spell);await progress('s.stack.length>0','setup spell');await finish();}
 assert.equal((await raw()).spellsCastThisTurn.player.all,2);
};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await setupStorm('Grapeshot');await cast('Grapeshot');await progress("p?.kind==='zoneTarget'",'Grapeshot announcement');await cdp.evaluate("window.__chuckle.do.zoneTarget('AI');");
 await progress("s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'",'Storm choice');assert.match((await raw()).pendingResolutionChoice.choiceNote,/Storm: 2 copies remaining/);
 await choice('Target AI2 (AI2)');await progress('s.pendingResolutionChoice?.payload.remainingCopies===1','second copy');
 const capture=await cdp.evaluate("return window.__chuckle.do.capture('storm-second-copy');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(capture)});`)).ok,true);
 await mkdir('tmp/storm',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/storm/copy-targets.png',Buffer.from(shot.result.data,'base64'));
 await choice('Target AI3 (AI3)');await progress('s.stack.length===3&&!p','three announced shots');let s=await raw();assert.deepEqual(s.stack.map(i=>i.targetCardId),['ai','ai2','ai3']);assert.equal(s.spellsCastThisTurn.player.all,3);
 await finish();s=await raw();assert.deepEqual([s.playerLife,s.aiLife,s.ai2Life,s.ai3Life],[40,39,39,39]);assert.equal(s.playerGraveyard.filter(c=>c.name==='Grapeshot').length,1);
 console.log('PASS: Two real setup casts produce two Grapeshot copies; independently chosen targets and a captured partial choice yield one damage to each opponent.');
 await setupStorm('Brain Freeze');await cast('Brain Freeze');await progress("p?.kind==='castModalChoice'",'Brain Freeze target');await cdp.evaluate('window.__chuckle.do.chooseModes(1);');
 await choice('Target AI2 (AI2)');await choice('Target AI3 (AI3)');await finish();s=await raw();for(const side of ['ai','ai2','ai3'])assert.equal(s[side+'Graveyard'].filter(c=>c.name==='Forest').length,3);
 console.log('PASS: Brain Freeze announces its player target, retargets both copies and mills three cards from each chosen library.');
 await load({hand:['Flusterstorm'],mana:{U:1}},{activePlayer:'ai3',priority:'ai3',ai3:{...empty,hand:['Explore'],mana:{G:2}}});
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Explore')&&window.__chuckle.state.priorityPlayer==='player';",20000,'opposing Explore');
 await cast('Flusterstorm');await progress("s.stack.some(i=>i.card.copyInstruction?.kind==='storm')",'Flusterstorm cast trigger');assert.equal((await raw()).stack.find(i=>i.card.copyInstruction?.kind==='storm').card.copyInstruction.count,1);
 await choice('Keep all original targets');await finish();s=await raw();assert.equal(s.ai3Hand.length,0);assert.equal(s.ai3Graveyard.filter(c=>c.name==='Explore').length,1);assert.equal(s.playerGraveyard.filter(c=>c.name==='Flusterstorm').length,1);
 console.log('PASS: Responding to the fourth seat’s actual cast creates one Flusterstorm copy; the unpaid tax counters Explore and the remaining counter fizzles.');
}finally{cdp.close();}
