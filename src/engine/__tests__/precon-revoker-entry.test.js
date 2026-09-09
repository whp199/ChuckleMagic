import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {enterBattlefield,enterBattlefieldBatch,applyMutations,completeAsEntersChoice as answer,applyCloneOnto} from '../mutations';
import {asEntersChoice,cardNameOptions,defaultAsEntersAnswer,chosenValueOf} from '../asEnters';
import {cardNameChoicesForCard,cardHasName,normalizeCardName} from '../cardNames';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
import {tokenCopySpec} from '../tokens';
import {stripUntilEndOfTurn} from '../temporary';
import {toScenario,loadScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Phyrexian Revoker';
const setup=(human=false)=>{const s=podState();s.entryOrdinal=10;if(human)s.seats.player.kind='human';
 s.aiBattlefield=[card('Sol Ring','ai')];s.ai2Graveyard=[card('Arcane Signet','ai2')];
 for(const seat of seats)s[seat+'Library']=['Island','Forest','Swamp'].map(n=>card(n,seat));
 return s;};
const body=(s,seat='player')=>s[seat+'Battlefield'].find(c=>c.name===name);
const waiting=()=>enterBattlefield(setup(true),card(name,'player'),'player');
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe('Phyrexian Revoker enters with a genuine nonland card name',()=>{
 it('offers its choice only with the served activation prohibition reader',()=>{
  expect(asEntersChoice(card(name))).toEqual({kind:'cardName',nonland:true});
  expect(asEntersChoice({...card(name),rulesText:'As this creature enters, choose a nonland card name.\nCards with the chosen name cost more.'})).toBeNull();
  expect(asEntersChoice({rulesText:'As this artifact enters the battlefield, choose a nonland card name.'},card(name))).toEqual({kind:'cardName',nonland:true});
 });
 it.each(seats)('an AI %s chooses a public activated source before entry',seat=>{
  const s=setup();s[seat+'Battlefield']=[];
  const enemy=seats.find(x=>x!==seat);s[enemy+'Battlefield']=[creature('Vanilla'),card('Arcane Signet',enemy)];
  const done=enterBattlefield(s,card(name,seat),seat);
  expect(body(done,seat).chosenCardName).toBe('Arcane Signet');expect(done.pendingAsEntersChoice).toBeFalsy();
 });
 it('human entry and its observers wait for a name with no provisional permanent',()=>{
  const s=waiting();expect(s.playerBattlefield).toHaveLength(0);expect(s.stack).toHaveLength(0);
  expect(s.pendingAsEntersChoice).toMatchObject({kind:'cardName',nonland:true,chosen:null,controller:'player'});
  expect(s.pendingAsEntersChoice.options).toContain(name);
  const done=answer(s,'Sol Ring');expect(body(done).chosenCardName).toBe('Sol Ring');expect(chosenValueOf(body(done))).toBe('Sol Ring');
  expect(done.pendingAsEntersChoice).toBeNull();expect(done.stack).toHaveLength(0);
 });
 it.each(['Forest','',null,'Invented Card Name','Sol Ring // Forest'])('rejects invalid or unverified name %s without changing state',choice=>{
  const s=waiting();expect(answer(s,choice)).toBe(s);
 });
 it('normalizes a known spelling and records the canonical name',()=>{
  const done=answer(waiting(),'  sOl  rInG  ');expect(body(done).chosenCardName).toBe('Sol Ring');
  expect(done.logHistory.join('\n')).toContain('"Phyrexian Revoker": Sol Ring.');
 });
 it('accepts an off-board name only when genuine card metadata accompanies it',()=>{
  const s=waiting();expect(answer(s,'Mind Stone')).toBe(s);
  expect(body(answer(s,'Mind Stone',{cardNameCard:card('Mind Stone')})).chosenCardName).toBe('Mind Stone');
  expect(answer(s,'Forest',{cardNameCard:card('Forest')})).toBe(s);
  expect(answer(s,'Unknown',{cardNameCard:{name:'Unknown',typeLine:'Unknown'}})).toBe(s);
  expect(answer(s,'Mind Stone',{cardNameCard:card('Arcane Signet')})).toBe(s);
 });
 it('does not inspect opponent hands, libraries, facedown cards, or invented token names',()=>{
  const s=setup();s.aiHand=[card('Mind Stone','ai')];s.aiLibrary=[card('Lightning Greaves','ai')];
  s.ai2Exile=[card('Thought Vessel','ai2',{faceDown:true})];s.ai3Battlefield=[creature('Soldier',{isToken:true})];
  const names=cardNameOptions(s,'player');expect(names).not.toContain('Mind Stone');expect(names).not.toContain('Lightning Greaves');expect(names).not.toContain('Thought Vessel');expect(names).not.toContain('Soldier');
 });
 it('offers known own cards, public graveyard/exile cards and all commanders',()=>{
  const s=setup();s.playerHand=[card('Mind Stone','player')];s.playerLibrary=[card('Lightning Greaves','player')];
  s.ai2Exile=[card('Thought Vessel','ai2')];s.ai3CommandZone={commander:card('Captain N\'ghathrod','ai3')};
  const names=cardNameOptions(s,'player');for(const n of ['Mind Stone','Lightning Greaves','Thought Vessel','Arcane Signet',"Captain N'ghathrod"])expect(names).toContain(n);
 });
 it('chooses a genuine fallback on an empty table',()=>{
  expect(defaultAsEntersAnswer(podState(),'player',{kind:'cardName',nonland:true})).toBe('Sol Ring');
 });
 it('a human spell enters only when answered, and cast entry survives JSON',()=>{
  const s=setup(true);s.stack=[{instanceId:'revoker_spell',controller:'player',card:card(name,'player')}];const pending=resolve(s);
  expect(pending.stack).toHaveLength(0);expect(pending.playerBattlefield).toHaveLength(0);expect(pending.playerGraveyard).toHaveLength(0);
  const done=answer(JSON.parse(JSON.stringify(pending)),'Sol Ring');expect(body(done).wasCast).toBe(true);
 });
 it('remaining instructions and the resolving spell wait for the answer',()=>{
  const s=setup(true),revoker=card(name,'player');s.playerGraveyard=[revoker];
  const spell={instanceId:'player_return',owner:'player',name:'Return then draw fixture',typeLine:'Sorcery'};
  const pending=applyMutations(s,[{type:'MOVE_CARD',cardId:revoker.instanceId,to:'battlefield',controller:'player'},
   {type:'DRAW_CARDS',controller:'player',amount:1}],'player',{resolvingCard:spell});
  expect(pending.playerLibrary).toHaveLength(3);expect(pending.playerGraveyard.some(c=>c.name===spell.name)).toBe(false);
  const done=answer(pending,'Sol Ring');expect(done.playerLibrary).toHaveLength(2);expect(done.playerGraveyard.filter(c=>c.name===spell.name)).toHaveLength(1);
 });
 it('bouncing and re-entering clears the old choice and asks afresh',()=>{
  let s=answer(waiting(),'Sol Ring');const id=body(s).instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'hand'}],'player');expect(s.playerHand[0].chosenCardName).toBeUndefined();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'player'}],'player');
  expect(s.playerBattlefield).toHaveLength(0);expect(s.pendingAsEntersChoice.chosen).toBeNull();
  expect(body(answer(s,'Arcane Signet')).chosenCardName).toBe('Arcane Signet');
 });
 it('control changes preserve the choice without opening another prompt',()=>{
  let s=answer(waiting(),'Sol Ring'),id=body(s).instanceId;
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai3'}],'ai3');
  expect(body(s,'ai3').chosenCardName).toBe('Sol Ring');expect(s.pendingAsEntersChoice).toBeNull();
 });
 it('two token copies choose independently before either enters',()=>{
  const s=answer(waiting(),'Sol Ring');const pending=applyMutations(s,[tokenCopySpec(body(s),{controller:'player',amount:2})],'player');
  expect(pending.playerBattlefield).toHaveLength(1);const second=answer(pending,'Arcane Signet');expect(second.playerBattlefield).toHaveLength(1);
  const done=answer(JSON.parse(JSON.stringify(second)),'Mind Stone',{cardNameCard:card('Mind Stone')});
  expect(done.playerBattlefield.map(c=>c.chosenCardName)).toEqual(['Sol Ring','Arcane Signet','Mind Stone']);
 });
 it('simultaneous return batches gather all names before entering or drawing',()=>{
  const s=setup(true);s.playerGraveyard=[card(name,'player'),card(name,'player',{instanceId:'player_revoker2'})];
  const pending=applyMutations(s,[{type:'RETURN_ALL_GRAVEYARD',controller:'player',cardType:'creature'},
   {type:'DRAW_CARDS',controller:'player',amount:1}],'player');
  const second=answer(pending,'Sol Ring');expect(second.playerBattlefield).toHaveLength(0);expect(second.playerLibrary).toHaveLength(3);
  const done=answer(second,'Arcane Signet');expect(done.playerBattlefield.map(c=>c.chosenCardName)).toEqual(['Sol Ring','Arcane Signet']);expect(done.playerLibrary).toHaveLength(2);
 });
 it('mixed player/name choices in a batch keep the distinct answers',()=>{
  const s=setup(true);s.ai3Graveyard=[card('Forest','ai3')];
  const pending=enterBattlefieldBatch(s,[card(name,'player'),card('Sewer Nemesis','player')],'player');
  const second=answer(pending,'Sol Ring');expect(second.pendingAsEntersChoice.kind).toBe('player');
  const done=answer(second,'ai3');expect(body(done).chosenCardName).toBe('Sol Ring');expect(done.playerBattlefield[1].chosenPlayer).toBe('ai3');
 });
 it.each(seats)('pending and answered names survive JSON and %s seat views unchanged',seat=>{
  const s=waiting(),view=viewFor(s,seat);expect(fromView(view,seat)).toEqual(s);
  const done=fromView(answer(JSON.parse(JSON.stringify(view)),'Sol Ring'),seat);expect(body(done).chosenCardName).toBe('Sol Ring');
 });
 it('an answered token name survives a later mirrored token choice',()=>{
  const s=answer(waiting(),'Sol Ring');const pending=applyMutations(s,[tokenCopySpec(body(s),{controller:'player',amount:2})],'player');
  const second=answer(pending,'Arcane Signet'),view=viewFor(second,'ai3');
  expect(view.pendingAsEntersChoice.deferredTransaction.payload.asEntersAnswers[0].chosenCardName).toBe('Arcane Signet');
  const done=fromView(answer(view,'Sol Ring'),'ai3');expect(done.playerBattlefield.map(c=>c.chosenCardName)).toEqual(['Sol Ring','Arcane Signet','Sol Ring']);
 });
 it('scenario reload preserves the chosen name',async()=>{
  const s=answer(waiting(),'Arcane Signet'),{state:loaded}=await loadScenario(toScenario(s));expect(body(loaded).chosenCardName).toBe('Arcane Signet');
 });
 it('an entering temporary copy chooses anew and restores its original identity on departure',()=>{
  const s=answer(waiting(),'Sol Ring'),mirror=card('Cursed Mirror','player');
  const pending=enterBattlefield(s,mirror,'player',{}, {copyResolved:true,copyUntilEndOfTurn:{source:body(s),shape:{untilEndOfTurn:true}}});
  expect(pending.playerBattlefield).toHaveLength(1);const done=answer(pending,'Arcane Signet'),copy=done.playerBattlefield.at(-1);
  expect(copy.chosenCardName).toBe('Arcane Signet');const left=applyMutations(done,[{type:'MOVE_CARD',cardId:copy.instanceId,to:'graveyard'}],'player');
  expect(left.playerGraveyard[0].name).toBe('Cursed Mirror');expect(left.playerGraveyard[0].chosenCardName).toBeUndefined();
 });
 it('becoming a copy while already on the battlefield does not inherit the source choice',()=>{
  const s=answer(waiting(),'Sol Ring'),mirror=card('Cursed Mirror','player');s.playerBattlefield.push(mirror);
  const done=applyMutations(s,[{type:'BECOME_COPY',cardId:mirror.instanceId,sourceId:body(s).instanceId}],'player');
  expect(done.playerBattlefield.at(-1).chosenCardName).toBeUndefined();expect(done.pendingAsEntersChoice).toBeNull();
 });
});

describe('printed eligible names and current source names',()=>{
 it.each(['Token Artifact — Treasure','Conspiracy','Dungeon','Plane — Ravnica','Scheme','Vanguard','Unknown'])('rejects nontraditional or token-only type %s',typeLine=>{
  expect(cardNameChoicesForCard({name:'Invalid choice',typeLine},{nonland:true})).toEqual([]);
 });
 it('uses printed types instead of an animated land’s current creature type',()=>{
  expect(cardNameChoicesForCard(card('Forest','ai',{typeLine:'Creature — Treefolk',originalTypeLine:'Basic Land — Forest'}),{nonland:true})).toEqual([]);
  expect(cardNameChoicesForCard(card('Sol Ring','ai',{typeLine:'Land',originalTypeLine:'Artifact'}),{nonland:true})).toEqual(['Sol Ring']);
 });
 it('an animated land turned into a vanilla creature is still a printed land name',()=>{
  let s=setup();const land=card('Forest','ai',{typeLine:'Creature — Treefolk',originalTypeLine:'Basic Land — Forest'});s.aiBattlefield=[land];
  s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:land.instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'player');
  expect(cardNameOptions(s,'player')).not.toContain('Forest');
 });
 it('uses each face’s own type restriction and never offers a combined name',()=>{
  const c={name:'Front // Back',typeLine:'Artifact',cardFaces:[{name:'Front',typeLine:'Artifact'},{name:'Back',typeLine:'Land'}]};
  expect(cardNameChoicesForCard(c,{nonland:true})).toEqual(['Front']);expect(cardNameChoicesForCard(c)).toEqual(['Front','Back']);
 });
 it('legacy combined cards offer only the known front name',()=>{
  expect(cardNameChoicesForCard({name:'Front // Back',typeLine:'Artifact'},{nonland:true})).toEqual(['Front']);
 });
 it('accepts a verified nonland back-face choice even when its front is a land',()=>{
  const s=waiting(),metadata={name:'Land Front // Nonland Back',typeLine:'Land',cardFaces:[{name:'Land Front',typeLine:'Land'},{name:'Nonland Back',typeLine:'Creature'}]};
  expect(answer(s,'Land Front',{cardNameCard:metadata})).toBe(s);
  expect(body(answer(s,'Nonland Back',{cardNameCard:metadata})).chosenCardName).toBe('Nonland Back');
 });
 it('only split cards carry two current names; choosing a back face does not name the front',()=>{
  expect(cardHasName({name:'Front // Back',layout:'transform'},'Back')).toBe(false);
  expect(cardHasName({name:'Front // Back',layout:'split'},'Back')).toBe(true);
  expect(cardHasName({name:'Front // Back',layout:'transform'},'Front')).toBe(true);
 });
 it('face-down objects have no current name',()=>{
  expect(cardHasName({name:'Sol Ring',faceDown:true},'Sol Ring')).toBe(false);
 });
 it('normalizes punctuation and whitespace without inventing near matches',()=>{
  expect(normalizeCardName('  Captain  N’ghathrod ')).toBe("captain n'ghathrod");
  expect(cardHasName({name:"Captain N'ghathrod"},'Captain N’ghathrod')).toBe(true);
  expect(cardHasName({name:'Sol Ring'},'Sol Rings')).toBe(false);
 });
 it('copies carry the copied face metadata and temporary copies restore their own',()=>{
  const original={...card('Cursed Mirror'),layout:'normal'},source={...card(name),layout:'transform',cardFaces:[{name,typeLine:'Artifact Creature'},{name:'Back',typeLine:'Creature'}]};
  const copy=applyCloneOnto(original,source,{untilEndOfTurn:true});expect(copy.cardFaces).toEqual(source.cardFaces);expect(copy.layout).toBe('transform');
  const restored=stripUntilEndOfTurn(copy);expect(restored.layout).toBe('normal');expect(restored.cardFaces).toBeUndefined();
 });
});
