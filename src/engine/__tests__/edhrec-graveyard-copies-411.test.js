// EDHREC cluster 411 — token copies of a card that left a graveyard or the
// battlefield: Ardyn, the Usurper's 5/5 black Demon of the creature card it
// exiled (none exiled, none made), Hashaton, Scarab's Fist's tapped 4/4 black
// Zombie of the creature card its controller discarded, and Cleaver Skaab's
// two copies of the Zombie it sacrificed. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-graveyard-copies-411.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_gc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);
const tokensNamed = (s, seat, name) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && c.name === name);

describe('copies from graveyards and costs (EDHREC cluster 411)', () => {
  it.each(ENGINE)("%s: Ardyn, the Usurper exiles a creature card from a graveyard and makes a 5/5 black Demon copy of it", who => {
    const foe = engineFoe(who), ardyn = card('Ardyn, the Usurper', who), angel = card('Serra Angel', foe);
    const s = table(who, { currentPhase: 'beginCombat', [who + 'Battlefield']: [ardyn], [foe + 'Graveyard']: [angel] });
    const done = drain(emitEvent(s, { type: 'beginCombat', controller: who, subjectController: who }, { forceStackTriggers: true }).state);
    expect(has(done, foe, 'Exile', angel)).toBe(true);
    const [demon] = tokensNamed(done, who, 'Serra Angel');
    expect([Number(demon?.power), Number(demon?.toughness)]).toEqual([5, 5]);
    expect(demon.typeLine).toMatch(/Demon/);
    // No creature card in any graveyard: nothing exiled, nothing made.
    const none = drain(emitEvent(table(who, { currentPhase: 'beginCombat', [who + 'Battlefield']: [ardyn] }), { type: 'beginCombat', controller: who, subjectController: who }, { forceStackTriggers: true }).state);
    expect(none[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Hashaton, Scarab's Fist pays {2}{U} for a tapped 4/4 black Zombie copy of the creature card discarded", who => {
    const hashaton = card("Hashaton, Scarab's Fist", who), angel = card('Serra Angel', who);
    const s = table(who, { [who + 'Battlefield']: [hashaton], [who + 'Hand']: [angel], [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    const done = drain(applyMutations(s, [{ type: 'DISCARD', controller: who, amount: 1 }], who, { forceStackTriggers: true }));
    expect(has(done, who, 'Graveyard', angel)).toBe(true);
    const [zombie] = tokensNamed(done, who, 'Serra Angel');
    expect([Number(zombie?.power), Number(zombie?.toughness), zombie?.tapped]).toEqual([4, 4, true]);
    expect(zombie.typeLine).toMatch(/Zombie/);
  });

  it.each(ENGINE)('%s: Cleaver Skaab sacrifices a Zombie and makes two copies of it', who => {
    const skaab = card('Cleaver Skaab', who), crawler = card('Gravecrawler', who);
    const s = table(who, { [who + 'Battlefield']: [skaab, crawler], [who + 'ManaPool']: pool({ C: 3 }) });
    const ability = activatableAbilities(skaab, computeStatics(s)).find(a => /copies/.test(a.raw || ''));
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: skaab.instanceId, abilityId: ability.id, costChoices: { 0: [crawler.instanceId] } });
    expect(has(done, who, 'Graveyard', crawler)).toBe(true);
    expect(tokensNamed(done, who, 'Gravecrawler')).toHaveLength(2);
  });
});
