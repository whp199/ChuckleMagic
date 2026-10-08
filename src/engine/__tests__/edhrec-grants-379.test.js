// EDHREC cluster 379 — quoted activated and mana abilities granted to other
// permanents: a creature type's (The Odd Acorn Gang), an enchanted land's
// (Squirrel Nest), and for a while (Rain of Filth, Retraction Helix, Song of
// Freyalise, The Grand Evolution's chapter III); and tokens that "have" a
// quoted mana ability (Skittering Invasion, Spawning Bed). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grants-379.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, manuallyActivatedAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { transformFace } from '../transform';
import { validateAiAction } from '../../services/aiValidation';
import { getManaProduction, hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_gr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const granted = (s, c) => manuallyActivatedAbilities(live(s, c), 'battlefield', computeStatics(s)).filter(a => a.activationGrant || a.borrowedGrant);
const activate = (s, who, c, ability, extra = {}) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability.id, ...extra });
const colorsOf = (s, c) => (getManaProduction(live(s, c), { staticsMap: computeStatics(s) })?.options || [])
  .map(o => Object.entries(o.bundle).filter(([, n]) => n).map(([k, n]) => k.repeat(n)).join('')).sort();
const passTurn = s => { let n = s; const from = n.activePlayer; for (let i = 0; i < 60 && n.activePlayer === from; i++) n = progressPhase(n); return n; };

describe('granted activated abilities (EDHREC cluster 379)', () => {
  it.each(ENGINE)("%s: The Odd Acorn Gang's Squirrels pump a Squirrel at sorcery speed; a Bear and an opponent's Squirrel get nothing", who => {
    const [foe] = foesOf(who);
    const gang = card('The Odd Acorn Gang', who), squirrel = card('Ravenous Squirrel', who), bear = card('Grizzly Bears', who), theirs = card('Ravenous Squirrel', foe);
    const s = board(who, { [who + 'Battlefield']: [gang, squirrel, bear], [foe + 'Battlefield']: [theirs] });
    expect(granted(s, bear)).toEqual([]);
    expect(granted(s, theirs)).toEqual([]);
    expect(granted(s, gang)).toHaveLength(1);
    const [pump] = granted(s, squirrel);
    expect(pump.timing).toBe('sorcery');
    const done = activate(s, who, squirrel, pump, { targetCardId: gang.instanceId });
    expect(live(done, squirrel).tapped).toBe(true);
    expect(effectiveStats(done, live(done, gang))).toMatchObject({ power: 7, toughness: 7 });
    expect(hasKeywordWithStatics(live(done, gang), 'trample', computeStatics(done))).toBe(true);
    // Never on an opponent's turn, and never at a Bear.
    expect(valid({ ...s, activePlayer: foe }, who, { type: 'ACTIVATE_ABILITY', cardId: squirrel.instanceId, abilityId: pump.id, targetCardId: gang.instanceId })).toBe(false);
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: squirrel.instanceId, abilityId: pump.id, targetCardId: bear.instanceId })).toBe(false);
  });

  it.each(ENGINE)('%s: Squirrel Nest gives its land a Squirrel tap; another land has none', who => {
    const forest = card('Forest', who), swamp = card('Swamp', who), nest = card('Squirrel Nest', who, { attachedTo: forest.instanceId });
    const s = board(who, { [who + 'Battlefield']: [forest, swamp, nest] });
    expect(granted(s, swamp)).toEqual([]);
    const [make] = granted(s, forest);
    const done = activate(s, who, forest, make);
    expect(live(done, forest).tapped).toBe(true);
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Squirrel/.test(c.typeLine)).length).toBe(1);
    expect(granted({ ...s, [who + 'Battlefield']: [forest, swamp] }, forest)).toEqual([]);
  });

  it.each(ENGINE)('%s: Rain of Filth lets its caster sacrifice each land they control for {B} this turn only', who => {
    const [foe] = foesOf(who);
    const forest = card('Forest', who), island = card('Island', who), theirs = card('Forest', foe);
    const s = cast(board(who, { [who + 'Battlefield']: [forest, island], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ B: 1 }) }), who, card('Rain of Filth', who));
    expect(granted(s, theirs)).toEqual([]);
    const [sac] = granted(s, forest);
    expect(sac.kind).toBe('mana');
    expect(granted(s, island)).toHaveLength(1);
    const done = activate(s, who, forest, sac);
    expect(live(done, forest)).toBeUndefined();
    expect(done[who + 'Graveyard'].some(c => c.instanceId === forest.instanceId)).toBe(true);
    expect(done[who + 'ManaPool'].B).toBe(1);
    const next = passTurn(s);
    expect(granted(next, island)).toEqual([]);
  });

  it.each(ENGINE)("%s: Retraction Helix's creature taps to bounce a nonland permanent", who => {
    const [foe] = foesOf(who);
    const elf = card('Llanowar Elves', who), ring = card('Sol Ring', foe);
    const s = cast(board(who, { [who + 'Battlefield']: [elf], [foe + 'Battlefield']: [ring], [who + 'ManaPool']: pool({ U: 1 }) }), who, card('Retraction Helix', who), { targetCardId: elf.instanceId });
    const [bounce] = granted(s, elf);
    expect(bounce.effects[0].kind).toBe('bounce');
    const done = activate(s, who, elf, bounce, { targetCardId: ring.instanceId });
    expect(live(done, ring)).toBeUndefined();
    expect(done[foe + 'Hand'].some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(live(done, elf).tapped).toBe(true);
  });

  it.each(ENGINE)("%s: Song of Freyalise's creatures tap for any color until its controller's next turn", who => {
    const [foe] = foesOf(who);
    const saga = card('Song of Freyalise', who), bear = card('Grizzly Bears', who), theirs = card('Grizzly Bears', foe);
    const base = board(who, { [who + 'Battlefield']: [saga, bear], [foe + 'Battlefield']: [theirs] });
    const s = drain(applyMutations(base, [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
    expect(colorsOf(s, bear)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colorsOf(s, theirs)).toEqual([]);
    expect(getManaProduction({ ...live(s, bear), summoningSickness: true }, { staticsMap: computeStatics(s) }).usableWhileSick).toBe(false);
    // Through every opponent's turn, gone as its controller's next turn begins.
    let n = s;
    for (let i = 0; i < 3; i++) { n = passTurn(n); expect(n.activePlayer).not.toBe(who); expect(colorsOf(n, bear)).toEqual(['B', 'G', 'R', 'U', 'W']); }
    n = passTurn(n);
    expect(n.activePlayer).toBe(who);
    expect(colorsOf(n, bear)).toEqual([]);
  });

  it.each(ENGINE)("%s: The Grand Evolution's chapter III lets its controller's creatures fight for {1}, and the Saga returns as Vorinclex", who => {
    const [foe] = foesOf(who);
    const saga = { ...transformFace(card('Vorinclex // The Grand Evolution', who), 1), counters: { lore: 2 } };
    const giant = card('Hill Giant', who), bear = card('Grizzly Bears', foe);
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [saga, giant], [foe + 'Battlefield']: [bear] }),
      [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
    expect(s[who + 'Battlefield'].some(c => c.name === 'Vorinclex // The Grand Evolution' && /Creature/.test(c.typeLine))).toBe(true);
    const [fight] = granted(s, giant);
    expect(fight.effects[0].kind).toBe('fight');
    const done = activate({ ...s, [who + 'ManaPool']: pool({ C: 1 }) }, who, giant, fight, { targetCardId: bear.instanceId });
    expect(live(done, bear)).toBeUndefined();
    expect(live(done, giant)).toBeTruthy();
    expect(granted(passTurn(s), giant)).toEqual([]);
  });

  it.each(ENGINE)('%s: Skittering Invasion and Spawning Bed make Eldrazi that sacrifice for {C}', who => {
    const s = cast(board(who, { [who + 'ManaPool']: pool({ C: 7 }) }), who, card('Skittering Invasion', who));
    const spawn = s[who + 'Battlefield'].filter(c => c.isToken && /Eldrazi Spawn/.test(c.typeLine));
    expect(spawn).toHaveLength(5);
    expect(spawn.every(c => /Sacrifice this token: Add \{C\}/.test(c.rulesText))).toBe(true);
    const bed = card('Spawning Bed', who);
    const field = board(who, { [who + 'Battlefield']: [bed], [who + 'ManaPool']: pool({ C: 6 }) });
    const make = compileAbilities(bed).find(a => a.kind === 'activated');
    const done = activate(field, who, bed, make);
    const scions = done[who + 'Battlefield'].filter(c => c.isToken && /Eldrazi Scion/.test(c.typeLine));
    expect(scions).toHaveLength(3);
    expect(scions.every(c => /Sacrifice this token: Add \{C\}/.test(c.rulesText))).toBe(true);
  });
});
