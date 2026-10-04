import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-any-number-341.json';
import { fourSeatState, SEATS, human, spellItem, triggerItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, soleNumberThenDraw } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_an_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, typeLine, extra = {}) => ({ name, typeLine, rulesText: '', isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const lands = (who, n, name = 'Swamp') => Array.from({ length: n }, () => card(name, who));
const cast = (s, c, who, over = {}) => drain(pushSpellToStack(s, spellItem(c, who, over)).state);
const shapeOf = (c, re) => soleNumberThenDraw(compileAbilities(c).find(a => re.test(a.trigger || '')));
const inGraveyard = (s, seat, cards) => cards.every(c => s[seat + 'Graveyard'].some(g => g.instanceId === c.instanceId));

describe('the reads (EDHREC cluster 341)', () => {
  it('reads each "any number, then that many"', () => {
    expect(shapeOf(card("Brass's Tunnel-Grinder // Tecutlan, the Searing Rift", 'ai'), /enters/)).toMatchObject({ action: 'discard', plus: 1 });
    expect(shapeOf(card('Celes, Rune Knight', 'ai'), /Celes enters/)).toMatchObject({ action: 'discard', plus: 1 });
    expect(shapeOf(card('God-Eternal Bontu', 'ai'), /enters/)).toMatchObject({ action: 'sacrifice', filter: 'permanent', another: true });
    expect(shapeOf(card('Neheb, Dreadhorde Champion', 'ai'), /combat damage/)).toMatchObject({ action: 'discard', optional: true, manaColor: 'R', retain: true });
    expect(compiledSpellEffects(card('Tolarian Winds', 'ai'))[0].effects).toMatchObject([{ kind: 'handRenewal', audience: 'own', draw: 'discarded', mandatory: true }]);
  });
});

describe('any number, then that many (EDHREC cluster 341)', () => {
  it.each(ENGINE)("%s: Brass's Tunnel-Grinder discards the lands five on the battlefield don't need, then draws that many plus one", who => {
    const grinder = card("Brass's Tunnel-Grinder // Tecutlan, the Searing Rift", who), swamps = lands(who, 2), bolt = card('Lightning Bolt', who);
    const s = cast(board(who, { [who + 'Battlefield']: lands(who, 5, 'Mountain'), [who + 'Hand']: [...swamps, bolt] }), grinder, who);
    expect(inGraveyard(s, who, swamps)).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(4);
    const kept = lands(who, 3);
    const t = cast(board(who, { [who + 'Battlefield']: lands(who, 2, 'Mountain'), [who + 'Hand']: kept }), card('Celes, Rune Knight', who), who);
    expect(t[who + 'Hand'].filter(c => kept.some(k => k.instanceId === c.instanceId))).toHaveLength(3);
    expect(t[who + 'Hand']).toHaveLength(4);
  });

  it.each(ENGINE)('%s: God-Eternal Bontu sacrifices a Treasure and a 1/1 token, sparing a Bear and five lands', who => {
    const treasure = token(who, 'Treasure', 'Token Artifact — Treasure'), spirit = token(who, 'Spirit Token', 'Token Creature — Spirit', { power: '1', toughness: '1' });
    const bears = card('Grizzly Bears', who), field = lands(who, 5);
    const s = cast(board(who, { [who + 'Battlefield']: [treasure, spirit, bears, ...field] }), card('God-Eternal Bontu', who), who);
    expect(on(s, who, treasure)).toBeUndefined();
    expect(on(s, who, spirit)).toBeUndefined();
    expect(on(s, who, bears)).toBeDefined();
    expect(field.every(l => on(s, who, l))).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(2);
    // Its own "dies or is put into exile" trigger watches only its own death.
    const bontu = s[who + 'Battlefield'].find(c => c.name === 'God-Eternal Bontu');
    expect(emitEvent(s, { type: 'dies', controller: who, subject: on(s, who, bears) }, { forceStackTriggers: true }).state.stack).toHaveLength(0);
    expect(emitEvent(s, { type: 'dies', controller: who, subject: bontu }, { forceStackTriggers: true }).state.stack.length).toBeGreaterThan(0);
  });

  it.each(ENGINE)("%s: Neheb discards spare lands for cards and red mana that lasts the turn", who => {
    const foe = SEATS.find(s => s !== who), neheb = card('Neheb, Dreadhorde Champion', who), hand = lands(who, 3, 'Mountain');
    const s = drain(emitEvent(board(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [neheb, ...lands(who, 6)], [who + 'Hand']: hand }),
      { type: 'damageDealt', controller: who, subject: neheb, payload: { damage: 5, isCombat: true, targetKind: 'player', defender: foe } }, { forceStackTriggers: true }).state);
    expect(inGraveyard(s, who, hand)).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(3);
    expect(s[who + 'ManaPool'].R).toBe(3);
    expect((s[who + 'ManaPool'].lots || []).some(l => Number.isFinite(l.retainThroughTurn))).toBe(true);
  });

  it.each(ENGINE)("%s: Tolarian Winds trades its caster's whole hand; Cathartic Pyre's rummage takes up to two lands", who => {
    const hand = [card('Island', who), card('Island', who), card('Lightning Bolt', who)];
    const s = cast(board(who, { [who + 'Hand']: hand }), card('Tolarian Winds', who), who);
    expect(inGraveyard(s, who, hand)).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(3);
    const spare = lands(who, 3), bolt = card('Lightning Bolt', who);
    const t = cast(board(who, { [who + 'Battlefield']: lands(who, 6, 'Mountain'), [who + 'Hand']: [...spare, bolt] }), card('Cathartic Pyre', who), who, { chosenModes: [1] });
    expect(t[who + 'Graveyard'].filter(c => spare.some(x => x.instanceId === c.instanceId))).toHaveLength(2);
    expect(t[who + 'Hand']).toHaveLength(4);
  });
});

describe('the human decides (EDHREC cluster 341)', () => {
  it("chooses Celes's discards, and draws that many plus one", () => {
    const celes = card('Celes, Rune Knight', 'player'), hand = [card('Island', 'player'), card('Lightning Bolt', 'player'), card('Swamp', 'player')];
    const s = human(board('player', { playerBattlefield: [celes], playerHand: hand }), 'player');
    const etb = compileAbilities(celes).find(a => /Celes enters/.test(a.trigger || ''));
    const item = triggerItem(celes, etb, 'player');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'numberThenDraw', kind: 'cards', min: 0, max: 3 });
    const done = answerResolutionChoice(asked, [hand[0].instanceId, hand[2].instanceId]);
    expect(inGraveyard(done, 'player', [hand[0], hand[2]])).toBe(true);
    expect(done.playerHand).toHaveLength(4);
    const none = answerResolutionChoice(asked, []);
    expect(none.playerHand).toHaveLength(4);
  });

  it("picks God-Eternal Bontu's sacrifices from their other permanents", () => {
    const bontu = card('God-Eternal Bontu', 'player'), bears = card('Grizzly Bears', 'player'), stone = card('Mind Stone', 'player');
    const s = human(board('player', { playerBattlefield: [bontu, bears, stone] }), 'player');
    const etb = compileAbilities(bontu).find(a => /enters/.test(a.trigger || ''));
    const item = triggerItem(bontu, etb, 'player');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice.cards.map(c => c.instanceId).sort()).toEqual([bears.instanceId, stone.instanceId].sort());
    const done = answerResolutionChoice(asked, [stone.instanceId]);
    expect(on(done, 'player', stone)).toBeUndefined();
    expect(on(done, 'player', bontu)).toBeDefined();
    expect(done.playerHand).toHaveLength(1);
  });
});
