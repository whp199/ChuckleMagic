import { describe, expect, it } from 'vitest';
import fixture from './fixtures/edhrec-search-finish.json';
import { compiledSpellEffects, soleSearchSpec, matchesSearchFilter, validateAdditionalCastPayment } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { completeLibraryEntry, finishSearchSpell } from '../libraryEntry';
import { pushPaidSpellToStack } from '../castPayment';
import { viewFor } from '../mirror';
import { fourSeatState, human, perm, spellItem } from './deckd.fixture';

const card = (name, seat, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), owner:seat, instanceId:`${seat}_${name}`, ...extra });
const zenith = (seat, extra) => card("Green Sun's Zenith", seat, extra);
const evolution = seat => card('Eldritch Evolution', seat);
const creature = (seat, id, cmc, colors = ['G'], extra = {}) => perm(seat,id,id,'Creature — Beast',{cmc,power:'2',toughness:'2',colors,...extra});
const resolve = (state,item) => {
  const result=resolveScriptedItem({...state,stack:[item]},item,{});
  expect(result.handled).toBe(true);
  return result;
};

describe('searches finish their printed disposal', () => {
  it('Green Sun’s Zenith searches for green creatures at the chosen mana value, including multicolored cards', () => {
    const spec=soleSearchSpec(compiledSpellEffects(zenith('ai')));
    expect(spec).toMatchObject({filter:{color:'green',mvMax:'X'},afterSearchEffects:[{kind:'shuffleSelfIntoLibrary'}]});
    const filter={...spec.filter,mvMax:2};
    expect(matchesSearchFilter(creature('ai','gold',2,['G','U']),filter)).toBe(true);
    expect(matchesSearchFilter(creature('ai','blue',1,['U']),filter)).toBe(false);
    expect(matchesSearchFilter(creature('ai','large',3),filter)).toBe(false);
  });
  for (const seat of ['ai','ai2','ai3']) it(`puts the find into ${seat}'s battlefield and shuffles the spell into its owner's library`, () => {
    const spell=zenith(seat,{xValue:2,owner:'player'}), small=creature(seat,'small',2), big=creature(seat,'big',3), blue=creature(seat,'blue',1,['U']);
    const after=resolve(fourSeatState({[seat+'Library']:[big,small,blue],[seat+'Battlefield']:[],playerLibrary:[]}),spellItem(spell,seat)).state;
    expect(after[seat+'Battlefield'].map(c=>c.instanceId)).toContain(small.instanceId);
    expect(after[seat+'Library'].map(c=>c.instanceId).sort()).toEqual([big.instanceId,blue.instanceId].sort());
    expect(after.playerLibrary.map(c=>c.instanceId)).toEqual([spell.instanceId]);
    expect(after.playerGraveyard.some(c=>c.instanceId===spell.instanceId)).toBe(false);
  });
  it('still shuffles the spell away after failing to find, and a copy leaves no card in any zone', () => {
    for(const isCopy of [false,true]) {
      const spell=zenith('ai',{xValue:0,isCopy});
      const after=resolve(fourSeatState({aiLibrary:[],aiGraveyard:[]}),spellItem(spell,'ai')).state;
      expect(after.aiLibrary.map(c=>c.instanceId)).toEqual(isCopy?[]:[spell.instanceId]);
      expect(after.aiGraveyard).toEqual([]);
    }
  });
  it('human completion and failing to find perform the same disposal after the search', () => {
    for(const find of [false,true]) {
      const spell=zenith('player',{xValue:2}), pick=creature('player','pick',2);
      const state=human(fourSeatState({playerLibrary:[pick],playerBattlefield:[],playerGraveyard:[]}), 'player');
      const request=resolve(state,spellItem(spell,'player')).requests[0];
      const after=completeLibraryEntry(state,{controller:'player',assignments:find?{battlefield:[pick]}:{},newLibrary:find?[]:[pick],request:{...request,card:spell,newStack:[]}});
      expect(after.playerBattlefield.some(c=>c.instanceId===pick.instanceId)).toBe(find);
      expect(after.playerLibrary.some(c=>c.instanceId===spell.instanceId)).toBe(true);
      expect(after.playerGraveyard).toEqual([]);
      expect(after.isSearchingLibrary).toBe(false);
    }
  });
  it('refuses to reinterpret a shuffle of some other named card as self-disposal', () => {
    const spell=zenith('ai',{rulesText:"Search your library for a creature card, put it into your hand, then shuffle. Shuffle Another Card into its owner's library."});
    expect(resolveScriptedItem(fourSeatState(),spellItem(spell,'ai'),{}).handled).toBe(false);
  });
  it('a search cast with flashback is exiled even when its text would shuffle it away', () => {
    const spell=zenith('ai',{xValue:0});
    const result=resolveScriptedItem({...fourSeatState(),stack:[spellItem(spell,'ai')]},spellItem(spell,'ai'),{exileOnResolve:true});
    expect(result.state.aiLibrary).toEqual([]);
    expect(result.state.aiExile.map(c=>c.instanceId)).toEqual([spell.instanceId]);
  });
  it('ordinary search disposal keeps rebound and never puts a trigger into a zone', () => {
    const spell={...zenith('ai'),name:'Search spell'};
    const after=finishSearchSpell(fourSeatState(),spell,'ai',[],{rebound:true});
    expect(after.aiExile[0]).toMatchObject({instanceId:spell.instanceId});
    expect(after.aiExile[0].reboundId).toBeTruthy();
    const trigger=finishSearchSpell(fourSeatState(),{...spell,isTrigger:true},'ai');
    expect(trigger.aiExile).toEqual([]);expect(trigger.aiGraveyard).toEqual([]);
  });
});

describe('a tutor sized by its paid sacrifice', () => {
  const paid = (seat='ai',extra={}) => {
    const spell=evolution(seat), sacrifice=creature(seat,'sacrifice',2,['G'],extra);
    const state=fourSeatState({[seat+'Battlefield']:[sacrifice],[seat+'Library']:[creature(seat,'four',4),creature(seat,'five',5)]});
    const cost=validateAdditionalCastPayment(spell,state,seat,{sacrificeIds:[sacrifice.instanceId]});
    expect(cost.ok).toBe(true);
    const result=pushPaidSpellToStack(state,spellItem(spell,seat),{costMutations:[{type:'SACRIFICE_ALL',filter:{side:seat,cardIds:cost.sacrificeIds}}]});
    const item=result.state.stack.find(i=>i.card.name===spell.name);
    return {state:result.state,item,sacrifice};
  };
  it('records the paid mana value before the creature leaves, searches up to that value plus two, and exiles Evolution', () => {
    const {state,item,sacrifice}=paid();
    expect(state.aiBattlefield).toEqual([]);
    // EDHREC cluster 140 — the one last-known record (engine/lastKnown.js).
    expect(item.costPaid.sacrificed).toEqual([expect.objectContaining({instanceId:sacrifice.instanceId,manaValue:2,cmc:2,controller:'ai'})]);
    const after=resolve({...state,aiGraveyard:[]},item).state;
    expect(after.aiBattlefield.map(c=>c.name)).toEqual(['four']);
    expect(after.aiLibrary.map(c=>c.name)).toEqual(['five']);
    expect(after.aiExile.map(c=>c.name)).toContain('Eldritch Evolution');
    expect(after.aiGraveyard).toEqual([]);
  });
  it('a creature’s battlefield X is zero for mana value, even when it retains its cast X', () => {
    const {item}=paid('ai',{manaCost:'{X}{X}',cmc:0,xValue:9,isToken:true});
    expect(item.costPaid.sacrificed[0].manaValue).toBe(0);
  });
  it('a human receives the paid limit and exiles the spell even when finding nothing', () => {
    const {state,item}=paid('player');
    const request=resolve(human(state, 'player'),item).requests[0];
    expect(request.cardFilter.mvMax).toBe(4);
    const after=completeLibraryEntry(state,{controller:'player',assignments:{},newLibrary:state.playerLibrary,request:{...request,card:item.card,newStack:[]}});
    expect(after.playerExile.map(c=>c.name)).toContain('Eldritch Evolution');
    expect(after.playerGraveyard.map(c=>c.name)).toEqual(['sacrifice']);
  });
  it('missing payment evidence refuses the entire search instead of guessing X', () => {
    const spell=evolution('ai');
    expect(resolveScriptedItem(fourSeatState(),spellItem(spell,'ai'),{}).handled).toBe(false);
  });
  it('search continuations transpose the spell controller and retain paid values', () => {
    const {state,item}=paid('ai2');
    const view=viewFor({...state,pendingAsEntersChoice:{payload:{request:{spellController:'ai2'},item}}},'ai2');
    expect(view.pendingAsEntersChoice.payload.request.spellController).toBe('ai');
    expect(view.pendingAsEntersChoice.payload.item.costPaid.sacrificed[0].manaValue).toBe(2);
  });
});
