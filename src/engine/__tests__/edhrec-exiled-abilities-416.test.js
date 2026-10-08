// EDHREC cluster 416 — the activated abilities of the creature cards a
// source exiled, linked to it: Agatha's Soul Cauldron's creatures with +1/+1
// counters (its exile puts the counter, a reflexive trigger, and its
// controller's creatures' abilities take mana of any color), and Hazel's
// Brewmaster's Foods. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exiled-abilities-416.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities, manaCostOf } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_xa_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const abilityOf = (s, host, re) => activatableAbilities(host, computeStatics(s)).find(a => re.test(a.raw || ''));
const live = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);

describe('abilities of the creature cards a source exiled (EDHREC cluster 416)', () => {
  it.each(ENGINE)("%s: Agatha's Soul Cauldron exiles a Prodigal Sorcerer, counters a creature, and that creature pings", who => {
    const foe = engineFoe(who), cauldron = card("Agatha's Soul Cauldron", who), bears = card('Grizzly Bears', who), sorcerer = card('Prodigal Sorcerer', foe);
    const s = table(who, { [who + 'Battlefield']: [cauldron, bears], [foe + 'Graveyard']: [sorcerer] });
    const exile = abilityOf(s, cauldron, /Exile target card from a graveyard/);
    const exiled = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: cauldron.instanceId, abilityId: exile.id, targetCardId: sorcerer.instanceId });
    expect((exiled[foe + 'Exile'] || []).find(c => c.instanceId === sorcerer.instanceId)?.exiledBy?.id).toBe(cauldron.instanceId);
    const countered = live(exiled, who, bears);
    expect(countered.counters['+1/+1']).toBe(1);
    const ping = abilityOf(exiled, countered, /deals 1 damage/);
    expect(ping).toBeTruthy();
    const done = act(exiled, who, { type: 'ACTIVATE_ABILITY', cardId: bears.instanceId, abilityId: ping.id, targetCardId: foe });
    expect(done[foe + 'Life']).toBe(39);
    // Without a +1/+1 counter, no borrowed ability.
    expect(abilityOf({ ...exiled, [who + 'Battlefield']: exiled[who + 'Battlefield'].map(c => c.instanceId === bears.instanceId ? { ...c, counters: {} } : c) }, { ...countered, counters: {} }, /deals 1 damage/)).toBeUndefined();
  });

  it.each(ENGINE)("%s: under Agatha's Soul Cauldron a creature's {B} takes any mana", who => {
    const shade = card('Frozen Shade', who), s = table(who, { [who + 'Battlefield']: [card("Agatha's Soul Cauldron", who), shade] });
    const cost = manaCostOf(abilityOf(s, shade, /gets \+1\/\+1/), s, who);
    expect([cost.generic, cost.pips.B]).toEqual([1, 0]);
    const without = table(who, { [who + 'Battlefield']: [shade] });
    expect(manaCostOf(abilityOf(without, shade, /gets \+1\/\+1/), without, who).pips.B).toBe(1);
  });

  it.each(ENGINE)("%s: Hazel's Brewmaster's Food has the exiled Prodigal Sorcerer's ping", who => {
    const foe = engineFoe(who), hazel = card("Hazel's Brewmaster", who), sorcerer = card('Prodigal Sorcerer', foe);
    const s = table(who, { [who + 'Battlefield']: [hazel], [foe + 'Graveyard']: [sorcerer] });
    const entered = drain(emitEvent(s, { type: 'etb', controller: who, subject: hazel }, { forceStackTriggers: true }).state);
    const food = entered[who + 'Battlefield'].find(c => c.isToken && /Food/.test(`${c.name} ${c.typeLine}`));
    expect(food).toBeTruthy();
    const ping = abilityOf(entered, food, /deals 1 damage/);
    const done = act(entered, who, { type: 'ACTIVATE_ABILITY', cardId: food.instanceId, abilityId: ping.id, targetCardId: foe });
    expect(done[foe + 'Life']).toBe(39);
  });
});
