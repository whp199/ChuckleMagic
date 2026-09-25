// scripts/drive-control-152.mjs — EDHREC cluster 152 (control changes)
// through the REAL table.
// (1) The Beamtown Bullies put Bronze Bombshell from the human's graveyard
//     under ai3's control on ai3's turn: the Bombshell's state trigger sees a
//     player other than its owner controlling it, and ai3 sacrifices it and
//     takes 7 damage — the card back in its owner's graveyard.
// (2) The human activates Humble Defector: the target opponent is asked at
//     activation; the human draws two and ai2 gains control of it.
// (3) The human casts Gilded Drake: its enters trigger asks for up to one
//     creature an opponent controls, and the two are exchanged.
// (4) Alexios, controlled by ai3, at the human's upkeep: the human gains
//     control of it, untapped, with a +1/+1 counter.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/'+name+'.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of [...await fixture('included-precons'),...await fixture('opponent-reanimation'),...await fixture('edhrec-control-152')])
 storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;');
const load=(player,extra={})=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,...extra,player:{...base.player,...player}})});`);
const walk=(condition,label,timeout=60000)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget)window.__chuckle.do.pass();return false;`,timeout,label);
const many=(name,n)=>Array(n).fill(name);
try{
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');

 // 1. The Beamtown Bullies hand ai3 the Bronze Bombshell.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['The Beamtown Bullies',...many('Swamp',2)],graveyard:['Bronze Bombshell']},{ai3:{battlefield:['Mountain'],library:base.ai3.library}});
 let s=await raw();
 const life3=s.ai3Life;
 await cdp.evaluate("window.__chuckle.do.activate('The Beamtown Bullies');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the graveyard target');
 await cdp.evaluate("window.__chuckle.do.zoneTarget('Bronze Bombshell');");
 await cdp.until("return window.__chuckle.state.stack.length===1;",8000,'the ability on the stack');
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 await walk("!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Bronze Bombshell')&&s.ai3Life<"+life3,'ai3 sacrifices the Bombshell');
 s=await raw();
 assert.equal(s.ai3Life,life3-7,'the Bombshell dealt 7 to ai3');
 assert.ok(!s.ai3Battlefield.some(c=>c.name==='Bronze Bombshell'),'ai3 no longer has it');
 assert.ok(s.logHistory.some(l=>/Bronze Bombshell Control Trigger/.test(l)||/controls "Bronze Bombshell", which they don't own/.test(l)),'the state trigger was announced');
 console.log(`PASS: The Beamtown Bullies + Bronze Bombshell — ai3 took it, its state trigger fired, ai3 sacrificed it and went ${life3} → ${s.ai3Life}.`);

 // 2. Humble Defector, activated by the human at ai2.
 await cdp.evaluate('window.__chuckle.do.holdAi(true);');
 await load({battlefield:['Humble Defector']},{activePlayer:'player',priority:'player',phase:'main1'});
 s=await raw();
 const hand=s.playerHand.length;
 await cdp.evaluate("window.__chuckle.do.activate('Humble Defector');");
 await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';",8000,'the target opponent');
 const offered=await cdp.evaluate('return window.__chuckle.do.prompt().candidates;');
 assert.deepEqual([...offered].sort(),['AI','AI2','AI3'],'only opponents are offered: '+offered.join(', '));
 await cdp.evaluate("window.__chuckle.do.zoneTarget('AI2');");
 await walk("!s.stack.length&&!p&&s.ai2Battlefield.some(c=>c.name==='Humble Defector')",'ai2 gains control');
 s=await raw();
 assert.equal(s.playerHand.length,hand+2,'the human drew two');
 assert.equal(s.ai2Battlefield.find(c=>c.name==='Humble Defector').owner,'player');
 console.log('PASS: Humble Defector — the human drew two and ai2 gained control of it.');

 // 3. Gilded Drake, cast by the human: the exchange.
 await load({battlefield:many('Island',2),hand:['Gilded Drake']},{activePlayer:'player',priority:'player',phase:'main1',
  ai2:{battlefield:['Colossal Dreadmaw','Grizzly Bears'],library:base.ai2.library}});
 await cdp.evaluate("window.__chuckle.do.cast('Gilded Drake');");
 await walk("p?.kind==='targeting'",'the Drake asks for a creature to take');
 await cdp.evaluate("window.__chuckle.do.target('Colossal Dreadmaw','ai2');");
 await walk("!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Colossal Dreadmaw')",'the exchange');
 s=await raw();
 assert.ok(s.ai2Battlefield.some(c=>c.name==='Gilded Drake'),'ai2 has the Drake');
 console.log('PASS: Gilded Drake — the human took the Dreadmaw and ai2 took the Drake.');

 // 4. Alexios, controlled by ai3, at the human's upkeep.
 await load({library:many('Swamp',6)},{activePlayer:'ai3',priority:'player',phase:'end',
  ai3:{battlefield:[{name:'Alexios, Deimos of Kosmos',owner:'player',tapped:true}],library:base.ai3.library}});
 await cdp.evaluate('window.__chuckle.do.holdAi(false);');
 // (The table may already have walked into the human's turn: nothing stops at ai3's end step.)
 await walk("s.activePlayer==='player'&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Alexios, Deimos of Kosmos')",'the human takes Alexios at their upkeep',90000);
 s=await raw();
 const alexios=s.playerBattlefield.find(c=>c.name==='Alexios, Deimos of Kosmos');
 assert.equal(alexios.tapped,false,'untapped');
 assert.equal(alexios.counters?.['+1/+1'],1,'with a +1/+1 counter');
 assert.ok(s.logHistory.some(l=>/gains control of "Alexios, Deimos of Kosmos"/.test(l)),'the control change is logged');
 assert.ok(!s.ai3Battlefield.some(c=>c.name==='Alexios, Deimos of Kosmos'),'ai3 no longer has it');
 console.log('PASS: Alexios — at the human\'s upkeep the human gained control of it, untapped, with a +1/+1 counter.');
}finally{await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(()=>{});cdp.close();await sleep(10);}
