// EDHREC cluster 503 — Baneslayer Angel: "Flying, first strike, lifelink,
// protection from Demons and from Dragons". Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-baneslayer-503.json';
import { fourSeatState } from './deckd.fixture';
import { protectionFrom, canTarget } from '../targeting';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });

describe('Baneslayer Angel (EDHREC cluster 503)', () => {
  it('reads protection from Demons and from Dragons off its keyword line', () => {
    expect(protectionFrom(card('Baneslayer Angel', 'ai'))).toEqual(['creature type:Demon', 'creature type:Dragon']);
  });

  it('a Dragon and a Demon cannot block it; Grizzly Bears can try (flying aside)', () => {
    const angel = card('Baneslayer Angel', 'ai', { attacking: true }), dragon = card('Shivan Dragon', 'player'), demon = card('Archfiend of Despair', 'player');
    const s = fourSeatState({ aiBattlefield: [angel], playerBattlefield: [dragon, demon] });
    const st = computeStatics(s);
    expect(blockPairError(angel, dragon, st)).toMatch(/protection/i);
    expect(blockPairError(angel, demon, st)).toMatch(/protection/i);
  });

  it("a Demon's or Dragon's damage to it is prevented, a red spell's is not", () => {
    const angel = card('Baneslayer Angel', 'ai'), dragon = card('Shivan Dragon', 'player'), bolt = card('Lightning Bolt', 'player');
    const s = fourSeatState({ aiBattlefield: [angel], playerBattlefield: [dragon] });
    const hit = source => applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: angel.instanceId, amount: 3, sourceCard: source, sourceSide: 'player', sourceName: source.name }], 'player', {});
    expect(hit(dragon).aiBattlefield[0].damageMarked || 0).toBe(0);
    expect(hit(bolt).aiBattlefield[0].damageMarked || 0).toBe(3);
  });

  it("a Dragon's ability cannot target it", () => {
    const angel = card('Baneslayer Angel', 'ai'), dragon = card('Shivan Dragon', 'player');
    const st = computeStatics(fourSeatState({ aiBattlefield: [angel], playerBattlefield: [dragon] }));
    expect([canTarget(dragon, 'player', angel, 'ai', st), canTarget(card('Lightning Bolt', 'player'), 'player', angel, 'ai', st)]).toEqual([false, true]);
  });
});
