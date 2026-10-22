// EDHREC cluster 498 — Nesting Dragon: "Landfall — Whenever a land you
// control enters, create a 0/2 red Dragon Egg creature token with defender
// and "When this token dies, create a 2/2 red Dragon creature token with
// flying and '{R}: This token gets +1/+0 until end of turn.'"" Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-nesting-498.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_nd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const move = (s, who, id, to) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to, controller: who, ...(to === 'graveyard' ? { destroy: true } : {}) }], who, { tokensData: [], forceStackTriggers: true }));

describe('Nesting Dragon (EDHREC cluster 498)', () => {
  it('reads the Egg with defender and its death trigger, the inner quote kept', () => {
    const egg = compileAbilities(card('Nesting Dragon', 'ai')).find(a => a.kind === 'triggered').effects[0];
    expect(egg).toMatchObject({ kind: 'token', subtype: 'Dragon Egg', power: 0, toughness: 2 });
    expect(egg.rulesText).toBe("Defender\nWhen this token dies, create a 2/2 red Dragon creature token with flying and '{R}: This token gets +1/+0 until end of turn.'");
  });

  it.each(SEATS)('%s: a land makes a 0/2 Egg with defender; it dies, and a 2/2 flying Dragon with firebreathing takes its place', who => {
    const mountain = card('Mountain', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Nesting Dragon', who)], [who + 'Hand']: [mountain] };
    const laid = move(s, who, mountain.instanceId, 'battlefield');
    const egg = laid[who + 'Battlefield'].find(c => /Egg/.test(c.name));
    expect([egg?.name, hasKeywordWithStatics(egg, 'defender', computeStatics(laid))]).toEqual(['Dragon Egg Token', true]);
    const hatched = move(laid, who, egg.instanceId, 'graveyard');
    const dragon = hatched[who + 'Battlefield'].find(c => c.name === 'Dragon Token');
    expect([!!dragon, dragon && hasKeywordWithStatics(dragon, 'flying', computeStatics(hatched))]).toEqual([true, true]);
    expect(compileAbilities(dragon).some(a => a.kind === 'activated' && a.effects?.some(e => e.power === 1))).toBe(true);
  });
});
