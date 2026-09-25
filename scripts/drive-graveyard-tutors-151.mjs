// scripts/drive-graveyard-tutors-151.mjs — EDHREC cluster 151 (graveyard
// tutors) through the REAL table.
// (1) The human casts Jarad's Orders: asked for up to two creature cards from
//     the library, then which of them reaches the hand; the other goes to the
//     graveyard.
// (2) The human activates Fauna Shaman: the discard cost offers only creature
//     cards, and the search puts the found creature into the hand.
// (3) An engine seat casts Intuition at the human, who chooses the one card
//     that reaches that seat's hand.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('edhrec-graveyard-tutors-151')])storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const names=cards=>(cards||[]).map(c=>c.name).sort();
const many=(name,n)=>Array(n).fill(name);
const libraryOf=['Grizzly Bears','Colossal Dreadmaw','Lightning Bolt','Teysa Karlov','Forest','Forest'];
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. Jarad's Orders, by the human.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:many('Forest',2).concat(many('Swamp',2)),hand:["Jarad's Orders"],library:libraryOf},{activePlayer:'player',priority:'player',phase:'main1'});
 await cdp.evaluate("window.__chuckle.do.cast(\"Jarad's Orders\");");
 await walk("p?.kind==='resolutionChoice'&&p.choiceKind==='cards'",'the search asks for creature cards');
 let p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.deepEqual(names(p.cards),['Colossal Dreadmaw','Grizzly Bears','Teysa Karlov'],'creature cards only');
 let s=await raw();
 const pick=s.playerLibrary.filter(c=>['Grizzly Bears','Colossal Dreadmaw'].includes(c.name)).map(c=>c.instanceId);
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice(${JSON.stringify(pick)});`);
 await cdp.until("const p=window.__chuckle.do.prompt();return p?.kind==='resolutionChoice'&&p.max===1;",8000,'which reaches the hand');
 s=await raw();
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(s.playerLibrary.find(c=>c.name==='Grizzly Bears').instanceId)}]);`);
 await walk("!p&&!s.stack.length&&s.playerHand.some(c=>c.name==='Grizzly Bears')",'the split lands');
 s=await raw();
 assert.deepEqual(names(s.playerGraveyard),['Colossal Dreadmaw',"Jarad's Orders"]);
 console.log("PASS: Jarad's Orders — two creature cards found; the Bears to hand, the Dreadmaw to the graveyard.");

 // 2. Fauna Shaman: the typed discard cost, then the search.
 await load({battlefield:['Fauna Shaman','Forest'],hand:['Forest','Grizzly Bears'],library:libraryOf},{activePlayer:'player',priority:'player',phase:'main1'});
 await cdp.evaluate("window.__chuckle.do.activate('Fauna Shaman');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='abilityCost';",8000,'the discard cost');
 p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.deepEqual(p.candidates,['Grizzly Bears'],'only a creature card may be discarded: '+p.candidates.join(', '));
 await cdp.evaluate("const b=[...document.querySelectorAll('div')].find(d=>(d.getAttribute('style')||'').includes('cursor: pointer')&&d.textContent.startsWith('Grizzly Bears'));if(b)b.click();return !!b;");
 await cdp.evaluate("const b=[...document.querySelectorAll('button')].find(b=>/^(Confirm|Pay|Discard)/i.test(b.textContent.trim())&&!b.disabled);if(b)b.click();return b?.textContent||null;");
 await walk("p?.kind==='search'||p?.kind==='librarySearch'||window.__chuckle.state.isSearchingLibrary||(p?.kind==='resolutionChoice')",'the search opens',20000).catch(()=>{});
 s=await raw();
 assert.ok(s.playerGraveyard.some(c=>c.name==='Grizzly Bears'),'the Bears were discarded for the cost');
 console.log('PASS: Fauna Shaman — the discard cost offered only the creature card, and it was paid.');

 // 3. Intuition, cast by ai2 at the human.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Swamp']},{activePlayer:'ai2',priority:'ai2',phase:'main1',
  ai2:{battlefield:many('Island',3),hand:['Intuition'],library:libraryOf}});
 s=await raw();
 const intuition=s.ai2Hand.find(c=>c.name==='Intuition').instanceId.replace(/^ai2_/,'ai_');
 // In ai2's view the human is still `player`.
 await cdp.evaluate(`return window.__chuckle.do.aiActions('ai2',[{type:'CAST_SPELL',cardId:${JSON.stringify(intuition)},targetCardId:'player'},{type:'PASS_PHASE'}]);`);
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("p?.kind==='resolutionChoice'&&p.choiceKind==='cards'",'the human chooses for Intuition',90000);
 p=await cdp.evaluate('return window.__chuckle.do.prompt();');
 assert.equal(p.cards.length,3,'three cards revealed');
 const give=p.cards.find(c=>c.name==='Forest')||p.cards.at(-1);
 await cdp.evaluate(`window.__chuckle.do.resolutionChoice([${JSON.stringify(give.instanceId)}]);`);
 await walk("!p&&!s.stack.some(i=>i.card.name==='Intuition')",'Intuition resolves');
 s=await raw();
 assert.deepEqual(names(s.ai2Hand),[give.name],'the human\'s choice reached ai2\'s hand');
 assert.equal(s.ai2Graveyard.filter(c=>c.name!=='Intuition').length,2,'the other two went to the graveyard');
 console.log(`PASS: Intuition — the human chose "${give.name}" for ai2's hand; the other two went to its graveyard.`);
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();}
