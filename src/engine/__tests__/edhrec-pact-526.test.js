// EDHREC cluster 526 — Pact of the Serpent: "Choose a creature type. Target
// player draws X cards and loses X life, where X is the number of creatures
// they control of the chosen type." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-pact-526.json';
import { fourSeatState, SEATS, human, eliminated } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ps_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, target) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, targetCardId: target }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const library = who => Array.from({ length: 10 }, () => card('Swamp', who));
// The caster: two Llanowar Elves (Elf Druid) and a Grizzly Bears. The foe:
// a Changeling Outcast (every type), two Grizzly Bears and a Craw Wurm.
const table = (who, over = {}) => {
  const foe = SEATS.find(s => s !== who), pact = card('Pact of the Serpent', who);
  return { foe, pact, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [card('Llanowar Elves', who), card('Llanowar Elves', who), card('Grizzly Bears', who)],
    [who + 'Hand']: [pact], [who + 'ManaPool']: pool({ B: 3 }), [who + 'Library']: library(who),
    [foe + 'Battlefield']: [card('Changeling Outcast', foe), card('Grizzly Bears', foe), card('Grizzly Bears', foe), card('Craw Wurm', foe)],
    [foe + 'Hand']: [], [foe + 'Library']: library(foe), ...over } };
};

describe('Pact of the Serpent (EDHREC cluster 526)', () => {
  it("reads Sign in Blood's atom with X the target's creatures of a chosen type", () => {
    const pact = card('Pact of the Serpent', 'ai');
    expect(compiledSpellEffects(pact)[0].effects).toMatchObject([{ kind: 'targetPlayerDrawLose', draw: 'chosenType', lose: 'chosenType' }]);
    expect(compiledSpellTargetSpec(pact)).toMatchObject({ zone: 'players', chosenTypeDrawLose: true });
  });

  it.each(ENGINE)('%s: aimed at itself, it chooses the Elves\' type — draws 2 and loses 2', who => {
    const { s, pact } = table(who);
    const done = drain(cast(s, who, pact, who));
    expect([done[who + 'Hand'].length, done[who + 'Life'], done[who + 'Graveyard'].map(c => c.name)]).toEqual([2, 38, ['Pact of the Serpent']]);
    expect(done.logHistory.some(l => /"Pact of the Serpent": .* chooses Druid — .* draws 2 and loses 2 life/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: aimed at an opponent, the Changeling counts with both Bears — that player draws 3 and loses 3', who => {
    const { s, pact, foe } = table(who);
    const done = drain(cast(s, who, pact, foe));
    expect([done[foe + 'Hand'].length, done[foe + 'Life'], done[who + 'Hand'].length, done[who + 'Life']]).toEqual([3, 37, 0, 40]);
  });

  it.each(ENGINE)('%s: at 2 life, aimed at itself, it takes the Bear type it survives over the Elves', who => {
    const { s, pact } = table(who, { [who + 'Life']: 2 });
    const done = drain(cast(s, who, pact, who));
    expect([done[who + 'Hand'].length, done[who + 'Life']]).toEqual([1, 1]);
  });

  it('a target that has left the game: the spell does not resolve, and nobody draws (CR 608.2b)', () => {
    const { s, pact, foe } = table('ai');
    const done = drain(eliminated(cast(s, 'ai', pact, foe), foe));
    expect([done.aiHand.length, done.aiLife, done[foe + 'Hand'].length, done.aiGraveyard.map(c => c.name)]).toEqual([0, 40, 0, ['Pact of the Serpent']]);
  });

  it('a practice seat aims it at itself when its type draws it cards it survives, else at the opponent losing the most', () => {
    const { s } = table('ai');
    expect(generateDummyActions(viewFor(s, 'ai')).actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ targetCardId: 'ai' });
    const bare = { ...s, aiBattlefield: [] };
    const foe = SEATS.find(x => x !== 'ai');
    expect(generateDummyActions(viewFor(bare, 'ai')).actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ targetCardId: foe });
    const empty = { ...bare, [foe + 'Battlefield']: [] };
    expect(generateDummyActions(viewFor(empty, 'ai')).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === s.aiHand[0].instanceId)).toBeUndefined();
  });

  it("the human is asked the type as it resolves, the target's types first, X counted on the target's board", () => {
    const { s, pact, foe } = table('player');
    const n = cast(human(s, 'player'), 'player', pact, foe);
    expect(n.stack.at(-1).targetCardId).toBe(foe);
    const ask = resolveScriptedItem(n, n.stack.at(-1)).requests?.[0];
    expect([ask?.type, ask?.choiceKind, ask?.sourceCardName, ask?.labels?.slice(0, 2)]).toEqual(['chooseOne', 'creatureType', 'Pact of the Serpent', ['Bear', 'Wurm']]);
    expect(ask.optionMutations[ask.labels.indexOf('Bear')]).toEqual([{ type: 'DRAW_CARDS', controller: foe, amount: 3 }, { type: 'CHANGE_LIFE', target: foe, amount: -3 }]);
    expect(ask.optionMutations[ask.labels.indexOf('Elf')]).toEqual([{ type: 'DRAW_CARDS', controller: foe, amount: 1 }, { type: 'CHANGE_LIFE', target: foe, amount: -1 }]);
    expect(ask.labels).toHaveLength(new Set(ask.labels).size);
  });
});
