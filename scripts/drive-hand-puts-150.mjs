// scripts/drive-hand-puts-150.mjs — EDHREC cluster 150 (puts from hand)
// through the REAL table.
// (1) An engine seat's Tempting Wurm enters: every opponent may put cards
//     from hand. The human is asked which of theirs; the engine seats put by
//     policy; everything enters together once all have chosen.
// (2) The human activates Horizon of Progress's put-land: the hand pick opens
//     and the land enters tapped.
// (3) The human activates Wrenn and Seven's 0: any number of lands, tapped.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-hand-puts-150')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const pickAbility=text=>cdp.evaluate(`const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>b.innerText.includes(${JSON.stringify(text)}));if(!b)throw new Error('no ability button '+${JSON.stringify(text)});b.click();return true;`);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. ai2's Tempting Wurm: every opponent may put; the human is asked.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Swamp'],hand:['Colossal Dreadmaw','Forest']},{activePlayer:'ai2',priority:'ai2',phase:'main1',
  ai2:{battlefield:['Forest','Forest','Forest','Forest'],hand:['Tempting Wurm'],library:base.ai2.library},
  ai:{hand:['Grizzly Bears','Island'],library:base.ai.library},ai3:{hand:['Colossal Dreadmaw'],library:base.ai3.library}});
 let s=await raw();
 // ai2's list speaks its view: its own ids read `ai_…`.
 const wurmId=s.ai2Hand.find(c=>c.name==='Tempting Wurm').instanceId.replace(/^ai2_/,'ai_');
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai2',[{type:'CAST_SPELL',cardId:${JSON.stringify(wurmId)}},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("p?.kind==='resolutionChoice'&&p.choiceKind==='cards'",'the human is asked which cards to put',90000);
 const ask=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.deepEqual(names(ask.cards),['Colossal Dreadmaw','Forest'],'the human\'s own legal cards');
 s=await raw();
 assert.equal(s.ai3Battlefield.length,0,'nothing enters before everyone has chosen');
 const forest=s.playerHand.find(c=>c.name==='Forest').instanceId;
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(forest)}]);`);
 await walk("!p&&s.playerBattlefield.some(c=>c.name==='Forest')",'the puts enter together');
 s=await raw();
 assert.deepEqual(names(s.aiBattlefield),['Grizzly Bears','Island']);
 assert.deepEqual(names(s.ai3Battlefield),['Colossal Dreadmaw']);
 assert.deepEqual(names(s.playerHand),['Colossal Dreadmaw']);
 console.log('PASS: Tempting Wurm — the human chose a Forest; ai put its Bears and Island, ai3 its Dreadmaw, all together.');

 // 2. Horizon of Progress: the activated put-land.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Horizon of Progress','Swamp','Swamp','Swamp'],hand:['Forest','Colossal Dreadmaw']},{activePlayer:'player',priority:'player',phase:'main1'});
 await cdp.evaluate("window.__chuckle.do.activate('Horizon of Progress');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityPicker';",8000,'the ability picker');
 await pickAbility('put a land card');
 await walk("p?.kind==='cardPick'",'the land pick');
 await cdp.evaluate("window.__chuckle.do.pickCards('Forest');");
 await walk("!p&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Forest')",'the land enters');
 s=await raw();
 assert.equal(s.playerBattlefield.find(c=>c.name==='Forest').tapped,true,'it enters tapped');
 console.log('PASS: Horizon of Progress — the activated put asked for a land, and the Forest entered tapped.');

 // 3. Wrenn and Seven's 0: any number of lands, tapped.
 await load({battlefield:[{name:'Wrenn and Seven',counters:{loyalty:5}}],hand:['Forest','Forest','Colossal Dreadmaw']},{activePlayer:'player',priority:'player',phase:'main1'});
 await cdp.evaluate("window.__chuckle.do.activate('Wrenn and Seven');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityPicker';",8000,'the loyalty picker');
 await pickAbility('Put any number of land cards');
 await walk("p?.kind==='resolutionChoice'&&p.choiceKind==='cards'",'which lands');
 s=await raw();
 const forests=s.playerHand.filter(c=>c.name==='Forest').map(c=>c.instanceId);
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(forests)});`);
 await walk("!p&&!s.stack.length&&s.playerBattlefield.filter(c=>c.name==='Forest').length===2",'the lands enter');
 s=await raw();
 assert.ok(s.playerBattlefield.filter(c=>c.name==='Forest').every(c=>c.tapped),'tapped');
 assert.deepEqual(names(s.playerHand),['Colossal Dreadmaw']);
 console.log('PASS: Wrenn and Seven — its 0 put both Forests onto the battlefield tapped.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
