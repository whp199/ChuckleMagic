import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-cost-reductions-303.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { effectiveCost, activationDiscountFor, hasCostModifier } from '../statics';
import { parseManaCost } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// The generic part a spell costs `who` on this board, from its hand.
const genericOf = (s, who, spell) => effectiveCost(spell, parseManaCost(spell.manaCost), { ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who).generic;

describe('the reads (EDHREC cluster 303)', () => {
  it('claims each cost line', () => {
    for (const name of ['Mortality Spear', 'Winged Words', "Wizard's Retort", "Grim Reaper's Sprint", 'Hour of Revelation', 'Ghostfire Slice', 'Drag to the Roots',
      'Scion of Draco', 'The Magic Mirror', 'Shadow of Mortality', 'Earthquake Dragon', 'Warden of Evos Isle', "Fortune Teller's Talent", 'Alisaie Leveilleur',
      'Artificer Class', 'Heartstone', 'Zirda, the Dawnwaker']) expect(hasCostModifier(card(name, 'ai')), name).toBe(true);
  });
});

describe('cost reductions (EDHREC cluster 303)', () => {
  it.each(ENGINE)('%s: the conditional self-reductions read the turn and the board', who => {
    const foe = foeOf(who), s = board(who);
    expect(genericOf(s, who, card('Mortality Spear', who))).toBe(2);
    expect(genericOf({ ...s, lifeGainedThisTurn: { [who]: 3 } }, who, card('Mortality Spear', who))).toBe(0);
    expect(genericOf(s, who, card('Winged Words', who))).toBe(2);
    expect(genericOf({ ...s, [who + 'Battlefield']: [card('Serra Angel', who)] }, who, card('Winged Words', who))).toBe(1);
    expect(genericOf({ ...s, [foe + 'Battlefield']: [card('Serra Angel', foe)] }, who, card('Winged Words', who))).toBe(2);
    expect(genericOf({ ...s, [who + 'Battlefield']: [card('Faerie Seer', who)] }, who, card("Wizard's Retort", who))).toBe(0);
    expect(genericOf(s, who, card("Grim Reaper's Sprint", who))).toBe(4);
    expect(genericOf({ ...s, creatureDiedThisTurn: true }, who, card("Grim Reaper's Sprint", who))).toBe(1);
    const ten = Array.from({ length: 10 }, () => card('Sol Ring', foe));
    expect(genericOf(s, who, card('Hour of Revelation', who))).toBe(3);
    expect(genericOf({ ...s, [foe + 'Battlefield']: ten }, who, card('Hour of Revelation', who))).toBe(0);
    expect(genericOf({ ...s, [foe + 'Battlefield']: [card('Faerie Seer', foe)] }, who, card('Ghostfire Slice', who))).toBe(2);
    expect(genericOf({ ...s, [foe + 'Battlefield']: [card('Zirda, the Dawnwaker', foe)] }, who, card('Ghostfire Slice', who))).toBe(0);
    expect(genericOf(s, who, card('Ghostfire Slice', who))).toBe(2);
    const yard = [card('Island', who), card('Lightning Bolt', who), card('Sol Ring', who), card('Hill Giant', who)];
    expect(genericOf({ ...s, [who + 'Graveyard']: yard }, who, card('Drag to the Roots', who))).toBe(0);
    expect(genericOf({ ...s, [who + 'Graveyard']: yard.slice(0, 3) }, who, card('Drag to the Roots', who))).toBe(2);
  });

  it.each(ENGINE)('%s: the counted self-reductions: domain, instants and sorceries, the life lost, the Dragons', who => {
    const s = board(who);
    expect(genericOf({ ...s, [who + 'Battlefield']: [card('Island', who), card('Forest', who), card('Forest', who), card('Plains', who)] }, who, card('Scion of Draco', who))).toBe(6);
    expect(genericOf({ ...s, [who + 'Graveyard']: [card('Lightning Bolt', who), card('Opt', who), card('Hill Giant', who)] }, who, card('The Magic Mirror', who))).toBe(4);
    expect(genericOf({ ...s, [who + 'Life']: 30, startingLife: { [who]: 40 } }, who, card('Shadow of Mortality', who))).toBe(3);
    expect(genericOf({ ...s, [who + 'Battlefield']: [card('Shivan Dragon', who)] }, who, card('Earthquake Dragon', who))).toBe(8);
  });

  it.each(ENGINE)("%s: the static discounts: flying creature spells, spells from outside the hand, the turn's second spell and first artifact", who => {
    const foe = foeOf(who), s = board(who);
    const warden = { ...s, [who + 'Battlefield']: [card('Warden of Evos Isle', who)] };
    expect(genericOf(warden, who, card('Serra Angel', who))).toBe(2);
    expect(genericOf(warden, who, card('Hill Giant', who))).toBe(3);
    expect(genericOf({ ...s, [foe + 'Battlefield']: [card('Warden of Evos Isle', foe)] }, who, card('Serra Angel', who))).toBe(3);
    const teller = card("Fortune Teller's Talent", who, { classLevel: 3 }), angel = card('Serra Angel', who);
    const fromYard = { ...s, [who + 'Battlefield']: [teller], [who + 'Graveyard']: [angel] };
    expect(effectiveCost(angel, parseManaCost(angel.manaCost), fromYard, who).generic).toBe(1);
    expect(genericOf({ ...s, [who + 'Battlefield']: [teller] }, who, card('Serra Angel', who))).toBe(3);
    expect(genericOf({ ...s, [who + 'Battlefield']: [card("Fortune Teller's Talent", who)] }, who, card('Hill Giant', who))).toBe(3);
    const alisaie = { ...s, [who + 'Battlefield']: [card('Alisaie Leveilleur', who)] };
    expect(genericOf(alisaie, who, card('Hill Giant', who))).toBe(3);
    expect(genericOf({ ...alisaie, spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } }, who, card('Hill Giant', who))).toBe(1);
    expect(genericOf({ ...alisaie, spellsCastThisTurn: { [who]: { all: 2, noncreature: 2 } } }, who, card('Hill Giant', who))).toBe(3);
    const artificer = { ...s, [who + 'Battlefield']: [card('Artificer Class', who)] };
    expect(genericOf(artificer, who, card('Sol Ring', who))).toBe(0);
    expect(genericOf({ ...artificer, spellsCastThisTurn: { [who]: { all: 1, noncreature: 1, artifact: 1 } } }, who, card('Sol Ring', who))).toBe(1);
  });

  it.each(ENGINE)("%s: Heartstone discounts every player's creature abilities and Zirda its controller's, to one mana; the cast pays the discount", who => {
    const foe = foeOf(who), shivan = card('Shivan Dragon', foe), pump = compileAbilities(shivan).find(a => a.kind === 'activated');
    const s = board(who, { [who + 'Battlefield']: [card('Heartstone', who)], [foe + 'Battlefield']: [shivan] });
    expect(activationDiscountFor(s, foe, pump, shivan)).toMatchObject({ amount: 1, floorOne: true });
    const zirda = card('Zirda, the Dawnwaker', who), lock = compileAbilities(zirda).find(a => a.kind === 'activated');
    expect(activationDiscountFor(board(who, { [who + 'Battlefield']: [zirda] }), who, lock, zirda)).toMatchObject({ amount: 2, floorOne: true });
    expect(activationDiscountFor(board(who, { [foe + 'Battlefield']: [card('Zirda, the Dawnwaker', foe)], [who + 'Battlefield']: [zirda] }), who, lock, zirda).amount).toBe(2);
    const words = card('Winged Words', who);
    const c = drain(act(board(who, { [who + 'Hand']: [words], [who + 'Battlefield']: [card('Serra Angel', who)], [who + 'ManaPool']: pool({ U: 1, C: 1 }) }), who, { type: 'CAST_SPELL', cardId: words.instanceId }));
    expect(c[who + 'Graveyard'].some(x => x.name === 'Winged Words')).toBe(true);
    expect(c[who + 'Hand']).toHaveLength(2);
  });
});
