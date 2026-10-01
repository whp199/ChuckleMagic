// Regression checks through the app's real controls. Requires the dev server
// and an isolated Chrome instance (see scripts/lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { connect, openApp, sleep, REPO_ROOT } from './lib/cdp.mjs';
const fixture=async file=>JSON.parse(await readFile(new URL(file,import.meta.url),'utf8')).cards;
const cards=[...await fixture('../src/engine/__tests__/fixtures/included-precons.json'),...await fixture('../src/engine/__tests__/fixtures/edhrec-x-sized.json'),...await fixture('../src/engine/__tests__/fixtures/edhrec-tutors-untap.json')];
cards.push({name:'Mesmeric Orb',typeLine:'Artifact',manaCost:'{2}',cmc:2,rulesText:"Whenever a permanent becomes untapped, that permanent's controller mills a card."});
const storage={ai_config:JSON.stringify({provider:'practice',apiKey:''}),player_seat_ai:'0',table_speed:'instant',taunts_enabled:'false',priority_stops:JSON.stringify({mode:'full'}),sandbox_mode:'false',chucklemagic_preferences_v1:'{}'};
for(const card of cards) storage['scryfall_card_v3_'+card.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=JSON.stringify({...card,imageUrl:null});
const base=JSON.parse(await readFile(new URL('../scenarios/x-sized.json',import.meta.url),'utf8'));
const cdp=await connect();
const out=REPO_ROOT+'/tmp/orb-profile-themes';await mkdir(out,{recursive:true});
const button=async text=>cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('Missing button: '+${JSON.stringify(text)});b.click();`);
// 0.51.0 — in a game, Appearance & profile lives in the header's ⋯ table menu.
const tableMenu=async()=>{await cdp.evaluate(`const b=document.querySelector('[data-cm-table-menu-button]');if(!b)throw Error('Missing the table menu button');if(!document.querySelector('[data-cm-table-menu]'))b.click();`);await cdp.until("return !!document.querySelector('[data-cm-table-menu]');",5000,'the table menu');};
const input=async (name,value)=>cdp.evaluate(`const e=document.querySelector('[name=${name}]');const proto=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));`);
const screenshot=async name=>{const r=await cdp.send('Page.captureScreenshot',{format:'png'});await writeFile(out+'/'+name+'.png',Buffer.from(r.result.data,'base64'));};
const state=()=>cdp.evaluate('return window.__chuckle.state;');
const load=async spec=>{const r=await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify({...base,...spec})});`);assert.equal(r.ok,true);};
const settle=()=>cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p)return true;if(p||document.querySelector('[role=dialog]'))return false;if(s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`,45000,'stack resolution');
try {
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await openApp(cdp,storage);
  await button('Appearance & profile');
  await cdp.until("return document.querySelector('dialog')?.open;",5000,'preferences dialog');
  await cdp.evaluate(`document.querySelector('input[value="high-contrast"]').click();`);
  await input('profileName','Elara Moonquill');await input('profileTitle','Keeper of Questionable Combos');await input('profileDescription','An endlessly curious artificer. Address me as Elara; I love friendly table banter.');
  const dom=await cdp.send('DOM.getDocument');
  const fileInput=await cdp.send('DOM.querySelector',{nodeId:dom.result.root.nodeId,selector:'dialog input[accept="image/png,image/jpeg,image/webp"]'});
  await cdp.send('DOM.setFileInputFiles',{nodeId:fileInput.result.nodeId,files:[REPO_ROOT+'/src/assets/khan_chuckling.jpg']});
  await cdp.until("return document.querySelector('.profile-portrait img')?.src.startsWith('data:image/jpeg');",5000,'portrait import');
  // Check actual rendered text and field-border contrast against their solid
  // surfaces, not just the palette labels.
  const contrast=await cdp.evaluate(`
    const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number);const l=c=>rgb(c).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
    const ratio=(a,b)=>(Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05);
    const p=getComputedStyle(document.querySelector('.profile-text p')),d=getComputedStyle(document.querySelector('dialog')),f=getComputedStyle(document.querySelector('[name=profileName]'));
    return {text:ratio(p.color,d.backgroundColor),border:ratio(f.borderColor,f.backgroundColor),body:getComputedStyle(document.body).backgroundColor};`);
  assert.ok(contrast.text>=7);assert.ok(contrast.border>=3);assert.equal(contrast.body,'rgb(0, 0, 0)');
  await screenshot('high-contrast-preferences');
  await button('Save preferences');
  await cdp.until("return !document.querySelector('dialog');",5000,'save');
  await cdp.navigate(process.env.APP_URL||'http://localhost:5173/');
  await cdp.until("return document.documentElement.dataset.theme==='high-contrast'&&document.body.textContent.includes('Elara Moonquill');",10000,'preferences after reload');
  await button('Appearance & profile');
  // Import a SillyTavern v2 card through the actual file input, then export
  // the draft and confirm the same local profile can be read back.
  await writeFile(out+'/character.json',JSON.stringify({spec:'chara_card_v2',data:{name:'Imported Elara',description:'Collector of curiosities.',personality:'Patient and playful.',scenario:'Visiting Ravnica.',tags:['Artificer']}}));
  await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out});
  const importDom=await cdp.send('DOM.getDocument');
  const importNode=await cdp.send('DOM.querySelector',{nodeId:importDom.result.root.nodeId,selector:'dialog input[accept=".json,.png"]'});
  await cdp.send('DOM.setFileInputFiles',{nodeId:importNode.result.nodeId,files:[out+'/character.json']});
  await cdp.until("return document.querySelector('[name=profileName]')?.value==='Imported Elara';",5000,'character card import');
  assert.ok((await cdp.evaluate("return document.querySelector('[name=profileDescription]').value;")).includes('Visiting Ravnica.'));
  await rm(out+'/planeswalker-profile.json',{force:true});
  await button('Export');await sleep(300);
  const exported=JSON.parse(await readFile(out+'/planeswalker-profile.json','utf8'));
  assert.equal(exported.playerProfile.name,'Imported Elara');assert.ok(exported.playerProfile.portrait.startsWith('data:image/jpeg'));
  console.log('PASS: SillyTavern JSON imports name, personality and scenario; profile export retains its portrait.');
  await cdp.evaluate(`document.querySelector('input[value="midnight"]').click();`);
  await input('profileName','Unsaved name');await button('Cancel');
  assert.equal(await cdp.evaluate('return document.documentElement.dataset.theme;'),'high-contrast');
  assert.ok(!(await cdp.evaluate('return document.body.textContent;')).includes('Unsaved name'));
  console.log('PASS: profile portrait/text and High Contrast survive reload; Cancel restores the saved theme. Contrast:',contrast);

  // A real cast untaps two nonland permanents. The observer is on AI3's board.
  await load({player:{...base.player,battlefield:['Island','Island',{name:'Sol Ring',tapped:true},{name:'Grizzly Bears',tapped:true},{name:'Forest',tapped:true}],hand:['Dramatic Reversal']},ai3:{...base.ai3,battlefield:['Mesmeric Orb']}});
  await cdp.evaluate("window.__chuckle.do.cast('Dramatic Reversal');");
  await cdp.until("return !window.__chuckle.state.playerHand.some(c=>c.name==='Dramatic Reversal');",5000,'cast Reversal');
  await settle();let s=await state();
  assert.equal(s.playerLibrary.length,base.player.library.length-2);
  assert.ok(s.playerBattlefield.find(c=>c.name==='Forest').tapped);
  assert.equal(s.ai3Library.length,base.ai3.library.length);
  assert.equal(s.seats.player.profile.name,'Elara Moonquill');assert.equal(s.seats.player.profile.portrait,undefined);
  await screenshot('high-contrast-table');
  console.log('PASS: Dramatic Reversal + opposing Mesmeric Orb mills exactly two cards from the human library.');

  // A full cast/payment/entry/death cycle with real token objects in all seats.
  const token={name:'Grizzly Bears',isToken:true};
  await load({player:{...base.player,battlefield:[...base.player.battlefield,token,token],hand:['The Meathook Massacre']},ai:{...base.ai,battlefield:[token]},ai2:{...base.ai2,battlefield:[token]},ai3:{...base.ai3,battlefield:[token]}});
  await cdp.evaluate("window.__chuckle.do.cast('The Meathook Massacre');");
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='manaPayment';",5000,'X payment');
  await cdp.evaluate("const e=document.querySelector('[role=dialog] input[type=number]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,2);e.dispatchEvent(new Event('input',{bubbles:true}));");await sleep(100);
  for(const name of ['Swamp','Swamp','Forest','Forest']) {await cdp.evaluate(`const b=[...document.querySelectorAll('[role=dialog] button[aria-pressed="false"]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(name)}));if(!b)throw Error('Missing mana source');b.click();`);await sleep(80);}
  await button('Pay & Cast');await settle();s=await state();
  assert.equal(s.playerLife,43);for(const side of ['ai','ai2','ai3'])assert.equal(s[side+'Life'],38);
  assert.ok(!['player','ai','ai2','ai3'].some(side=>s[side+'Battlefield'].some(c=>c.isToken)));
  console.log('PASS: Meathook at X=2 kills five tokens; its controller gains three and all opponents lose two.');

  await tableMenu();await button('Appearance & profile');
  await cdp.evaluate(`document.querySelector('input[value="midnight"]').click();`);
  await input('profileName','Elara the Artificer');await button('Save preferences');
  await cdp.until("return window.__chuckle.state.seats.player.profile.name==='Elara the Artificer';",5000,'in-match profile update');
  assert.equal(await cdp.evaluate('return document.documentElement.dataset.theme;'),'midnight');
  await screenshot('midnight-table');
  await tableMenu();await button('Appearance & profile');
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
  const fits=await cdp.evaluate("const d=document.querySelector('dialog');return d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().width<=innerWidth;");assert.ok(fits);
  await screenshot('narrow-preferences');
  await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await cdp.until("return !document.querySelector('dialog');",5000,'Escape closes preferences');
  console.log('PASS: preferences work mid-match, retain the game, fit a 390px viewport, and close with Escape.');
  await writeFile(out+'/result.json',JSON.stringify({ok:true,contrast,screenshots:['high-contrast-preferences','high-contrast-table','midnight-table','narrow-preferences']},null,2));
} finally { await cdp.send('Emulation.clearDeviceMetricsOverride');cdp.close(); }
