// EDHREC cluster 490 — Palani's Hatcher: "At the beginning of combat on your
// turn, if you control one or more Eggs, sacrifice an Egg, then create a 3/3
// green Dinosaur creature token." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hatcher-490.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { beginPhaseTriggers } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ph_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const egg = owner => ({ instanceId: `${owner}_egg_${++seq}`, owner, name: 'Dinosaur Egg Token', typeLine: 'Token Creature — Dinosaur Egg', power: 0, toughness: 1, isToken: true, counters: {}, tapped: false, enteredAt: seq });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingKeepSacrifice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const combat = (s, who) => drain(beginPhaseTriggers({ ...s, currentPhase: 'beginCombat', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const names = (s, who) => s[who + 'Battlefield'].map(c => c.name).sort();

describe("Palani's Hatcher (EDHREC cluster 490)", () => {
  it('reads its own sacrifice of an Egg, then the token', () => {
    const trigger = compileAbilities(card("Palani's Hatcher", 'ai')).find(a => /combat/.test(a.trigger || ''));
    expect(trigger.effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'egg', scope: 'own' }, { kind: 'token', power: 3, toughness: 3, subtype: 'Dinosaur' }]);
  });

  it.each(ENGINE)('%s: an Egg is sacrificed and a 3/3 Dinosaur made; with no Egg, nothing', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [card("Palani's Hatcher", who), card('Grizzly Bears', who), egg(who), egg(who)] });
    const done = combat(s, who);
    expect(names(done, who)).toEqual(['Dinosaur Egg Token', 'Dinosaur Token', 'Grizzly Bears', "Palani's Hatcher"]);
    const none = combat(fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [card("Palani's Hatcher", who), card('Grizzly Bears', who)] }), who);
    expect(names(none, who)).toEqual(['Grizzly Bears', "Palani's Hatcher"]);
  });

  it.each(ENGINE)('%s: an Egg gone before it resolves, and nothing happens', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [card("Palani's Hatcher", who), card('Grizzly Bears', who), egg(who)] });
    const triggered = beginPhaseTriggers({ ...s, currentPhase: 'beginCombat', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true });
    expect(triggered.stack).toHaveLength(1);
    const done = drain({ ...triggered, [who + 'Battlefield']: triggered[who + 'Battlefield'].filter(c => !/Egg/.test(c.name)) });
    expect(names(done, who)).toEqual(['Grizzly Bears', "Palani's Hatcher"]);
  });

  it("the table's completion of the human's pick makes the Dinosaur after it, and no smuggled token", () => {
    const first = egg('player');
    const after = toMutations({ effects: [compileAbilities(card("Palani's Hatcher", 'player')).find(a => /combat/.test(a.trigger || '')).effects[1]] }, { controller: 'player', sourceCard: { instanceId: 'h', name: "Palani's Hatcher" } });
    const req = { type: 'keepSacrifice', sacrifice: 1, filter: 'egg', sourceCardName: "Palani's Hatcher", payload: { after } };
    const s = { ...fourSeatState({ activePlayer: 'player', currentPhase: 'beginCombat' }), playerBattlefield: [first, egg('player')], pendingKeepSacrifice: req };
    const done = completeTwoSeatKeepSacrifice(s, req, [first.instanceId]);
    expect(names(done, 'player')).toEqual(['Dinosaur Egg Token', 'Dinosaur Token']);
    const smuggled = completeTwoSeatKeepSacrifice(s, { ...req, payload: { after: [{ ...after[0], power: 99 }] } }, [first.instanceId]);
    expect(names(smuggled, 'player')).toEqual(['Dinosaur Egg Token']);
  });
});
