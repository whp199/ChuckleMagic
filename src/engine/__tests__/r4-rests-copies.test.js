// "You may choose new targets for the copies" (CR 707.10c): each copy of a spell that aims at a permanent has a
// target of its own. The person is asked for one after the other; a computer seat aims one after the other.
import { describe, it, expect } from 'vitest';
import { answer, card, cast, human, idOf, names, settle, size, table } from './r4-rests-table.fixture';

const onStack = (name, controller, over = {}) => { const c = card(name, controller); return { instanceId: `stack_${c.instanceId}`, controller, targetCardId: null, countered: false, castFrom: 'hand', ...over, card: c }; };
const FOES = { ai: { bf: ['Hill Giant', 'Serra Angel', 'Grizzly Bears', 'Shivan Dragon'] } };
const labels = s => s.pendingResolutionChoice?.labels;
const pick = (s, want) => { const i = labels(s)?.findIndex(l => want.test(l)) ?? -1; if (i < 0) throw new Error(`no ${want} in ${labels(s)}`); return answer(s, i); };
const left = (s, seat = 'ai') => names(s, seat, 'Battlefield').sort();

/** `who` controls `perms`, `spell` is aimed at the Hill Giant and `copy` is aimed at the spell. */
const copied = (who, perms, copy, spell = 'Murder') => {
  let s = table({ ...FOES, [who]: { bf: perms } });
  if (who === 'player') s = human(s, 'player');
  const first = onStack(spell, who, { targetCardId: idOf(s, 'Hill Giant') });
  return settle({ ...s, stack: [first, onStack(copy, who, { targetCardId: first.instanceId })] });
};

describe('Twinning Staff: the additional copy has its own target', () => {
  it('the person aims Reverberate\'s two copies of Murder one after the other', () => {
    let s = copied('player', ['Twinning Staff'], 'Reverberate');
    expect(labels(s)).toContain('Target Serra Angel (AI)');
    s = pick(s, /Serra Angel/);
    expect(labels(s)).toContain('Target Grizzly Bears (AI)');
    s = pick(s, /Grizzly Bears/);
    expect(labels(s)).toBeUndefined();
    expect(left(s)).toEqual(['Shivan Dragon']);
    expect(names(s, 'player', 'Graveyard').sort()).toEqual(['Murder', 'Reverberate']);
  });
  it('and may keep the target of one of them', () => {
    const s = pick(pick(copied('player', ['Twinning Staff'], 'Reverberate'), /^Keep all/), /Serra Angel/);
    expect(left(s)).toEqual(['Grizzly Bears', 'Shivan Dragon']);
  });
  it('a single copy is still aimed by a click on the board', () => {
    const s = copied('player', [], 'Reverberate');
    expect(labels(s)).toBeUndefined();
    expect(left(s)).toEqual(['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon']); // waits for the click
  });
  it('a computer seat aims each copy at another creature', () => {
    const s = copied('ai2', ['Twinning Staff'], 'Reverberate');
    expect([labels(s), left(s)]).toEqual([undefined, ['Grizzly Bears']]);
  });
});

describe('Thousand-Year Storm', () => {
  const mine = ['Llanowar Elves', 'Elvish Visionary', 'Goblin Chieftain'];
  /** Two other spells first, then `spell` at `target`: two copies. */
  const third = (spell, target, person = false) => {
    let s = table({ ai: { bf: ['Thousand-Year Storm', ...mine], hand: ['Opt', 'Divination', spell], lib: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] },
      player: { bf: FOES.ai.bf } });
    s = cast(cast(s, 'Opt'), 'Divination');
    while (s.pendingResolutionChoice) s = answer(s, 0); // Opt's own question, Divination's copy
    expect(s.stack).toEqual([]);
    return cast(person ? human(s, 'ai') : s, spell, { targets: [target] });
  };
  it('the person aims both copies of Murder', () => {
    const s = pick(pick(third('Murder', 'Hill Giant', true), /Shivan Dragon/), /Serra Angel/);
    expect(left(s, 'player')).toEqual(['Grizzly Bears']);
  });
  it('a computer seat destroys three creatures, not one three times', () =>
    expect(left(third('Murder', 'Hill Giant'), 'player')).toEqual(['Grizzly Bears']));
  it('and its Giant Growths stay with its own creatures', () => {
    const s = third('Giant Growth', 'Llanowar Elves');
    expect(FOES.ai.bf.map(n => size(s, n))).toEqual(['3/3', '4/4', '2/2', '5/5']);
    expect(mine.map(n => Number(size(s, n).split('/')[0])).reduce((a, b) => a + b)).toBe(1 + 1 + 2 + 9 + 0);
  });
});
