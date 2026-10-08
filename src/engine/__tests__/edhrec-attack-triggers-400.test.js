// EDHREC cluster 400 — attack triggers: 4 damage to any target and 3 to each
// of up to two other targets (Drakuseth, Maw of Flames); a permanent exiled
// until the next end step, with a counter when it comes back under its
// controller (Phelia, Exuberant Shepherd); a graveyard card exiled and a Food
// made (Hazel's Brewmaster); a target's controller sacrificing it or taking 5
// damage (Star Athlete); and each opponent discarding a card, losing 3 life
// without a nonland card discarded (Kroxa, Titan of Death's Hunger). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attack-triggers-400.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_at_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingDiscardRequest; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), ...over });
// `who` declares `attacker` at `foe`; the attack triggers go on the stack.
const declare = (s, who, attacker, foe) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'DECLARE_ATTACKERS', attackers: [{ cardId: attacker.instanceId, target: foe }] }, who, 'ai')).state, who);
const attack = (s, who, attacker, foe) => drain(declare(s, who, attacker, foe));
const live = (s, c) => SEATS.flatMap(seat => (s[seat + 'Battlefield'] || []).map(x => ({ ...x, seat }))).find(x => x.instanceId === c.instanceId);
const inZone = (s, zone, c) => SEATS.some(seat => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId));
const endStep = (s, who) => drain(emitEvent({ ...s, currentPhase: 'end' }, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
const lifeOf = (s, seats) => seats.reduce((n, seat) => n + s[seat + 'Life'], 0);

describe('attack triggers (EDHREC cluster 400)', () => {
  it.each(ENGINE)('%s: Drakuseth deals 4 damage to its first target and 3 to each of two others', who => {
    const foe = engineFoe(who);
    const drake = card('Drakuseth, Maw of Flames', who);
    const angel = card('Serra Angel', foe), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe);
    const done = attack(table(who, { [who + 'Battlefield']: [drake], [foe + 'Battlefield']: [angel, giant, bears] }), who, drake, foe);
    // Serra Angel takes the 4, Hill Giant and Grizzly Bears 3 each.
    for (const c of [angel, giant, bears]) expect(inZone(done, 'Graveyard', c), c.name).toBe(true);
    expect(lifeOf(done, foesOf(who))).toBe(120);
  });

  it.each(ENGINE)("%s: Drakuseth's other targets are only ever the opposition's", who => {
    const foe = engineFoe(who);
    const drake = card('Drakuseth, Maw of Flames', who), mine = card('Hill Giant', who), bears = card('Grizzly Bears', foe);
    const done = attack(table(who, { [who + 'Battlefield']: [drake, mine], [foe + 'Battlefield']: [bears] }), who, drake, foe);
    expect(inZone(done, 'Graveyard', bears)).toBe(true);
    expect(live(done, mine)).toBeTruthy();
    expect(done[who + 'Life']).toBe(40);
    // The two others are opponents' faces: 3 damage each.
    expect(lifeOf(done, foesOf(who))).toBe(114);
  });

  it.each(ENGINE)("%s: Phelia exiles an opponent's permanent until the next end step, and it returns under its owner", who => {
    const foe = engineFoe(who);
    const phelia = card('Phelia, Exuberant Shepherd', who), angel = card('Serra Angel', foe);
    const done = attack(table(who, { [who + 'Battlefield']: [phelia], [foe + 'Battlefield']: [angel] }), who, phelia, foe);
    expect(inZone(done, 'Exile', angel)).toBe(true);
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ cardId: angel.instanceId, action: 'returnFromExile', owner: foe })]);
    const back = endStep(done, who);
    expect(live(back, angel)?.seat).toBe(foe);
    // It entered under its owner, not Phelia's controller: no counter.
    expect(live(back, phelia)?.counters?.['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)('%s: Phelia gets a +1/+1 counter when the card returns under its controller', who => {
    const foe = engineFoe(who);
    const phelia = card('Phelia, Exuberant Shepherd', who), giant = card('Hill Giant', who);
    const declared = declare(table(who, { [who + 'Battlefield']: [phelia, giant] }), who, phelia, foe);
    const item = declared.stack.at(-1);
    expect(item.card.name).toMatch(/Phelia/);
    // Aimed at its controller's own Hill Giant.
    const done = drain({ ...declared, stack: [...declared.stack.slice(0, -1), { ...item, targetCardId: giant.instanceId }] });
    expect(inZone(done, 'Exile', giant)).toBe(true);
    const back = endStep(done, who);
    expect(live(back, giant)?.seat).toBe(who);
    expect(live(back, phelia)?.counters?.['+1/+1']).toBe(1);
    // Phelia gone before the return: the card comes back, no counter for a new Phelia.
    const left = endStep({ ...done, [who + 'Battlefield']: done[who + 'Battlefield'].filter(c => c.instanceId !== phelia.instanceId) }, who);
    expect(live(left, giant)?.seat).toBe(who);
  });

  it.each(ENGINE)("%s: Hazel's Brewmaster exiles an opponent's graveyard card and makes a Food", who => {
    const foe = engineFoe(who);
    const brewer = card("Hazel's Brewmaster", who), bolt = card('Lightning Bolt', foe);
    const done = attack(table(who, { [who + 'Battlefield']: [brewer], [foe + 'Graveyard']: [bolt] }), who, brewer, foe);
    expect(inZone(done, 'Exile', bolt)).toBe(true);
    expect(done[who + 'Battlefield'].filter(c => /Food/.test(`${c.name} ${c.typeLine}`))).toHaveLength(1);
    // No card in any graveyard: the Food all the same.
    const again = card("Hazel's Brewmaster", who);
    const empty = attack(table(who, { [who + 'Battlefield']: [again] }), who, again, foe);
    expect(empty[who + 'Battlefield'].filter(c => /Food/.test(`${c.name} ${c.typeLine}`))).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Star Athlete's target controller takes 5 damage with life to spare, else sacrifices it", who => {
    const foe = engineFoe(who);
    const athlete = card('Star Athlete', who), angel = card('Serra Angel', foe);
    const done = attack(table(who, { [who + 'Battlefield']: [athlete], [foe + 'Battlefield']: [angel] }), who, athlete, foe);
    expect(live(done, angel)).toBeTruthy();
    expect(done[foe + 'Life']).toBe(35);
    const low = attack(table(who, { [who + 'Battlefield']: [athlete], [foe + 'Battlefield']: [angel], [foe + 'Life']: 12 }), who, athlete, foe);
    expect(inZone(low, 'Graveyard', angel)).toBe(true);
    expect(low[foe + 'Life']).toBe(12);
  });

  it.each(ENGINE)("%s: Star Athlete asks a human whether to sacrifice the target or take 5 damage", who => {
    const athlete = card('Star Athlete', who), angel = card('Serra Angel', 'player');
    const s = table(who, { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, [who + 'Battlefield']: [athlete], playerBattlefield: [angel] });
    const asked = attack(s, who, athlete, 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', labels: ['Sacrifice "Serra Angel"', 'Take 5 damage'] });
  });

  it.each(ENGINE)('%s: Kroxa: each opponent discards, and one without a nonland card discarded loses 3 life', who => {
    const foes = foesOf(who).filter(s => s !== 'player');
    const kroxa = card("Kroxa, Titan of Death's Hunger", who);
    const spell = card('Lightning Bolt', foes[0]), keptLand = card('Island', foes[0]), onlyLand = card('Mountain', foes[1]);
    // The third opponent, the AI-played chair, holds nothing.
    const s = table(who, { [who + 'Battlefield']: [kroxa], [foes[0] + 'Hand']: [keptLand, spell], [foes[1] + 'Hand']: [onlyLand], playerHand: [] });
    const done = attack(s, who, kroxa, foes[0]);
    // A spell discarded: no loss. Only a land to give: 3 life.
    expect(inZone(done, 'Graveyard', spell)).toBe(true);
    expect(done[foes[0] + 'Hand'].map(x => x.instanceId)).toEqual([keptLand.instanceId]);
    expect(done[foes[0] + 'Life']).toBe(40);
    expect(inZone(done, 'Graveyard', onlyLand)).toBe(true);
    expect(done[foes[1] + 'Life']).toBe(37);
    // No card at all: no nonland card discarded either.
    expect(done.playerLife).toBe(37);
  });

  it.each(ENGINE)('%s: Kroxa: an engine seat with life to spare and four lands out gives a land and the life', who => {
    const foe = engineFoe(who);
    const kroxa = card("Kroxa, Titan of Death's Hunger", who), land = card('Island', foe), giant = card('Hill Giant', foe);
    const lands = ['Island', 'Island', 'Mountain', 'Mountain'].map(n => card(n, foe));
    const done = attack(table(who, { [who + 'Battlefield']: [kroxa], [foe + 'Battlefield']: lands, [foe + 'Hand']: [land, giant] }), who, kroxa, foe);
    expect(inZone(done, 'Graveyard', land)).toBe(true);
    expect(done[foe + 'Hand'].map(x => x.instanceId)).toEqual([giant.instanceId]);
    expect(done[foe + 'Life']).toBe(37);
  });

  it.each(ENGINE)("%s: Kroxa: a human's loss waits on the card they choose to discard", who => {
    const kroxa = card("Kroxa, Titan of Death's Hunger", who);
    const s = table(who, { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, [who + 'Battlefield']: [kroxa],
      playerHand: [card('Island', 'player'), card('Lightning Bolt', 'player')] });
    const asked = attack(s, who, kroxa, 'player');
    expect(asked.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
    const parked = asked.pendingDiscardRequest.thenMutations;
    expect(parked).toEqual([expect.objectContaining({ type: 'LOSE_LIFE_UNLESS_DISCARDED', seat: 'player', life: 3 })]);
    // The completion hands the picks back (Tabletop's handleCompleteDiscard): a land costs 3 life, a spell nothing.
    expect(applyMutations(asked, parked.map(m => ({ ...m, priorDiscards: ['Basic Land — Island'] })), 'player').playerLife).toBe(37);
    expect(applyMutations(asked, parked.map(m => ({ ...m, priorDiscards: ['Instant'] })), 'player').playerLife).toBe(40);
  });
});
