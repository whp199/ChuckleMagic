// EDHREC cluster 423 — each player may: Will of the Jeskai's five-card hand
// renewal (and, with a commander, the flashback for what it discarded);
// Snort's renewal and 5 damage to each opponent who took it; Kwain,
// Itinerant Meddler's draw and 1 life for each player who drew. Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-renewals-423.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resumeRequest } from '../requests';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_rn_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingPlayerChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
// Every seat a library; the caster's foes hold two and six cards.
const table = (who, over = {}) => {
  const [small, big, other] = SEATS.filter(s => s !== who);
  return { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    ...Object.fromEntries(SEATS.map(s => [s + 'Library', of('Plains', s, 10)])),
    [small + 'Hand']: of('Island', small, 2), [big + 'Hand']: of('Island', big, 6), [other + 'Hand']: of('Island', other, 6), ...over };
};
const foes = who => SEATS.filter(s => s !== who);

describe('each player may (EDHREC cluster 423)', () => {
  it.each(ENGINE)('%s: Will of the Jeskai renews the small hands; with a commander, the discarded Lightning Bolt gains flashback', who => {
    const [small, big] = foes(who);
    const will = card('Will of the Jeskai', who), bolt = card('Lightning Bolt', who);
    const s = table(who, { [who + 'Hand']: [will, bolt], [who + 'ManaPool']: pool({ U: 1, R: 1, W: 1, C: 1 }) });
    const one = act(s, who, { type: 'CAST_SPELL', cardId: will.instanceId, chosenModes: [0] });
    expect([one[who + 'Hand'].length, one[small + 'Hand'].length, one[big + 'Hand'].length]).toEqual([5, 5, 6]);
    expect(one[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Lightning Bolt', 'Will of the Jeskai']);
    expect(one[who + 'Graveyard'].find(c => c.name === 'Lightning Bolt').flashbackGrant).toBeUndefined();
    const commander = card('Grizzly Bears', who, { isCommander: true, commanderOwner: who });
    const will2 = card('Will of the Jeskai', who);
    const both = act(table(who, { [who + 'Battlefield']: [commander], [who + 'Hand']: [will2, bolt], [who + 'ManaPool']: pool({ U: 1, R: 1, W: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: will2.instanceId, chosenModes: [0, 1] });
    const yard = both[who + 'Graveyard'];
    expect(yard.find(c => c.name === 'Lightning Bolt')?.flashbackGrant?.by).toBe(who);
    expect(yard.find(c => c.name === 'Will of the Jeskai')?.flashbackGrant).toBeUndefined();
  });

  it.each(ENGINE)('%s: Snort renews the small hands and deals 5 damage to each opponent who discarded theirs', who => {
    const [small, big, other] = foes(who);
    const snort = card('Snort', who);
    const done = act(table(who, { [who + 'Hand']: [snort, card('Island', who)], [who + 'ManaPool']: pool({ R: 1, C: 3 }) }), who, { type: 'CAST_SPELL', cardId: snort.instanceId });
    expect([done[who + 'Hand'].length, done[small + 'Hand'].length, done[big + 'Hand'].length]).toEqual([5, 5, 6]);
    expect([done[who + 'Life'], done[small + 'Life'], done[big + 'Life'], done[other + 'Life']]).toEqual([40, 35, 40, 40]);
  });

  it.each(ENGINE)('%s: Kwain draws each player with a library a card and gives each of them 1 life', who => {
    const [empty] = foes(who);
    const kwain = card('Kwain, Itinerant Meddler', who);
    const ability = compileAbilities(kwain).find(a => a.kind === 'activated');
    const s = table(who, { [who + 'Battlefield']: [kwain], [empty + 'Library']: [] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: kwain.instanceId, abilityId: ability.id });
    const drewAndGained = SEATS.map(seat => [done[seat + 'Life'], done[seat + 'Library'].length]);
    expect(drewAndGained).toEqual(SEATS.map(seat => seat === empty ? [40, 0] : [41, 9]));
  });

  it('the human declines Kwain\'s draw: no card, no life', () => {
    const kwain = card('Kwain, Itinerant Meddler', 'ai');
    const s = { ...table('ai', { aiBattlefield: [kwain] }), seats: { ...fourSeatState().seats, player: { kind: 'human' } },
      stack: [{ instanceId: 'stack_kwain', controller: 'ai', card: { name: 'Kwain, Itinerant Meddler', isAbility: true, originalCard: kwain, ability: compileAbilities(kwain).find(a => a.kind === 'activated') } }] };
    const asked = resolveScriptedItem(s, s.stack[0], {});
    const request = asked.requests?.[0];
    expect(request?.labels).toEqual(['Draw a card and gain 1 life', 'Do not draw']);
    const done = resumeRequest(s, JSON.parse(JSON.stringify(request)), 1, {}).state;
    expect([done.playerLife, done.playerLibrary.length, done.aiLife, done.stack.length]).toEqual([40, 10, 41, 0]);
  });
});
