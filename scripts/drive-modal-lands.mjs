import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {connect,openApp,sleep} from './lib/cdp.mjs';
const fixture=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/edhrec-modal-lands.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/tutors-untap.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),ai_seat_configs_v1:'{}',player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of fixture)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const MIRE='Malakir Rebirth // Malakir Mire',SPRINGS='Sink into Stupor // Soporific Springs',PATH='Clearwater Pathway // Murkwater Pathway';
const cdp=await connect(),raw=()=>cdp.evaluate('return window.__chuckle.state;'),empty={library:Array(12).fill('Forest')};
const load=player=>cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,phase:'main1',player:{...empty,...player},ai:empty,ai2:empty,ai3:empty})});`);
const save=async()=>{const saved=await cdp.evaluate("return window.__chuckle.do.capture('Modal land faces');");assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`)).ok,true);};
const openCard=async name=>{await cdp.evaluate(`const card=[...document.querySelectorAll('.mtg-card-container')].find(e=>[...e.querySelectorAll('span')].some(s=>s.textContent===${JSON.stringify(name)}));if(!card)throw Error('Card not visible');card.click();`);await sleep(300);};
const play=async(name,index=1)=>{await openCard(name);await cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.id.startsWith(${JSON.stringify(index?'btn-play-back-':'btn-cast-')}));if(!b)throw Error('Land face control missing');b.click();`);await cdp.until('return !window.__chuckle.state.playerHand.some(c=>c.name==='+JSON.stringify(name)+');',5000,'land play');};
const choose=label=>cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Choice unavailable');b.click();`);
const clean=s=>assert.equal(s.logHistory.some(l=>/could not resolve|enactor|unknown mutation/i.test(l)),false);
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load({hand:[SPRINGS,'Forest']});await openCard(SPRINGS);
 const menuShot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/chuckle-modal-menu.png',Buffer.from(menuShot.result.data,'base64'));await openCard(SPRINGS);await play(SPRINGS);let s=await raw();assert.equal(s.playerLife,40);assert.equal(s.pendingLandRequests[0].lifeCost,3);await save();await choose('Pay 3 life (untapped)');await cdp.until('return window.__chuckle.state.playerLife===37;',5000,'pay life');
 await cdp.evaluate("window.__chuckle.do.tap('Soporific Springs');");await cdp.until('return window.__chuckle.state.playerManaPool.U===1;',5000,'blue mana');
 await cdp.evaluate("window.__chuckle.do.playLand('Forest');");s=await raw();assert.equal(s.playerHand[0].name,'Forest');assert.equal(s.landsPlayedThisTurn,1);await save();s=await raw();assert.equal(s.playerBattlefield[0].name,'Soporific Springs');clean(s);
 console.log('PASS: The hand control plays the back land, saves its three-life choice, produces blue mana, and prevents a second land drop.');
 await load({hand:[SPRINGS],life:2});await play(SPRINGS);assert.equal(await cdp.evaluate("return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Pay 3 life (untapped)').disabled;"),true);await choose('Enter tapped');s=await raw();assert.equal(s.playerLife,2);assert.equal(s.playerBattlefield[0].tapped,true);clean(s);
 console.log('PASS: Insufficient life disables payment; choosing tapped costs no life.');
 for(const index of [0,1]){await load({hand:[PATH]});await play(PATH,index);const name=index?'Murkwater Pathway':'Clearwater Pathway';await cdp.evaluate(`window.__chuckle.do.tap(${JSON.stringify(name)});`);await cdp.until(`return window.__chuckle.state.playerManaPool.${index?'B':'U'}===1;`,5000,'Pathway mana');s=await raw();assert.equal(s.playerBattlefield[0].name,name);clean(s);}
 console.log('PASS: Each Pathway face has its own play control, name, and mana color.');
 for(const zone of ['graveyard','library']){await load({battlefield:[zone==='graveyard'?'Crucible of Worlds':'Oracle of Mul Daya'],[zone]:[MIRE,...(zone==='library'?empty.library:[])]});await openCard(MIRE);assert.equal(await cdp.evaluate("return !!document.querySelector('[id^=btn-cast-]');"),false);await cdp.evaluate("document.querySelector('[id^=btn-play-back-]').click();");await cdp.until("return window.__chuckle.state.playerBattlefield.some(c=>c.name==='Malakir Mire');",5000,'permitted land');s=await raw();assert.equal(s.landsPlayedThisTurn,1);assert.equal(s.playerBattlefield.find(c=>c.name==='Malakir Mire').tapped,true);clean(s);}
 console.log('PASS: Graveyard and library permissions expose the back land without offering an unauthorized front spell.');
 const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/chuckle-modal-lands.png',Buffer.from(shot.result.data,'base64'));
}finally{cdp.close();}
