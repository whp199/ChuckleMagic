// 0.8.4 S18 — winning the game, a player's protection from everything,
// and phasing: Mechanized Production, Hellkite Tyrant, Biovisionary, The
// One Ring, Teferi's Protection, Slip Out the Back, Talon Gates of Madara.
//
// Pinned end to end: compile -> mutations -> applied state, and the turn
// advance that ends "until your next turn".

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, evaluateCondition, compiledSpellEffects, triggerTargetSpec } from '../abilities';
import { applyMutations, enterBattlefield } from '../mutations';
import { parseCountPhrase, evaluateCount, sameNameMaxFor } from '../statics';
import { collectReplacements, replaceDamageAmount } from '../replacements';
import { attachAuraOnResolve, sweepOrphanedAuras } from '../auras';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { progressPhase } from '../../services/gameEngine';
import { resolveCombatSide } from '../../services/combat';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { validateCosts } from '../abilityCosts';
import { mirrorState } from '../mirror';
import { isPlayerProtected, isLifeLocked, stampPlayerProtection } from '../playerProtection';
import { phaseOutPermanents, phaseInFor } from '../phasing';

const card = (id, name, typeLine, rulesText, over = {}) => ({
  instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false,
  owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over
});
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerPhasedOut: [], aiPhasedOut: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4,
  commanderDamage: { player: {}, ai: {} }, lifeLostThisTurn: { player: 0, ai: 0 },
  damageToPlayersThisTurn: { player: 0, ai: 0 }, playerProtection: {},
  spellsCastThisTurn: { player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } }, ...over
});
const spellItem = (c, controller, over = {}) => ({
  instanceId: `${c.instanceId}_item`, card: c, controller, countered: false,
  targetCardId: null, castFrom: 'hand', ...over
});
const ctx = { tokensData: [] };
const log = (s) => (s.logHistory || []).join('\n');

const MECHANIZED = "Enchant artifact you control\nAt the beginning of your upkeep, create a token that's a copy of enchanted artifact. Then if you control eight or more artifacts with the same name as one another, you win the game.";
const RING = "Indestructible\nWhen The One Ring enters, if you cast it, you gain protection from everything until your next turn.\nAt the beginning of your upkeep, you lose 1 life for each burden counter on The One Ring.\n{T}: Put a burden counter on The One Ring, then draw a card for each burden counter on The One Ring.";
const TEFERI = "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection.";
const TEFERI_OLD = "Until your next turn, you have protection from everything and all permanents you control phase out. (While phased out, they're treated as though they don't exist.)\nExile Teferi's Protection.";
const TYRANT = "Flying, trample\nWhenever this creature deals combat damage to a player, gain control of all artifacts that player controls.\nAt the beginning of your upkeep, if you control twenty or more artifacts, you win the game.";
const BIO = "At the beginning of the end step, if you control four or more creatures named Biovisionary, you win the game.";
const SLIP = "Put a +1/+1 counter on target creature. It phases out. (Treat it and anything attached to it as though they don't exist until its controller's next turn.)";
const GATES = "When this land enters, up to one target creature phases out.\n{T}: Add {C}.\n{1}, {T}: Add one mana of any color.\n{4}: Put this card from your hand onto the battlefield.";

const solRing = (id, over = {}) => card(id, 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { manaCost: '{1}', cmc: 1, ...over });
const bear = (id, over = {}) => card(id, `Bear`, 'Creature — Bear', '', { power: '2', toughness: '2', manaCost: '{1}{G}', cmc: 2, ...over });

describe('S18 — the count vocabulary', () => {
  it('reads same-name artifacts and named creatures', () => {
    expect(parseCountPhrase('artifacts you control with the same name as one another'))
      .toEqual({ kind: 'count', metric: 'sameNameMax', filter: 'artifacts' });
    expect(parseCountPhrase('creatures named Biovisionary you control'))
      .toMatchObject({ kind: 'count', zone: 'battlefield', of: 'you', filter: 'creatures', name: 'Biovisionary' });
    expect(parseCountPhrase('creatures named Rat Colony you control')).toMatchObject({ name: 'Rat Colony' });
    // the plain count is untouched
    expect(parseCountPhrase('artifacts you control')).toMatchObject({ filter: 'artifacts', zone: 'battlefield' });
  });
  it('counts them on a board — tokens included, other names excluded', () => {
    const s = base({ playerBattlefield: [
      solRing('p1'), solRing('p2'), solRing('p3', { isToken: true, typeLine: 'Token Artifact' }),
      card('p4', 'Mind Stone', 'Artifact', ''), bear('p5'),
      card('p6', 'Biovisionary', 'Creature — Human Wizard', BIO), card('p7', 'Biovisionary', 'Creature — Human Wizard', BIO)
    ] });
    expect(sameNameMaxFor(s, 'player', 'artifacts')).toBe(3);
    expect(evaluateCount(parseCountPhrase('artifacts you control with the same name as one another'), s, 'player')).toBe(3);
    expect(evaluateCount(parseCountPhrase('creatures named Biovisionary you control'), s, 'player')).toBe(2);
    expect(evaluateCount(parseCountPhrase('creatures named Biovisionary you control'), s, 'ai')).toBe(0);
  });
});

describe('S18 — winning the game', () => {
  it('Hellkite Tyrant: twenty artifacts at upkeep end the game; nineteen do not', () => {
    const tyrant = card('p_tyrant', 'Hellkite Tyrant', 'Creature — Dragon', TYRANT, { power: '6', toughness: '5' });
    const trig = compileAbilities(tyrant).find(a => /upkeep/i.test(a.trigger || ''));
    expect(trig.effects).toEqual([expect.objectContaining({ kind: 'conditional', then: [expect.objectContaining({ kind: 'winGame' })] })]);
    const rocks = (n) => Array.from({ length: n }, (_, i) => solRing(`p_rock${i}`));
    const short = base({ playerBattlefield: [tyrant, ...rocks(19)] });
    const shortMuts = toMutations(trig, { controller: 'player', sourceCard: tyrant, state: short });
    expect(shortMuts).toEqual([expect.objectContaining({ type: 'LOG_MESSAGE', message: expect.stringMatching(/condition not met \(20\+ artifact\)/) })]);
    const enough = base({ playerBattlefield: [tyrant, ...rocks(20)] });
    const muts = toMutations(trig, { controller: 'player', sourceCard: tyrant, state: enough });
    expect(muts).toEqual([{ type: 'WIN_GAME', winner: 'player', sourceName: 'Hellkite Tyrant' }]);
    const after = applyMutations(enough, muts, 'player', ctx);
    // 2D: the record carries `standings` like every other game-over record
    // (additive; the four old fields are byte-identical).
    expect(after.gameOver).toEqual({ over: true, winner: 'player', reason: 'effect', detail: '"Hellkite Tyrant": PLAYER wins the game.', standings: expect.any(Array) });
    expect(after.gameOver.standings.map(r => [r.seat, r.place])).toEqual([['player', 1], ['ai', 2]]);
    expect(log(after)).toMatch(/=== GAME OVER: PLAYER wins \(effect\) ===/);
    // through the event bus, on the controller's upkeep
    const fired = emitEvent(enough, { type: 'upkeep', controller: 'player' }, ctx);
    expect(fired.state.gameOver).toBeFalsy();
    expect(fired.state.stack).toHaveLength(1);
    expect(resolveScriptedItem(fired.state,fired.state.stack[0],ctx).state.gameOver?.winner).toBe('player');
    // a game already over stays as it ended
    const again = applyMutations({ ...after, gameOver: { over: true, winner: 'ai', reason: 'life', detail: null } }, muts, 'player', ctx);
    expect(again.gameOver.winner).toBe('ai');
  });

  it('LOSE_GAME hands the win to the other side', () => {
    const s = base();
    const after = applyMutations(s, [{ type: 'LOSE_GAME', loser: 'player', sourceName: 'Test' }], 'player', ctx);
    expect(after.gameOver).toMatchObject({ over: true, winner: 'ai', reason: 'effect' });
    expect(toMutations({ effects: [{ kind: 'loseGame', who: 'you' }] }, { controller: 'ai' }))
      .toEqual([{ type: 'LOSE_GAME', loser: 'ai', sourceName: undefined }]);
  });

  it('Biovisionary: four named creatures at ANY end step, the opponent\'s included', () => {
    const bio = (id) => card(id, 'Biovisionary', 'Creature — Human Wizard', BIO, { power: '2', toughness: '3' });
    const trig = compileAbilities(bio('p_b1')).find(a => a.kind === 'triggered');
    expect(trig.effects[0].condition).toMatchObject({ kind: 'countAtLeast', min: 4, count: { name: 'biovisionary', filter: 'creatures' } });
    const three = base({ playerBattlefield: [bio('p_b1'), bio('p_b2'), bio('p_b3'), bear('p_x')] });
    expect(evaluateCondition(three, trig.effects[0].condition, 'player', three.playerBattlefield[0])).toBe(false);
    const four = base({ playerBattlefield: [bio('p_b1'), bio('p_b2'), bio('p_b3'), bio('p_b4')], activePlayer: 'ai' });
    expect(evaluateCondition(four, trig.effects[0].condition, 'player', four.playerBattlefield[0])).toBe(true);
    // the AI's end step reaches a "the end step" card on the player's side
    const fired = emitEvent(four, { type: 'endStep', controller: 'ai' }, ctx);
    expect(fired.state.gameOver).toBeFalsy();
    expect(fired.state.stack).toHaveLength(4);
    expect(resolveScriptedItem(fired.state,fired.state.stack.at(-1),ctx).state.gameOver?.winner).toBe('player');
    const reduced={...fired.state,playerBattlefield:fired.state.playerBattlefield.slice(0,3)};
    expect(resolveScriptedItem(reduced,reduced.stack.at(-1),ctx).state.gameOver).toBeFalsy();
    // and the player's own
    const own = emitEvent({ ...four, activePlayer: 'player' }, { type: 'endStep', controller: 'player' }, ctx);
    expect(own.state.gameOver).toBeFalsy();
    expect(resolveScriptedItem(own.state,own.state.stack.at(-1),ctx).state.gameOver?.winner).toBe('player');
  });

  it('Mechanized Production: the copy is counted — the eighth token wins, checked AFTER the mint', () => {
    const host = solRing('p_host');
    const aura = card('p_mp', 'Mechanized Production', 'Enchantment — Aura', MECHANIZED, { attachedTo: 'p_host', attachedToName: 'Sol Ring' });
    const trig = compileAbilities(aura).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['tokenCopyOfHost', 'conditional']);
    const copies = (n) => Array.from({ length: n }, (_, i) => solRing(`p_copy${i}`, { isToken: true, typeLine: 'Token Artifact' }));
    // seven Sol Rings (host + six tokens): the trigger mints the eighth and wins
    const seven = base({ playerBattlefield: [host, aura, ...copies(6)] });
    const muts = toMutations(trig, { controller: 'player', sourceCard: aura, state: seven });
    expect(muts.map(m => m.type)).toEqual(['CREATE_TOKEN', 'CONDITIONAL']);
    expect(muts[1]).toMatchObject({ condition: { kind: 'countAtLeast', min: 8 }, then: [{ type: 'WIN_GAME', winner: 'player' }] });
    const after = applyMutations(seven, muts, 'player', ctx);
    expect(after.playerBattlefield.filter(c => c.name === 'Sol Ring')).toHaveLength(8);
    expect(after.gameOver).toMatchObject({ winner: 'player', reason: 'effect' });
    // six Sol Rings: the seventh arrives and the game goes on, said out loud
    const six = base({ playerBattlefield: [host, aura, ...copies(5)] });
    const going = applyMutations(six, toMutations(trig, { controller: 'player', sourceCard: aura, state: six }), 'player', ctx);
    expect(going.playerBattlefield.filter(c => c.name === 'Sol Ring')).toHaveLength(7);
    expect(going.gameOver).toBeFalsy();
    expect(log(going)).toMatch(/Mechanized Production: condition not met \(eight or more artifacts with the same name as one another\)/);
  });
});

describe('S18 — The One Ring: protection from everything, only when cast', () => {
  const ring = (id = 'p_ring') => card(id, 'The One Ring', 'Legendary Artifact', RING, { manaCost: '{4}', cmc: 4 });

  it('compiles the intervening-if and grants nothing to a Ring that was not cast', () => {
    const etb = compileAbilities(ring()).find(a => /enters/i.test(a.trigger || ''));
    expect(etb.effects).toEqual([expect.objectContaining({
      kind: 'conditional', condition: { kind: 'castSelf' },
      then: [expect.objectContaining({ kind: 'playerProtection' })]
    })]);
    // reanimated: MOVE_CARD from the graveyard enters without the stamp
    const s = base({ playerGraveyard: [ring()] });
    const back = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'p_ring', to: 'battlefield', controller: 'player' }], 'player', ctx);
    expect(back.playerBattlefield.find(c => c.instanceId === 'p_ring').wasCast).toBe(false);
    expect(isPlayerProtected(back, 'player')).toBe(false);
    expect(log(back)).toMatch(/The One Ring: condition not met \(it was not cast\)/);
  });

  it('resolving from the stack IS a cast: the ETB grants protection until the player\'s next turn', () => {
    const r = ring();
    const s = base({ stack: [spellItem(r, 'player')] });
    const res = resolveScriptedItem(s, s.stack[0], ctx);
    expect(res.handled).toBe(true);
    const after = res.state;
    expect(after.playerBattlefield.find(c => c.instanceId === 'p_ring').wasCast).toBe(true);
    expect(after.playerProtection.player).toMatchObject({ everything: true, lifeLocked: false, source: 'The One Ring' });
    expect(log(after)).toMatch(/\[Protection\] PLAYER has protection from everything until their next turn \(The One Ring\)/);

    // (b) damage to the protected player is prevented — a burn spell's CHANGE_LIFE…
    const bolted = applyMutations(after, [{ type: 'CHANGE_LIFE', target: 'Player', amount: -3, isDamage: true, sourceSide: 'ai' }], 'ai', ctx);
    expect(bolted.playerLife).toBe(40);
    expect(log(bolted)).toMatch(/"Protection from everything": 3 damage becomes 0 \(all prevented\)/);
    // …and combat damage, through the same layer the table passes to combat
    const attacker = bear('ai_bear', { attacking: true, summoningSickness: false });
    const combat = resolveCombatSide({
      attackers: [attacker], defenders: [], statics: null,
      attackerSide: 'ai', defenderSide: 'player',
      damageReplacements: collectReplacements({ ...after, aiBattlefield: [attacker] }).filter(x => x.event === 'damage')
    });
    expect(combat.damageToDefender).toBe(0);
    expect(combat.playerDamageByAttacker).toEqual([]);
    expect(combat.events.join('\n')).toMatch(/all prevented/);
    // life LOSS that is not damage still lands (a drain, a payment)
    const drained = applyMutations(after, [{ type: 'CHANGE_LIFE', target: 'Player', amount: -2 }], 'ai', ctx);
    expect(drained.playerLife).toBe(38);
    // the AI is untouched by the player's protection
    expect(replaceDamageAmount(after, { amount: 4, targetKind: 'player', targetSide: 'ai', sourceSide: 'player' }).amount).toBe(4);

    // (a) the protected player can't be targeted: "target opponent loses N life" from the AI…
    const drainAtom = compileAbilities(card('ai_vito', 'Vito', 'Legendary Creature — Vampire Cleric',
      'Whenever you gain life, target opponent loses that much life.\n{3}{B}{B}: Creatures you control gain lifelink until end of turn.'));
    const spellAtoms = compiledSpellEffects(card('ai_sib', 'Test Drain', 'Sorcery', 'Target opponent loses 3 life.'));
    expect(spellAtoms).toHaveLength(1);
    const refused = toMutations(spellAtoms[0], { controller: 'ai', sourceCard: card('ai_sib', 'Test Drain', 'Sorcery', ''), state: after });
    expect(refused).toEqual([expect.objectContaining({ type: 'LOG_MESSAGE', message: expect.stringMatching(/PLAYER has protection from everything and can't be targeted/) })]);
    expect(drainAtom.length).toBeGreaterThan(0);
    // …the any-target menu has no player face for the AI to pick, and the AI's own face stays offered
    const hellkite = card('ai_hk', 'Shivan Hellkite', 'Creature — Dragon', '{1}{R}: This creature deals 1 damage to any target.', { power: '5', toughness: '5' });
    const ab = compileAbilities(hellkite).find(a => a.kind === 'activated');
    const item = { instanceId: 'ai_hk_a', controller: 'ai', isAbility: true, countered: false, targetCardId: null,
      card: { name: 'Shivan Hellkite ability', typeLine: 'Ability', rulesText: ab.raw, instanceId: 'ai_hk_ab', isAbility: true, originalCard: hellkite, ability: ab } };
    const hkState = { ...after, aiBattlefield: [hellkite], stack: [item], playerBattlefield: [...after.playerBattlefield, bear('p_bear')] };
    const hk = resolveScriptedItem(hkState, item, ctx);
    expect(hk.handled).toBe(true);
    expect(hk.state.playerLife).toBe(40);
    expect(log(hk.state)).toMatch(/AI deals 1 to "Bear"/);
    // and for the player choosing, the face option is simply absent
    const pItem = { ...item, controller: 'player', instanceId: 'p_hk_a' };
    const pState = { ...hkState, playerProtection: { ai: { everything: true } }, stack: [pItem] };
    const asked = resolveScriptedItem(pState, pItem, ctx);
    expect(asked.requests[0].labels.some(l => /to the AI/.test(l))).toBe(false);
    expect(asked.requests[0].labels.some(l => /to yourself/.test(l))).toBe(true);
    // target-player draw-and-lose offers only the legal player
    const demon = card('p_demon', 'Bloodgift Demon', 'Creature — Demon', 'Flying\nAt the beginning of your upkeep, target player draws a card and loses 1 life.', { power: '5', toughness: '4' });
    const dTrig = compileAbilities(demon).find(a => a.kind === 'triggered');
    const dItem = { instanceId: 'p_demon_t', controller: 'player', isTrigger: true, countered: false, targetCardId: null,
      card: { name: 'Bloodgift Demon trigger', typeLine: 'Triggered Ability', rulesText: dTrig.raw, instanceId: 'p_demon_tc', isTrigger: true, originalCard: demon, ability: dTrig },
      triggerContext: { eventType: 'upkeep', subjectController: 'player', subject: null, payload: null } };
    const dAsked = resolveScriptedItem({ ...pState, playerBattlefield: [demon], stack: [dItem] }, dItem, ctx);
    expect(dAsked.requests[0].labels).toEqual(['You draw 1 and lose 1 life']);

    // (c) a Curse can't attach to the protected player: it enters unattached and is swept
    const curse = card('ai_curse', 'Curse of Opulence', 'Enchantment — Aura Curse', 'Enchant player\nWhenever enchanted player is attacked, create a Gold token.');
    const stamped = attachAuraOnResolve(curse, spellItem(curse, 'ai'), after);
    expect(stamped.attachedToPlayer).toBeUndefined();
    const swept = sweepOrphanedAuras({ ...after, aiBattlefield: [stamped] });
    expect(swept.aiBattlefield).toEqual([]);
    expect(swept.aiGraveyard.map(c => c.name)).toEqual(['Curse of Opulence']);
    // the AI, unprotected, is enchanted as before
    expect(attachAuraOnResolve(curse, spellItem(curse, 'player'), after).attachedToPlayer).toBe('ai');

    // the protection ends when the PLAYER's next turn begins, not the AI's
    let s2 = { ...after, currentPhase: 'end', activePlayer: 'player' };
    s2 = progressPhase(s2); // -> AI's untap
    expect(s2.activePlayer).toBe('ai');
    expect(isPlayerProtected(s2, 'player')).toBe(true);
    s2 = { ...s2, currentPhase: 'end' };
    s2 = progressPhase(s2); // -> player's untap
    expect(s2.activePlayer).toBe('player');
    expect(isPlayerProtected(s2, 'player')).toBe(false);
    expect(s2.playerProtection.player).toBeUndefined();
    expect(log(s2)).toMatch(/PLAYER's protection from everything ends/);
  });
});

describe('S18 — phasing', () => {
  it('moves the permanent and its attachments to the holding zone, and back on the controller\'s untap', () => {
    const creature = bear('p_bear', { tapped: true, counters: { '+1/+1': 2 }, attacking: true });
    const equip = card('p_sword', 'Test Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+2.\nEquip {2}', { attachedTo: 'p_bear', attachedToName: 'Bear' });
    const oppAura = card('ai_pacify', 'Pacifism', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature can\'t attack or block.', { attachedTo: 'p_bear', attachedToName: 'Bear' });
    const other = bear('p_other');
    const s = base({ playerBattlefield: [creature, equip, other], aiBattlefield: [oppAura, bear('ai_bear')] });
    const { state: out, phased } = phaseOutPermanents(s, ['p_bear']);
    expect(phased).toEqual(['Bear', 'Test Sword', 'Pacifism']);
    expect(out.playerBattlefield.map(c => c.instanceId)).toEqual(['p_other']);
    expect(out.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear']);
    expect(out.playerPhasedOut.map(c => c.instanceId)).toEqual(['p_bear', 'p_sword', 'ai_pacify']);
    expect(out.playerPhasedOut[0]).toMatchObject({ phasedOut: true, phasedOutFrom: 'player', tapped: true, counters: { '+1/+1': 2 } });
    expect(out.playerPhasedOut[0].attacking).toBeUndefined();
    expect(out.playerPhasedOut[2].phasedOutFrom).toBe('ai');
    // treated as though it does not exist: counts, statics-free scans
    expect(evaluateCount(parseCountPhrase('creatures you control'), out, 'player')).toBe(1);
    // the AI's untap step returns nothing of the player's
    expect(phaseInFor(out, 'ai')).toBe(out);
    // the player's untap step returns everything to the battlefield it left, state intact
    const back = phaseInFor(out, 'player');
    expect(back.playerBattlefield.map(c => c.instanceId)).toEqual(['p_other', 'p_bear', 'p_sword']);
    expect(back.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear', 'ai_pacify']);
    const bearBack = back.playerBattlefield.find(c => c.instanceId === 'p_bear');
    expect(bearBack).toMatchObject({ tapped: true, counters: { '+1/+1': 2 }, summoningSickness: false });
    expect(bearBack.phasedOut).toBeUndefined();
    expect(back.playerPhasedOut).toEqual([]);
    expect(log(back)).toMatch(/"Bear" phases in/);
  });

  it('Slip Out the Back and Talon Gates aim the phase-out at their target', () => {
    const slip = card('p_slip', 'Slip Out the Back', 'Instant', SLIP, { manaCost: '{U}', cmc: 1 });
    const spells = compiledSpellEffects(slip);
    expect(spells).toHaveLength(1);
    expect(spells[0].effects.map(e => e.kind)).toEqual(['counter', 'phaseOutIt']);
    const target = bear('p_bear');
    const s = base({ playerBattlefield: [target], stack: [spellItem(slip, 'player', { targetCardId: 'p_bear' })] });
    const res = resolveScriptedItem(s, s.stack[0], ctx);
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield).toEqual([]);
    expect(res.state.playerPhasedOut[0]).toMatchObject({ instanceId: 'p_bear', counters: { '+1/+1': 1 } });
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Slip Out the Back']);

    const gates = card('p_gates', 'Talon Gates of Madara', 'Land — Gate', GATES);
    const trig = compileAbilities(gates).find(a => a.kind === 'triggered');
    // "up to one" is `optional` — the field the trigger rung reads. The first
    // S18 cut pinned a private `upTo: 1` here that nothing consumed, so the
    // printed "up to one" was dropped; the expectation changed with the fix.
    expect(trig.effects).toEqual([expect.objectContaining({ kind: 'phaseOut', target: 'target creature', optional: true })]);
    expect(triggerTargetSpec(trig).optional).toBe(true);
    expect(toMutations(trig, { controller: 'player', sourceCard: gates, targetId: 'ai_bear', state: base() }))
      .toEqual([{ type: 'PHASE_OUT', cardIds: ['ai_bear'], sourceName: 'Talon Gates of Madara' }]);
    // unaimed, nothing is invented
    expect(toMutations(trig, { controller: 'player', sourceCard: gates, state: base() })).toEqual([]);
    // an opponent's creature phases out into ITS controller's zone and returns on the AI's untap
    const opp = bear('ai_bear');
    const s2 = base({ playerBattlefield: [gates], aiBattlefield: [opp], activePlayer: 'player', currentPhase: 'end' });
    const phased = applyMutations(s2, [{ type: 'PHASE_OUT', cardIds: ['ai_bear'], sourceName: 'Talon Gates of Madara' }], 'player', ctx);
    expect(phased.aiBattlefield).toEqual([]);
    expect(phased.aiPhasedOut.map(c => c.instanceId)).toEqual(['ai_bear']);
    const aiTurn = progressPhase(phased);
    expect(aiTurn.activePlayer).toBe('ai');
    expect(aiTurn.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear']);
    expect(aiTurn.aiBattlefield[0].tapped).toBe(false);
  });

  it('Talon Gates: "up to one" — the trigger is declined whole when there is nothing to aim at', () => {
    const gates = card('ai_gates', 'Talon Gates of Madara', 'Land — Gate', GATES);
    // The AI's Gates with no opposing creature (its own Bear is not a target
    // it wants): the trigger resolves as a decline, never falls to the enactor.
    const e = enterBattlefield(base({ aiBattlefield: [bear('ai_bear')], activePlayer: 'ai', priorityPlayer: 'ai' }), gates, 'ai', ctx);
    expect(e.stack).toHaveLength(1);
    const res = resolveScriptedItem(e, e.stack[0], ctx);
    expect(res.handled).toBe(true);
    expect(res.state.stack).toEqual([]);
    expect(log(res.state)).toMatch(/no target chosen — the optional effect is declined/);
    expect(res.state.aiBattlefield.map(c => c.instanceId).sort()).toEqual(['ai_bear', 'ai_gates']);
    expect(res.state.playerPhasedOut).toEqual([]);
    expect(res.state.aiPhasedOut).toEqual([]);

    // With a player creature on the board the AI aims it, and it phases out.
    const e2 = enterBattlefield(base({ playerBattlefield: [bear('p_bear')], activePlayer: 'ai', priorityPlayer: 'ai' }), gates, 'ai', ctx);
    const res2 = resolveScriptedItem(e2, e2.stack[0], ctx);
    expect(res2.handled).toBe(true);
    expect(res2.state.playerBattlefield).toEqual([]);
    expect(res2.state.playerPhasedOut.map(c => c.instanceId)).toEqual(['p_bear']);

    // The human pressing Esc on the targeting prompt (ctx.skipTargeting) is
    // the same decline; without Esc the Tabletop owns the question.
    const pg = card('p_gates', 'Talon Gates of Madara', 'Land — Gate', GATES);
    const e3 = enterBattlefield(base({ aiBattlefield: [bear('ai_bear')] }), pg, 'player', ctx);
    expect(e3.stack).toHaveLength(1);
    expect(resolveScriptedItem(e3, e3.stack[0], ctx).handled).toBe(false);
    const res3 = resolveScriptedItem(e3, e3.stack[0], { ...ctx, skipTargeting: true });
    expect(res3.handled).toBe(true);
    expect(res3.state.stack).toEqual([]);
    expect(res3.state.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear']);
    expect(log(res3.state)).toMatch(/optional effect is declined/);
  });

  it('Slip Out the Back on a blocker: the attacker STAYS blocked (CR 506.4) and deals no combat damage', () => {
    // The AI's Bear attacks, the player's Bear blocks, Slip Out the Back
    // phases the blocker out before damage. Until this fix the attacker's
    // roll call came up empty and it hit the player for 2 as "unblocked".
    const slip = card('p_slip', 'Slip Out the Back', 'Instant', SLIP, { manaCost: '{U}', cmc: 1 });
    const attacker = bear('ai_bear', { attacking: true, tapped: true, blockedBy: ['p_blk'] });
    const blocker = bear('p_blk', { blocking: 'ai_bear' });
    const s = base({
      activePlayer: 'ai', currentPhase: 'combat',
      aiBattlefield: [attacker], playerBattlefield: [blocker],
      stack: [spellItem(slip, 'player', { targetCardId: 'p_blk' })]
    });
    const res = resolveScriptedItem(s, s.stack[0], ctx);
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield).toEqual([]);
    expect(res.state.playerPhasedOut.map(c => c.instanceId)).toEqual(['p_blk']);
    // the attacker still carries its blocked status
    const att = res.state.aiBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(att.blockedBy).toEqual(['p_blk']);
    const combat = resolveCombatSide({
      attackers: res.state.aiBattlefield.filter(c => c.attacking), defenders: res.state.playerBattlefield,
      attackerSide: 'ai', defenderSide: 'player',
      damageReplacements: collectReplacements(res.state).filter(r => r.event === 'damage')
    });
    expect(combat.damageToDefender).toBe(0);
    expect(combat.events).toEqual([expect.stringMatching(/Blocked "Bear" has no blockers left in combat and deals no combat damage/)]);
    expect(combat.deadAttackers).toEqual([]);
    expect(combat.deadDefenders).toEqual([]);

    // A trampler whose blockers all left assigns everything to the player (CR 702.19e).
    const trampler = bear('ai_tr', { power: '4', toughness: '4', rulesText: 'Trample', attacking: true, blockedBy: ['p_gone'] });
    const tr = resolveCombatSide({ attackers: [trampler], defenders: [], attackerSide: 'ai', defenderSide: 'player' });
    expect(tr.damageToDefender).toBe(4);
    expect(tr.events).toEqual([expect.stringMatching(/tramples 4 damage through/)]);

    // And a genuinely unblocked attacker is untouched by the distinction.
    const free = bear('ai_free', { attacking: true, blockedBy: [] });
    const un = resolveCombatSide({ attackers: [free], defenders: [], attackerSide: 'ai', defenderSide: 'player' });
    expect(un.damageToDefender).toBe(2);
    expect(un.events).toEqual([expect.stringMatching(/^Unblocked "Bear" deals 2 damage/)]);
  });

  it('the mirror swaps the holding zones and the protection map', () => {
    const s = base({ playerPhasedOut: [bear('player_bear', { phasedOutFrom: 'player' })], playerProtection: { player: { everything: true } } });
    const m = mirrorState(s);
    expect(m.aiPhasedOut.map(c => c.instanceId)).toEqual(['ai_bear']);
    expect(m.aiPhasedOut[0].phasedOutFrom).toBe('ai');
    expect(m.playerPhasedOut).toEqual([]);
    expect(m.playerProtection).toEqual({ ai: { everything: true } });
    expect(mirrorState(m)).toEqual(s);
  });
});

describe('S18 — Teferi\'s Protection', () => {
  const teferi = (text = TEFERI) => card('p_tp', "Teferi's Protection", 'Instant', text, { manaCost: '{2}{W}', cmc: 3 });

  it('reads both Oracle wordings whole, and the self-exile line', () => {
    expect(compiledSpellEffects(teferi()).map(a => a.effects.map(e => e.kind)))
      .toEqual([['playerProtection', 'phaseOut'], ['exileSelfSpell']]);
    expect(compiledSpellEffects(teferi())[0].effects[0]).toMatchObject({ lifeLock: true });
    expect(compiledSpellEffects(teferi(TEFERI_OLD)).map(a => a.effects.map(e => e.kind)))
      .toEqual([['playerProtection', 'phaseOut'], ['exileSelfSpell']]);
    // "Exile it" on a spell is NOT the spell exiling itself
    const notSelf = compileAbilities(card('p_x', 'Test Flicker', 'Instant', 'Exile it.'));
    expect(notSelf[0].effects[0].kind).not.toBe('exileSelfSpell');
  });

  it('resolves: life locked, protected, every permanent phased out, the spell exiled — then the next turn undoes it', () => {
    const tp = teferi();
    const creature = bear('p_bear', { tapped: true });
    const land = card('p_land', 'Plains', 'Basic Land — Plains', '', { tapped: true });
    const aura = card('ai_pacify', 'Pacifism', 'Enchantment — Aura', 'Enchant creature', { attachedTo: 'p_bear', attachedToName: 'Bear' });
    const s = base({
      playerBattlefield: [creature, land], aiBattlefield: [aura, bear('ai_bear')],
      stack: [spellItem(tp, 'player')], activePlayer: 'ai', currentPhase: 'declareAttackers'
    });
    const res = resolveScriptedItem(s, s.stack[0], ctx);
    expect(res.handled).toBe(true);
    const after = res.state;
    expect(after.playerProtection.player).toMatchObject({ everything: true, lifeLocked: true, source: "Teferi's Protection" });
    expect(after.playerBattlefield).toEqual([]);
    expect(after.playerPhasedOut.map(c => c.instanceId)).toEqual(['p_bear', 'p_land', 'ai_pacify']);
    expect(after.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear']);
    expect(after.playerExile.map(c => c.name)).toEqual(["Teferi's Protection"]);
    expect(after.playerGraveyard).toEqual([]);
    expect(log(after)).toMatch(/resolves and is exiled — its own text says so/);
    expect(isLifeLocked(after, 'player')).toBe(true);

    // the life total can't change: gain, loss, damage, and a payment
    const gained = applyMutations(after, [{ type: 'CHANGE_LIFE', target: 'Player', amount: 5 }], 'player', ctx);
    expect(gained.playerLife).toBe(40);
    expect(log(gained)).toMatch(/PLAYER's life total can't change — \+5 life does not happen/);
    expect(applyMutations(after, [{ type: 'CHANGE_LIFE', target: 'Player', amount: -7 }], 'ai', ctx).playerLife).toBe(40);
    const lifeCost = validateCosts({ costs: [{ kind: 'life', amount: 2 }], effects: [] }, tp, after, 'player');
    expect(lifeCost.ok).toBe(false);
    expect(lifeCost.reason).toMatch(/can't change/);
    expect(validateCosts({ costs: [{ kind: 'life', amount: 2 }], effects: [] }, tp, base(), 'player').ok).toBe(true);
    // Phyrexian mana: the life option is off the table while locked
    const source = card('p_src', 'Swamp', 'Basic Land — Swamp', '', { tapped: false });
    const locked = solveManaPayment(parseManaCost('{G/P}'), {}, [source], 0, { life: 40, lifeLocked: true, battlefield: [source] });
    expect(locked.ok).toBe(false);
    expect(locked.reason).toMatch(/can't change/);
    expect(solveManaPayment(parseManaCost('{G/P}'), {}, [source], 0, { life: 40, battlefield: [source] }).ok).toBe(true);

    // the AI's turn goes on without the player's permanents; the player's next untap brings them back untapped
    let s2 = { ...after, currentPhase: 'end' };
    s2 = progressPhase(s2); // -> player's untap
    expect(s2.activePlayer).toBe('player');
    expect(s2.playerBattlefield.map(c => c.instanceId)).toEqual(['p_bear', 'p_land']);
    expect(s2.playerBattlefield.every(c => c.tapped === false)).toBe(true);
    expect(s2.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_bear', 'ai_pacify']);
    expect(s2.playerPhasedOut).toEqual([]);
    expect(isPlayerProtected(s2, 'player')).toBe(false);
    expect(isLifeLocked(s2, 'player')).toBe(false);
    expect(applyMutations(s2, [{ type: 'CHANGE_LIFE', target: 'Player', amount: 5 }], 'player', ctx).playerLife).toBe(45);
  });

  it('a stamp on the AI locks the AI, not the player', () => {
    const s = stampPlayerProtection(base(), 'ai', { everything: true, lifeLock: true, source: 'x' });
    expect(isLifeLocked(s, 'ai')).toBe(true);
    expect(isLifeLocked(s, 'player')).toBe(false);
    expect(applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'AI', amount: -3 }], 'player', ctx).aiLife).toBe(40);
    expect(applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'Player', amount: -3 }], 'ai', ctx).playerLife).toBe(37);
  });
});
