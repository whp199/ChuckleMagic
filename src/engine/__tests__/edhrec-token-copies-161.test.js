// EDHREC cluster 161 — token copies: a copy of the source itself ("this
// creature", "this Equipment": Giant Adephage, Homunculus Horde, Bloodforged
// Battle-Axe), of a target token (Caretaker's Talent) or noncreature
// permanent (Astral Dragon), of the creature that died (Ratadrabik) or the
// card a graveyard exile took (The Scarab God's 4/4 black Zombie overlay),
// Wedding Ring's gift to a target opponent, the tokens that entered this turn
// (Ocelot Pride behind the city's blessing, Renewed Solidarity's chosen
// type), "whenever you draw your second card each turn", and The Scarab God's
// upkeep and delayed return. Every oracle string is real Scryfall text
// (fixtures/edhrec-token-copies-161.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-token-copies-161.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec, graveyardExileRiderShape } from '../abilities';
import { applyMutations } from '../mutations';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { departureTriggersFor } from '../delayedDepartures';
import { resolveScriptedItem } from '../resolution';
import { turnOrdinal } from '../phases';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const act = c => compileAbilities(c).find(a => a.kind === 'activated');
const run = (state, ability, source, side, extra = {}) =>
  applyMutations(state, toMutations(ability, { state, controller: side, sourceCard: source, ...extra }), side, ctx);
const tokens = (s, side) => (s[`${side}Battlefield`] || []).filter(c => c.isToken);
const token = (name, side, extra = {}) => ({ ...card('Grizzly Bears', side), name, typeLine: `Token Creature — ${name.split(' ')[0]}`, isToken: true, ...extra });

describe('a copy of the source itself', () => {
  it('Giant Adephage and Bloodforged Battle-Axe copy themselves', () => {
    const adephage = card('Giant Adephage', 'player');
    const s = fourSeatState({ playerBattlefield: [adephage] });
    const done = run(s, trig(adephage, /combat damage/), adephage, 'player', { damaged: 'ai' });
    expect(tokens(done, 'player').map(c => [c.name, c.typeLine])).toEqual([['Giant Adephage', 'Token Creature — Insect']]);
    const axe = card('Bloodforged Battle-Axe', 'player'), bear = card('Grizzly Bears', 'player');
    const armed = fourSeatState({ playerBattlefield: [bear, { ...axe, attachedTo: bear.instanceId }] });
    const copy = tokens(run(armed, trig(axe, /combat damage/), axe, 'player', { damaged: 'ai' }), 'player');
    expect(copy.map(c => c.name)).toEqual(['Bloodforged Battle-Axe']);
    expect(copy[0].attachedTo).toBeFalsy();
  });
  it('Homunculus Horde fires on its controller\'s second draw of the turn only', () => {
    const horde = card('Homunculus Horde', 'player');
    const s = fourSeatState({ playerBattlefield: [horde] });
    const on = drawIndex => matchTriggeredAbilities(horde, 'draw', { controller: 'player', subjectController: 'player', state: s, drawIndex }).length;
    expect(on(2)).toBe(1);
    expect(on(1)).toBe(0);
    expect(on(3)).toBe(0);
    expect(matchTriggeredAbilities(horde, 'draw', { controller: 'player', subjectController: 'ai', state: s, drawIndex: 2 })).toHaveLength(0);
    expect(tokens(run(s, trig(horde), horde, 'player'), 'player').map(c => c.name)).toEqual(['Homunculus Horde']);
    const mystic = card('Mischievous Mystic', 'player');
    expect(matchTriggeredAbilities(mystic, 'draw', { controller: 'player', subjectController: 'player', state: s, drawIndex: 2 })).toHaveLength(1);
  });
});

describe('a copy of a target', () => {
  it('Caretaker\'s Talent copies a token you control and never a nontoken', () => {
    const talent = card('Caretaker\'s Talent', 'player');
    const ability = trig(talent, /level 2/);
    const spec = triggerTargetSpec(ability, talent);
    const soldier = token('Soldier Token', 'player'), bear = card('Grizzly Bears', 'player'), theirs = token('Goblin Token', 'ai');
    expect(spec.legal(soldier)).toBe(true);
    expect(spec.legal(bear)).toBe(false);
    expect(spec.ownSideOnly).toBe(true);
    expect(spec.legal(theirs)).toBe(true); // the side is the spec's ownSideOnly, asked by the picker
    // (A library to draw from: the Talent's own first level draws when the copy enters.)
    const s = fourSeatState({ playerBattlefield: [talent, soldier, bear], playerLibrary: [card('Island', 'player'), card('Island', 'player')] });
    const done = run(s, ability, talent, 'player', { targetId: soldier.instanceId });
    expect(tokens(done, 'player').map(c => c.name)).toEqual(['Soldier Token', 'Soldier Token']);
  });
  it('Astral Dragon: two 3/3 flying Dragon creature copies of a noncreature permanent', () => {
    const dragon = card('Astral Dragon', 'player'), ring = card('Sol Ring', 'ai');
    const ability = trig(dragon, /enters/);
    const spec = triggerTargetSpec(ability, dragon);
    expect(spec.legal(ring)).toBe(true);
    expect(spec.legal(card('Grizzly Bears', 'ai'))).toBe(false);
    const s = fourSeatState({ playerBattlefield: [dragon], aiBattlefield: [ring] });
    const made = tokens(run(s, ability, dragon, 'player', { targetId: ring.instanceId }), 'player');
    expect(made).toHaveLength(2);
    expect(made[0]).toMatchObject({ name: 'Sol Ring', power: 3, toughness: 3 });
    expect(made[0].typeLine).toMatch(/Artifact Creature — Dragon/);
    expect(made[0].rulesText).toMatch(/Flying/);
  });
});

describe('a copy of what died or was exiled', () => {
  it('Ratadrabik: the legendary creature that died, nonlegendary, a 2/2 black Zombie in addition', () => {
    const rat = card('Ratadrabik of Urborg', 'player'), isamaru = card('Isamaru, Hound of Konda', 'player');
    const s = fourSeatState({ playerBattlefield: [rat] });
    const made = tokens(run(s, trig(rat, /dies/), rat, 'player', { subject: isamaru }), 'player');
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ name: 'Isamaru, Hound of Konda', power: 2, toughness: 2 });
    expect(made[0].typeLine).not.toMatch(/Legendary/);
    expect(made[0].typeLine).toMatch(/Dog.*Zombie|Zombie.*Dog/);
    expect(made[0].colors).toEqual(expect.arrayContaining(['W', 'B']));
  });
  it('The Scarab God: the exiled creature card, as a 4/4 black Zombie only, through the graveyard-exile rung', () => {
    const god = card('The Scarab God', 'player'), elves = card('Llanowar Elves', 'ai');
    const ability = act(god);
    expect(graveyardExileRiderShape(ability)).toBeTruthy();
    const item = { instanceId: 'stack_god', controller: 'player', targetCardId: elves.instanceId,
      card: { instanceId: 'ab_god', name: 'The Scarab God Ability', isAbility: true, ability, originalCard: god, typeLine: 'Ability' } };
    const s = fourSeatState({ playerBattlefield: [god], aiGraveyard: [elves], stack: [item] });
    const r = resolveScriptedItem(s, item, ctx);
    expect(r.handled).toBe(true);
    const done = r.state;
    expect(done.aiGraveyard).toHaveLength(0);
    expect(done.aiExile.map(c => c.name)).toEqual(['Llanowar Elves']);
    const made = tokens(done, 'player');
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ name: 'Llanowar Elves', power: 4, toughness: 4, colors: ['B'], color: 'black' });
    expect(made[0].typeLine).toBe('Token Creature — Zombie');
    // A card no longer in the graveyard fizzles the ability: no copy.
    const gone = fourSeatState({ playerBattlefield: [god], stack: [item] });
    expect(tokens(resolveScriptedItem(gone, item, ctx).state, 'player')).toHaveLength(0);
  });
  it('The Scarab God\'s upkeep: each opponent loses X and its controller scries X, X its Zombies', () => {
    const god = card('The Scarab God', 'player');
    const s = fourSeatState({ playerBattlefield: [god, card('Gravecrawler', 'player'), card('Gravecrawler', 'player')],
      playerLibrary: [card('Island', 'player'), card('Island', 'player'), card('Island', 'player')] });
    const muts = toMutations(trig(god, /upkeep/), { state: s, controller: 'player', sourceCard: god });
    expect(muts.filter(m => m.type === 'CHANGE_LIFE').map(m => [m.target, m.amount]).sort()).toEqual([['ai', -2], ['ai2', -2], ['ai3', -2]]);
    expect(muts.find(m => m.type === 'LOOK_TOP')).toMatchObject({ mode: 'scry', amount: 2 });
  });
  it('The Scarab God dies: back to its owner\'s hand at the beginning of the next end step', () => {
    const god = card('The Scarab God', 'player');
    const s = fourSeatState({ playerGraveyard: [{ ...god, graveyardObjectId: 'g1' }], activePlayer: 'player' });
    const scheduled = run(s, trig(god, /dies/), god, 'player');
    expect(scheduled.delayedDepartures).toEqual([expect.objectContaining({ action: 'handFromGraveyard', cardId: god.instanceId })]);
    const { state, items } = departureTriggersFor(scheduled, { type: 'endStep', controller: 'player' }, p => `${p}_1`);
    expect(items).toHaveLength(1);
    const resolved = resolveScriptedItem({ ...state, stack: items }, items[0], ctx);
    expect(resolved.handled).toBe(true);
    expect(resolved.state.playerHand.map(c => c.name)).toEqual(['The Scarab God']);
    expect(resolved.state.playerGraveyard).toHaveLength(0);
  });
});

describe('Wedding Ring', () => {
  it('a cast Ring gives the target opponent a copy; one that was put onto the battlefield gives nothing', () => {
    const ring = card('Wedding Ring', 'player', { wasCast: true });
    const s = fourSeatState({ playerBattlefield: [ring] });
    const ability = trig(ring, /enters/);
    const done = run(s, ability, ring, 'player', { targetId: 'ai2' });
    expect(tokens(done, 'ai2').map(c => c.name)).toEqual(['Wedding Ring']);
    // CR 603.4 — "if you cast it": put onto the battlefield it does not even trigger.
    const enters = c => matchTriggeredAbilities(c, 'etb', { state: fourSeatState({ playerBattlefield: [c] }), controller: 'player', subjectController: 'player', subject: c });
    expect([enters(ring).length, enters({ ...ring, wasCast: false }).length]).toEqual([1, 0]);
  });
});

describe('the tokens that entered this turn', () => {
  it('Ocelot Pride copies them with the city\'s blessing, the new Cat too, and makes only the Cat without it', () => {
    const pride = card('Ocelot Pride', 'player');
    const base = fourSeatState({ lifeGainedThisTurn: { player: 1, ai: 0, ai2: 0, ai3: 0 } });
    const now = turnOrdinal(base);
    const soldier = token('Soldier Token', 'player', { enteredTurn: now }), old = token('Goblin Token', 'player', { enteredTurn: now - 4 });
    const s = { ...base, playerBattlefield: [pride, soldier, old] };
    const plain = tokens(run(s, trig(pride, /end step/), pride, 'player'), 'player').map(c => c.name).sort();
    expect(plain).toEqual(['Cat Token', 'Goblin Token', 'Soldier Token']);
    const blessed = tokens(run({ ...s, cityBlessing: { player: true } }, trig(pride, /end step/), pride, 'player'), 'player').map(c => c.name).sort();
    // The Cat has entered this turn as well (CR 608.2c).
    expect(blessed).toEqual(['Cat Token', 'Cat Token', 'Goblin Token', 'Soldier Token', 'Soldier Token']);
  });
  it('Renewed Solidarity copies only its chosen type\'s tokens that entered this turn', () => {
    const base = fourSeatState();
    const now = turnOrdinal(base);
    const solidarity = card('Renewed Solidarity', 'player', { chosenType: 'Elf' });
    const elf = token('Elf Warrior Token', 'player', { typeLine: 'Token Creature — Elf Warrior', enteredTurn: now });
    const goblin = token('Goblin Token', 'player', { enteredTurn: now });
    const oldElf = token('Elf Druid Token', 'player', { typeLine: 'Token Creature — Elf Druid', enteredTurn: now - 4 });
    const s = { ...base, playerBattlefield: [solidarity, elf, goblin, oldElf] };
    const made = tokens(run(s, trig(solidarity, /end step/), solidarity, 'player'), 'player').map(c => c.name).sort();
    expect(made).toEqual(['Elf Druid Token', 'Elf Warrior Token', 'Elf Warrior Token', 'Goblin Token']);
  });
});
