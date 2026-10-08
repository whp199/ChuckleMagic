// EDHREC cluster 401 — puts from a hand or graveyard: a draw, then a land
// from the hand or graveyard, and a legendary Ox the size of its controller's
// lands (Bonny Pall, Clearcutter); a land from the hand, or else a card drawn
// (Hakbal of the Surging Soul); an Aura or Equipment attached to its source
// (Danitha, Benalia's Hope); and a Bird with a finality counter as one of
// three modes (Kastral, the Windcrested). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-zone-puts-401.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_zp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), ...over });
const human = over => ({ seats: { ...fourSeatState().seats, player: { kind: 'human' } }, ...over });
const attack = (s, who, attacker, foe) => drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'DECLARE_ATTACKERS', attackers: [{ cardId: attacker.instanceId, target: foe }] }, who, 'ai')).state, who));
const enter = (s, who, c) => drain(emitEvent({ ...s, currentPhase: 'main1' }, { type: 'etb', controller: who, subject: c }, { forceStackTriggers: true }).state);
const library = (owner, n = 4) => Array.from({ length: n }, () => card('Island', owner));
const on = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);
const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
const hit = (who, foe, attackers, over = {}) => drain(resolveCombatDamageStep({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage' }),
  attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])), ...over,
  [who + 'Battlefield']: [...(over[who + 'Battlefield'] || []), ...attackers.map(a => attacking(a, foe))] }));

describe('puts from a hand or graveyard (EDHREC cluster 401)', () => {
  it.each(ENGINE)("%s: Bonny Pall draws, then puts a land from its controller's graveyard before one from the hand", who => {
    const foe = engineFoe(who);
    const bonny = card('Bonny Pall, Clearcutter', who), handLand = card('Forest', who), graveLand = card('Forest', who);
    const done = attack(table(who, { [who + 'Battlefield']: [bonny], [who + 'Hand']: [handLand], [who + 'Graveyard']: [graveLand], [who + 'Library']: library(who) }), who, bonny, foe);
    expect(on(done, who, graveLand)).toBeTruthy();
    expect(has(done, who, 'Hand', handLand)).toBe(true);
    // The draw came first: one Island more in the hand.
    expect(done[who + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Bonny Pall's land can be the one its draw found", who => {
    const foe = engineFoe(who);
    const bonny = card('Bonny Pall, Clearcutter', who), drawn = card('Forest', who);
    const done = attack(table(who, { [who + 'Battlefield']: [bonny], [who + 'Library']: [drawn, ...library(who)] }), who, bonny, foe);
    expect(on(done, who, drawn)).toBeTruthy();
    expect(done[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Bonny Pall's Beau is a legendary blue Ox the size of its controller's lands", who => {
    const bonny = card('Bonny Pall, Clearcutter', who), lands = [card('Forest', who), card('Forest', who), card('Island', who)];
    const done = enter(table(who, { [who + 'Battlefield']: [...lands, bonny] }), who, bonny);
    const beau = done[who + 'Battlefield'].find(c => c.isToken && /Beau/.test(c.name));
    expect(beau).toBeTruthy();
    expect(beau.typeLine).toMatch(/Legendary Creature — Ox/);
    expect(effectiveStats(done, beau)).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)('%s: Hakbal puts a land from the hand, or draws a card with none', who => {
    const foe = engineFoe(who);
    const hakbal = card('Hakbal of the Surging Soul', who), forest = card('Forest', who), bolt = card('Lightning Bolt', who);
    const put = attack(table(who, { [who + 'Battlefield']: [hakbal], [who + 'Hand']: [forest, bolt], [who + 'Library']: library(who) }), who, hakbal, foe);
    expect(on(put, who, forest)).toBeTruthy();
    expect(put[who + 'Hand'].map(c => c.instanceId)).toEqual([bolt.instanceId]);
    const drew = attack(table(who, { [who + 'Battlefield']: [hakbal], [who + 'Hand']: [bolt], [who + 'Library']: library(who) }), who, hakbal, foe);
    expect(drew[who + 'Hand']).toHaveLength(2);
  });

  it("player: Hakbal asks the human for a land; choosing none draws a card", () => {
    const hakbal = card('Hakbal of the Surging Soul', 'player'), forest = card('Forest', 'player');
    const asked = attack(table('player', human({ playerBattlefield: [hakbal], playerHand: [forest], playerLibrary: library('player') })), 'player', hakbal, 'ai');
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', min: 0, max: 1, cards: [expect.objectContaining({ instanceId: forest.instanceId })] });
    const none = drain(answerResolutionChoice(asked, []));
    expect(none.playerHand).toHaveLength(2);
    expect(on(none, 'player', forest)).toBeFalsy();
    const picked = drain(answerResolutionChoice(asked, [forest.instanceId]));
    expect(on(picked, 'player', forest)).toBeTruthy();
    expect(picked.playerHand).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Danitha puts an Aura from the graveyard attached to her; an Aura for lands is never offered", who => {
    const danitha = card("Danitha, Benalia's Hope", who), rancor = card('Rancor', who), growth = card('Wild Growth', who), splitter = card('Bonesplitter', who);
    const done = enter(table(who, { [who + 'Battlefield']: [danitha], [who + 'Hand']: [growth, splitter], [who + 'Graveyard']: [rancor] }), who, danitha);
    expect(on(done, who, rancor)?.attachedTo).toBe(danitha.instanceId);
    expect(has(done, who, 'Hand', splitter) && has(done, who, 'Hand', growth)).toBe(true);
    // An Equipment from the hand, attached the same way.
    const geared = enter(table(who, { [who + 'Battlefield']: [danitha], [who + 'Hand']: [growth, splitter] }), who, danitha);
    expect(on(geared, who, splitter)?.attachedTo).toBe(danitha.instanceId);
    expect(effectiveStats(geared, on(geared, who, danitha)).power).toBe(Number(danitha.power) + 2);
    expect(has(geared, who, 'Hand', growth)).toBe(true);
  });

  it.each(ENGINE)('%s: Kastral puts a Bird with a finality counter when it has one, else grows its Birds', who => {
    const foe = engineFoe(who);
    const kastral = card('Kastral, the Windcrested', who), birds = card('Birds of Paradise', who);
    const done = hit(who, foe, [kastral], { [who + 'Graveyard']: [birds] });
    expect(on(done, who, birds)?.counters?.finality).toBe(1);
    const grown = hit(who, foe, [card('Kastral, the Windcrested', who)]);
    const bird = grown[who + 'Battlefield'].find(c => /Kastral/.test(c.name));
    expect(bird.counters?.['+1/+1']).toBe(1);
  });
});
