// EDHREC cluster 410 — life for mana: K'rrik, Son of Yawgmoth's "For each {B}
// in a cost, you may pay 2 life rather than pay that mana" (spells and
// activations alike), a Defiler's 2 life for one pip of its colour on a
// permanent spell of that colour, and Arena of Glory's current wording "If
// any of that mana is spent on a creature spell". Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-life-mana-410.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveCost } from '../statics';
import { compileAbilities, manaCostOf } from '../abilities';
import { parseManaCost } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_lm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const on = (s, c) => SEATS.map(seat => ({ seat, card: (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId) })).find(x => x.card);
const costOf = (s, who, c) => effectiveCost(c, parseManaCost(c.manaCost), s, who);

describe('life for mana (EDHREC cluster 410)', () => {
  it.each(ENGINE)("%s: K'rrik makes every {B} of its controller's costs payable with 2 life — no one else's", who => {
    const krrik = card("K'rrik, Son of Yawgmoth", who), nighthawk = card('Vampire Nighthawk', who);
    const s = table(who, { [who + 'Battlefield']: [krrik] });
    const cost = costOf(s, who, nighthawk);
    expect([cost.pips.B, cost.phyrexian]).toEqual([0, ['B', 'B']]);
    expect(costOf(s, engineFoe(who), nighthawk).pips.B).toBe(2);
    // An activation's {B} too (Frozen Shade's pump).
    const shade = card('Frozen Shade', who);
    const pump = compileAbilities(shade).find(a => a.kind === 'activated');
    expect(manaCostOf(pump, { ...s, [who + 'Battlefield']: [krrik, shade] }, who).phyrexian).toEqual(['B']);
  });

  it.each(ENGINE)("%s: under K'rrik the engine seat casts Vampire Nighthawk with one colourless mana and 4 life", who => {
    const krrik = card("K'rrik, Son of Yawgmoth", who), nighthawk = card('Vampire Nighthawk', who);
    const done = act(table(who, { [who + 'Battlefield']: [krrik], [who + 'Hand']: [nighthawk], [who + 'ManaPool']: pool({ C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: nighthawk.instanceId });
    expect(on(done, nighthawk)?.seat).toBe(who);
    expect(done[who + 'Life']).toBe(36);
  });

  it.each(ENGINE)('%s: Defiler of Vigor makes one {G} of a green permanent spell payable with 2 life', who => {
    const defiler = card('Defiler of Vigor', who);
    const s = table(who, { [who + 'Battlefield']: [defiler] });
    expect(costOf(s, who, card('Grizzly Bears', who)).phyrexian).toEqual(['G']);
    const troll = costOf(s, who, card('Troll Ascetic', who));
    expect([troll.pips.G, troll.phyrexian]).toEqual([1, ['G']]);
    // Not an instant, not a red spell, and not white's Defiler.
    expect(costOf(s, who, card('Giant Growth', who)).phyrexian).toEqual([]);
    expect(costOf(s, who, card('Hill Giant', who)).phyrexian).toEqual([]);
    const faith = table(who, { [who + 'Battlefield']: [card('Defiler of Faith', who)] });
    expect(costOf(faith, who, card('Grizzly Bears', who)).phyrexian).toEqual([]);
    expect(costOf(faith, who, card('Serra Angel', who)).phyrexian).toEqual(['W']);
  });

  it.each(ENGINE)('%s: under Defiler of Vigor the engine seat casts Grizzly Bears with one colourless mana and 2 life', who => {
    const bears = card('Grizzly Bears', who);
    const done = act(table(who, { [who + 'Battlefield']: [card('Defiler of Vigor', who)], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ C: 2 }) }), who,
      { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(on(done, bears)?.seat).toBe(who);
    expect(done[who + 'Life']).toBe(38);
  });

  it("Arena of Glory's current wording grants haste through any of its mana", () => {
    const arena = card('Arena of Glory', 'ai', { rulesText: 'This land enters tapped unless you control a Mountain.\n{T}: Add {R}.\n{R}, {T}, Exert this land: Add {R}{R}. If any of that mana is spent on a creature spell, it gains haste until end of turn.' });
    const exert = compileAbilities(arena).filter(a => a.kind === 'mana').find(a => a.effects?.[0]?.produces === '{R}{R}');
    expect(exert.effects[0].spellHaste).toBe(true);
  });
});
