import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-manlands-344.json';
import { fourSeatState, SEATS, human, spellItem, abilityItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { effectiveTypeLine } from '../replacements';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ml_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const activated = c => compileAbilities(c).find(a => a.kind === 'activated');
const activate = (s, who, c, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: activated(c).id, ...extra }));
const stats = (s, c) => effectiveStats(s, c);
const lands = (who, ...names) => names.map(n => card(n, who));
const attack = (s, who, c) => drain(emitEvent({ ...s, currentPhase: 'declareAttackers' }, { type: 'attack', controller: who, subject: c, payload: { defender: SEATS.find(x => x !== who), firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);

describe('the reads (EDHREC cluster 344)', () => {
  it('reads each animation', () => {
    expect(activated(card('Raging Ravine', 'ai')).effects[0]).toMatchObject({ kind: 'animateSelf', power: 3, toughness: 3, triggeredAbilities: [{ kind: 'attackCounter' }] });
    expect(activated(card('Den of the Bugbear', 'ai')).effects[0]).toMatchObject({ kind: 'animateSelf', triggeredAbilities: [{ kind: 'attackToken', token: { power: 1, toughness: 1, colors: ['R'], subtype: 'Goblin' } }] });
    expect(activated(card('Lair of the Hydra', 'ai')).effects[0]).toMatchObject({ kind: 'animateSelf', power: 'X', xFrom: { kind: 'activationX' } });
    expect(activated(card('Cactus Preserve', 'ai')).effects[0]).toMatchObject({ kind: 'animateSelf', power: 'X', xFrom: { kind: 'commanderMv' }, keywords: ['reach'] });
    expect(activated(card('Allosaurus Shepherd', 'ai')).effects[0]).toMatchObject({ kind: 'massCharacteristics', power: 5, subtype: 'Elf', addCreatureSubtypes: ['Dinosaur'] });
    expect(activated(card("Katara, Water Tribe's Hope", 'ai')).effects[0]).toMatchObject({ kind: 'massCharacteristics', power: 'X', xMin: 1 });
  });
});

describe('manlands (EDHREC cluster 344)', () => {
  it.each(ENGINE)("%s: Raging Ravine becomes a 3/3 that grows as it attacks; Den of the Bugbear's attack brings a Goblin", who => {
    const ravine = card('Raging Ravine', who);
    let s = activate(board(who, { [who + 'Battlefield']: [ravine, ...lands(who, 'Mountain', 'Forest', 'Mountain', 'Forest')] }), who, ravine);
    expect(stats(s, on(s, who, ravine))).toMatchObject({ power: 3, toughness: 3 });
    s = attack(s, who, on(s, who, ravine));
    expect(on(s, who, ravine).counters['+1/+1']).toBe(1);
    const den = card('Den of the Bugbear', who);
    let t = activate(board(who, { [who + 'Battlefield']: [den, ...lands(who, 'Mountain', 'Mountain', 'Mountain', 'Mountain')] }), who, den);
    expect(stats(t, on(t, who, den))).toMatchObject({ power: 3, toughness: 2 });
    t = attack(t, who, on(t, who, den));
    expect(t[who + 'Battlefield'].filter(c => c.isToken && /Goblin/.test(c.name) && c.tapped && c.attacking)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Lair of the Hydra becomes an X/X; Cactus Preserve is as big as its commander', who => {
    const lair = card('Lair of the Hydra', who);
    const s = activate(board(who, { [who + 'Battlefield']: [lair, ...lands(who, 'Forest', 'Forest', 'Forest', 'Forest')] }), who, lair, { xValue: 3 });
    expect(stats(s, on(s, who, lair))).toMatchObject({ power: 3, toughness: 3 });
    const cactus = card('Cactus Preserve', who), commander = card('Hill Giant', who, { isCommander: true, cmc: 6 });
    const t = activate(board(who, { [who + 'Battlefield']: [cactus, ...lands(who, 'Plains', 'Plains', 'Plains')], [who + 'CommandZone']: { commander, inZone: true } }), who, cactus);
    expect(stats(t, on(t, who, cactus))).toMatchObject({ power: 6, toughness: 6 });
    expect(hasKeywordWithStatics(on(t, who, cactus), 'reach', computeStatics(t))).toBe(true);
  });

  it.each(ENGINE)("%s: Llanowar Loamspeaker makes a land a 3/3 Elemental with haste", who => {
    const speaker = card('Llanowar Loamspeaker', who), forest = card('Forest', who);
    const s = activate(board(who, { [who + 'Battlefield']: [speaker, forest] }), who, speaker, { targetCardId: forest.instanceId });
    const f = on(s, who, forest);
    expect(stats(s, f)).toMatchObject({ power: 3, toughness: 3 });
    expect(/\bland\b/i.test(effectiveTypeLine(f, computeStatics(s))) && hasKeywordWithStatics(f, 'haste', computeStatics(s))).toBe(true);
  });
});

describe('base power and toughness (EDHREC cluster 344)', () => {
  it.each(ENGINE)("%s: Allosaurus Shepherd's Elves become 5/5 Dinosaurs; Jolrael counts its controller's hand", who => {
    const shepherd = card('Allosaurus Shepherd', who), elves = card('Llanowar Elves', who), bears = card('Grizzly Bears', who);
    const s = activate(board(who, { [who + 'Battlefield']: [shepherd, elves, bears, ...lands(who, 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest')] }), who, shepherd);
    expect(stats(s, on(s, who, elves))).toMatchObject({ power: 5, toughness: 5 });
    expect(/\bDinosaur\b/.test(effectiveTypeLine(on(s, who, elves), computeStatics(s)))).toBe(true);
    expect(stats(s, on(s, who, bears))).toMatchObject({ power: 2, toughness: 2 });
    const jolrael = card('Jolrael, Mwonvuli Recluse', who), b2 = card('Grizzly Bears', who);
    const t = activate(board(who, { [who + 'Battlefield']: [jolrael, b2, ...lands(who, 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest')],
      [who + 'Hand']: [card('Island', who), card('Island', who), card('Island', who)] }), who, jolrael);
    expect(stats(t, on(t, who, b2))).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)("%s: Biomass Mutation makes its caster's creatures X/X", who => {
    const bears = card('Grizzly Bears', who), foe = SEATS.find(x => x !== who), theirs = card('Grizzly Bears', foe);
    const s = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [theirs] }), spellItem(card('Biomass Mutation', who, { xValue: 4 }), who)).state);
    expect(stats(s, on(s, who, bears))).toMatchObject({ power: 4, toughness: 4 });
    expect(stats(s, on(s, foe, theirs))).toMatchObject({ power: 2, toughness: 2 });
  });
});

describe('the human decides (EDHREC cluster 344)', () => {
  it("activates Lair of the Hydra for X = 4, and nothing for X = 0", () => {
    const lair = card('Lair of the Hydra', 'player');
    const s = human(board('player', { playerBattlefield: [lair] }), 'player');
    const item = abilityItem(lair, activated(lair), 'player', { xValue: 4 });
    const done = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(stats(done, on(done, 'player', lair))).toMatchObject({ power: 4, toughness: 4 });
    const zero = abilityItem(lair, activated(lair), 'player', { xValue: 0 });
    const none = resolveScriptedItem({ ...s, stack: [zero] }, zero).state;
    expect(/\bcreature\b/i.test(effectiveTypeLine(on(none, 'player', lair), computeStatics(none)))).toBe(false);
  });
});
