import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { canCastNow } from '../../services/rules';
import { canCastAtInstantSpeed, flashPermissionClause } from '../castingTiming';
import { beginOpeningHandActions, chooseOpeningHandAction, openingHandClauseServed } from '../openingHand';
import { respondableOptions, passPriority, PASS_RESULT } from '../priority';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
const leyline = side => card('Leyline of Anticipation', side);
const setup = () => {
  const s = podState(); s.mulliganPhase = true; s.currentPhase = 'untap'; s.turnNumber = 1;
  for (const side of seats) { s[side+'MulliganState'] = 'kept'; s[side+'Hand'] = [leyline(side), card('Forest',side)]; }
  return s;
};
describe('Leyline opening-hand actions', () => {
  it('waits until every player has finished bottoming and cannot grant priority', () => {
    const s = setup(); s.ai3MulliganState = 'putting_back';
    expect(beginOpeningHandActions(s)).toBe(s);
    expect(passPriority(s).action).toBe(PASS_RESULT.NONE);
    expect(canCastNow(card('Terminate'),s,'ai2').ok).toBe(false);
  });
  it('each AI can start with its Leyline without casting it or spending mana', () => {
    const s = beginOpeningHandActions(setup());
    for (const side of seats) {
      expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Forest']);
      expect(s[side+'Battlefield'][0].name).toBe('Leyline of Anticipation');
      expect(s[side+'ManaPool']).toEqual({});
    }
    expect(s.stack).toHaveLength(0); expect(s.mulliganPhase).toBeNull();
    expect(s.spellsCastThisTurn).toBeUndefined();
  });
  it('starting-player order parks on the human before later AI actions', () => {
    const s = setup(); s.seats.player.kind='human'; s.turnOrder=['ai2','player','ai3','ai'];
    let next = beginOpeningHandActions(s);
    expect(next.ai2Battlefield).toHaveLength(1); expect(next.ai3Battlefield).toHaveLength(0);
    expect(next.openingHandActions[0].who).toBe('player');
    expect(fromView(viewFor(next,'ai3'),'ai3')).toEqual(next);
    next=chooseOpeningHandAction(JSON.parse(JSON.stringify(next)),'player_Leyline of Anticipation');
    expect(next.playerBattlefield).toHaveLength(1);expect(next.ai3Battlefield).toHaveLength(1); expect(next.mulliganPhase).toBeNull();
  });
  it('the human may order multiple actions and keep the others in hand', () => {
    const s=setup();s.seats.player.kind='human';s.playerHand.push(leyline('player'));s.playerHand[2].instanceId='player_second';
    let next=beginOpeningHandActions(s);next=chooseOpeningHandAction(next,'player_second');
    expect(next.mulliganPhase).toBe('opening');expect(next.playerBattlefield[0].instanceId).toBe('player_second');
    expect(chooseOpeningHandAction(next,'ai3_Leyline of Anticipation')).toBe(next);
    next=chooseOpeningHandAction(next,null);expect(next.playerHand.map(c=>c.name)).toEqual(['Leyline of Anticipation','Forest']);
    expect(next.mulliganPhase).toBeNull();expect(beginOpeningHandActions(next)).toBe(next);
  });
  it('a Leyline bottomed during mulligans is not offered', () => {
    const s=setup();s.playerLibrary=[s.playerHand.shift()];
    const next=beginOpeningHandActions(s);expect(next.playerBattlefield).toHaveLength(0);expect(next.playerLibrary).toHaveLength(1);
  });
  it('recognizes only the unconditional opening sentence, including older name templating', () => {
    const sentence=leyline().rulesText.split('\n')[0];expect(openingHandClauseServed({rulesText:sentence})).toBe(true);
    expect(openingHandClauseServed({name:'Leyline of Anticipation',rulesText:sentence.replace('this card','Leyline of Anticipation')})).toBe(true);
    expect(openingHandClauseServed({rulesText:sentence.replace('opening hand,','opening hand and you are not the starting player,')})).toBe(false);
  });
});
describe('standing flash permission', () => {
  it.each(seats)('%s can cast a creature on another turn, including as a stack response', side => {
    const s=podState();s.activePlayer=seats.find(x=>x!==side);s.currentPhase='end';s.priorityPlayer=side;
    s[side+'Battlefield']=[leyline(side)];s[side+'Hand']=[card('Anger',side)];s[side+'ManaPool']={R:1,C:3};
    s.stack=[{instanceId:'spell',controller:s.activePlayer,card:card('Sol Ring',s.activePlayer)}];
    expect(canCastNow(s[side+'Hand'][0],s,side).ok).toBe(true);
    expect(respondableOptions(s,side).spells.map(x=>x.card.name)).toContain('Anger');
    const next=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Anger'},side,'ai')).state,side);
    expect(next.stack).toHaveLength(2);expect(next[side+'ManaPool']).toMatchObject({R:0,C:0});
    expect(resolveScriptedItem(next,next.stack[1]).state[side+'Battlefield'].map(c=>c.name)).toContain('Anger');
  });
  it('the permission applies only to its controller, ends with its source, and never permits land responses', () => {
    const s=podState();s.ai2Battlefield=[leyline('ai2')];
    expect(canCastAtInstantSpeed(card('Anger'),s,'ai3')).toBe(false);
    expect(canCastAtInstantSpeed(card('Forest'),s,'ai2')).toBe(false);
    s.ai2Battlefield[0].phasedOut=true;expect(canCastAtInstantSpeed(card('Anger'),s,'ai2')).toBe(false);
    s.ai2Battlefield=[];expect(canCastAtInstantSpeed(card('Anger'),s,'ai2')).toBe(false);
  });
  it('does not mistake a resolving permission for a standing one, and honors creature-only grants', () => {
    expect(flashPermissionClause({rulesText:'When this creature enters, you may cast spells as though they had flash.'})).toBeNull();
    const s=podState();s.ai2Battlefield=[{...leyline('ai2'),rulesText:'You may cast creature spells as though they had flash.'}];
    expect(canCastAtInstantSpeed(card('Anger'),s,'ai2')).toBe(true);expect(canCastAtInstantSpeed(card('Sol Ring'),s,'ai2')).toBe(false);
  });
});
