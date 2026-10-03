import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tutors-314.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, soleSearchSpec, matchesSearchFilter } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { validateCosts } from '../abilityCosts';
import { routeLandFinds } from '../searchPolicy';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const ids = cards => cards.map(c => c.instanceId);
const has = (zone, c) => (zone || []).some(x => x.instanceId === c.instanceId);
const specOf = name => soleSearchSpec(compiledSpellEffects(card(name, 'ai')));

describe('the reads (EDHREC cluster 314)', () => {
  it('reads the splits, the caps, the filters and the conditions', () => {
    const split = name => compiledSpellEffects(card(name, 'ai'))[0]?.effects[0];
    expect(split('Flare of Cultivation')).toMatchObject({ kind: 'splitSearch', count: 2, upTo: true, chosenCount: 1, chosenTo: 'battlefield', chosenTapped: true, restTo: 'hand' });
    const regent = card('Bloomvine Regent // Claim Territory', 'ai');
    expect(compileAbilities({ ...regent, ...regent.cardFaces[1] })[0].effects[0]).toMatchObject({ kind: 'splitSearch', filter: { subtypes: ['forest'], basicOnly: true } });
    const orb = compileAbilities(card('Navigation Orb', 'ai')).find(a => a.kind === 'activated').effects[0];
    expect(orb).toMatchObject({ kind: 'splitSearch', filter: { anyOf: [{ types: ['land'], basicOnly: true }, { subtypes: ['gate'] }] } });
    expect(specOf('Demonic Counsel')).toMatchObject({ filter: { subtypes: ['demon'] }, insteadIf: { condition: { kind: 'graveyardCardTypes', min: 4 }, spec: { filter: { any: true } } } });
    expect(specOf('Beseech the Queen')?.filter?.mvMaxCount).toMatchObject({ filter: 'lands' });
    expect(compileAbilities(card('Beseech the Queen', 'ai'))[0]).toMatchObject({ kind: 'property' });
    expect(compileAbilities(card('Grim Servant', 'ai')).find(a => a.kind === 'triggered').effects[0].filter.mvMaxCount).toMatchObject({ metric: 'devotion', color: 'B' });
    expect(specOf('Shared Summons')).toMatchObject({ amount: 2, filter: { types: ['creature'], distinctNames: true } });
    expect(compileAbilities(card('From Beyond', 'ai')).find(a => a.kind === 'activated').effects[0].filter).toMatchObject({ subtypes: ['eldrazi'] });
    expect(specOf('Into the North')).toMatchObject({ destination: 'battlefield', tapped: true, filter: { types: ['land'], snow: true } });
    expect(matchesSearchFilter(card('Snow-Covered Forest', 'ai'), specOf('Into the North').filter)).toBe(true);
    expect(matchesSearchFilter(card('Forest', 'ai'), specOf('Into the North').filter)).toBe(false);
    expect(compileAbilities(card('Lagomos, Hand of Hatred', 'ai')).find(a => a.kind === 'activated').activationCondition).toEqual({ kind: 'creaturesDiedAtLeast', min: 5 });
    expect(compileAbilities(card("Archdruid's Charm", 'ai'))[0].modes[0].effects).toMatchObject([{ kind: 'search', destination: 'hand', landDestination: 'battlefield', landTapped: true }]);
  });
});

describe('tutors (EDHREC cluster 314)', () => {
  it.each(ENGINE)("%s: Flare of Cultivation and Navigation Orb put one land onto the battlefield tapped and the other into the hand; Cultivate still does", who => {
    for (const name of ['Flare of Cultivation', 'Cultivate']) {
      const spell = card(name, who), lands = [card('Forest', who), card('Forest', who), card('Plains', who)];
      const s = drain(act(board(who, { [who + 'Hand']: [spell], [who + 'ManaPool']: pool({ G: 2, C: 2 }), [who + 'Library']: [...lands, card('Grizzly Bears', who)] }), who,
        { type: 'CAST_SPELL', cardId: spell.instanceId }));
      const field = s[who + 'Battlefield'].filter(c => ids(lands).includes(c.instanceId)), hand = s[who + 'Hand'].filter(c => ids(lands).includes(c.instanceId));
      expect(field).toHaveLength(1);
      expect(field[0].tapped).toBe(true);
      expect(hand).toHaveLength(1);
      expect(new Set([...field, ...hand].map(c => c.name)).size).toBe(2);
    }
    const orb = card('Navigation Orb', who), gate = card('Azorius Guildgate', who), plains = card('Plains', who);
    const ability = compileAbilities(orb).find(a => a.kind === 'activated');
    const s = drain(act(board(who, { [who + 'Battlefield']: [orb], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Library']: [gate, plains, card('Grizzly Bears', who)] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: orb.instanceId, abilityId: ability.id }));
    expect([gate, plains].filter(c => has(s[who + 'Battlefield'], c))).toHaveLength(1);
    expect([gate, plains].filter(c => has(s[who + 'Hand'], c))).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Demonic Counsel finds a Demon, and with delirium any card", who => {
    const demon = card('Lord of the Pit', who), dragon = card('Shivan Dragon', who);
    const cast = extra => { const counsel = card('Demonic Counsel', who);
      return drain(act(board(who, { [who + 'Hand']: [counsel], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Library']: [dragon, demon], ...extra }), who, { type: 'CAST_SPELL', cardId: counsel.instanceId })); };
    expect(has(cast({})[who + 'Hand'], demon)).toBe(true);
    const graveyard = [card('Lightning Bolt', who), card('Divination', who), card('Forest', who), card('Grizzly Bears', who)];
    const delirious = cast({ [who + 'Graveyard']: graveyard, [who + 'Library']: [card('Mind Stone', who), dragon] });
    expect(has(delirious[who + 'Hand'], dragon)).toBe(true);
  });

  it.each(ENGINE)("%s: Beseech the Queen's cap is its caster's lands; Grim Servant's, devotion to black, and it costs 3 life", who => {
    const queen = card('Beseech the Queen', who), giant = card('Hill Giant', who), dragon = card('Shivan Dragon', who);
    const lands = [card('Swamp', who), card('Swamp', who), card('Swamp', who), card('Swamp', who)];
    const s = drain(act(board(who, { [who + 'Hand']: [queen], [who + 'Battlefield']: lands, [who + 'ManaPool']: pool({ B: 3 }), [who + 'Library']: [dragon, giant] }), who,
      { type: 'CAST_SPELL', cardId: queen.instanceId }));
    expect(has(s[who + 'Hand'], giant)).toBe(true);
    expect(has(s[who + 'Hand'], dragon)).toBe(false);
    const servant = card('Grim Servant', who), vampire = card('Sengir Vampire', who), hill = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Hand']: [servant], [who + 'Battlefield']: [card('Lord of the Pit', who)], [who + 'Library']: [vampire, hill, card('Grizzly Bears', who)] });
    const entered = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: servant.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    // Lord of the Pit's {B}{B}{B} and Grim Servant's {B}: devotion 4 finds Hill Giant, not Sengir Vampire.
    expect(has(entered[who + 'Hand'], hill)).toBe(true);
    expect(entered[who + 'Life']).toBe(s0[who + 'Life'] - 3);
  });

  it.each(ENGINE)("%s: Shared Summons finds two creatures with different names; From Beyond an Eldrazi; Into the North a snow land, tapped", who => {
    const a = card('Grizzly Bears', who), b = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const summons = card('Shared Summons', who);
    const s = drain(act(board(who, { [who + 'Hand']: [summons], [who + 'ManaPool']: pool({ G: 2, C: 4 }), [who + 'Library']: [a, b, giant] }), who,
      { type: 'CAST_SPELL', cardId: summons.instanceId }));
    const found = s[who + 'Hand'].filter(c => ids([a, b, giant]).includes(c.instanceId));
    expect(found).toHaveLength(2);
    expect(new Set(found.map(c => c.name)).size).toBe(2);
    const beyond = card('From Beyond', who), crusher = card("Ulamog's Crusher", who);
    const searched = compileAbilities(beyond).find(x => x.kind === 'activated');
    const t = drain(act(board(who, { [who + 'Battlefield']: [beyond], [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Library']: [card('Shivan Dragon', who), crusher] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: beyond.instanceId, abilityId: searched.id }));
    expect(has(t[who + 'Hand'], crusher)).toBe(true);
    const north = card('Into the North', who), snow = card('Snow-Covered Forest', who);
    const u = drain(act(board(who, { [who + 'Hand']: [north], [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Library']: [card('Forest', who), snow] }), who,
      { type: 'CAST_SPELL', cardId: north.instanceId }));
    expect(u[who + 'Battlefield'].find(c => c.instanceId === snow.instanceId)?.tapped).toBe(true);
  });

  it.each(ENGINE)("%s: Archdruid's Charm puts a land onto the battlefield tapped, and a creature into the hand", who => {
    const charm = card("Archdruid's Charm", who), forest = card('Forest', who);
    const s = drain(act(board(who, { [who + 'Hand']: [charm], [who + 'ManaPool']: pool({ G: 3 }), [who + 'Library']: [card('Lightning Bolt', who), forest] }), who,
      { type: 'CAST_SPELL', cardId: charm.instanceId, chosenModes: [0] }));
    expect(s[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId)?.tapped).toBe(true);
    const again = card("Archdruid's Charm", who), giant = card('Hill Giant', who);
    const t = drain(act(board(who, { [who + 'Hand']: [again], [who + 'ManaPool']: pool({ G: 3 }), [who + 'Library']: [card('Forest', who), giant] }), who,
      { type: 'CAST_SPELL', cardId: again.instanceId, chosenModes: [0] }));
    expect(has(t[who + 'Hand'], giant)).toBe(true);
  });

  it.each(ENGINE)("%s: Lagomos, Hand of Hatred searches only after five creatures died this turn", who => {
    const lagomos = card('Lagomos, Hand of Hatred', who);
    const ability = compileAbilities(lagomos).find(a => a.kind === 'activated');
    const s = board(who, { [who + 'Battlefield']: [lagomos], creaturesDiedThisTurn: 4, creatureDiedThisTurn: true });
    expect(validateCosts(ability, lagomos, s, who).ok).toBe(false);
    expect(validateCosts(ability, lagomos, { ...s, creaturesDiedThisTurn: 5 }, who).ok).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 314)', () => {
  it("is asked Archdruid's Charm's search with the land's destination on its slot, and a land find is moved there", () => {
    const charm = card("Archdruid's Charm", 'player'), forest = card('Forest', 'player'), giant = card('Hill Giant', 'player');
    const s0 = human(board('player', { playerHand: [charm], playerManaPool: pool({ G: 3 }), playerLibrary: [forest, giant] }), 'player');
    const cast = act(s0, 'player', { type: 'CAST_SPELL', cardId: charm.instanceId, chosenModes: [0] });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    const request = r.requests?.[0];
    expect(request).toMatchObject({ type: 'search', slotConfig: [{ id: 'hand', landTo: 'battlefield' }] });
    expect(routeLandFinds({ hand: [forest] }, request.slotConfig)).toEqual({ hand: [], battlefield: [forest] });
    expect(routeLandFinds({ hand: [giant] }, request.slotConfig)).toEqual({ hand: [giant] });
  });

  it("is asked Flare of Cultivation's two finds, then which one enters", () => {
    const flare = card('Flare of Cultivation', 'player'), forest = card('Forest', 'player'), plains = card('Plains', 'player');
    const s0 = human(board('player', { playerHand: [flare], playerManaPool: pool({ G: 2, C: 2 }), playerLibrary: [forest, plains] }), 'player');
    const asked = drain(act(s0, 'player', { type: 'CAST_SPELL', cardId: flare.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'splitSearch', who: 'player', max: 2 });
  });
});
