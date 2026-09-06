import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {enterBattlefield,enterBattlefieldBatch,applyMutations,applyCloneOnto} from '../mutations';
import {cloneShapeOf,compileAbilities} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {stripUntilEndOfTurn} from '../temporary';
import {tokenCopySpec} from '../tokens';
import {computeStatics,effectiveStats} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {loadScenario,toScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));

const name='Callidus Assassin';
const clone=(s,side='ai2')=>s[side+'Battlefield'].find(c=>c.printedName===name);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const setup=(side='ai2',victim='Steel Hellkite')=>{
 const s=podState(),other=seats.find(id=>id!==side);
 s[other+'Battlefield']=[card(victim,other)];
 return enterBattlefield(s,card(name,side),side);
};
const pick=(s,id)=>applyMutations({...s,pendingCardPick:null},[{type:'ENTER_AS_COPY',...s.pendingCardPick.rider,copyOfId:id}],'player');
const human=(victim='Steel Hellkite')=>{const s=podState();s.seats.player.kind='human';s.ai3Battlefield=[card(victim,'ai3')];return enterBattlefield(s,card(name,'player'),'player');};

describe('printed Callidus copy replacement and same-name destruction',()=>{
 it('classifies the printed replacement, keeps its quoted ETB inside the replacement, and refuses unknown riders',()=>{
  expect(cloneShapeOf(card(name))).toMatchObject({tapped:true,addedAbilities:[expect.stringContaining('destroy up to one')]});
  expect(compileAbilities(card(name)).map(a=>a.kind)).toEqual(['spell','static']);
  expect(cloneShapeOf({...card(name),rulesText:card(name).rulesText.replace('destroy up to one','exile up to one')})).toBeNull();
 });
 it.each(seats)('%s copies and announces an opposing same-name creature before resolving destruction',side=>{
  const other=seats.find(id=>id!==side),s=setup(side),c=clone(s,side);
  expect(c).toMatchObject({name:'Steel Hellkite',tapped:true,manaCost:'{6}',cmc:6,power:'5',toughness:'5',owner:side});
  expect(c.isToken).not.toBe(true);expect(c.typeLine).not.toContain('Assassin');
  expect(hasKeywordWithStatics(c,'flying',computeStatics(s))).toBe(true);
  expect(s.stack).toHaveLength(1);expect(s.stack[0]).toMatchObject({targetCardId:other+'_Steel Hellkite',zoneTargetAnnounced:true});
  expect(s[other+'Graveyard']).toEqual([]);
  const done=resolve(s);expect(done[other+'Graveyard'][0].name).toBe('Steel Hellkite');expect(clone(done,side)).toBeDefined();
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it('declining the replacement enters the original untapped 3/3 with no added trigger',()=>{
  const s=pick(human(),null);expect(s.playerBattlefield[0]).toMatchObject({name,tapped:false,power:'3',toughness:'3'});
  expect(s.stack).toEqual([]);expect(s.playerBattlefield[0].copyOriginal).toBeUndefined();
 });
 it.each([null,'ai3_Steel Hellkite'])('human chooses the copy without targeting, then chooses zero or one destruction target: %s',id=>{
  let s=pick(human(),'ai3_Steel Hellkite');expect(s.pendingZoneTarget).toMatchObject({controller:'player'});
  expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').map(c=>c.instanceId)).toEqual(['ai3_Steel Hellkite']);
  expect(passPriority(s).action).toBe('NONE');
  s=chooseZoneTriggerTarget(s,id?[id]:[]);expect(s.pendingZoneTarget).toBeNull();
  s=resolve(JSON.parse(JSON.stringify(s)));expect(s.ai3Graveyard).toHaveLength(id?1:0);
 });
 it('may copy a shrouded creature but cannot target it for destruction',()=>{
  let s=human();s.ai3Battlefield=[{...s.ai3Battlefield[0],shroud:true}];s=pick(s,'ai3_Steel Hellkite');
  expect(clone(s,'player').name).toBe('Steel Hellkite');expect(s.pendingZoneTarget).toBeFalsy();
  s=resolve(s);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it.each(['countered','removed','shroud','renamed','noncreature','indestructible','regeneration'])('handles a %s target without selecting a replacement',reason=>{
  let s=setup();
  if(reason==='countered')s.stack=[{...s.stack[0],countered:true}];
  if(reason==='removed')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Steel Hellkite',to:'hand'}],'player');
  if(reason==='shroud')s={...s,playerBattlefield:[{...s.playerBattlefield[0],shroud:true}]};
  if(reason==='renamed')s={...s,playerBattlefield:[{...s.playerBattlefield[0],name:'Changed name'}]};
  if(reason==='noncreature')s={...s,playerBattlefield:[{...s.playerBattlefield[0],typeLine:'Artifact'}]};
  if(reason==='indestructible')s={...s,playerBattlefield:[{...s.playerBattlefield[0],indestructible:true}]};
  if(reason==='regeneration')s=applyMutations(s,[{type:'ADD_REGENERATION_SHIELD',cardId:'player_Steel Hellkite'}],'player');
  s=resolve(s);expect(s.playerGraveyard).toEqual([]);
  if(reason==='regeneration')expect(s.playerBattlefield[0]).toMatchObject({tapped:true,regenerationShields:0});
 });
 it('uses its source’s current name while that object remains on the battlefield',()=>{
  let s=setup();s={...s,ai2Battlefield:[{...clone(s),name:'Changed name'}]};s=resolve(s);expect(s.playerGraveyard).toEqual([]);
 });
 it('uses departure last-known identity after the source leaves, including a changed name',()=>{
  let s=setup();s={...s,ai2Battlefield:[{...clone(s),name:'Changed name'}]};s=applyMutations(s,[{type:'MOVE_CARD',cardId:clone(s).instanceId,to:'hand'}],'ai2');
  s=resolve(s);expect(s.playerGraveyard).toEqual([]);expect(s.ai2Hand[0].name).toBe(name);
 });
 it('the trigger survives the clone leaving and its physical card is already restored before resolution',()=>{
  let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:clone(s).instanceId,to:'exile'}],'ai2');
  expect(s.ai2Exile[0]).toMatchObject({name,manaCost:'{4}{U}{B}',power:'3',toughness:'3'});
  s=resolve(s);expect(s.playerGraveyard[0].name).toBe('Steel Hellkite');
 });
 it('a target that leaves and returns is a new object even with the same name and physical identifier',()=>{
  let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Steel Hellkite',to:'exile'}],'player');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Steel Hellkite',to:'battlefield'}],'player');
  s=resolve(s);expect(s.playerGraveyard).toEqual([]);expect(s.playerBattlefield[0].name).toBe('Steel Hellkite');
 });
 it('a temporary copy over a permanent copy wears off to the earlier copy, then leaves as its original card',()=>{
  let s=resolve(setup());s={...s,ai3Battlefield:[card('Anger','ai3')]};
  s=applyMutations(s,[{type:'BECOME_COPY',cardId:clone(s).instanceId,sourceId:'ai3_Anger',untilEndOfTurn:true}],'ai2');
  const cleaned=stripUntilEndOfTurn(clone(s));expect(cleaned.name).toBe('Steel Hellkite');expect(cleaned.cloneOf).toBe('Steel Hellkite');
  s={...s,ai2Battlefield:[cleaned]};s=applyMutations(s,[{type:'MOVE_CARD',cardId:cleaned.instanceId,to:'hand'}],'ai2');expect(s.ai2Hand[0].name).toBe(name);
 });
 it('copies printed characteristics without counters, pumps, or granted abilities',()=>{
  const s=podState();s.playerBattlefield=[card('Steel Hellkite','player',{counters:{'+1/+1':4},tempPower:8,tempToughness:7,shroud:true})];
  const done=enterBattlefield(s,card(name),'ai2');expect(effectiveStats(done,clone(done))).toEqual({power:5,toughness:5});expect(clone(done).shroud).toBeUndefined();
 });
 it('copies a token’s characteristics without becoming a token itself',()=>{
  const s=podState();s.playerBattlefield=[creature('player_token',{name:'Robot',owner:'player',isToken:true,typeLine:'Token Artifact Creature — Robot',rulesText:'Vigilance',power:'4',toughness:'4'})];
  const done=enterBattlefield(s,card(name),'ai2');expect(clone(done)).toMatchObject({name:'Robot',typeLine:'Artifact Creature — Robot',power:'4'});expect(clone(done).isToken).not.toBe(true);
  expect(hasKeywordWithStatics(clone(done),'vigilance',computeStatics(done))).toBe(true);
 });
 it('retains the added triggered ability when another copy copies it',()=>{
  const s=resolve(setup());const original=clone(s);const copied=applyCloneOnto(card('Cursed Mirror','ai3'),original,cloneShapeOf(card('Cursed Mirror','ai3')));
  expect(compileAbilities(copied).filter(a=>a.effects?.[0]?.kind==='destroySameName')).toHaveLength(1);
  const done=applyMutations(s,[tokenCopySpec(original,{controller:'ai3'})],'ai3');
  expect(done.ai3Battlefield[0].isToken).toBe(true);expect(done.ai3Battlefield[0].copyOriginal).toBeUndefined();
  expect(done.stack.some(i=>i.card.ability?.effects?.[0]?.kind==='destroySameName')).toBe(true);
 });
 it('cannot copy creatures entering in the same simultaneous batch',()=>{
  const s=enterBattlefieldBatch(podState(),[card('Steel Hellkite'),card(name)],'ai2');
  expect(s.ai2Battlefield.find(c=>c.name===name)).toMatchObject({tapped:false});
 });
 it.each(['Hand','Graveyard','Exile','Library'])('restores permanent-copy identity immediately in %s and retains copy identity through cleanup',zone=>{
  let s=resolve(setup('ai3'));expect(stripUntilEndOfTurn(clone(s,'ai3')).name).toBe('Steel Hellkite');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:clone(s,'ai3').instanceId,to:zone.toLowerCase()}],'ai3');
  expect(s['ai3'+zone][0]).toMatchObject({name,power:'3',toughness:'3',manaCost:'{4}{U}{B}'});expect(s['ai3'+zone][0].cloneOf).toBeUndefined();
 });
 it('copied death triggers use the departing copy while the physical card is already original',()=>{
  let s=setup('ai2','Triplicate Titan');s=resolve(s); // the original Titan dies and creates its tokens
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:clone(s).instanceId,to:'graveyard'}],'ai2');
  expect(s.ai2Graveyard[0].name).toBe(name);
  while(s.stack.length)s=resolve(s);
  expect(s.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(3);
 });
 it.each([0,1])('human orders the copied ETB and added ETB, with order %s surviving JSON',first=>{
  let s=pick(human('Phyrexian Rager'),'ai3_Phyrexian Rager');
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'triggerOrder'});expect(s.playerHand).toEqual([]);
  const ids=s.pendingResolutionChoice.cards.map(c=>c.instanceId);s=answerResolutionChoice(JSON.parse(JSON.stringify(s)),[ids[first]]);
  expect(s.stack.at(-1).instanceId).toBe(ids[first]);expect(s.pendingResolutionChoice).toBeNull();
  s={...s,playerLibrary:[card('Forest','player')]};s=chooseZoneTriggerTarget(s,['ai3_Phyrexian Rager']);
  s=resolve(s);s=resolve(s);expect(s.playerHand.map(c=>c.name)).toEqual(['Forest']);expect(s.playerLife).toBe(39);
  expect(s.ai3Graveyard.map(c=>c.name)).toEqual(['Phyrexian Rager']);
 });
 it('scenario reload preserves copied characteristics and restores the physical card on departure',async()=>{
  let s=resolve(setup());const loaded=await loadScenario(toScenario(s));s=loaded.state;
  expect(clone(s)).toMatchObject({name:'Steel Hellkite',tapped:true});
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:clone(s).instanceId,to:'hand'}],'ai2');expect(s.ai2Hand[0].name).toBe(name);
 });
});
