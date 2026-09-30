import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-emblemstatics-235.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, quotedEmblemServed } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { quotedEmblemText } from '../quotedEmblem';
import { computeStatics, effectiveStats, staticFreeCastFor } from '../statics';
import { maxHandSizeFor } from '../handSize';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_es_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const quoteOf = name => quotedEmblemText(card(name, 'ai').rulesText.split('\n').find(l => /emblem/i.test(l)).replace(/^[^:]*:\s*/, '').replace(/^.*?(?=You get an emblem)/, ''));
const emblemAbility = c => compileAbilities(c).find(a => a.effects?.some(e => e.kind === 'quotedEmblem'));
const ult = (s, who, name, loyalty = 10) => {
  const walker = card(name, who, { counters: { loyalty } });
  const ready = { ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [...(s[who + 'Battlefield'] || []), walker] };
  return drain(act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: walker.instanceId, abilityId: emblemAbility(walker).id }));
};
const stats = (s, c) => { const { power, toughness } = effectiveStats(s, s[c.owner + 'Battlefield'].find(x => x.instanceId === c.instanceId)); return `${power}/${toughness}`; };

describe('emblem statics', () => {
  it('serves the statics a reader takes from an emblem, and not the others', () => {
    for (const name of ['Vivien Reid', 'Kaito, Bane of Nightmares', 'The Capitoline Triad', 'Wrenn and Seven', 'Tamiyo, Field Researcher', 'Mordenkainen'])
      expect([name, quotedEmblemServed(quoteOf(name))]).toEqual([name, true]);
    for (const name of ['Elspeth, Knight-Errant', 'Narset Transcendent']) expect([name, quotedEmblemServed(quoteOf(name))]).toEqual([name, false]);
  });

  it.each(SEATS)('%s: Vivien Reid\'s emblem gives its controller\'s creatures +2/+2, vigilance, trample and indestructible', who => {
    const bears = card('Grizzly Bears', who), theirs = card('Grizzly Bears', who === 'ai' ? 'ai2' : 'ai');
    const s = ult({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [bears], [theirs.owner + 'Battlefield']: [theirs] }, who, 'Vivien Reid');
    const st = computeStatics(s), live = s[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    expect(stats(s, bears)).toBe('4/4');
    for (const kw of ['vigilance', 'trample', 'indestructible']) expect(hasKeywordWithStatics(live, kw, st)).toBe(true);
    expect(stats(s, theirs)).toBe('2/2');
  });

  it('Kaito, Bane of Nightmares: each +1 emblem gives Ninjas +1/+1, and two emblems stack', () => {
    const ninja = card('Ninja of the Deep Hours', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const once = ult({ ...fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' }), ai2Battlefield: [ninja, bears] }, 'ai2', 'Kaito, Bane of Nightmares', 4);
    expect(stats(once, ninja)).toBe('3/3');
    expect(stats(once, bears)).toBe('2/2');
    const twice = { ...once, emblems: [...once.emblems, { ...once.emblems[0], id: 'second_kaito_emblem' }] };
    expect(stats(twice, ninja)).toBe('4/4');
  });

  it('The Capitoline Triad\'s emblem sets its controller\'s creatures to base 9/9', () => {
    const bears = card('Grizzly Bears', 'ai3'), angel = card('Serra Angel', 'ai3');
    const s = { ...fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' }), ai3Battlefield: [bears, angel],
      emblems: [{ id: 'triad', controller: 'ai3', kind: 'quoted', name: 'The Capitoline Triad Emblem', text: quoteOf('The Capitoline Triad'), enteredAt: 1 }] };
    expect(stats(s, bears)).toBe('9/9');
    expect(stats(s, angel)).toBe('9/9');
  });

  it.each(SEATS)('%s: Wrenn and Seven on the battlefield keeps the maximum of seven; her emblem removes it', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const walker = card('Wrenn and Seven', who, { counters: { loyalty: 5 } });
    expect(maxHandSizeFor({ ...s, [who + 'Battlefield']: [walker] }, who)).toBe(7);
    const emblem = { id: 'w7', controller: who, kind: 'quoted', name: 'Wrenn and Seven Emblem', text: quoteOf('Wrenn and Seven'), enteredAt: 1 };
    expect(maxHandSizeFor({ ...s, emblems: [emblem] }, who)).toBe(Infinity);
    expect(maxHandSizeFor({ ...s, emblems: [emblem] }, who === 'ai' ? 'ai2' : 'ai')).toBe(7);
  });

  it('Wrenn and Seven\'s −8 returns the permanent cards from her graveyard and leaves no maximum hand size', () => {
    const s = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const bears = card('Grizzly Bears', 'player'), forest = card('Forest', 'player'), bolt = card('Lightning Bolt', 'player');
    const done = ult({ ...s, playerGraveyard: [bears, forest, bolt] }, 'player', 'Wrenn and Seven');
    expect(done.playerHand.map(c => c.name).sort()).toEqual(['Forest', 'Grizzly Bears']);
    expect(done.playerGraveyard.map(c => c.name)).toContain('Lightning Bolt');
    expect(maxHandSizeFor(done, 'player')).toBe(Infinity);
  });

  it.each(SEATS)('%s: Tamiyo, Field Researcher\'s emblem casts a spell from hand for nothing', who => {
    const library = Array.from({ length: 4 }, () => card('Island', who));
    const s = ult({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Library']: library }, who, 'Tamiyo, Field Researcher');
    expect(s[who + 'Hand']).toHaveLength(3);
    const angel = card('Serra Angel', who);
    const withAngel = { ...s, [who + 'Hand']: [...s[who + 'Hand'], angel] };
    expect(staticFreeCastFor(withAngel, who, angel)).toMatch(/Emblem/);
    const cast = drain(act(withAngel, who, { type: 'CAST_SPELL', cardId: angel.instanceId }));
    expect(cast[who + 'Battlefield'].some(c => c.instanceId === angel.instanceId)).toBe(true);
  });
});
