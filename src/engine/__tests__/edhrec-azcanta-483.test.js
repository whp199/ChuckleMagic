// EDHREC cluster 483 — Search for Azcanta: "At the beginning of your upkeep,
// surveil 1. Then if you have seven or more cards in your graveyard, you may
// transform Search for Azcanta." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-azcanta-483.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { resumeRequest } from '../requests';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_az_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const SEARCH = 'Search for Azcanta // Azcanta, the Sunken Ruin';
const table = (who, grave, top = 'Hill Giant') => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }),
  [who + 'Battlefield']: [card(SEARCH, who)], [who + 'Graveyard']: of('Island', who, grave), [who + 'Library']: [card(top, who), ...of('Island', who, 3)] });
const upkeep = (s, who) => drain(emitEvent(s, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
const names = (s, who) => s[who + 'Battlefield'].map(c => c.name);
// The human's surveil, answered: the top card into the graveyard or kept, then any order step.
const surveil = (s, toGraveyard) => {
  let n = resumeRequest(s, s.pendingResolutionChoice, toGraveyard ? [s.pendingResolutionChoice.cards[0].instanceId] : []).state;
  for (let i = 0; i < 3 && n.pendingResolutionChoice?.resumeKey === 'lookOrder'; i++)
    n = resumeRequest(n, n.pendingResolutionChoice, n.pendingResolutionChoice.cards.map(c => c.instanceId)).state;
  return n;
};

describe('Search for Azcanta (EDHREC cluster 483)', () => {
  it('reads the transform as an offer once the graveyard holds seven', () => {
    const upkeepAbility = compileAbilities(card(SEARCH, 'player')).find(a => a.kind === 'triggered');
    expect(upkeepAbility.effects.map(e => e.kind)).toEqual(['surveil', 'conditional']);
    expect(upkeepAbility.effects[1]).toMatchObject({ live: true, condition: { kind: 'graveyardCount', min: 7, who: 'you' }, then: [{ kind: 'transformSelf', offer: true }] });
  });

  it.each(ENGINE)('%s: the surveilled card makes seven, and it transforms into Azcanta, the Sunken Ruin', who => {
    const done = upkeep(table(who, 6), who);
    expect([names(done, who), done[who + 'Graveyard'].length]).toEqual([['Azcanta, the Sunken Ruin'], 7]);
  });

  it.each(ENGINE)('%s: six after the surveil, and it stays', who => {
    const done = upkeep(table(who, 5), who);
    expect([names(done, who), done[who + 'Graveyard'].length]).toEqual([[SEARCH], 6]);
  });

  it('the human surveils first, then is offered the transform only at seven', () => {
    const start = () => { const s = human(table('player', 6), 'player'); return emitEvent(s, { type: 'upkeep', controller: 'player' }, { forceStackTriggers: true }).state; };
    const asked = start();
    const r = resolveScriptedItem(asked, asked.stack.at(-1));
    expect(r.requests?.some(q => q.type === 'mayGate')).toBeFalsy();
    expect(r.state.pendingResolutionChoice?.resumeKey).toBe('lookOrder');
    const offered = surveil(r.state, true);
    expect([offered.playerGraveyard.length, offered.pendingResolutionChoice?.resumeKey, offered.pendingResolutionChoice?.labels])
      .toEqual([7, 'acceptOffer', ['Transform into Azcanta, the Sunken Ruin', 'Leave it']]);
    const yes = drain(resumeRequest(offered, offered.pendingResolutionChoice, 0).state);
    expect(names(yes, 'player')).toEqual(['Azcanta, the Sunken Ruin']);
    const no = drain(resumeRequest(offered, offered.pendingResolutionChoice, 1).state);
    expect([names(no, 'player'), no.logHistory.some(l => /does not transform/.test(l))]).toEqual([[SEARCH], true]);
    // Kept on top: six cards, and nothing is offered.
    const kept = start();
    const k = resolveScriptedItem(kept, kept.stack.at(-1));
    const six = drain(surveil(k.state, false));
    expect([six.pendingResolutionChoice ?? null, names(six, 'player'), six.playerLibrary[0].name]).toEqual([null, [SEARCH], 'Hill Giant']);
  });
});
