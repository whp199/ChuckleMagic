// EDHREC cluster 140 — what a sacrifice took: the cost's last-known record
// (the spell's additional cost and an activated ability's, one shape) read by
// Fling, Kazuul's Fury, Life's Legacy, Momentous Fall, Nasty End, Sacrifice,
// Neoform, Birthing Pod, Oswald Fiddlebender, Jarad, Dina, Syr Ginger,
// Conclave Mentor and Chatterfang; and the resolution-time sacrifice gate
// (Disciple of Bolas, Disciple of Freyalise, Ruthless Technomancer). Every
// oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sacrificed-140.json';
import { fourSeatState, human, triggerItem, spellItem, abilityItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, toMutations, compiledSpellTargetSpec, soleSearchSpec, validateAdditionalCastPayment } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { pushPaidSpellToStack } from '../castPayment';
import { payNonManaCosts, autoCostChoices } from '../abilityCosts';
import { resumerFor } from '../resumers';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { generateDummyActions } from '../../services/dummyAi';
import { applyAiAction } from '../aiExecutor';
import { completeLibraryEntry } from '../libraryEntry';
import { sacrificeGatePick } from '../sacrificeGate';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side = 'player', extra = {}) => Array.from({ length: n }, () => card(name, side, extra));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const life = (s, seat) => s[`${seat}Life`];
const activatedOf = c => compileAbilities(c).find(a => a.kind === 'activated');
const triggeredOf = c => compileAbilities(c).find(a => a.kind === 'triggered');

// A spell cast the way both seats cast it: the additional cost validated,
// then paid while the spell goes on the stack (the record is taken there).
const castWithSacrifice = (s, spell, victim, side = 'player', extra = {}) => {
  const cost = validateAdditionalCastPayment(spell, s, side, { sacrificeIds: [victim.instanceId] });
  expect(cost.ok).toBe(true);
  const pushed = pushPaidSpellToStack(s, spellItem(spell, side, extra), { costMutations: [{ type: 'SACRIFICE_ALL', filter: { side, cardIds: cost.sacrificeIds } }] });
  return { state: pushed.state, item: pushed.state.stack.find(i => i.card.instanceId === spell.instanceId) };
};
const resolve = (s, item) => resolveScriptedItem(s, item, ctx);

describe('140: one record of what the cost took', () => {
  it('a spell\'s additional sacrifice records the creature as it last existed', () => {
    const giant = card('Hill Giant');
    const s = board({ playerBattlefield: [giant, card('Glorious Anthem')], playerHand: [] });
    const { item } = castWithSacrifice(s, card('Fling'), giant);
    expect(item.costPaid.sacrificed).toEqual([expect.objectContaining({ instanceId: giant.instanceId, name: 'Hill Giant', power: 4, toughness: 4,
      manaValue: 4, cmc: 4, legendary: false, isToken: false, controller: 'player', owner: 'player' })]);
  });
  it('an activated sacrifice records the same shape (Greater Good\'s power, Birthing Pod\'s mana value)', () => {
    const pod = card('Birthing Pod'), elf = card('Llanowar Elves');
    const s = board({ playerBattlefield: [pod, elf] });
    const paid = payNonManaCosts(s, activatedOf(pod), pod, 'player', autoCostChoices(s, activatedOf(pod), pod, 'player'));
    expect(paid.paid.sacrificed).toEqual([expect.objectContaining({ name: 'Llanowar Elves', manaValue: 1, cmc: 1, power: 1, toughness: 1, legendary: false })]);
  });
});

describe('140: the spells', () => {
  it('Fling aims at a target as it is cast and deals the sacrificed creature\'s power (anthem included)', () => {
    const fling = card('Fling'), giant = card('Hill Giant');
    expect(compiledSpellTargetSpec(fling)).toMatchObject({ zone: 'damageTargets', spellDamageTarget: true });
    const s = board({ playerBattlefield: [giant, card('Glorious Anthem')] });
    const { state, item } = castWithSacrifice(s, fling, giant, 'player', { targetCardId: 'ai' });
    const done = resolve(state, { ...item, targetCardId: 'ai' });
    expect(done.handled).toBe(true);
    expect(life(done.state, 'ai')).toBe(life(s, 'ai') - 4);
    expect(done.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Fling', 'Hill Giant']);
  });
  it('Kazuul\'s Fury, the modal front face, the same way; with no record the damage is not guessed', () => {
    const fury = card("Kazuul's Fury // Kazuul's Cliffs"), bear = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bear] });
    const { state, item } = castWithSacrifice(s, fury, bear, 'player', { targetCardId: 'ai2' });
    expect(life(resolve(state, { ...item, targetCardId: 'ai2' }).state, 'ai2')).toBe(life(s, 'ai2') - 2);
    const bare = spellItem(card('Fling'), 'player', { targetCardId: 'ai' });
    expect(resolve({ ...s, stack: [bare] }, bare).handled).toBe(false);
  });
  it('reads the sacrificed creature\'s power as damage to any target only: a narrower target stays unread', () => {
    const brion = { ...card('Hill Giant'), name: 'Brion Stoutarm', typeLine: 'Legendary Creature — Giant Warrior',
      rulesText: "Lifelink\n{R}, {T}, Sacrifice a creature other than Brion Stoutarm: Brion Stoutarm deals damage equal to the sacrificed creature's power to target player or planeswalker." };
    expect(compileAbilities(brion).find(a => a.kind === 'activated').effects.map(e => e.kind)).toContain('unparsed');
  });
  it('Life\'s Legacy draws the power; Momentous Fall draws the power and gains the toughness', () => {
    const giant = card('Hill Giant');
    const s = board({ playerBattlefield: [giant], playerLibrary: many('Forest', 6), playerHand: [] });
    const legacy = castWithSacrifice(s, card("Life's Legacy"), giant);
    expect(resolve(legacy.state, legacy.item).state.playerHand).toHaveLength(3);
    const bear = card('Grizzly Bears');
    const t = board({ playerBattlefield: [bear, card('Glorious Anthem')], playerLibrary: many('Forest', 6), playerHand: [] });
    const fall = castWithSacrifice(t, card('Momentous Fall'), bear);
    const done = resolve(fall.state, fall.item).state;
    expect(done.playerHand).toHaveLength(3);
    expect(life(done, 'player')).toBe(life(t, 'player') + 3);
  });
  it('Nasty End draws three for a legendary creature, two otherwise', () => {
    const legend = card('Isamaru, Hound of Konda'), bear = card('Grizzly Bears');
    const s = board({ playerBattlefield: [legend, bear], playerLibrary: many('Forest', 6), playerHand: [] });
    const a = castWithSacrifice(s, card('Nasty End'), legend);
    expect(resolve(a.state, a.item).state.playerHand).toHaveLength(3);
    const b = castWithSacrifice(s, card('Nasty End'), bear);
    expect(resolve(b.state, b.item).state.playerHand).toHaveLength(2);
  });
  it('Sacrifice adds {B} equal to the sacrificed creature\'s mana value', () => {
    const giant = card('Hill Giant');
    const s = board({ playerBattlefield: [giant] });
    const { state, item } = castWithSacrifice(s, card('Sacrifice'), giant);
    expect(resolve(state, item).state.playerManaPool.B).toBe(4);
  });
  it('Neoform fetches a creature of exactly one more mana value, with a +1/+1 counter', () => {
    const bear = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bear], playerLibrary: [card('Hill Giant'), card('Solemn Simulacrum'), card('Llanowar Elves'), card('Craterhoof Behemoth')] });
    expect(soleSearchSpec(compiledSpellEffects(card('Neoform')))).toMatchObject({ filter: { mvExact: 'X', mvFromSacrifice: 1 }, entryCounters: { '+1/+1': 1 } });
    // Llanowar Elves is mana value 1: only a mana value 2 creature qualifies.
    const ai = board({ activePlayer: 'ai', aiBattlefield: [card('Llanowar Elves', 'ai')], aiLibrary: [card('Craterhoof Behemoth', 'ai'), card('Grizzly Bears', 'ai'), card('Hill Giant', 'ai')] });
    const cast = castWithSacrifice(ai, card('Neoform', 'ai'), ai.aiBattlefield[0], 'ai');
    const done = resolve(cast.state, cast.item).state;
    expect(done.aiBattlefield.map(c => [c.name, c.counters?.['+1/+1'] || 0])).toEqual([['Grizzly Bears', 1]]);
    expect(done.aiLibrary.map(c => c.name).sort()).toEqual(['Craterhoof Behemoth', 'Hill Giant']);
    // The human's request carries the exact value and the counter.
    const humanCast = castWithSacrifice(human(s, 'player'), card('Neoform'), bear);
    const asked = resolve(humanCast.state, humanCast.item);
    expect(asked.requests[0]).toMatchObject({ cardFilter: { mvExact: 3 }, slotConfig: [{ id: 'battlefield', entryCounters: { '+1/+1': 1 } }] });
  });
});

describe('140: the human\'s search completion', () => {
  it('the table\'s entry path keeps Neoform\'s +1/+1 counter', () => {
    const bears = card('Grizzly Bears');
    const s = human(board({ playerLibrary: [bears, card('Hill Giant')] }), 'player');
    const done = completeLibraryEntry(s, { assignments: { battlefield: [bears] }, newLibrary: s.playerLibrary.filter(c => c !== bears), controller: 'player',
      request: { sourceCardName: 'Neoform', afterSearchEffects: [], slotConfig: [{ id: 'battlefield', count: 1, tapped: false, entryCounters: { '+1/+1': 1 } }] } }, ctx);
    expect(done.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1']).toBe(1);
  });
});

describe('140: the activated abilities', () => {
  it('Birthing Pod fetches mana value plus one; Oswald the same for an artifact', () => {
    const pod = card('Birthing Pod'), elf = card('Llanowar Elves');
    const s = human(board({ playerBattlefield: [pod, elf], playerLibrary: [card('Hill Giant'), card('Grizzly Bears'), card('Kogla, the Titan Ape')] }), 'player');
    const ability = activatedOf(pod);
    const paid = payNonManaCosts(s, ability, pod, 'player', autoCostChoices(s, ability, pod, 'player'));
    const paidState = applyMutations(paid.state, paid.mutations, 'player', ctx);
    const item = abilityItem(pod, ability, 'player', { costPaid: paid.paid });
    const done = resolve({ ...paidState, stack: [item] }, item);
    const asked = done.requests?.[0];
    expect(asked?.cardFilter).toMatchObject({ mvExact: 2 });
    const oswald = card('Oswald Fiddlebender'), ring = card('Sol Ring');
    const t = board({ activePlayer: 'ai', aiBattlefield: [{ ...oswald, owner: 'ai', instanceId: 'ai_oswald' }, { ...ring, owner: 'ai', instanceId: 'ai_ring' }],
      aiLibrary: [card('Mind Stone', 'ai'), card('Solemn Simulacrum', 'ai')] });
    const osw = t.aiBattlefield[0], oa = activatedOf(osw);
    const opaid = payNonManaCosts(t, oa, osw, 'ai', autoCostChoices(t, oa, osw, 'ai'));
    const ostate = applyMutations(opaid.state, opaid.mutations, 'ai', ctx);
    const oitem = abilityItem(osw, oa, 'ai', { costPaid: opaid.paid });
    const odone = resolve({ ...ostate, stack: [oitem] }, oitem).state;
    // Sol Ring is mana value 1: Mind Stone (2) comes out, not Solemn (4).
    expect(odone.aiBattlefield.map(c => c.name)).toContain('Mind Stone');
    expect(odone.aiLibrary.map(c => c.name)).toEqual(['Solemn Simulacrum']);
  });
  it('Jarad drains each opponent the sacrificed creature\'s power; Dina gets +X/+0', () => {
    const jarad = card('Jarad, Golgari Lich Lord'), giant = card('Hill Giant');
    const s = board({ playerBattlefield: [jarad, giant] });
    const ability = activatedOf(jarad);
    const paid = payNonManaCosts(s, ability, jarad, 'player', autoCostChoices(s, ability, jarad, 'player'));
    const muts = toMutations(ability, { controller: 'player', sourceCard: jarad, state: paid.state, costPaid: paid.paid });
    const after = applyMutations(paid.state, muts, 'player', ctx);
    for (const seat of ['ai', 'ai2', 'ai3']) expect(life(after, seat)).toBe(life(s, seat) - 3);
    const dina = card('Dina, Soul Steeper'), bear = card('Grizzly Bears');
    const d = board({ playerBattlefield: [dina, bear] });
    const da = activatedOf(dina);
    const dpaid = payNonManaCosts(d, da, dina, 'player', autoCostChoices(d, da, dina, 'player'));
    const dmuts = toMutations(da, { controller: 'player', sourceCard: dina, state: dpaid.state, costPaid: dpaid.paid });
    expect(dmuts).toEqual([expect.objectContaining({ type: 'GRANT_TEMP', tempPower: 2 })]);
  });
  it('Syr Ginger gains its own power as it paid; Conclave Mentor its power as it died', () => {
    const ginger = card('Syr Ginger, the Meal Ender', 'player', { counters: { '+1/+1': 2 } });
    const a = activatedOf(ginger);
    expect(a.effects[0].xFrom).toEqual({ kind: 'costPaid.sacrificedPower' });
    const s = board({ playerBattlefield: [ginger] });
    const paid = payNonManaCosts(s, a, ginger, 'player', autoCostChoices(s, a, ginger, 'player'));
    const after = applyMutations(paid.state, toMutations(a, { controller: 'player', sourceCard: ginger, state: paid.state, costPaid: paid.paid }), 'player', ctx);
    expect(life(after, 'player')).toBe(life(s, 'player') + Number(ginger.power) + 2);
    expect(triggeredOf(card('Conclave Mentor')).effects[0].xFrom).toEqual({ kind: 'subjectPower' });
  });
  it('Chatterfang gives +X/-X, X the Squirrels sacrificed', () => {
    const chatter = card('Chatterfang, Squirrel General');
    const a = activatedOf(chatter);
    const muts = toMutations(a, { controller: 'player', sourceCard: chatter, state: board({}), targetId: 'ai_x', costPaid: { sacrificed: [{ power: 1 }, { power: 1 }, { power: 1 }] } });
    expect(muts).toEqual([expect.objectContaining({ type: 'GRANT_TEMP', tempPower: 3, tempToughness: -3 })]);
  });
});

describe('140: the sacrifice gate', () => {
  const gateItem = (source, seat) => triggerItem(source, triggeredOf(source), seat, 'etb');
  it('Disciple of Bolas sacrifices the engine seat\'s smallest creature worth giving up and gains and draws its power', () => {
    const bolas = card('Disciple of Bolas', 'ai');
    const s = board({ activePlayer: 'ai', aiBattlefield: [bolas, card('Grizzly Bears', 'ai'), card('Craterhoof Behemoth', 'ai'), card('Hill Giant', 'ai')], aiLibrary: many('Forest', 5, 'ai'), aiHand: [] });
    const item = gateItem(bolas, 'ai');
    const done = resolve({ ...s, stack: [item] }, item).state;
    expect(done.aiBattlefield.map(c => c.name).sort()).toEqual(['Craterhoof Behemoth', 'Disciple of Bolas', 'Grizzly Bears']);
    expect(done.aiHand).toHaveLength(3);
    expect(life(done, 'ai')).toBe(life(s, 'ai') + 3);
  });
  it('with no other creature, nothing is sacrificed and nothing drawn', () => {
    const bolas = card('Disciple of Bolas', 'ai');
    const s = board({ activePlayer: 'ai', aiBattlefield: [bolas], aiLibrary: many('Forest', 5, 'ai'), aiHand: [] });
    const item = gateItem(bolas, 'ai');
    const done = resolve({ ...s, stack: [item] }, item).state;
    expect(done.aiHand).toHaveLength(0);
    expect(done.aiBattlefield.map(c => c.name)).toEqual(['Disciple of Bolas']);
  });
  it('the engine seat declines Disciple of Freyalise\'s "may" for a 1/1, takes it for a 4-power creature; Technomancer makes Treasures', () => {
    const freyalise = card('Disciple of Freyalise // Garden of Freyalise', 'ai');
    const small = board({ activePlayer: 'ai', aiBattlefield: [freyalise, card('Llanowar Elves', 'ai')], aiLibrary: many('Forest', 5, 'ai'), aiHand: [] });
    const i1 = gateItem(freyalise, 'ai');
    expect(resolve({ ...small, stack: [i1] }, i1).state.aiBattlefield).toHaveLength(2);
    const big = board({ activePlayer: 'ai', aiBattlefield: [freyalise, card('Hill Giant', 'ai')], aiLibrary: many('Forest', 5, 'ai'), aiHand: [] });
    const i2 = gateItem(freyalise, 'ai');
    const took = resolve({ ...big, stack: [i2] }, i2).state;
    expect(took.aiHand).toHaveLength(3);
    const techno = card('Ruthless Technomancer', 'ai');
    const t = board({ activePlayer: 'ai', aiBattlefield: [techno, card('Hill Giant', 'ai')] });
    const i3 = gateItem(techno, 'ai');
    expect(resolve({ ...t, stack: [i3] }, i3).state.aiBattlefield.filter(c => /treasure/i.test(c.name))).toHaveLength(3);
  });
  it('a payoff that does not read the creature (Sephiroth\'s draw) costs the engine seat only a token or a 1-power creature', () => {
    const sephiroth = { ...card('Hill Giant', 'ai'), name: 'Sephiroth, Fabled SOLDIER', typeLine: 'Legendary Creature — Human Avatar Soldier',
      rulesText: 'Whenever Sephiroth enters or attacks, you may sacrifice another creature. If you do, draw a card.' };
    const trig = compileAbilities(sephiroth).find(a => a.kind === 'triggered');
    expect(trig.effects[0]).toMatchObject({ kind: 'sacrificeGate', optional: true });
    const keeps = board({ activePlayer: 'ai', aiBattlefield: [sephiroth, card('Hill Giant', 'ai')], aiLibrary: many('Forest', 3, 'ai'), aiHand: [] });
    const i1 = triggerItem(sephiroth, trig, 'ai', 'etb');
    expect(resolve({ ...keeps, stack: [i1] }, i1).state.aiHand).toHaveLength(0);
    const token = card('Grizzly Bears', 'ai', { isToken: true });
    const feeds = board({ activePlayer: 'ai', aiBattlefield: [sephiroth, card('Hill Giant', 'ai'), token], aiLibrary: many('Forest', 3, 'ai'), aiHand: [] });
    const i2 = triggerItem(sephiroth, trig, 'ai', 'etb');
    const done = resolve({ ...feeds, stack: [i2] }, i2).state;
    expect(done.aiHand).toHaveLength(1);
    expect(done.aiBattlefield.map(c => c.name)).toContain('Hill Giant');
  });
  it('a human is asked; the answer is read as it last existed; declining a "may" does nothing; the question survives a save', () => {
    const freyalise = card('Disciple of Freyalise // Garden of Freyalise'), giant = card('Hill Giant');
    const s = human(board({ playerBattlefield: [freyalise, giant, card('Glorious Anthem')], playerLibrary: many('Forest', 6), playerHand: [] }), 'player');
    const item = gateItem(freyalise, 'player');
    const asked = resolve({ ...s, stack: [item] }, item).state;
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'sacrificeGate', min: 0, max: 1 });
    expect(req.cards.map(c => c.name)).toEqual(['Hill Giant']);
    expect(canRestorePendingRequests(asked)).toBe(true);
    const settle = answer => resumerFor('sacrificeGate')(req, ctx).settle({ ...asked, pendingResolutionChoice: null }, [{ seat: 'player', answer }]);
    const took = settle([giant.instanceId]);
    expect(took.playerHand).toHaveLength(4);
    expect(life(took, 'player')).toBe(life(s, 'player') + 4);
    const declined = settle([]);
    expect(declined.playerHand).toHaveLength(0);
    expect(declined.playerBattlefield.map(c => c.name)).toContain('Hill Giant');
  });
});

describe('140: the practice seat', () => {
  const seatTurn = over => board({ activePlayer: 'ai', priorityPlayer: 'ai', aiLibrary: many('Forest', 10, 'ai'), ...over });
  const actionFor = (s, source) => (generateDummyActions(s).actions || []).find(a => a.cardId === source.instanceId);
  it('holds Fling unless it finishes an opponent, then pays with the smallest creature that does', () => {
    const fling = card('Fling', 'ai');
    const field = () => [card('Mountain', 'ai'), card('Mountain', 'ai'), card('Llanowar Elves', 'ai'), card('Hill Giant', 'ai'), card('Craterhoof Behemoth', 'ai')];
    expect(actionFor(seatTurn({ aiHand: [fling], aiBattlefield: field() }), fling)).toBeFalsy();
    const s = seatTurn({ aiHand: [fling], aiBattlefield: field(), ai2Life: 3 });
    const cast = actionFor(s, fling);
    expect(cast?.targetCardId).toBe('ai2');
    expect(cast.sacrificeIds).toEqual([s.aiBattlefield.find(c => c.name === 'Hill Giant').instanceId]);
  });
  it('gives Momentous Fall the smallest creature worth giving up, and holds Life\'s Legacy with only a 1/1', () => {
    const fall = card('Momentous Fall', 'ai');
    const s = seatTurn({ aiHand: [fall], aiBattlefield: [...many('Forest', 4, 'ai'), card('Llanowar Elves', 'ai'), card('Craterhoof Behemoth', 'ai'), card('Hill Giant', 'ai')] });
    expect(actionFor(s, fall)?.sacrificeIds).toEqual([s.aiBattlefield.find(c => c.name === 'Hill Giant').instanceId]);
    const legacy = card("Life's Legacy", 'ai');
    expect(actionFor(seatTurn({ aiHand: [legacy], aiBattlefield: [...many('Forest', 2, 'ai'), card('Llanowar Elves', 'ai')] }), legacy)).toBeFalsy();
  });
  it('casts neither Sacrifice nor Culling the Weak for mana it has no use for', () => {
    for (const name of ['Sacrifice', 'Culling the Weak']) {
      const spell = card(name, 'ai');
      expect(actionFor(seatTurn({ aiHand: [spell], aiBattlefield: [card('Swamp', 'ai'), card('Llanowar Elves', 'ai'), card('Hill Giant', 'ai')] }), spell)).toBeFalsy();
    }
  });
  it('fires Syr Ginger only at low life, and Jarad only for a kill, never paying with its commander', () => {
    const lands = () => [card('Swamp', 'ai'), card('Forest', 'ai'), card('Swamp', 'ai'), card('Forest', 'ai')];
    const ginger = card('Syr Ginger, the Meal Ender', 'ai');
    expect(actionFor(seatTurn({ aiBattlefield: [ginger, ...lands()] }), ginger)).toBeFalsy();
    expect(actionFor(seatTurn({ aiLife: 8, aiBattlefield: [ginger, ...lands()] }), ginger)?.type).toBe('ACTIVATE_ABILITY');
    const jarad = card('Jarad, Golgari Lich Lord', 'ai'), commander = card('Grizzly Bears', 'ai', { isCommander: true }), giant = card('Hill Giant', 'ai');
    expect(actionFor(seatTurn({ aiBattlefield: [jarad, commander, giant, ...lands()] }), jarad)).toBeFalsy();
    const s = seatTurn({ aiBattlefield: [jarad, commander, giant, ...lands()], ai3Life: 3 });
    const act = actionFor(s, jarad);
    expect(act?.type).toBe('ACTIVATE_ABILITY');
    const done = applyAiAction(s, act, ctx).state;
    expect(done.aiGraveyard.map(c => c.name)).toContain('Hill Giant');
    expect(done.aiBattlefield.map(c => c.name)).toContain('Grizzly Bears');
  });
  it('fires Greater Good only for more cards than it discards', () => {
    const good = card('Greater Good', 'ai');
    expect(actionFor(seatTurn({ aiBattlefield: [good, card('Llanowar Elves', 'ai'), card('Hill Giant', 'ai')] }), good)).toBeFalsy();
    expect(actionFor(seatTurn({ aiBattlefield: [good, card('Craterhoof Behemoth', 'ai')] }), good)?.type).toBe('ACTIVATE_ABILITY');
  });
  it('a gate whose payoff reads nothing gives up the least valuable, a token weighed one power smaller', () => {
    const gate = { kind: 'sacrificeGate', optional: true, filter: 'creature', another: true, then: [{ kind: 'draw', who: 'you', amount: 1 }] };
    const pick = field => sacrificeGatePick(board({ aiBattlefield: field }), 'ai', gate, 'none')?.instanceId || null;
    const elf = card('Llanowar Elves', 'ai'), giantToken = card('Hill Giant', 'ai', { isToken: true }), bearToken = card('Grizzly Bears', 'ai', { isToken: true });
    expect(pick([giantToken, elf])).toBe(elf.instanceId);
    expect(pick([giantToken])).toBe(null);
    expect(pick([elf, bearToken])).toBe(bearToken.instanceId);
  });
  it('gives Birthing Pod a creature whose mana value plus one is in its library, else the least valuable', () => {
    const pod = card('Birthing Pod', 'ai'), elf = card('Llanowar Elves', 'ai'), solemn = card('Solemn Simulacrum', 'ai');
    const hit = board({ activePlayer: 'ai', aiBattlefield: [pod, solemn, elf], aiLibrary: [card('Grizzly Bears', 'ai')] });
    // The Elves (1) find the Bears (2); Solemn (4) would search for a 5 that is not there.
    expect(Object.values(autoCostChoices(hit, activatedOf(pod), pod, 'ai')).flat()).toEqual([elf.instanceId]);
    const miss = board({ activePlayer: 'ai', aiBattlefield: [pod, solemn, elf], aiLibrary: [card('Craterhoof Behemoth', 'ai')] });
    expect(Object.values(autoCostChoices(miss, activatedOf(pod), pod, 'ai')).flat()).toEqual([elf.instanceId]);
  });
  it('keeps the least valuable pick for an activated power-sized payoff it fires on its own (Greater Good)', () => {
    const good = card('Greater Good', 'ai'), elf = card('Llanowar Elves', 'ai'), giant = card('Hill Giant', 'ai');
    const s = board({ activePlayer: 'ai', aiBattlefield: [good, giant, elf] });
    expect(Object.values(autoCostChoices(s, activatedOf(good), good, 'ai')).flat()).toEqual([elf.instanceId]);
  });
  it('never draws past its library: a mandatory Disciple of Bolas gives up what the library can pay; Freyalise declines', () => {
    const bolas = card('Disciple of Bolas', 'ai');
    const s = board({ activePlayer: 'ai', aiBattlefield: [bolas, card('Craterhoof Behemoth', 'ai'), card('Grizzly Bears', 'ai')], aiLibrary: many('Forest', 3, 'ai'), aiHand: [] });
    const item = triggerItem(bolas, triggeredOf(bolas), 'ai', 'etb');
    const done = resolve({ ...s, stack: [item] }, item).state;
    expect(done.aiBattlefield.map(c => c.name)).toContain('Craterhoof Behemoth');
    expect(done.aiHand).toHaveLength(2);
    const freyalise = card('Disciple of Freyalise // Garden of Freyalise', 'ai');
    const t = board({ activePlayer: 'ai', aiBattlefield: [freyalise, card('Craterhoof Behemoth', 'ai')], aiLibrary: many('Forest', 3, 'ai'), aiHand: [] });
    const i2 = triggerItem(freyalise, triggeredOf(freyalise), 'ai', 'etb');
    expect(resolve({ ...t, stack: [i2] }, i2).state.aiHand).toHaveLength(0);
  });
  it('Nasty End weighs a legend against its size: a 1/1 token before a big legend, a small legend before a token', () => {
    const nasty = card('Nasty End', 'ai');
    const token = card('Grizzly Bears', 'ai', { isToken: true, power: '1', toughness: '1' });
    const big = { ...card('Craterhoof Behemoth', 'ai'), typeLine: 'Legendary Creature — Beast' };
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [nasty], aiBattlefield: [card('Swamp', 'ai'), card('Swamp', 'ai'), big, token], aiLibrary: many('Forest', 5, 'ai') });
    const cast = (generateDummyActions(s).actions || []).find(a => a.cardId === nasty.instanceId);
    expect(cast?.sacrificeIds).toEqual([token.instanceId]);
  });
});

describe('140: the model seat', () => {
  it('a model that names no creature for Fling pays with the smallest one worth giving up', () => {
    const fling = card('Fling', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [fling],
      aiBattlefield: [card('Mountain', 'ai'), card('Mountain', 'ai'), card('Llanowar Elves', 'ai'), card('Hill Giant', 'ai')] });
    const done = applyAiAction(s, { type: 'CAST_SPELL', cardId: fling.instanceId, targetCardId: 'player' }).state;
    const item = done.stack.find(i => i.card.name === 'Fling');
    expect(item?.costPaid?.sacrificed?.map(r => r.name)).toEqual(['Hill Giant']);
    expect(done.aiBattlefield.map(c => c.name)).toContain('Llanowar Elves');
  });
});
