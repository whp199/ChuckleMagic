// Whom a Curse is attached to is kept twice: the seat, which the rules read,
// and its label, which the prompts for the AI players print. A seat acts on a
// view in which its name is exchanged with "ai" (mirror.js), so the label has
// to be exchanged like the seat.
import { describe, it, expect } from 'vitest';
import { mirrorState, swapSeats, viewFor } from '../mirror';
import { act, settle, table } from './r3-freeze-table.fixture';
import { SEATS, perm } from './deckd.fixture';

const OPULENCE = 'Enchant player\nWhenever enchanted player is attacked, create a Gold token. Each opponent attacking that player does the same. (A Gold token is an artifact with "Sacrifice this token: Add one mana of any color.")';
const curse = seat => perm(seat, 'curse', 'Curse of Opulence', 'Enchantment — Aura Curse', { rulesText: OPULENCE, manaCost: '{R}', keywords: ['Enchant'], cmc: 1 });
const label = seat => seat.toUpperCase();

describe('a Curse', () => {
  const pairs = ['ai', 'ai2', 'ai3'].flatMap(caster => SEATS.filter(seat => seat !== caster).map(cursed => [caster, cursed]));
  it.each(pairs)('of %s on %s names the cursed player', (caster, cursed) => {
    const s = table({ [caster]: { hand: [curse(caster)], bf: ['Mountain'] } }, { activePlayer: caster, priorityPlayer: caster });
    // The action names the player as the caster's own view does.
    const aim = cursed === 'ai' ? caster : cursed;
    const done = settle(act(s, caster, { type: 'CAST_SPELL', cardId: 'ai_curse', targetCardId: aim }));
    expect(done[`${caster}Battlefield`].find(c => c.name === 'Curse of Opulence')).toMatchObject({ attachedToPlayer: cursed, attachedToName: label(cursed) });
  });
  it('is named for the reader of a view, and the same again on the way back', () => {
    const s = table({ ai2: { bf: [{ ...curse('ai2'), attachedToPlayer: 'ai', attachedToName: 'AI' }] } });
    expect(viewFor(s, 'ai2').aiBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai2', attachedToName: 'AI2' });
    expect(viewFor(s, 'ai3').ai2Battlefield[0]).toMatchObject({ attachedToPlayer: 'ai3', attachedToName: 'AI3' });
    for (const a of SEATS) for (const b of SEATS) expect(swapSeats(swapSeats(s, a, b), a, b)).toEqual(s);
  });
});

describe('a label', () => {
  it('is exchanged wherever it stands alone, never inside a text', () => {
    const s = { ...table(), stack: [{ instanceId: 'stack_1', controller: 'ai', damageTargets: [{ name: 'AI2' }, { name: 'PLAYER' }], card: perm('ai', 'x', 'AI2 the Card', 'Instant', { rulesText: 'AI or PLAYER' }) }], logHistory: ['AI2'] };
    const seen = viewFor(s, 'ai2');
    expect(seen.stack[0].damageTargets.map(t => t.name)).toEqual(['AI', 'PLAYER']);
    expect([seen.stack[0].card.name, seen.stack[0].card.rulesText, seen.logHistory]).toEqual(['AI2 the Card', 'AI or PLAYER', ['AI2']]);
    expect(mirrorState(s).stack[0].damageTargets.map(t => t.name)).toEqual(['AI2', 'AI']);
  });
});
