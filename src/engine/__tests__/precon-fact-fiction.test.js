import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {stampPlayerProtection} from '../playerProtection';
import {passPriority} from '../priority';
import {eliminateSeat} from '../elimination';
import {generateDummyActions} from '../../services/dummyAi';
import {compiledSpellEffects,soleModalClause} from '../abilities';

const names=['Forest','Sol Ring','Anger','Sun Titan','Swamp','Island'];
const setup=(side='ai2',human=false)=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;if(human)s.seats[side].kind='human';
  s[side+'Hand']=[card('Fact or Fiction',side)];s[side+'ManaPool']={U:4};s[side+'Library']=names.map(n=>card(n,side));
  return s;
};
const cast=s=>{const side=s.activePlayer;return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Fact or Fiction'},side,'ai')).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const allZones=(s,side)=>['Hand','Library','Graveyard','Exile'].flatMap(z=>s[side+z]||[]);

describe('Fact or Fiction',()=>{
  it.each(seats)('%s resolves both pile decisions and disposes every revealed card exactly once',side=>{
    const s=cast(setup(side));expect(s[side+'ManaPool'].U).toBe(0);expect(s[side+'Library']).toHaveLength(6);
    const next=resolve(s);expect(next.pendingResolutionChoice).toBeFalsy();expect(next.stack).toHaveLength(0);
    expect(next[side+'Library'].map(c=>c.name)).toEqual(['Island']);expect(next[side+'Hand'].length+next[side+'Graveyard'].length).toBe(6);
    expect(new Set(allZones(next,side).map(c=>c.instanceId)).size).toBe(7);expect(next[side+'Graveyard'].some(c=>c.name==='Fact or Fiction')).toBe(true);
  });
  it('the caster chooses any opponent without targeting and sees both actual piles',()=>{
    let s=resolve(cast(stampPlayerProtection(setup('player',true),'ai3',{everything:true})));
    expect(s.pendingResolutionChoice.labels).toEqual(['AI','AI2','AI3']);expect(s.pendingResolutionChoice.payload.stage).toBe('opponent');
    expect(s.playerLibrary).toHaveLength(6);expect(s.logHistory.some(l=>l.startsWith('[Reveal]')&&l.includes('Sun Titan'))).toBe(true);
    expect(passPriority(s).action).toBe('NONE');s=answer(s,2);
    expect(s.pendingResolutionChoice.payload.stage).toBe('choosePile');expect(s.pendingResolutionChoice.labels).toHaveLength(2);
    const ids=s.pendingResolutionChoice.payload.pile1Ids;s=answer(JSON.parse(JSON.stringify(s)),0);
    expect(s.playerHand.map(c=>c.instanceId).sort()).toEqual([...ids].sort());expect(s.stack).toHaveLength(0);
  });
  it.each([0,1,2,3,4,5])('a human opponent may put %s cards in the first pile, including empty/full piles',count=>{
    const s=setup('ai3');s.seats.player.kind='human';let next=resolve(cast(s));
    expect(next.pendingResolutionChoice.who).toBe('player');expect(next.pendingResolutionChoice.kind).toBe('cards');
    const ids=next.pendingResolutionChoice.cards.slice(0,count).map(c=>c.instanceId);
    next=answer(JSON.parse(JSON.stringify(next)),ids);expect(next.pendingResolutionChoice).toBeNull();
    expect(next.ai3Library.map(c=>c.name)).toEqual(['Island']);expect(next.ai3Hand.length+next.ai3Graveyard.length).toBe(6);
    expect(next.stack).toHaveLength(0);
  });
  it('two human seats can complete all three choices and preserve their seat mapping in JSON',()=>{
    const s=setup('player',true);s.seats.ai3.kind='human';let next=answer(resolve(cast(s)),2);
    expect(next.pendingResolutionChoice.payload.stage).toBe('split');expect(next.pendingResolutionChoice.who).toBe('ai3');
    expect(fromView(viewFor(next,'ai3'),'ai3')).toEqual(next);
    const ids=['player_Anger','player_Forest'];next=answer(JSON.parse(JSON.stringify(next)),ids);
    expect(next.pendingResolutionChoice.who).toBe('player');next=answer(next,1);
    expect(next.playerHand.map(c=>c.name)).toEqual(['Sol Ring','Sun Titan','Swamp']);
    expect(next.playerGraveyard.map(c=>c.name)).toEqual(['Forest','Anger','Fact or Fiction']);
  });
  it('refuses forged opponent indices, foreign card ids, and duplicate split selections',()=>{
    const s=resolve(cast(setup('player',true)));expect(answer(s,3)).toBe(s);expect(answer(s,-1)).toBe(s);
    const t=setup('ai3');t.seats.player.kind='human';const split=resolve(cast(t));
    for(const ids of [['missing'],['ai3_Forest','ai3_Forest']])expect(answer(split,ids)).toBe(split);
  });
  it('putting a pile into hand is not drawing and putting the other into the graveyard is not milling',()=>{
    const s=setup('ai3');s.seats.player.kind='human';s.ai3Battlefield=[card('Chasm Skulker','ai3')];s.playerBattlefield=[card('Zellix, Sanity Flayer','player')];
    const next=answer(resolve(cast(s)),['ai3_Anger']);
    expect(next.ai3Battlefield[0].counters).toBeUndefined();expect(next.playerBattlefield).toHaveLength(1);expect(next.stack).toHaveLength(0);
  });
  it.each([0,1,3])('reveals only the available %s cards without a failed draw',count=>{
    const s=setup();s.ai2Library=s.ai2Library.slice(0,count);const next=resolve(cast(s));
    expect(next.ai2Library).toHaveLength(0);expect(next.ai2Hand.length+next.ai2Graveyard.length).toBe(count+1);
    expect(next.ai2DeckedOut).toBeFalsy();
  });
  it.each(['foreign','copy','flashback'])('preserves %s spell disposal after the human chooses a pile',kind=>{
    const s=cast(setup('player',true));if(kind==='foreign')s.stack[0].card.owner='ai2';
    if(kind==='copy')s.stack[0].card.isCopy=true;if(kind==='flashback')s.stack[0].exileOnResolve=true;
    const next=answer(answer(resolve(s),0),0);
    expect(next.playerGraveyard.some(c=>c.name==='Fact or Fiction')).toBe(false);
    expect(next.ai2Graveyard.some(c=>c.name==='Fact or Fiction')).toBe(kind==='foreign');
    expect(next.playerExile.some(c=>c.name==='Fact or Fiction')).toBe(kind==='flashback');
  });
  it('a chosen opponent conceding during the split does not strand the spell',()=>{
    const s=setup('ai3');s.seats.player.kind='human';const next=eliminateSeat(resolve(cast(s)),'player','concede');
    expect(next.pendingResolutionChoice).toBeFalsy();expect(next.stack).toHaveLength(0);expect(next.ai3Library).toHaveLength(1);
  });
  it('practice AI proposes the spell and the compiler refuses extra unread instructions',()=>{
    const s=setup('ai');expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL')).toBe(true);
    const c=card('Fact or Fiction');expect(compiledSpellEffects(c)).toHaveLength(1);
    expect(compiledSpellEffects({...c,rulesText:c.rulesText+' Then invent a new card.'})).toHaveLength(0);
    expect(soleModalClause({...c,rulesText:'Choose one —\n• '+c.rulesText+'\n• Draw a card.'})).toBeNull();
  });
});
