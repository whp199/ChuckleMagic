// EDHREC cluster 496 — named colorless artifact tokens with their own quoted
// abilities: Roxanne, Starfall Savant's Meteorite ("When this token enters,
// it deals 2 damage to any target" and "{T}: Add one mana of any color.") and
// Weapons Manufacturing's Munitions ("When this token leaves the
// battlefield, it deals 2 damage to any target."). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-meteorite-496.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const move = (s, who, c, to) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to, controller: who }], who, { tokensData: [], forceStackTriggers: true }));
const ENGINE = SEATS.filter(s => s !== 'player');
const lost = (s, who) => SEATS.filter(x => x !== who).reduce((n, x) => n + 40 - s[x + 'Life'], 0);

describe('named artifact tokens with their own abilities (EDHREC cluster 496)', () => {
  it('reads Meteorite and Munitions, named, with their quoted lines', () => {
    const meteor = compileAbilities(card('Roxanne, Starfall Savant', 'ai')).find(a => a.kind === 'triggered').effects[0];
    expect(meteor).toMatchObject({ kind: 'token', name: 'Meteorite', typeLine: 'Token Artifact', tapped: true });
    expect(meteor.rulesText.split('\n')).toEqual(['When this token enters, it deals 2 damage to any target.', '{T}: Add one mana of any color.']);
  });

  it.each(ENGINE)('%s: Roxanne enters; a tapped Meteorite deals 2 to an opponent and taps for mana', who => {
    const roxanne = card('Roxanne, Starfall Savant', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [roxanne] };
    const done = move(s, who, roxanne, 'battlefield');
    const meteor = done[who + 'Battlefield'].find(c => c.name === 'Meteorite');
    expect([!!meteor, meteor?.tapped, lost(done, who)]).toEqual([true, true, 2]);
    expect(compileAbilities(meteor).some(a => a.kind === 'mana')).toBe(true);
  });

  it.each(ENGINE)('%s: Sol Ring enters beside Weapons Manufacturing; Munitions, destroyed, deals 2 to an opponent', who => {
    const ring = card('Sol Ring', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Weapons Manufacturing', who)], [who + 'Hand']: [ring] };
    const made = move(s, who, ring, 'battlefield');
    const munitions = made[who + 'Battlefield'].find(c => c.name === 'Munitions');
    expect([!!munitions, lost(made, who)]).toEqual([true, 0]);
    const gone = move(made, who, munitions, 'graveyard');
    expect([gone[who + 'Battlefield'].some(c => c.name === 'Munitions'), lost(gone, who)]).toEqual([false, 2]);
  });
});
