import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-graveyard-triggers')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty,...extra})});`);
const progress=(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,25000,label);
const pickCard=async name=>{
 await cdp.until("return !!document.getElementById('btn-cost-confirm');",5000,'card choice');
 if(name)await cdp.evaluate(`const req=window.__chuckle.state.pendingResolutionChoice;const card=req.cards.find(c=>c.name===${JSON.stringify(name)});if(!card)throw Error('Missing card choice');document.getElementById('cost-pick-'+card.instanceId).click();`);
 await cdp.until("return !document.getElementById('btn-cost-confirm')?.disabled;",5000,'card selected');await cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
};
const choose=async label=>{
 await cdp.until(`return [...document.querySelectorAll('button')].some(b=>b.innerText===${JSON.stringify(label)});`,5000,'option');
 await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.innerText===${JSON.stringify(label)}).click();`);
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.innerText.startsWith('Resolve (1')&&!b.disabled);",5000,'option selected');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('Resolve (1')).click();");
};
const capture=async name=>{const saved=await cdp.evaluate(`return window.__chuckle.do.capture(${JSON.stringify(name)});`);assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({battlefield:['The Gitrog Monster','Forest']},{phase:'upkeep'});await progress("s.pendingResolutionChoice?.resumeKey==='upkeepSacrifice'",'Gitrog upkeep');await capture('Gitrog upkeep');await pickCard('Forest');
 await progress("s.playerHand.length>=1&&!s.stack.length",'land sacrifice draw');let s=await raw();assert.equal(s.playerGraveyard.filter(c=>c.name==='Forest').length,1);assert.equal(s.playerBattlefield.some(c=>c.name==='The Gitrog Monster'),true);
 console.log('PASS: Gitrog’s saved upkeep picker sacrifices a real land, then its graveyard trigger draws through the stack.');
 await load({battlefield:['The Gitrog Monster'],hand:['Forest',...Array(7).fill('Sol Ring')],library:Array(12).fill('Sol Ring')},{phase:'end'});await progress("s.pendingResolutionChoice?.resumeKey==='cleanupDiscard'",'first cleanup discard');await pickCard('Forest');
 await progress("s.pendingResolutionChoice?.resumeKey==='cleanupDiscard'&&s.playerHand.length===8",'repeated cleanup after Gitrog draw');assert.equal((await raw()).currentPhase,'cleanup');await capture('Gitrog repeated cleanup');await pickCard('Sol Ring');
 await cdp.until("return window.__chuckle.state.activePlayer!=='player';",10000,'next turn after second discard');assert.equal((await raw()).playerHand.length,7);
 console.log('PASS: Discarding a land during cleanup draws with Gitrog and opens another saved discard before advancing the turn.');
 await load({battlefield:['Swamp','Mountain'],hand:['Bloodchief Ascension','Lightning Bolt']});await cdp.evaluate("window.__chuckle.do.cast('Bloodchief Ascension');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Bloodchief Ascension');",10000,'paid Ascension');
 await progress("s.playerBattlefield.some(c=>c.name==='Bloodchief Ascension')&&!s.stack.length",'Ascension resolves');await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",5000,'Bolt target');await cdp.evaluate("window.__chuckle.do.zoneTarget('AI3');");await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');",10000,'paid Bolt');
 await progress("s.pendingResolutionChoice?.resumeKey==='counterChange'",'Ascension end-step quest choice');await capture('Bloodchief quest');s=await raw();await choose(s.pendingResolutionChoice.labels[0]);await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Bloodchief Ascension'&&c.counters.quest===1);",10000,'quest counter added');
 console.log('PASS: A paid Bloodchief Ascension sees actual Lightning Bolt life loss and offers its saved optional quest counter at end step.');
 await load({battlefield:[{name:'Bloodchief Ascension',counters:{quest:3}},'Mesmeric Orb']},{activePlayer:'ai3',priority:'ai3',phase:'untap',ai3:{...empty,battlefield:[{name:'Forest',tapped:true}]}});
 await progress("s.pendingResolutionChoice?.resumeKey==='graveyardDrain'",'Orb mill and Bloodchief drain');s=await raw();const before={mine:s.playerLife,theirs:s.ai3Life};assert.equal(s.ai3Graveyard.length,1);await capture('Bloodchief life drain');await choose('Drain life');
 await cdp.until(`return window.__chuckle.state.ai3Life===${before.theirs-2};`,10000,'drain');s=await raw();assert.equal(s.playerLife,before.mine+2);assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
 console.log('PASS: Mesmeric Orb mills the fourth seat; Bloodchief’s saved untargeted drain loses that opponent’s life and gains its controller’s life.');
}finally{cdp.close();}
