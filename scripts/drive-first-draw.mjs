import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {connect, openApp, APP_URL} from './lib/cdp.mjs';
const cards=JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json',import.meta.url),'utf8')).cards;
const base=JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json',import.meta.url),'utf8'));
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',
  priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false'};
for(const c of cards)storage['scryfall_card_v3_'+c.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...c,imageUrl:null});
const cdp=await connect(),raw=()=>cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load=async(name='Sister Repentia',extra={})=>{
 const empty={library:Array(20).fill('Island')};
 const result=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({...base,name:'first-draw-controls',phase:'upkeep',activePlayer:'player',priority:'player',
  player:{...empty,library:[name,...empty.library],battlefield:['Plains','Swamp','Sol Ring'],...extra},ai:empty,ai2:empty,ai3:empty})});`);assert.equal(result.ok,true);
};
const progress=async(condition,label)=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`,25000,label);
const option=async text=>{
 await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing option '+${JSON.stringify(text)});b.click();`);
 await cdp.until("return [...document.querySelectorAll('[role=dialog] button')].some(b=>/^Resolve/.test(b.textContent.trim())&&!b.disabled);",5000,'choice selected');
 await cdp.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(b=>/^Resolve/.test(b.textContent.trim())).click();");
};
const restore=async()=>{
 const saved=await cdp.evaluate('return window.__chuckle.do.capture();');assert.equal(saved.format,'chucklemagic-state');
 const restored=await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);assert.equal(restored.ok,true);
};
const resume=async()=>{
 await cdp.until("const {loadMatch}=await import('/src/services/matchPersistence.js');return (await loadMatch())?.pendingResolutionChoice?.resumeKey==='firstDrawReveal';",10000,'reveal choice autosaved');
 await cdp.navigate(APP_URL);await cdp.until("return [...document.querySelectorAll('button')].some(b=>/Resume match/.test(b.textContent));",10000,'Resume match');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Resume match/.test(b.textContent)).click();");
 await cdp.until("return window.__chuckle?.state?.pendingResolutionChoice?.resumeKey==='firstDrawReveal';",10000,'reveal restored');
};
try{
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await openApp(cdp,storage);await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);await cdp.until('return !!window.__chuckle?.do;',10000,'boot');
 await load();await progress("p?.kind==='resolutionChoice'&&p.resumeKey==='firstDrawReveal'",'first draw');
 let s=await raw();assert.equal(s.playerHand.length,1);assert.equal(s.drawsThisTurn.player,1);await resume();
 await mkdir('tmp/first-draw',{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile('tmp/first-draw/reveal.png',Buffer.from(shot.result.data,'base64'));
 await option('Reveal Sister Repentia for Miracle {W}{B}');s=await raw();assert.equal(s.stack.filter(i=>i.card.drawReveal).length,1);
 await progress("p?.kind==='resolutionCast'",'Miracle resolution');await restore();
 await option('Cast Sister Repentia for {W}{B}');await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Sister Repentia');",5000,'Miracle cast');
 s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.tapped&&['Plains','Swamp'].includes(c.name)).length,2);
 await progress("!s.stack.length&&!p",'Miracle resolved');s=await raw();assert.equal(s.playerBattlefield.some(c=>c.name==='Sister Repentia'),true);
 console.log('PASS: A turn draw offers a private reveal, survives ordinary Resume, creates a separate Miracle trigger, survives a captured cast choice, and pays white/black before entering.');
 await load();await progress("p?.resumeKey==='firstDrawReveal'",'decline reveal');await option('Keep the card private');s=await raw();assert.equal(s.playerHand[0].name,'Sister Repentia');assert.equal(s.stack.length,0);assert.equal(s.logHistory.some(l=>l.includes('Sister Repentia')),false);
 console.log('PASS: Declining reveal keeps the card in hand and its name out of the public log.');
 await load('Zephyrim',{battlefield:['Plains','Sol Ring','Worn Powerstone']});await progress("p?.resumeKey==='firstDrawReveal'",'Zephyrim reveal');await option('Reveal Zephyrim for Miracle {1}{W}');await progress("p?.kind==='resolutionCast'",'Zephyrim miracle');await option('Cast Zephyrim for {1}{W}');
 await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='×1');",5000,'Squad choice');
 await cdp.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='×1').click();");
 await cdp.until("return window.__chuckle.state.stack.some(i=>i.card.name==='Zephyrim');",5000,'Squad cast');s=await raw();assert.equal(s.stack.find(i=>i.card.name==='Zephyrim').card.squadCount,1);
 await progress("!s.stack.length&&!p",'Squad resolved');s=await raw();assert.equal(s.playerBattlefield.filter(c=>c.name==='Zephyrim').length,2);
 console.log('PASS: Zephyrim combines Miracle with a paid Squad copy through the human cost controls.');
 await load('Explore',{battlefield:['Inquisitor Eisenhorn']});await progress("p?.resumeKey==='firstDrawReveal'",'Eisenhorn reveal');await restore();await option('Reveal Explore for Inquisitor Eisenhorn');
 await progress("!s.stack.length&&!p",'Cherubael resolved');s=await raw();const cherubael=s.playerBattlefield.find(c=>c.name==='Cherubael');assert.match(cherubael.typeLine,/Legendary/);assert.equal(Number(cherubael.power),4);
 console.log('PASS: Revealing the first sorcery creates the legendary 4/4 flying Cherubael only after its trigger resolves.');
}finally{cdp.close();}
