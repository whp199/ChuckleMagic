import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {answerResolutionChoice} from '../resolutionChoices';
import {stampPlayerProtection} from '../playerProtection';
import {passPriority} from '../priority';
import {stripUntilEndOfTurn} from '../temporary';
import * as gameEngine from '../../services/gameEngine';

const name='Audacious Reshapers';
afterEach(()=>vi.restoreAllMocks());
const setup=(side='ai2',names=['Forest','Anger','Arcane Signet','Island'])=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side),card('Sol Ring',side)];s[side+'Library']=names.map(n=>card(n,side));return s;
};
const activateReshapers=(s,side='ai2')=>{const v=viewFor(s,side),source=v.aiBattlefield.find(c=>c.name===name);return fromView(applyAiAction(v,{type:'ACTIVATE_ABILITY',cardId:source.instanceId}).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};

describe('Audacious Reshapers reveal, entry, and self-damage',()=>{
 it.each(seats)('%s sacrifices an artifact as cost and reveals through its first artifact only after priority',side=>{
  const s=activateReshapers(setup(side),side);expect(s.stack).toHaveLength(1);expect(s[side+'Graveyard'][0].name).toBe('Sol Ring');expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'Library']).toHaveLength(4);
  const done=resolve(s);expect(done[side+'Battlefield'].map(c=>c.name)).toEqual([name,'Arcane Signet']);expect(done[side+'Life']).toBe(37);expect(done[side+'Library'][0].name).toBe('Island');expect(done[side+'Library'].slice(1).map(c=>c.name).sort()).toEqual(['Anger','Forest']);
  expect(done[side+'Hand']).toEqual([]);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual(['Sol Ring']);expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it('shuffles only the revealed misses and logs the full reveal before damage',()=>{
  const spy=vi.spyOn(gameEngine,'shuffle').mockImplementation(cards=>[...cards].reverse());const done=resolve(activateReshapers(setup()));
  expect(spy).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({name:'Forest'}),expect.objectContaining({name:'Anger'})]));
  expect(done.ai2Library.map(c=>c.name)).toEqual(['Island','Anger','Forest']);expect(done.logHistory.find(l=>l.startsWith('[Reveal]'))).toContain('Forest, Anger, Arcane Signet');
 });
 it('an empty library causes no entry, draw, or self-damage',()=>{
  const done=resolve(activateReshapers(setup('ai2',[])));expect(done.ai2Life).toBe(40);expect(done.ai2Library).toEqual([]);expect(done.ai2DeckedOut).toBeFalsy();expect(done.ai2Battlefield).toHaveLength(1);
 });
 it('no artifact reveals and randomizes the entire library, then deals that count as damage',()=>{
  const done=resolve(activateReshapers(setup('ai2',['Forest','Anger','Island'])));expect(done.ai2Life).toBe(37);expect(done.ai2Library.map(c=>c.name).sort()).toEqual(['Anger','Forest','Island']);expect(done.ai2Battlefield).toHaveLength(1);expect(done.ai2DeckedOut).toBeFalsy();
 });
 it('an artifact on top deals one and leaves the unseen library order untouched',()=>{
  const done=resolve(activateReshapers(setup('ai2',['Arcane Signet','Forest','Island'])));expect(done.ai2Life).toBe(39);expect(done.ai2Library.map(c=>c.name)).toEqual(['Forest','Island']);
 });
 it('countering leaves the sacrificed artifact and tap paid but reveals nothing',()=>{
  const s=activateReshapers(setup());s.stack[0].countered=true;const done=resolve(s);expect(done.ai2Library).toHaveLength(4);expect(done.ai2Life).toBe(40);expect(done.ai2Graveyard[0].name).toBe('Sol Ring');expect(done.ai2Battlefield[0].tapped).toBe(true);
 });
 it('continues after the source leaves and applies damage prevention',()=>{
  let s=activateReshapers(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'}],'ai2');s=stampPlayerProtection(s,'ai2',{everything:true});const done=resolve(s);expect(done.ai2Life).toBe(40);expect(done.ai2Battlefield[0].name).toBe('Arcane Signet');
 });
 it('self-damage uses the source’s current lifelink',()=>{
  const s=activateReshapers(setup());s.ai2Battlefield[0].lifelink=true;const done=resolve(s);expect(done.ai2Life).toBe(40);expect(done.lifeGainedThisTurn.ai2).toBe(3);
 });
 it('entries keep their normal tapped replacement and triggered abilities',()=>{
  const done=resolve(activateReshapers(setup('ai2',['Forest','Ebony Fly','Island'])));expect(done.ai2Battlefield.find(c=>c.name==='Ebony Fly').tapped).toBe(true);
  const well=resolve(activateReshapers(setup('ai2',['Forest','Mycosynth Wellspring','Island'])));expect(well.ai2Life).toBe(38);expect(well.stack.some(i=>i.card.originalCard?.name==='Mycosynth Wellspring')).toBe(true);
 });
 it('practice AI supplies a legal activation with a sacrifice available',()=>{
  const s=setup('ai'),a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.cardId).toBe('ai_'+name);expect(validateAiAction(s,a).ok).toBe(true);
 });
});

describe('a revealed Cursed Mirror chooses before entry and damage',()=>{
 const human=()=>{const s=setup('player',['Forest','Cursed Mirror','Island']);s.seats.player.kind='human';s.ai3Battlefield=[card('Triplicate Titan','ai3')];return s;};
 const activateHuman=s=>{const paid=activateReshapers(s,'player');paid.seats.player.kind='human';return paid;};
 it('parks a serialized copy choice with priority blocked and no early self-damage',()=>{
  let s=resolve(activateHuman(human()));expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'revealEntry',who:'player'});expect(s.playerLife).toBe(40);expect(s.playerBattlefield.map(c=>c.name)).toEqual([name]);expect(s.playerLibrary[0].name).toBe('Forest');expect(passPriority(s).action).toBe('NONE');
  expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);s=JSON.parse(JSON.stringify(s));s=answerResolutionChoice(s,['ai3_Triplicate Titan']);
  expect(s.pendingResolutionChoice).toBeNull();expect(s.playerLife).toBe(38);expect(s.playerLibrary.map(c=>c.name)).toEqual(['Island','Forest']);
  const mirror=s.playerBattlefield.find(c=>c.instanceId==='player_Cursed Mirror');expect(mirror.name).toBe('Triplicate Titan');expect(mirror.owner).toBe('player');expect(stripUntilEndOfTurn(mirror).name).toBe('Cursed Mirror');
 });
 it('can decline the copy and enter as the original Mirror',()=>{
  let s=resolve(activateHuman(human()));s=answerResolutionChoice(s,[]);expect(s.playerLife).toBe(38);expect(s.playerBattlefield.find(c=>c.instanceId==='player_Cursed Mirror').name).toBe('Cursed Mirror');expect(s.pendingCardPick).toBeFalsy();
 });
 it('excludes phased-out creatures and uses derived creature types for copy candidates',()=>{
  const s=human();s.ai3Battlefield[0].phasedOut=true;s.ai3Battlefield.push(creature('animated',{typeLine:'Artifact',power:null,toughness:null}));
  const changed=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['animated'],power:3,toughness:3,subtypes:['Robot']}],'ai3');
  const done=resolve(activateHuman(changed));expect(done.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['player_'+name,'animated']);
 });
});
