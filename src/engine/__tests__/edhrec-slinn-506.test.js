// EDHREC cluster 506 — Slinn Voda, the Rising Deep: "When Slinn Voda enters,
// if it was kicked, return all creatures to their owners' hands except for
// Merfolk, Krakens, Leviathans, Octopuses, and Serpents." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-slinn-506.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const enter = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { tokensData: [], forceStackTriggers: true }));
// EDHREC cluster 537 — a kick is the cast's (CR 702.33d): a kicked permanent
// enters by resolving as the spell that was kicked, never by a put.
const resolveCast = (s, who, c) => drain({ ...s, [who + 'Hand']: s[who + 'Hand'].filter(x => x.instanceId !== c.instanceId),
  stack: [...s.stack, { instanceId: `stack_${c.instanceId}`, card: c, controller: who, targetCardId: null, countered: false }] });

describe('Slinn Voda, the Rising Deep (EDHREC cluster 506)', () => {
  it('reads the bounce with its five excepted types', () => {
    const entry = compileAbilities(card('Slinn Voda, the Rising Deep', 'ai')).find(a => a.kind === 'triggered');
    expect(entry.effects).toMatchObject([{ kind: 'massBounce', filter: 'creature', exceptSubtype: ['Merfolk', 'Kraken', 'Leviathan', 'Octopus', 'Serpent'] }]);
  });

  it.each(SEATS)('%s: kicked, Grizzly Bears go home; the Merfolk, the Changeling and Slinn Voda stay; unkicked, nothing moves', who => {
    const foe = SEATS.find(s => s !== who);
    const board = slinn => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [slinn],
      [who + 'Battlefield']: [card('Grizzly Bears', who), card('Coral Merfolk', who)], [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Changeling Outcast', foe)] });
    const kicked = card('Slinn Voda, the Rising Deep', who, { isKicked: true });
    const done = resolveCast(board(kicked), who, kicked);
    expect([done[who + 'Battlefield'].map(c => c.name).sort(), done[foe + 'Battlefield'].map(c => c.name), done[who + 'Hand'].map(c => c.name), done[foe + 'Hand'].map(c => c.name)])
      .toEqual([['Coral Merfolk', 'Slinn Voda, the Rising Deep'], ['Changeling Outcast'], ['Grizzly Bears'], ['Grizzly Bears']]);
    const plain = card('Slinn Voda, the Rising Deep', who);
    const quiet = enter(board(plain), who, plain);
    expect([quiet[who + 'Battlefield'].length, quiet[foe + 'Battlefield'].length]).toEqual([3, 2]);
    // Put onto the battlefield with the same stamp, it was not kicked.
    const put = card('Slinn Voda, the Rising Deep', who, { isKicked: true }), still = enter(board(put), who, put);
    expect([still[who + 'Battlefield'].length, still[foe + 'Battlefield'].length]).toEqual([3, 2]);
  });
});
