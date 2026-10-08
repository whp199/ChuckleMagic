// EDHREC cluster 392 — Treasure-paid spells and granted cascade and storm:
// the first spell each turn (Maelstrom Nexus), enchantment spells from the
// hand (Wildsear, Scouring Maw) and the first spell a Treasure's mana paid
// for (Rain of Riches) cascade; instants and sorceries have storm (Prismari,
// the Inspiration); and a Treasure-paid spell deals its mana value to each
// opponent (Alchemist's Talent). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-cascade-grants-392.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_cg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const treasure = owner => ({ name: 'Treasure', typeLine: 'Token Artifact — Treasure', rulesText: '{T}, Sacrifice this token: Add one mana of any color.', isToken: true,
  instanceId: `${owner}_tr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
// Cast without resolving anything: the stack as the cast left it.
const castOnly = (s, who, spell, extra = {}) => fromView(applyAiAction(viewFor({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who),
  swapAction({ type: 'CAST_SPELL', cardId: spell.instanceId, ...extra }, who, 'ai')).state, who);
const cascades = s => s.stack.filter(i => i.card?.cascade).length;
const storms = s => s.stack.filter(i => i.card?.copyInstruction?.kind === 'storm');

describe('Treasure-paid spells and granted cascade and storm (EDHREC cluster 392)', () => {
  it.each(ENGINE)('%s: Maelstrom Nexus gives the first spell each turn cascade, and only the first', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Maelstrom Nexus', who)], [who + 'ManaPool']: pool({ G: 2 }) });
    const first = castOnly(s, who, card('Grizzly Bears', who));
    expect(first.stack.some(i => i.card?.name === 'Grizzly Bears')).toBe(true);
    expect(cascades(first)).toBe(1);
    expect(cascades(castOnly({ ...s, spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } }, who, card('Grizzly Bears', who)))).toBe(0);
    expect(cascades(castOnly({ ...s, [who + 'Battlefield']: [] }, who, card('Grizzly Bears', who)))).toBe(0);
  });

  it.each(ENGINE)('%s: Wildsear gives enchantment spells cast from the hand cascade', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Wildsear, Scouring Maw', who), card('Llanowar Elves', who)], [who + 'ManaPool']: pool({ G: 2 }) });
    const elves = s[who + 'Battlefield'][1];
    expect(cascades(castOnly(s, who, card('Rancor', who), { targetCardId: elves.instanceId }))).toBe(1);
    expect(cascades(castOnly(s, who, card('Grizzly Bears', who)))).toBe(0);
  });

  it.each(ENGINE)("%s: Rain of Riches cascades the first spell each turn a Treasure's mana paid for", who => {
    const [foe] = foesOf(who);
    const rain = card('Rain of Riches', who);
    const bolt = () => card('Lightning Bolt', who);
    const paidByTreasure = board(who, { [who + 'Battlefield']: [rain, treasure(who)] });
    const cast = castOnly(paidByTreasure, who, bolt(), { targetCardId: foe });
    expect(cast.stack.find(i => i.card?.name === 'Lightning Bolt')?.card?.castTreasureMana).toBe(true);
    expect(cascades(cast)).toBe(1);
    // Paid from the pool: no Treasure's mana, no cascade.
    expect(cascades(castOnly(board(who, { [who + 'Battlefield']: [rain], [who + 'ManaPool']: pool({ R: 1 }) }), who, bolt(), { targetCardId: foe }))).toBe(0);
    // The first Treasure-paid spell after an ordinary one still cascades; a second Treasure-paid one does not.
    expect(cascades(castOnly({ ...paidByTreasure, spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } }, who, bolt(), { targetCardId: foe }))).toBe(1);
    expect(cascades(castOnly({ ...paidByTreasure, spellsCastThisTurn: { [who]: { all: 1, noncreature: 1, treasure: 1 } } }, who, bolt(), { targetCardId: foe }))).toBe(0);
  });

  it.each(ENGINE)('%s: Prismari gives instant and sorcery spells storm', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Prismari, the Inspiration', who)], [who + 'ManaPool']: pool({ R: 1, G: 2 }),
      spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 }, [foe]: { all: 1, noncreature: 1 } } });
    const shock = castOnly(s, who, card('Shock', who), { targetCardId: foe });
    expect(storms(shock)).toHaveLength(1);
    expect(storms(shock)[0].card.copyInstruction.count).toBe(2);
    expect(storms(castOnly(s, who, card('Grizzly Bears', who)))).toHaveLength(0);
    expect(storms(castOnly({ ...s, [who + 'Battlefield']: [] }, who, card('Shock', who), { targetCardId: foe }))).toHaveLength(0);
    // The storm copies resolve: two copies, each free to choose a new target, and the Shock deal 6 in all.
    const done = drain(shock);
    expect(foesOf(who).reduce((n, f) => n + 40 - done[f + 'Life'], 0)).toBe(6);
  });

  it.each(ENGINE)("%s: Alchemist's Talent deals a Treasure-paid spell's mana value to each opponent", who => {
    const foes = foesOf(who);
    const talent = card("Alchemist's Talent", who, { classLevel: 3 });
    const bears = card('Grizzly Bears', foes[0]);
    const withTreasure = board(who, { [who + 'Battlefield']: [talent, treasure(who)], [foes[0] + 'Battlefield']: [bears] });
    const paid = drain(castOnly(withTreasure, who, card('Lightning Bolt', who), { targetCardId: bears.instanceId }));
    expect(foes.map(f => paid[f + 'Life'])).toEqual([39, 39, 39]);
    expect(paid[foes[0] + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(false);
    const pooled = drain(castOnly(board(who, { [who + 'Battlefield']: [talent], [who + 'ManaPool']: pool({ R: 1 }), [foes[0] + 'Battlefield']: [bears] }), who,
      card('Lightning Bolt', who), { targetCardId: bears.instanceId }));
    expect(foes.map(f => pooled[f + 'Life'])).toEqual([40, 40, 40]);
  });
});
