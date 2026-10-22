// EDHREC cluster 510 — Scapeshift: "Sacrifice any number of lands. Search
// your library for up to that many land cards, put them onto the battlefield
// tapped, then shuffle." Planar Engineering: "Sacrifice two lands. Search
// your library for four basic land cards, put them onto the battlefield
// tapped, then shuffle." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-scapeshift-510.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, soleSearchSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ss_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => cards.map(c => c.name).sort();
const table = (who, spell, battlefield, library) => {
  const c = card(spell, who);
  return { c, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: battlefield, [who + 'Hand']: [c], [who + 'ManaPool']: pool({ G: 4 }), [who + 'Library']: library } };
};
const lands = (who, ...specs) => specs.map(([name, tapped]) => card(name, who, { tapped: !!tapped }));

describe('Scapeshift and Planar Engineering (EDHREC cluster 510)', () => {
  it('reads each sacrifice of lands before the search, and both spells now resolve', () => {
    const shift = compileAbilities(card('Scapeshift', 'ai')), planar = compileAbilities(card('Planar Engineering', 'ai'));
    expect(shift[0].effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 'any', filter: 'land', scope: 'own' }, { kind: 'search', amount: 'thatMany', tapped: true }]);
    expect(soleSearchSpec(compiledSpellEffects(card('Scapeshift', 'ai')))).toMatchObject({ amount: 'thatMany', sacrificeFirst: { count: 'any', filter: 'land' }, riderEffects: [] });
    expect(planar[0].effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 2, filter: 'land', scope: 'own' }, { kind: 'search', amount: 4, filter: { basicOnly: true } }]);
    expect(soleSearchSpec(compiledSpellEffects(card('Planar Engineering', 'ai')))).toMatchObject({ amount: 4, sacrificeFirst: { count: 2, filter: 'land' } });
  });

  it.each(ENGINE)('%s: Scapeshift gives up its tapped basics, no more than its library replaces, and finds that many', who => {
    const { s, c } = table(who, 'Scapeshift', lands(who, ['Forest', 1], ['Mountain', 1], ['Command Tower', 1], ['Island']), [card('Plains', who), card('Forest', who), card('Grizzly Bears', who)]);
    const done = drain(cast(s, who, c));
    expect(names(done[who + 'Battlefield'])).toEqual(['Command Tower', 'Forest', 'Island', 'Plains']);
    expect(done[who + 'Battlefield'].filter(l => ['Forest', 'Plains'].includes(l.name)).every(l => l.tapped)).toBe(true);
    expect([names(done[who + 'Graveyard']), names(done[who + 'Library'])]).toEqual([['Forest', 'Mountain', 'Scapeshift'], ['Grizzly Bears']]);
  });

  it.each(ENGINE)('%s: Planar Engineering gives up two tapped basics and finds four basics, tapped', who => {
    const { s, c } = table(who, 'Planar Engineering', lands(who, ['Forest', 1], ['Mountain', 1], ['Command Tower', 1], ['Island']),
      ['Plains', 'Island', 'Forest', 'Mountain', 'Grizzly Bears', 'Command Tower'].map(n => card(n, who)));
    const done = drain(cast(s, who, c));
    expect(names(done[who + 'Battlefield'])).toEqual(['Command Tower', 'Forest', 'Island', 'Island', 'Mountain', 'Plains']);
    const found = done[who + 'Battlefield'].filter(l => !s[who + 'Battlefield'].some(o => o.instanceId === l.instanceId));
    expect([found.length, found.every(l => l.tapped)]).toEqual([4, true]);
    expect([names(done[who + 'Graveyard']), names(done[who + 'Library'])]).toEqual([['Forest', 'Mountain', 'Planar Engineering'], ['Command Tower', 'Grizzly Bears']]);
  });

  it('the human chooses which lands Scapeshift sacrifices, then searches for that many', () => {
    const { s, c } = table('player', 'Scapeshift', lands('player', ['Forest', 1], ['Island'], ['Command Tower']), [card('Plains', 'player'), card('Mountain', 'player'), card('Forest', 'player')]);
    const asked = drain(cast(human(s, 'player'), 'player', c));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'landSacrificeSearch', kind: 'cards', min: 0, max: 3 });
    expect(asked.stack).toHaveLength(1);
    const pick = ['Island', 'Command Tower'].map(n => asked.playerBattlefield.find(l => l.name === n).instanceId);
    const stamped = resumeRequest(asked, asked.pendingResolutionChoice, pick).state;
    expect(stamped.pendingResolutionChoice).toBeFalsy();
    const search = resolveScriptedItem(stamped, stamped.stack[0]).requests?.[0];
    expect(search).toMatchObject({ type: 'search', cardFilter: { types: ['land'] }, slotConfig: [{ id: 'battlefield', count: 2, tapped: true }] });
    const before = applyMutations(stamped, search.preMutations, 'player');
    expect([names(before.playerBattlefield), names(before.playerGraveyard)]).toEqual([['Forest'], ['Command Tower', 'Island']]);
  });

  it('the human sacrifices exactly two lands to Planar Engineering; one is asked again', () => {
    const { s, c } = table('player', 'Planar Engineering', lands('player', ['Forest'], ['Island'], ['Command Tower']), ['Plains', 'Mountain', 'Forest', 'Island'].map(n => card(n, 'player')));
    const asked = drain(cast(human(s, 'player'), 'player', c));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'landSacrificeSearch', min: 2, max: 2 });
    const id = n => asked.playerBattlefield.find(l => l.name === n).instanceId;
    expect(resumeRequest(asked, asked.pendingResolutionChoice, [id('Forest')]).state.pendingResolutionChoice?.resumeKey).toBe('landSacrificeSearch');
    const stamped = resumeRequest(asked, asked.pendingResolutionChoice, [id('Forest'), id('Island')]).state;
    const search = resolveScriptedItem(stamped, stamped.stack[0]).requests?.[0];
    expect(search).toMatchObject({ type: 'search', cardFilter: { basicOnly: true }, slotConfig: [{ count: 4, tapped: true }] });
    expect(names(applyMutations(stamped, search.preMutations, 'player').playerGraveyard)).toEqual(['Forest', 'Island']);
  });

  it('with one land, Planar Engineering sacrifices it unasked and still searches for four', () => {
    const { s, c } = table('player', 'Planar Engineering', lands('player', ['Command Tower']), ['Plains', 'Island'].map(n => card(n, 'player')));
    const cast1 = cast(human(s, 'player'), 'player', c), r = resolveScriptedItem(cast1, cast1.stack[0]);
    expect(r.requests?.[0]).toMatchObject({ type: 'search', slotConfig: [{ count: 4 }] });
    expect(names(applyMutations(cast1, r.requests[0].preMutations, 'player').playerGraveyard)).toEqual(['Command Tower']);
  });

  it.each(ENGINE)('%s: Scapeshift with no tapped land sacrifices none, finds none, and the library is shuffled', who => {
    const { s, c } = table(who, 'Scapeshift', lands(who, ['Forest'], ['Island']), [card('Plains', who)]);
    const done = drain(cast(s, who, c));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), names(done[who + 'Library'])]).toEqual([['Forest', 'Island'], ['Scapeshift'], ['Plains']]);
    expect(done.logHistory.some(l => /"Scapeshift": .* sacrifices no lands\./.test(l))).toBe(true);
  });

  it('the human sacrificing none opens no search; a stale or foreign answer is asked again', () => {
    const { s, c } = table('player', 'Scapeshift', lands('player', ['Forest']), [card('Plains', 'player')]);
    const asked = drain(cast(human(s, 'player'), 'player', c));
    expect(resumeRequest(asked, asked.pendingResolutionChoice, ['ai_not_a_land']).state.pendingResolutionChoice?.resumeKey).toBe('landSacrificeSearch');
    const stamped = resumeRequest(asked, asked.pendingResolutionChoice, []).state;
    const r = resolveScriptedItem(stamped, stamped.stack[0]);
    expect(r.requests).toBeUndefined();
    expect([names(r.state.playerBattlefield), names(r.state.playerGraveyard), r.state.stack.length]).toEqual([['Forest'], ['Scapeshift'], 0]);
  });

  it('refuses any other sacrifice beside a search, and "any number of lands" anywhere but before it', () => {
    const search = compiledSpellEffects(card('Scapeshift', 'ai'))[0].effects[1];
    const spell = effects => [{ kind: 'spell', effects }];
    expect(soleSearchSpec(spell([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', scope: 'own' }, search]))).toBeNull();
    expect(soleSearchSpec(spell([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'land' }, search]))).toBeNull();
    expect(soleSearchSpec(spell([search, { kind: 'keepSacrifice', sacrifice: 'any', filter: 'land', scope: 'own' }]))).toBeNull();
    expect(soleSearchSpec([{ kind: 'triggered', effects: [{ kind: 'keepSacrifice', sacrifice: 2, filter: 'land', scope: 'own' }, search] }])).toBeNull();
    expect(compiledSpellEffects({ ...card('Scapeshift', 'ai'), rulesText: 'Sacrifice any number of lands.' })).toEqual([]);
  });
});
