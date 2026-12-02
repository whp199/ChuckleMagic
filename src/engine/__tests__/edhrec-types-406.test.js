// EDHREC cluster 406 — types: a land that is every nonbasic land type (Planar
// Nexus); every permanent an artifact (Mycosynth Lattice); a land that is an
// Island while a flood counter is on it (Eluge, the Shoreless Sea); and a land
// that loses its land types and abilities and taps for {C} while a blight
// counter is on it (Ultima, Origin of Oblivion). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-types-406.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ty_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const typeOf = (s, c) => effectiveTypeLine(live(s, c), computeStatics(s));
const produces = (s, c) => getManaProduction(live(s, c), { staticsMap: computeStatics(s) })?.options.map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([k, n]) => `${k}${n}`).join('')) || [];

describe('types (EDHREC cluster 406)', () => {
  it.each(ENGINE)('%s: Planar Nexus is every nonbasic land type', who => {
    const nexus = card('Planar Nexus', who);
    const s = table(who, { [who + 'Battlefield']: [nexus] });
    const line = typeOf(s, nexus);
    for (const type of ['Cave', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Power-Plant', 'Sphere', 'Tower', "Urza's"]) expect(line).toContain(type);
    expect(line).not.toMatch(/\bForest\b/);
  });

  it.each(ENGINE)('%s: Mycosynth Lattice makes every permanent an artifact, on every side', who => {
    const foe = engineFoe(who);
    const lattice = card('Mycosynth Lattice', who), bears = card('Grizzly Bears', foe), forest = card('Forest', who);
    const s = table(who, { [who + 'Battlefield']: [lattice, forest], [foe + 'Battlefield']: [bears] });
    expect(typeOf(s, bears)).toMatch(/\bArtifact\b/);
    expect(typeOf(s, forest)).toMatch(/\bArtifact\b/);
    // Without it, the Bears are a creature only.
    expect(typeOf(table(who, { [foe + 'Battlefield']: [bears] }), bears)).not.toMatch(/\bArtifact\b/);
  });

  it.each(ENGINE)("%s: Eluge's flood counter makes a land an Island for as long as it is there", who => {
    const eluge = card('Eluge, the Shoreless Sea', who), forest = card('Forest', who);
    const s = table(who, { [who + 'Battlefield']: [eluge, forest] });
    const entered = drain(emitEvent(s, { type: 'etb', controller: who, subject: eluge }, { forceStackTriggers: true }).state);
    const flooded = SEATS.flatMap(seat => entered[seat + 'Battlefield']).find(c => c.counters?.flood > 0);
    expect(flooded).toBeTruthy();
    expect(typeOf(entered, flooded)).toMatch(/\bIsland\b/);
    // The counter gone, the Island goes with it.
    const dry = { ...entered, ...Object.fromEntries(SEATS.map(seat => [seat + 'Battlefield', entered[seat + 'Battlefield'].map(c => c.instanceId === flooded.instanceId ? { ...c, counters: {} } : c)])) };
    expect(typeOf(dry, flooded)).not.toMatch(/\bIsland\b/);
  });

  it.each(ENGINE)("%s: Ultima's blight counter leaves an opponent's land typeless, tapping for {C}", who => {
    const foe = engineFoe(who);
    const ultima = card('Ultima, Origin of Oblivion', who), mountain = card('Mountain', foe);
    const s = table(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [ultima], [foe + 'Battlefield']: [mountain] });
    expect(produces(s, mountain)).toEqual(['R1']);
    const done = drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'DECLARE_ATTACKERS', attackers: [{ cardId: ultima.instanceId, target: foe }] }, who, 'ai')).state, who));
    expect(live(done, mountain).counters?.blight).toBe(1);
    expect(typeOf(done, mountain)).not.toMatch(/\bMountain\b/);
    expect(produces(done, mountain)).toEqual(['C1']);
  });

  // Cluster 405's "return the exiled card" is an imprint's only on a card that imprints;
  // Cluster 563 serves Champions of the Perfect's behold-exile leave return separately.
  it("reads Champions of the Perfect's leave return as linked cast exile (not imprint), and Ugin's Labyrinth's as the imprint's", () => {
    const leave = compileAbilities(card('Champions of the Perfect', 'ai')).find(a => /leaves the battlefield/.test(a.trigger || ''));
    expect(leave.effects.map(e => e.kind)).toEqual(['returnLinkedCastExile']);
    expect(compileAbilities(card("Ugin's Labyrinth", 'ai')).some(a => a.effects?.[0]?.kind === 'returnImprinted')).toBe(true);
  });
});
