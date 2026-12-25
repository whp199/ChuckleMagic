// "If you would copy a spell one or more times, instead copy it that many times
// plus an additional time. You may choose new targets for the additional copy."
// (Twinning Staff). A replacement effect (CR 614.1a) of every copying of a
// spell; the copy of an ability is not the copy of a spell (CR 707.10).
import { describe, it, expect } from 'vitest';
import { card, table, act, activate, resolveTop, drain, names, RICH } from './costs.fixture';

const library = () => Array.from({ length: 12 }, () => card('Forest'));
const cast = (s, c, extra = {}) => act(s, 'ai', { type: 'CAST_SPELL', cardId: c.instanceId, ...extra });
const copies = s => s.stack.filter(i => i.isCopy || i.card?.isCopy).length;

describe('Twinning Staff', () => {
  it('its own ability makes two copies, and all three spells draw', () => {
    const staff = card('Twinning Staff'), study = card('Quick Study');
    const s = cast(table('ai', { aiBattlefield: [staff], aiHand: [study], aiLibrary: library(), aiManaPool: { ...RICH } }), study);
    const n = activate(s, 'ai', staff, 'Copy target instant or sorcery spell', { targetStackId: s.stack[0].instanceId, targetCardId: s.stack[0].instanceId });
    const r = resolveTop(n).state;
    expect(names(r.stack.map(i => i.card)).filter(x => /Quick Study/.test(x))).toHaveLength(3);
    expect(copies(r)).toBe(2);
    expect(drain(r).aiHand).toHaveLength(6);
  });

  it('adds one to a storm count, and nothing where nothing would be copied', () => {
    const run = (board, count) => {
      const grape = card('Grapeshot');
      const s = cast(table('ai', { aiBattlefield: board, aiHand: [grape], aiManaPool: { ...RICH }, spellsCastThisTurn: { player: { all: count }, ai: { all: 0 }, ai2: { all: 0 }, ai3: { all: 0 } } }), grape, { targetCardId: 'ai2' });
      const n = drain(s);
      // The copies choose new targets, so every opponent's life counts.
      return n.playerLife + n.ai2Life + n.ai3Life;
    };
    const plain = run([], 2), staffed = run([card('Twinning Staff')], 2);
    expect(plain - staffed).toBe(1);
    expect(run([], 0)).toBe(run([card('Twinning Staff')], 0));
  });

  it("does nothing for an opponent's copies", () => {
    const study = card('Quick Study'), twin = card('Reverberate');
    const s = cast(table('ai', { ai2Battlefield: [card('Twinning Staff', 'ai2')], aiHand: [study, twin], aiLibrary: library(), aiManaPool: { ...RICH } }), study);
    const r = resolveTop(cast(s, twin, { targetCardId: s.stack[0].instanceId, targetStackId: s.stack[0].instanceId })).state;
    expect(copies(r)).toBe(1);
  });
});
