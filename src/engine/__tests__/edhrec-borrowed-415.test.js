// EDHREC cluster 415 — activated abilities a permanent has from other
// objects: Marvin, Murderous Mimic's from its controller's creatures of other
// names, Necrotic Ooze's from every creature card in every graveyard, and
// Drana and Linvala's from the opponents' creatures, payable with mana of any
// color. The borrowed ability taps and names the host. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-borrowed-415.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities, manaCostOf } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ba_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const borrowed = (s, host, re) => activatableAbilities(host, computeStatics(s)).find(a => re.test(a.raw || ''));
const live = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);

describe('borrowed activated abilities (EDHREC cluster 415)', () => {
  it.each(ENGINE)("%s: Marvin has its controller's Prodigal Sorcerer's ping, tapping Marvin", who => {
    const foe = engineFoe(who), marvin = card('Marvin, Murderous Mimic', who), sorcerer = card('Prodigal Sorcerer', who);
    const s = table(who, { [who + 'Battlefield']: [marvin, sorcerer] });
    const ping = borrowed(s, marvin, /deals 1 damage/);
    expect(ping?.raw).toMatch(/^\{T\}: This creature deals 1 damage to any target\.?$/);
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: marvin.instanceId, abilityId: ping.id, targetCardId: foe });
    expect(done[foe + 'Life']).toBe(39);
    expect([live(done, who, marvin).tapped, live(done, who, sorcerer).tapped]).toEqual([true, false]);
    // Another Marvin's abilities (none) and an opponent's creature's are not its own.
    const theirs = table(who, { [who + 'Battlefield']: [marvin], [foe + 'Battlefield']: [card('Prodigal Sorcerer', foe)] });
    expect(borrowed(theirs, marvin, /deals 1 damage/)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Necrotic Ooze has a graveyard Royal Assassin's ability while it is there", who => {
    const foe = engineFoe(who), ooze = card('Necrotic Ooze', who), assassin = card('Royal Assassin', foe), giant = card('Hill Giant', foe, { tapped: true });
    const s = table(who, { [who + 'Battlefield']: [ooze], [foe + 'Graveyard']: [assassin], [foe + 'Battlefield']: [giant] });
    const kill = borrowed(s, ooze, /Destroy target tapped creature/);
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: ooze.instanceId, abilityId: kill.id, targetCardId: giant.instanceId });
    expect((done[foe + 'Graveyard'] || []).some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(borrowed({ ...s, [foe + 'Graveyard']: [] }, ooze, /Destroy target tapped creature/)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Drana and Linvala has an opponent's Frozen Shade's pump, its {B} payable with any mana", who => {
    const foe = engineFoe(who), drana = card('Drana and Linvala', who), shade = card('Frozen Shade', foe);
    const s = table(who, { [who + 'Battlefield']: [drana], [foe + 'Battlefield']: [shade] });
    const pump = borrowed(s, drana, /gets \+1\/\+1/);
    const cost = manaCostOf(pump, s, who);
    expect([cost.generic, cost.pips.B]).toEqual([1, 0]);
    const done = act({ ...s, [who + 'ManaPool']: pool({ C: 1 }) }, who, { type: 'ACTIVATE_ABILITY', cardId: drana.instanceId, abilityId: pump.id });
    expect(done[who + 'ManaPool'].C).toBe(0);
    expect(effectiveStats(done, live(done, who, drana)).power).toBe(effectiveStats(s, drana).power + 1);
  });
});
