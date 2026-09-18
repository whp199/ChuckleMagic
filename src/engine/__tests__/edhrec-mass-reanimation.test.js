// EDHREC cluster 64 — the symmetric mass reanimation.
//
// Living Death's three-step swap, Twilight's Call's "each player returns all
// creature cards from their graveyard", Balthor the Defiled's colour pair
// behind an "Exile Balthor" cost, Rally the Ancestors' X cap with its exile
// at the caster's next upkeep, and Thrilling Encore's "put there from the
// battlefield this turn". Every oracle string in the fixture is real
// Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mass-reanimation.json';
import { fourSeatState, perm, basic, bear, spellItem, abilityItem, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { turnOrdinal } from '../phases';
import { toScenario, loadScenario } from '../../services/scenario';

const card = (name, seat = 'ai2', over = {}) => ({ ...fixture.cards.find(c => c.name === name), keywords: [], instanceId: `${seat}_${name.replace(/[^A-Za-z]/g, '')}`, owner: seat, ...over });
const resolve = (state, item) => { const r = resolveScriptedItem({ ...state, stack: [item] }, item, { forceStackTriggers: true }); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
const token = (side, id) => perm(side, id, 'Zombie Token', 'Creature — Zombie', { power: '2', toughness: '2', isToken: true, enteredAt: 1 });
const drop = (side, id, cmc, colorLetter = 'B') => perm(side, id, `Drop ${id}`, 'Creature — Skeleton', { manaCost: `{${cmc - 1}}{${colorLetter}}`, cmc, power: '1', toughness: '1', enteredAt: 1, colors: [colorLetter] });
const names = (cards) => cards.map(c => c.name).sort();
const ids = (cards) => cards.map(c => c.instanceId).sort();

describe('the compiler', () => {
  it('reads every card in the family', () => {
    const spells = (name) => compileAbilities(card(name)).filter(a => a.kind === 'spell');
    expect(spells('Living Death')[0]).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'livingDeath' }] });
    const call = compileAbilities(card("Twilight's Call"));
    expect(call.map(a => a.kind)).toEqual(['altCast', 'spell']);
    expect(call[1]).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'returnAllGraveyard', cardType: 'creature', each: true }] });
    expect(spells('Rally the Ancestors')[0]).toMatchObject({ confidence: 'parsed', effects: [
      { kind: 'returnAllGraveyard', cardType: 'creature', maxManaValue: 'X', xFrom: { kind: 'spellX' }, departure: { action: 'exile', at: 'upkeep' } },
      { kind: 'exileSelfSpell' }] });
    expect(spells('Thrilling Encore')[0]).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'returnAllGraveyard', cardType: 'creature', from: 'all', diedThisTurn: true }] });
    const balthor = compileAbilities(card('Balthor the Defiled')).find(a => a.kind === 'activated');
    expect(balthor).toBeTruthy();
    expect(balthor.costs.map(c => c.kind)).toContain('exileSelf');
    expect(balthor.effects).toEqual([expect.objectContaining({ kind: 'returnAllGraveyard', cardType: 'creature', each: true, colors: ['B', 'R'] })]);
    // The rider alone has nothing to name.
    expect(compileAbilities(card('Rally the Ancestors', 'ai2', { rulesText: 'Exile those creatures at the beginning of your next upkeep.' }))[0].effects[0].kind).toBe('unparsed');
  });
});

describe('Living Death', () => {
  it.each(SEATS)('%s casts it: every graveyard creature comes back under its owner, every creature on the battlefield goes to the graveyard, tokens cease to exist, lands stay', (seat) => {
    let s = fourSeatState({ currentPhase: 'main1', activePlayer: seat, priorityPlayer: seat });
    for (const side of SEATS) {
      s[`${side}Graveyard`] = [bear(side, 'dead'), basic(side, 'land', 'Forest', 'G')];
      s[`${side}Battlefield`] = [bear(side, 'live', { enteredAt: 1 }), token(side, 'tok')];
    }
    s = resolve(s, spellItem(card('Living Death', seat), seat));
    for (const side of SEATS) {
      expect(names(s[`${side}Battlefield`])).toEqual(['Bear dead']);
      expect(s[`${side}Battlefield`][0].owner).toBe(side);
      expect(s[`${side}Battlefield`][0].livingDeathExile).toBeUndefined();
      expect(names(s[`${side}Graveyard`].filter(c => c.name !== 'Living Death'))).toEqual(['Bear live', 'Forest']);
      expect(s[`${side}Exile`] || []).toEqual([]);
    }
    expect(s[`${seat}Graveyard`].some(c => c.name === 'Living Death')).toBe(true);
    expect(s.creatureDiedThisTurn).toBe(true);
    expect(s.logHistory.some(l => /"Living Death": 8 creature\(s\) are sacrificed\./.test(l))).toBe(true);
    expect(s.logHistory.some(l => /puts 1 exiled creature card\(s\) onto the battlefield \("Living Death"\)/.test(l))).toBe(true);
  });
  it('a creature that returns is a new object whose entry trigger fires, and a death trigger of a sacrificed creature reaches the stack', () => {
    const watcher = perm('ai3', 'watcher', 'Grim Watcher', 'Creature — Spirit', { power: '1', toughness: '1', enteredAt: 1, rulesText: 'Whenever another creature you control dies, you gain 1 life.' });
    const greeter = perm('ai', 'greeter', 'Glad Greeter', 'Creature — Elf', { power: '1', toughness: '1', rulesText: 'When this creature enters, you gain 2 life.' });
    let s = fourSeatState({ currentPhase: 'main1', activePlayer: 'ai2', priorityPlayer: 'ai2', ai3Battlefield: [watcher, bear('ai3', 'x', { enteredAt: 1 })], aiGraveyard: [greeter] });
    s = resolve(s, spellItem(card('Living Death'), 'ai2'));
    expect(names(s.aiBattlefield)).toEqual(['Glad Greeter']);
    expect(s.aiBattlefield[0].enteredAt).not.toBe(greeter.enteredAt);
    expect(s.stack.map(i => i.card.originalCard?.name).sort()).toEqual(['Glad Greeter', 'Grim Watcher']);
  });
  it('nothing to swap still resolves and bins the spell', () => {
    const s = resolve(fourSeatState({ currentPhase: 'main1', activePlayer: 'ai2', priorityPlayer: 'ai2' }), spellItem(card('Living Death'), 'ai2'));
    expect(names(s.ai2Graveyard)).toEqual(['Living Death']);
    expect(s.logHistory.some(l => /no exiled creature cards return/.test(l))).toBe(true);
  });
});

describe('each player returns', () => {
  it("Twilight's Call: every seat's own creature cards come back under its control; other card types stay", () => {
    let s = fourSeatState({ currentPhase: 'main1', activePlayer: 'ai2', priorityPlayer: 'ai2' });
    for (const side of SEATS) s[`${side}Graveyard`] = [bear(side, 'dead'), basic(side, 'land', 'Forest', 'G')];
    s = resolve(s, spellItem(card("Twilight's Call"), 'ai2'));
    for (const side of SEATS) {
      expect(names(s[`${side}Battlefield`])).toEqual(['Bear dead']);
      expect(s[`${side}Battlefield`][0].owner).toBe(side);
      expect(names(s[`${side}Graveyard`].filter(c => c.name !== "Twilight's Call"))).toEqual(['Forest']);
    }
    expect(s.logHistory.filter(l => /returns 1 creature card\(s\) from the graveyard/.test(l))).toHaveLength(4);
  });
  it('Balthor the Defiled: only black and red creature cards, for every seat', () => {
    const balthor = card('Balthor the Defiled', 'ai2', { enteredAt: 1 });
    let s = fourSeatState({ currentPhase: 'main1', activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [balthor] });
    s.ai2Graveyard = [drop('ai2', 'b', 2, 'B'), bear('ai2', 'green')];
    s.ai3Graveyard = [drop('ai3', 'r', 3, 'R'), drop('ai3', 'w', 2, 'W')];
    const ability = compileAbilities(balthor).find(a => a.kind === 'activated');
    s = resolve(s, abilityItem(balthor, ability, 'ai2'));
    expect(ids(s.ai2Battlefield.filter(c => c.name !== 'Balthor the Defiled'))).toEqual(['ai2_b']);
    expect(ids(s.ai3Battlefield)).toEqual(['ai3_r']);
    expect(ids(s.ai2Graveyard)).toEqual(['ai2_green']);
    expect(ids(s.ai3Graveyard)).toEqual(['ai3_w']);
  });
});

describe('Rally the Ancestors', () => {
  const rallied = (x) => {
    let s = fourSeatState({ currentPhase: 'main1', activePlayer: 'ai2', priorityPlayer: 'ai2', turnNumber: 3 });
    s.ai2Graveyard = [drop('ai2', 'one', 1), bear('ai2', 'two'), drop('ai2', 'three', 3)];
    s.ai3Graveyard = [drop('ai3', 'other', 1)];
    const rally = card('Rally the Ancestors', 'ai2', { xValue: x });
    return resolve(s, spellItem(rally, 'ai2', { xValue: x }));
  };
  it('returns only the creature cards with mana value X or less, exiles itself, and records one upkeep exile per returned object', () => {
    const s = rallied(2);
    expect(ids(s.ai2Battlefield)).toEqual(['ai2_one', 'ai2_two']);
    expect(ids(s.ai2Graveyard)).toEqual(['ai2_three']);
    expect(ids(s.ai3Graveyard)).toEqual(['ai3_other']);
    expect(s.ai2Exile.map(c => c.name)).toEqual(['Rally the Ancestors']);
    expect(s.delayedDepartures.map(r => ({ controller: r.controller, cardId: r.cardId, action: r.action, at: r.at, since: r.since, sourceName: r.sourceName }))).toEqual([
      { controller: 'ai2', cardId: 'ai2_one', action: 'exile', at: 'upkeep', since: turnOrdinal(s), sourceName: 'Rally the Ancestors' },
      { controller: 'ai2', cardId: 'ai2_two', action: 'exile', at: 'upkeep', since: turnOrdinal(s), sourceName: 'Rally the Ancestors' }]);
    expect(rallied(0).ai2Battlefield).toEqual([]);
  });
  it("the exile waits for the caster's NEXT upkeep, skips another seat's upkeep, and names only the same object", () => {
    let s = rallied(2);
    // The caster's own upkeep this very turn is not the next one.
    const same = emitEvent({ ...s, currentPhase: 'upkeep' }, { type: 'upkeep', controller: 'ai2' });
    expect(same.state.stack).toEqual([]);
    expect(same.state.delayedDepartures).toHaveLength(2);
    // Another seat's upkeep, a turn later: nothing.
    const later = { ...s, currentPhase: 'upkeep', turnNumber: 4, activePlayer: 'ai3', priorityPlayer: 'ai3' };
    const theirs = emitEvent(later, { type: 'upkeep', controller: 'ai3' });
    expect(theirs.state.stack).toEqual([]);
    // One of the two left and came back — a new object the record does not name.
    const next = { ...later, activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: later.ai2Battlefield.map(c => c.instanceId === 'ai2_two' ? { ...c, enteredAt: (c.enteredAt || 0) + 100 } : c) };
    let r = emitEvent(next, { type: 'upkeep', controller: 'ai2' });
    expect(r.state.stack.map(i => i.card.name)).toEqual(['Rally the Ancestors Delayed Exile', 'Rally the Ancestors Delayed Exile']);
    expect(r.state.delayedDepartures).toEqual([]);
    s = r.state;
    while (s.stack.length) { const q = resolveScriptedItem(s, s.stack.at(-1)); expect(q.handled).toBe(true); s = q.state; }
    expect(ids(s.ai2Battlefield)).toEqual(['ai2_two']);
    expect(s.ai2Exile.map(c => c.instanceId).sort()).toEqual(['ai2_RallytheAncestors', 'ai2_one']);
    expect(s.logHistory.some(l => /"Drop one" is exiled at the beginning of the upkeep — "Rally the Ancestors" returned it\./.test(l))).toBe(true);
  });
  it('the records and the graveyard stamp survive a capture', async () => {
    const s = rallied(2);
    s.ai3Graveyard = [{ ...s.ai3Graveyard[0], graveyardFromBattlefieldTurn: turnOrdinal(s) }];
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.delayedDepartures.map(r => ({ cardId: r.cardId, at: r.at, since: r.since, enteredAt: r.enteredAt }))).toEqual(
      s.delayedDepartures.map(r => ({ cardId: r.cardId, at: r.at, since: r.since, enteredAt: r.enteredAt })));
    expect(loaded.state.ai3Graveyard[0].graveyardFromBattlefieldTurn).toBe(turnOrdinal(s));
  });
});

describe('Thrilling Encore', () => {
  it('takes only the creature cards that reached a graveyard from the battlefield this turn, from every graveyard, under the caster', () => {
    let s = fourSeatState({ currentPhase: 'main2', activePlayer: 'ai2', priorityPlayer: 'ai2', turnNumber: 2,
      ai3Battlefield: [bear('ai3', 'fresh', { enteredAt: 1 })], aiHand: [bear('ai', 'discarded')], aiGraveyard: [bear('ai', 'old')] });
    // A sacrifice this turn stamps the card; a discard does not; last turn's death carries an older stamp.
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai3_fresh', to: 'graveyard', sacrifice: true }], 'ai3');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai_discarded', to: 'graveyard' }], 'ai');
    expect(s.ai3Graveyard[0].graveyardFromBattlefieldTurn).toBe(turnOrdinal(s));
    // A wipe's casualty carries the stamp as well.
    const wiped = applyMutations({ ...s, playerBattlefield: [bear('player', 'swept', { enteredAt: 1 })] }, [{ type: 'DESTROY_ALL', filter: { side: 'player', types: ['creature'] } }], 'ai2');
    expect(wiped.playerGraveyard.find(c => c.instanceId === 'player_swept').graveyardFromBattlefieldTurn).toBe(turnOrdinal(s));
    expect(s.aiGraveyard.find(c => c.instanceId === 'ai_discarded').graveyardFromBattlefieldTurn).toBeUndefined();
    s.aiGraveyard = s.aiGraveyard.map(c => c.instanceId === 'ai_old' ? { ...c, graveyardFromBattlefieldTurn: turnOrdinal(s) - 4 } : c);
    s = resolve(s, spellItem(card('Thrilling Encore'), 'ai2'));
    expect(ids(s.ai2Battlefield)).toEqual(['ai3_fresh']);
    expect(s.ai2Battlefield[0].owner).toBe('ai3');
    expect(s.ai2Battlefield[0].graveyardFromBattlefieldTurn).toBeUndefined();
    expect(ids(s.aiGraveyard)).toEqual(['ai_discarded', 'ai_old']);
    expect(s.ai3Graveyard).toEqual([]);
  });
});
