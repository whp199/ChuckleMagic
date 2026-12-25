// The four-seat series, step 2B — the event bus walks every live seat in
// APNAP order (CR 101.4, 603.3b); the intervention fork asks the actor's KIND;
// the attack observer reads the stamped defender; an object that leaves the
// GAME with its seat does not die (CR 700.4); and an atom's audience is a
// LIST of live seats (`audiencesFor`). Every pin below is on APPLIED state
// or on the stack the bus built, and each four-seat pin has its two-seat
// regression beside it. Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent, emitPermanentLeft, pushSpellToStack } from '../events';
import { audienceFor, audiencesFor } from '../decisions';
import { fourSeatState, twoSeatState, card } from './seats-statics.fixture';
import { realCard } from './real-cards';

const KOMA_TEXT = "This spell can't be countered.\nAt the beginning of each upkeep, create a 3/3 blue Serpent creature token named Koma's Coil.\nSacrifice another Serpent: Choose one —\n• Tap target permanent. Its activated abilities can't be activated this turn.\n• Koma gains indestructible until end of turn.";
const ARCHFIEND_TEXT = "Flying\nAt the beginning of each opponent's end step, that player chooses up to two creatures they control, then sacrifices the rest.";
const SHEOLDRED_TEXT = "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.";
const CURSE_TEXT = "Enchant player\nAt the beginning of enchanted player's upkeep, that player mills two cards.";
const RHYSTIC_TEXT = 'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.';
const MIASMA_TEXT = 'Whenever a creature attacks you, its controller loses 1 life.';
const LICH_TEXT = 'Menace\nWhenever a creature attacks one of your opponents, that player loses 1 life.';
const BLOOD_ARTIST_TEXT = 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.';
const HARVESTER_TEXT = 'Deathtouch\nWhenever another nontoken creature dies, you may draw a card.';
const SIEGE_TEXT = 'When this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.';

const perm = (owner, name, typeLine, rulesText, over = {}) =>
  card(`${owner}_${name.replace(/\W/g, '')}`, name, typeLine, { owner, rulesText, ...over });
const bear = (owner, id = `${owner}_bear`) =>
  card(id, 'Grizzly Bears', 'Creature — Bear', { owner, power: '2', toughness: '2' });
const koma = (owner) => perm(owner, 'Koma, Cosmos Serpent', 'Legendary Creature — Serpent', KOMA_TEXT, { power: '6', toughness: '6', cmc: 7 });
const archfiend = (owner) => perm(owner, 'Archfiend of Depravity', 'Creature — Demon', ARCHFIEND_TEXT, { power: '5', toughness: '4' });
const sheoldred = (owner) => perm(owner, 'Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor', SHEOLDRED_TEXT, { power: '6', toughness: '6' });
const rhystic = (owner) => perm(owner, 'Rhystic Study', 'Enchantment', RHYSTIC_TEXT);
const bloodArtist = (owner) => perm(owner, 'Blood Artist', 'Creature — Vampire', BLOOD_ARTIST_TEXT, { power: '0', toughness: '1' });
const harvester = (owner) => perm(owner, 'Harvester of Souls', 'Creature — Demon', HARVESTER_TEXT, { power: '5', toughness: '5' });
const top = (owner) => card(`${owner}_top`, 'Top', 'Sorcery', { owner });
const spellItem = (id, controller, name = 'Cultivate') => ({
  instanceId: id, card: card(`${id}_c`, name, 'Sorcery', { owner: controller }), controller, targetCardId: null, countered: false
});

const controllers = (state) => state.stack.map(item => item.controller);
// The shared fixture eliminates ai2/ai3 only; the `ai` seat's departure is
// stamped here (a fresh `seats` object — the record shape of §2.1).
const withEliminated = (state, seat) => ({
  ...state,
  seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } }
});

describe('the each-upkeep / each-end-step cross pass walks every live seat', () => {
  it("Koma on ai3 makes a Coil on EVERY seat's upkeep, on ai3's field", () => {
    ['player', 'ai', 'ai2', 'ai3'].forEach(seat => {
      const state = fourSeatState({ activePlayer: seat, ai3Battlefield: [koma('ai3')] });
      const res = emitEvent(state, { type: 'upkeep', controller: seat }, {});
      expect(res.fired, seat).toContain('Koma, Cosmos Serpent');
      expect(res.state.ai3Battlefield.filter(c => c.name === "Koma's Coil"), seat).toHaveLength(1);
      expect(res.state.playerBattlefield, seat).toHaveLength(0);
      expect(res.state.aiBattlefield, seat).toHaveLength(0);
      expect(res.state.ai2Battlefield, seat).toHaveLength(0);
      expect(res.state.stack, seat).toHaveLength(0);
    });
  });

  it("three \"each opponent's upkeep\" permanents stack in APNAP order on ai's upkeep, each item's subjectController the step owner", () => {
    const state = fourSeatState({
      activePlayer: 'ai',
      playerBattlefield: [sheoldred('player')], ai2Battlefield: [sheoldred('ai2')], ai3Battlefield: [sheoldred('ai3')],
      aiBattlefield: [bear('ai')]
    });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    // apnapOrder from ai is [ai, ai2, ai3, player]; the step owner is skipped.
    expect(controllers(res.state)).toEqual(['ai2', 'ai3', 'player']);
    res.state.stack.forEach(item => {
      expect(item.triggerContext.subjectController).toBe('ai');
      expect(item.card.rulesText).toMatch(/each opponent's upkeep/);
      expect(item.card.rulesText).not.toMatch(/your upkeep/);
    });
    expect(res.state.logHistory.at(-1)).toMatch(/Sheoldred, Whispering One.*upkeep trigger/);
  });

  it('a seat that has left the game is skipped by the cross pass', () => {
    const state = fourSeatState({
      activePlayer: 'ai',
      playerBattlefield: [sheoldred('player')], ai2Battlefield: [sheoldred('ai2')], ai3Battlefield: [sheoldred('ai3')]
    }, { eliminated: ['ai3'] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect(controllers(res.state)).toEqual(['ai2', 'player']);
  });

  it("a Curse on ai2 attached to the human fires on the human's upkeep, for ai2, and on nobody else's", () => {
    const curse = perm('ai2', 'Curse of the Bloody Tome', 'Enchantment — Aura Curse', CURSE_TEXT, { attachedToPlayer: 'player' });
    const state = fourSeatState({ activePlayer: 'player', ai2Battlefield: [curse] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(controllers(res.state)).toEqual(['ai2']);
    expect(res.state.stack[0].triggerContext.subjectController).toBe('player');
    expect(res.stacked).toEqual(['Curse of the Bloody Tome']);
    // Neither walk reaches it on another seat's upkeep. (Its controller's OWN
    // upkeep is the scan's business, untouched here: today's two-seat bus also
    // stacks a Curse on its controller's upkeep from the own-field scan, and
    // the enactor reads "enchanted player's upkeep" — not this step's walks.)
    ['ai', 'ai3'].forEach(seat => {
      const other = emitEvent(fourSeatState({ activePlayer: seat, ai2Battlefield: [curse] }), { type: 'upkeep', controller: seat }, {});
      expect(other.state.stack, seat).toHaveLength(0);
    });
  });

  it("Archfiend on ai is ONE item at ai2's end step with subjectController ai2 — none for the other seats at that step, none at ai's own", () => {
    const board = { aiBattlefield: [archfiend('ai')], playerBattlefield: [bear('player')], ai2Battlefield: [bear('ai2')], ai3Battlefield: [bear('ai3')] };
    const atAi2 = emitEvent(fourSeatState({ ...board, activePlayer: 'ai2' }), { type: 'endStep', controller: 'ai2' }, {});
    expect(atAi2.state.stack).toHaveLength(1);
    expect(atAi2.state.stack[0]).toMatchObject({
      controller: 'ai',
      card: { name: 'Archfiend of Depravity End Step Trigger' },
      triggerContext: { eventType: 'endStep', subjectController: 'ai2' }
    });
    const atPlayer = emitEvent(fourSeatState({ ...board, activePlayer: 'player' }), { type: 'endStep', controller: 'player' }, {});
    expect(atPlayer.state.stack).toHaveLength(1);
    expect(atPlayer.state.stack[0].triggerContext.subjectController).toBe('player');
    const atAi3 = emitEvent(fourSeatState({ ...board, activePlayer: 'ai3' }), { type: 'endStep', controller: 'ai3' }, {});
    expect(atAi3.state.stack[0].triggerContext.subjectController).toBe('ai3');
    const atOwn = emitEvent(fourSeatState({ ...board, activePlayer: 'ai' }), { type: 'endStep', controller: 'ai' }, {});
    expect(atOwn.state.stack).toHaveLength(0);
  });

  it('two-seat regression: the cross pass is the one other seat, and the Curse pass its one Curse', () => {
    const state = twoSeatState({ activePlayer: 'ai', playerBattlefield: [sheoldred('player')], aiBattlefield: [bear('ai')] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect(controllers(res.state)).toEqual(['player']);
    expect(res.state.stack[0].triggerContext.subjectController).toBe('ai');
    const curse = perm('ai', 'Curse of the Bloody Tome', 'Enchantment — Aura Curse', CURSE_TEXT, { attachedToPlayer: 'player' });
    const cursed = emitEvent(twoSeatState({ aiBattlefield: [curse] }), { type: 'upkeep', controller: 'player' }, {});
    expect(controllers(cursed.state)).toEqual(['ai']);
    expect(cursed.state.stack[0].triggerContext.subjectController).toBe('player');
  });
});

describe('the observed walk', () => {
  it('visits every live seat from the active seat — and starts at the next live seat when the active seat has left', () => {
    const board = { playerBattlefield: [harvester('player')], ai2Battlefield: [harvester('ai2')], ai3Battlefield: [harvester('ai3')] };
    const live = emitEvent(fourSeatState({ ...board, activePlayer: 'ai' }),
      { type: 'dies', controller: 'ai', subject: bear('ai') }, {});
    expect(controllers(live.state)).toEqual(['ai2', 'ai3', 'player']);
    // The active seat has left mid-turn (CR 800.4: the turn continues without
    // it): the walk starts at the next live seat. Its own Harvester, still on
    // its field before the sweep, is never visited.
    const departed = emitEvent(withEliminated(fourSeatState({ ...board, aiBattlefield: [harvester('ai')], activePlayer: 'ai' }), 'ai'),
      { type: 'dies', controller: 'ai2', subject: bear('ai2') }, {});
    expect(controllers(departed.state)).toEqual(['ai2', 'ai3', 'player']);
    const fromPlayer = emitEvent(fourSeatState({ ...board, activePlayer: 'player' }),
      { type: 'dies', controller: 'ai', subject: bear('ai') }, {});
    expect(controllers(fromPlayer.state)).toEqual(['player', 'ai2', 'ai3']);
  });

  it('a listener controlled by a seat that has left the game never fires; its live neighbour does', () => {
    // ai3 has left but the sweep has not yet cleared its field (the fixture
    // leaves the Blood Artist there): the walk must not visit it.
    const state = fourSeatState({
      activePlayer: 'ai', aiBattlefield: [bloodArtist('ai')], ai3Battlefield: [bloodArtist('ai3')]
    }, { eliminated: ['ai3'] });
    const res = emitEvent(state, { type: 'dies', controller: 'ai2', subject: bear('ai2') }, {});
    expect(res.fired).toEqual(['Blood Artist']);
    expect(res.state.aiLife).toBe(41);
    expect(res.state.ai3Life).toBe(40);
    expect(res.state.logHistory.filter(l => l.includes('AI3 gains'))).toHaveLength(0);
  });

  it("a departed seat's own trigger never goes on the stack (the subject half)", () => {
    const reaper = perm('ai3', 'Solemn Simulacrum', 'Artifact Creature — Golem',
      'When Solemn Simulacrum enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen Solemn Simulacrum dies, you may draw a card.',
      { power: '2', toughness: '2' });
    const state = fourSeatState({ activePlayer: 'ai' }, { eliminated: ['ai3'] });
    const res = emitEvent(state, { type: 'dies', controller: 'ai3', subject: reaper }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('two-seat regression: the observed order is [active, other] for either active seat', () => {
    const board = { playerBattlefield: [harvester('player')], aiBattlefield: [harvester('ai')] };
    const aiActive = emitEvent(twoSeatState({ ...board, activePlayer: 'ai' }),
      { type: 'dies', controller: 'player', subject: bear('player') }, {});
    expect(controllers(aiActive.state)).toEqual(['ai', 'player']);
    const playerActive = emitEvent(twoSeatState({ ...board, activePlayer: 'player' }),
      { type: 'dies', controller: 'ai', subject: bear('ai') }, {});
    expect(controllers(playerActive.state)).toEqual(['player', 'ai']);
  });
});

describe('a seat that has left the game controls no trigger, in every mode (§7 clause 5)', () => {
  const ARENA_TEXT = 'At the beginning of your upkeep, you draw a card and you lose 1 life.';
  const arena = (owner) => perm(owner, 'Phyrexian Arena', 'Enchantment', ARENA_TEXT);
  const decree = (owner) => realCard('decree of savagery', { instanceId: `${owner}_decree`, owner });

  it("scan mode: a departed step owner's own field scans nothing (Phyrexian Arena on ai3)", () => {
    const state = fourSeatState({ activePlayer: 'ai3', ai3Battlefield: [arena('ai3')], ai3Library: [top('ai3')] }, { eliminated: ['ai3'] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai3' }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
    expect(res.state.ai3Life).toBe(40);
    expect(res.state.ai3Library).toHaveLength(1);
    expect(res.state.stack).toHaveLength(0);
    expect(res.state.logHistory.filter(l => l.includes('Phyrexian Arena'))).toHaveLength(0);
  });

  it('subject mode: a departed seat cycling a card stacks nothing (Decree of Savagery)', () => {
    const state = fourSeatState({ activePlayer: 'ai', ai3Graveyard: [decree('ai3')], aiBattlefield: [bear('ai')] }, { eliminated: ['ai3'] });
    const res = emitEvent(state, { type: 'cycle', controller: 'ai3', subject: decree('ai3') }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('two-seat regression: the live seat still scans and still cycles as before', () => {
    const upkeep = emitEvent(twoSeatState({ activePlayer: 'ai', aiBattlefield: [arena('ai')], aiLibrary: [top('ai')] }),
      { type: 'upkeep', controller: 'ai' }, {});
    expect(upkeep.fired).toEqual(['Phyrexian Arena']);
    expect(upkeep.state.aiLife).toBe(39);
    expect(upkeep.state.aiHand).toHaveLength(1);
    const cycled = emitEvent(twoSeatState({ activePlayer: 'ai', aiGraveyard: [decree('ai')], aiBattlefield: [bear('ai')] }),
      { type: 'cycle', controller: 'ai', subject: decree('ai') }, {});
    expect(cycled.stacked).toEqual(['Decree of Savagery']);
    expect(cycled.state.stack[0].card.name).toBe('Decree of Savagery Cycle Trigger');
  });
});

describe('the intervention fork asks the actor\'s KIND, and an AI seat pays from its own pool', () => {
  it("Rhystic Study on ai2 taxes the human's spell with a taxChoice naming ai2", () => {
    const state = fourSeatState({ ai2Battlefield: [rhystic('ai2')], ai2Library: [top('ai2')] });
    const res = pushSpellToStack(state, spellItem('sp1', 'player'), {});
    expect(res.state.pendingTaxRequests).toEqual([{
      type: 'taxChoice',
      cardName: 'Rhystic Study',
      // The listener itself (play report 2026-09-22): a compiled tax is
      // compiled back from it at the answer.
      listenerId: state.ai2Battlefield[0].instanceId,
      listenerController: 'ai2',
      cost: { generic: 1 },
      prompt: 'Rhystic Study: pay {1} for your spell, or AI2 draws a card.',
      subjectName: 'Cultivate',
      // EDHREC cluster 272 — the taxed spell itself (Wandering Archaic's copy).
      subjectId: 'sp1_c'
    }]);
    expect(res.state.ai2Hand).toHaveLength(0);
    expect(res.state.stack.map(s => s.card.name)).toEqual(['Cultivate']);
  });

  it("ai3's spell goes through the policy: floating mana pays from ai3's pool, an empty pool declines and ai2 draws", () => {
    const paying = fourSeatState({
      ai2Battlefield: [rhystic('ai2')], ai2Library: [top('ai2')], ai3ManaPool: { G: 2, U: 0 }
    });
    const paid = pushSpellToStack(paying, spellItem('sp2', 'ai3', 'Brainstorm'), {});
    expect(paid.fired).toEqual(['Rhystic Study']);
    expect(paid.state.ai3ManaPool).toEqual({ G: 1, U: 0 });
    expect(paid.state.ai2Hand).toHaveLength(0);
    expect(paid.state.pendingTaxRequests || []).toHaveLength(0);
    expect(paid.state.logHistory).toContain('[Intervention] AI3 pays {1} for "Rhystic Study".');
    // The other pools are untouched.
    expect(paid.state.aiManaPool).toEqual(paying.aiManaPool);
    expect(paid.state.playerManaPool).toEqual(paying.playerManaPool);

    const broke = fourSeatState({ ai2Battlefield: [rhystic('ai2')], ai2Library: [top('ai2')], ai3ManaPool: {} });
    const declined = pushSpellToStack(broke, spellItem('sp3', 'ai3', 'Brainstorm'), {});
    expect(declined.fired).toEqual(['Rhystic Study']);
    expect(declined.state.logHistory).toContain('[Intervention] AI3 declines to pay for "Rhystic Study".');
    expect(declined.state.logHistory).toContain('[Rhystic Study] Tax declined — AI2 draws a card.');
    expect(declined.state.pendingTaxRequests || []).toHaveLength(0);
    // Verify the actual draw and all untouched hands. A function spy across
    // the engine's module cycles can miss a call through an unwrapped import.
    expect(declined.state.ai2Hand.map(c => c.instanceId)).toEqual(['ai2_top']);
    for (const side of ['player', 'ai', 'ai3']) {
      expect(declined.state[side + 'Hand']).toEqual(broke[side + 'Hand']);
      expect(declined.state[side + 'Library']).toEqual(broke[side + 'Library']);
    }
    expect(declined.state.ai2Library).toHaveLength(0);
  });

  it("an AI playing the human's chair takes the policy too (the named change: it used to get the human's request)", () => {
    const state = twoSeatState({
      seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'jace' } },
      aiBattlefield: [rhystic('ai')], aiLibrary: [top('ai')], playerManaPool: { U: 1 }
    });
    const res = pushSpellToStack(state, spellItem('sp4', 'player'), {});
    expect(res.state.pendingTaxRequests || []).toHaveLength(0);
    expect(res.state.playerManaPool).toEqual({ U: 0 });
    expect(res.state.logHistory).toContain('[Intervention] PLAYER pays {1} for "Rhystic Study".');
  });

  it('two-seat regression: the request and the AI-payer branch deep-equal the pre-step values', () => {
    const human = pushSpellToStack(twoSeatState({ aiBattlefield: [rhystic('ai')], aiLibrary: [top('ai')] }),
      spellItem('sp5', 'player'), {});
    expect(human.state.pendingTaxRequests).toEqual([{
      type: 'taxChoice',
      cardName: 'Rhystic Study',
      listenerId: human.state.aiBattlefield[0].instanceId,
      listenerController: 'ai',
      cost: { generic: 1 },
      prompt: 'Rhystic Study: pay {1} for your spell, or AI draws a card.',
      subjectName: 'Cultivate',
      subjectId: 'sp5_c'
    }]);
    const ai = pushSpellToStack(twoSeatState({ playerBattlefield: [rhystic('player')], playerLibrary: [top('player')], aiManaPool: { G: 2 } }),
      spellItem('sp6', 'ai', 'Brainstorm'), {});
    expect(ai.state.aiManaPool).toEqual({ G: 1 });
    expect(ai.state.playerHand).toHaveLength(0);
    expect(ai.state.logHistory).toContain('[Intervention] AI pays {1} for "Rhystic Study".');
    const declined = pushSpellToStack(twoSeatState({ playerBattlefield: [rhystic('player')], playerLibrary: [top('player')], aiManaPool: {} }),
      spellItem('sp7', 'ai', 'Brainstorm'), {});
    expect(declined.state.playerHand).toHaveLength(1);
    expect(declined.state.logHistory).toContain('[Intervention] AI declines to pay for "Rhystic Study".');
  });
});

describe('observesAttack — the defender arms', () => {
  const miasma = (owner) => perm(owner, 'Hissing Miasma', 'Enchantment', MIASMA_TEXT);
  const lich = (owner) => perm(owner, 'Calculating Lich', 'Creature — Zombie Wizard', LICH_TEXT, { power: '4', toughness: '4' });

  it('"attacks you" fires for the defender only', () => {
    const board = { ai2Battlefield: [miasma('ai2')], ai3Battlefield: [miasma('ai3')], playerBattlefield: [bear('player')] };
    const atAi2 = emitEvent(fourSeatState(board), { type: 'attack', controller: 'player', subject: bear('player'), defender: 'ai2' }, {});
    // EDHREC cluster 158 — "its controller" is the attacker's controller now,
    // so the trigger resolves inline rather than waiting on the stack: the
    // attacking player loses the life.
    expect([...atAi2.stacked, ...atAi2.fired]).toEqual(['Hissing Miasma']);
    expect(atAi2.state.playerLife).toBe(39);
    const atAi = emitEvent(fourSeatState(board), { type: 'attack', controller: 'player', subject: bear('player'), defender: 'ai' }, {});
    expect([...atAi.stacked, ...atAi.fired]).toEqual([]);
    expect(atAi.state.stack).toHaveLength(0);
  });

  it('"attacks one of your opponents" fires for every seat but the defender and the attacker\'s own', () => {
    const board = { ai2Battlefield: [lich('ai2')], ai3Battlefield: [lich('ai3')], playerBattlefield: [bear('player')] };
    const res = emitEvent(fourSeatState(board), { type: 'attack', controller: 'player', subject: bear('player'), defender: 'ai3' }, {});
    expect(controllers(res.state)).toEqual(['ai2']);
  });

  it('two-seat regression: without a stamped defender the tail is NOT read — the clause fires for every attacker, as before this step', () => {
    // The plan's letter (2B: "absent → today's controller inequality only",
    // §0.3: no un-named two-seat rules change): until step 2C stamps the
    // defender on the attack event, Hissing Miasma and Calculating Lich fire
    // for the human's attack AND for their controller's own — byte-identical
    // to the bus at the wave-2 base. The one other seat is deliberately NOT
    // inferred. (Once 2C's stamp lands, the arms below read it and these two
    // wordings change at two seats — a named fix for the wave record.)
    const theirs = emitEvent(twoSeatState({ aiBattlefield: [miasma('ai'), bear('ai')], playerBattlefield: [bear('player')] }),
      { type: 'attack', controller: 'player', subject: bear('player') }, {});
    expect([...theirs.stacked, ...theirs.fired]).toEqual(['Hissing Miasma']);
    const own = emitEvent(twoSeatState({ aiBattlefield: [miasma('ai'), bear('ai')] }),
      { type: 'attack', controller: 'ai', subject: bear('ai') }, {});
    expect([...own.stacked, ...own.fired]).toEqual(['Hissing Miasma']);
    const mine = emitEvent(twoSeatState({ playerBattlefield: [lich('player'), bear('player')] }),
      { type: 'attack', controller: 'player', subject: bear('player') }, {});
    expect(mine.stacked).toEqual(['Calculating Lich']);
    const incoming = emitEvent(twoSeatState({ playerBattlefield: [lich('player')], aiBattlefield: [bear('ai')] }),
      { type: 'attack', controller: 'ai', subject: bear('ai') }, {});
    expect(incoming.stacked).toEqual(['Calculating Lich']);
  });

  it('at two seats WITH a stamped defender the arms read it (what 2C\'s stamp turns on)', () => {
    const board = { aiBattlefield: [miasma('ai'), lich('ai'), bear('ai')], playerBattlefield: [bear('player')] };
    const atAi = emitEvent(twoSeatState(board), { type: 'attack', controller: 'player', subject: bear('player'), defender: 'ai' }, {});
    expect([...atAi.stacked, ...atAi.fired]).toEqual(['Hissing Miasma']);
    const atPlayer = emitEvent(twoSeatState(board), { type: 'attack', controller: 'ai', subject: bear('ai'), payload: { defender: 'player' } }, {});
    expect(atPlayer.stacked).toEqual(['Calculating Lich']);
  });

  it('regression: "a creature an opponent controls attacks" (Kazuul) is not an observed wording — as before this step', () => {
    const kazuul = perm('ai', 'Kazuul, Tyrant of the Cliffs', 'Legendary Creature — Ogre Warrior',
      "Whenever a creature an opponent controls attacks, if it's attacking you and its controller doesn't pay {3}, you create a 3/3 red Ogre creature token.",
      { power: '5', toughness: '4' });
    const res = emitEvent(twoSeatState({ aiBattlefield: [kazuul], playerBattlefield: [bear('player')] }),
      { type: 'attack', controller: 'player', subject: bear('player'), defender: 'ai' }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('two-seat regression: the "you control" qualifier and the self form are unchanged', () => {
    const mentor = perm('player', 'Mentor of the Meek', 'Creature — Human Soldier', 'Whenever a creature you control attacks, draw a card.');
    const knight = card('player_knight', 'Knight', 'Creature — Knight', { owner: 'player', power: '2', toughness: '2' });
    const res = emitEvent(twoSeatState({ playerBattlefield: [mentor, knight], playerLibrary: [top('player')] }),
      { type: 'attack', controller: 'player', subject: knight }, {});
    expect(res.fired).toEqual(['Mentor of the Meek']);
    expect(res.state.playerHand).toHaveLength(1);
    const theirs = emitEvent(twoSeatState({ playerBattlefield: [mentor], aiBattlefield: [bear('ai')] }),
      { type: 'attack', controller: 'ai', subject: bear('ai') }, {});
    expect(theirs.fired).toEqual([]);
  });
});

describe('emitPermanentLeft — leaving the game is not dying (CR 700.4)', () => {
  const siege = (owner) => perm(owner, 'Outpost Siege', 'Enchantment', SIEGE_TEXT, { chosenMode: 'Dragons' });
  // A creature ai3 owns that ai controls; ai3 leaves the game and step 2D
  // announces the departure with `leftGame`.
  const stolen = () => card('ai3_stolen', 'Grizzly Bears', 'Creature — Bear', { owner: 'ai3', controller: 'ai', power: '2', toughness: '2' });

  it('is seen by a leaves-the-battlefield observer and not by Blood Artist', () => {
    const state = fourSeatState({ activePlayer: 'ai', aiBattlefield: [siege('ai')], playerBattlefield: [bloodArtist('player')] });
    const res = emitPermanentLeft(state, stolen(), 'ai', { leftGame: true });
    expect(res.stacked).toEqual(['Outpost Siege']);
    expect(res.fired).toEqual([]);
    expect(res.state.playerLife).toBe(40);
    expect(res.state.aiLife).toBe(40);
    expect(res.state.ai3Life).toBe(40);
    expect(res.state.stack).toHaveLength(1);
    expect(res.state.stack[0].triggerContext).toMatchObject({ eventType: 'leavesBattlefield', payload: { leftGame: true } });
  });

  it("the departing seat's own observers never fire — even before its record is written (2D may emit mid-sequence)", () => {
    // ai3 is leaving; its Siege is still on its field and `seats.ai3` says
    // nothing yet. Its own creature leaves the game: no item for ai3, and ai's
    // Siege stays quiet too (the bear was never ai's).
    const state = fourSeatState({ activePlayer: 'ai', aiBattlefield: [siege('ai')], ai3Battlefield: [siege('ai3')] });
    const own = emitPermanentLeft(state, bear('ai3'), 'ai3', { leftGame: true });
    expect(own.stacked).toEqual([]);
    expect(own.fired).toEqual([]);
    expect(own.state.stack).toHaveLength(0);
    // The creature ai3 OWNED but ai CONTROLLED: the departing seat is read off
    // the owner, so ai3's Siege is still skipped while ai's fires for it.
    const stolenAway = emitPermanentLeft(state, stolen(), 'ai', { leftGame: true });
    expect(controllers(stolenAway.state)).toEqual(['ai']);
    expect(stolenAway.stacked).toEqual(['Outpost Siege']);
    // `leftGame: '<seatId>'` names the seat explicitly — the same answer.
    const named = emitPermanentLeft(state, stolen(), 'ai', { leftGame: 'ai3' });
    expect(controllers(named.state)).toEqual(['ai']);
    // The stored payload carries the flag only; the seat is nowhere in state.
    expect(stolenAway.state.stack[0].triggerContext.payload).toEqual({ leftGame: true });
    expect(JSON.stringify(stolenAway.state.stack[0])).not.toContain('departed');
  });

  it('a `dies` flagged leftGame is refused whole, registry observers included', () => {
    const state = fourSeatState({ activePlayer: 'ai', playerBattlefield: [bloodArtist('player')] });
    const res = emitEvent(state, { type: 'dies', controller: 'ai', subject: stolen(), leftGame: true }, {});
    expect(res.fired).toEqual([]);
    expect(res.state).toBe(state);
  });

  it('regression: a plain departure still dies AND leaves, at four seats and at two', () => {
    const four = emitPermanentLeft(
      fourSeatState({ activePlayer: 'ai', aiBattlefield: [siege('ai')], playerBattlefield: [bloodArtist('player')] }),
      stolen(), 'ai', {});
    expect(four.fired).toEqual(['Blood Artist']);
    expect(four.stacked).toEqual(['Outpost Siege']);
    // "Target player" is the person's to choose (CR 603.3d).
    expect(four.state.pendingPlayerChoice).toMatchObject({ controller: 'player', purpose: 'drain', among: ['player', 'ai', 'ai2', 'ai3'] });
    expect(four.state.stack[0].triggerContext.payload).toEqual({departureZone:'graveyard'});
    const two = emitPermanentLeft(
      twoSeatState({ activePlayer: 'ai', aiBattlefield: [siege('ai')], playerBattlefield: [bloodArtist('player')] }),
      bear('ai'), 'ai', {});
    expect(two.fired).toEqual(['Blood Artist']);
    expect(two.stacked).toEqual(['Outpost Siege']);
    expect(two.state.playerLife).toBe(41);
    expect(two.state.aiLife).toBe(39);
  });
});

describe('audiencesFor — an audience is a list of live seats', () => {
  const state = (over = {}, opts) => fourSeatState({ activePlayer: 'ai', ...over }, opts);
  const seatsOfResult = (res) => res.seats;

  it("scope:'each' is every live opponent in APNAP order, an eliminated seat excluded", () => {
    expect(seatsOfResult(audiencesFor({ who: 'opponent', scope: 'each' }, { controller: 'player', state: state() })))
      .toEqual(['ai', 'ai2', 'ai3']);
    expect(seatsOfResult(audiencesFor({ who: 'opponent', scope: 'each' }, { controller: 'ai2', state: state() })))
      .toEqual(['ai', 'ai3', 'player']);
    expect(seatsOfResult(audiencesFor({ who: 'opponent', scope: 'each' }, { controller: 'player', state: state({}, { eliminated: ['ai3'] }) })))
      .toEqual(['ai', 'ai2']);
  });

  it("scope:'target' is the chosen seat, or a refusal with a reason when that seat has left", () => {
    expect(audiencesFor({ who: 'opponent', scope: 'target' }, { controller: 'player', state: state(), chosenSeat: 'ai2' }))
      .toEqual({ seats: ['ai2'] });
    const gone = audiencesFor({ who: 'opponent', scope: 'target' }, { controller: 'player', state: state({}, { eliminated: ['ai3'] }), chosenSeat: 'ai3' });
    expect(gone.seats).toEqual([]);
    expect(gone.reason).toMatch(/AI3 has left the game/);
    // No chosen seat: several live opponents is a choice the caller must make
    // (`among`, in turn order after the controller); a `choose` hook answers it.
    const open = audiencesFor({ who: 'opponent', scope: 'target' }, { controller: 'ai', state: state() });
    expect(open).toMatchObject({ needsChoice: true, among: ['ai2', 'ai3', 'player'], seats: ['ai2', 'ai3', 'player'] });
    expect(audiencesFor({ who: 'opponent', scope: 'target' }, { controller: 'ai', state: state(), choose: () => 'ai3' }))
      .toEqual({ seats: ['ai3'] });
    // One live opponent needs no choice.
    expect(audiencesFor({ who: 'opponent', scope: 'target' }, { controller: 'player', state: state({}, { eliminated: ['ai2', 'ai3'] }) }))
      .toEqual({ seats: ['ai'] });
  });

  it("scope:'defending' is the stamped defender, else the attacked seats (a choice when several), else a refusal outside combat", () => {
    expect(audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai3', state: state(), defender: 'ai2' }))
      .toEqual({ seats: ['ai2'] });
    const two = audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai3', state: state(), attackedSeats: ['player', 'ai2'] });
    expect(two).toMatchObject({ seats: ['ai2', 'player'], among: ['ai2', 'player'], needsChoice: true });
    expect(two.reason).toMatch(/defending player/);
    expect(audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai3', state: state(), attackedSeats: ['ai2'] }))
      .toEqual({ seats: ['ai2'] });
    const outside = audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai3', state: state() });
    expect(outside).toEqual({ seats: [], reason: 'there is no defending player' });
    // A stamped defender that has left the game refuses, never defaults.
    const departed = audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'player', state: state({}, { eliminated: ['ai2'] }), defender: 'ai2' });
    expect(departed.seats).toEqual([]);
    expect(departed.reason).toMatch(/AI2 has left the game/);
    // Derived from the board when no list is given: a stamped attacker, and
    // an unstamped one at a two-seat table (the sole opponent).
    const stamped = state({ playerBattlefield: [{ ...bear('player'), attacking: true, attackingPlayer: 'ai2' }] });
    expect(audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai3', state: stamped })).toEqual({ seats: ['ai2'] });
    const twoSeat = twoSeatState({ playerBattlefield: [{ ...bear('player'), attacking: true }] });
    expect(audiencesFor({ who: 'opponent', scope: 'defending' }, { controller: 'ai', state: twoSeat })).toEqual({ seats: ['ai'] });
    // 'damaged' reads the damaged seat first.
    expect(audiencesFor({ who: 'opponent', scope: 'damaged' }, { controller: 'ai3', state: state(), damaged: 'player', defender: 'ai2' }))
      .toEqual({ seats: ['player'] });
  });

  it("scope:'all' / who:'each' is every live seat including the caster; 'target player' may name self", () => {
    expect(audiencesFor({ who: 'each', scope: 'all' }, { controller: 'ai2', state: state() })).toEqual({ seats: ['ai', 'ai2', 'ai3', 'player'] });
    expect(audiencesFor({ who: 'each' }, { controller: 'ai2', state: withEliminated(state(), 'ai') })).toEqual({ seats: ['ai2', 'ai3', 'player'] });
    expect(audiencesFor({ who: 'target', scope: 'player' }, { controller: 'ai2', state: state(), chosenSeat: 'ai2' })).toEqual({ seats: ['ai2'] });
    expect(audiencesFor({ who: 'target', scope: 'player' }, { controller: 'ai2', state: state() }))
      .toMatchObject({ needsChoice: true, among: ['ai', 'ai2', 'ai3', 'player'] });
  });

  it('the legacy bare who:opponent is the sole opponent as a list, and a refusal at several; the rest address the controller', () => {
    expect(audiencesFor({ who: 'opponent' }, { controller: 'player', state: twoSeatState() })).toEqual({ seats: ['ai'] });
    expect(audiencesFor({ who: 'opponent' }, { controller: 'ai' })).toEqual({ seats: ['player'] });
    const several = audiencesFor({ who: 'opponent' }, { controller: 'player', state: state() });
    expect(several.seats).toEqual([]);
    expect(several.reason).toMatch(/no single opponent/);
    expect(audiencesFor({ who: 'you' }, { controller: 'ai3', state: state() })).toEqual({ seats: ['ai3'] });
    expect(audiencesFor({}, { controller: 'ai2', state: state() })).toEqual({ seats: ['ai2'] });
    expect(audiencesFor({ who: 'ai3' }, { controller: 'player', state: state() })).toEqual({ seats: ['ai3'] });
    expect(audiencesFor({ who: 'facingOpponent' }, { controller: 'player', state: state() }).seats).toEqual([]);
    // A controller that has left the game addresses nobody.
    expect(audiencesFor({ who: 'you' }, { controller: 'ai3', state: state({}, { eliminated: ['ai3'] }) }).reason).toMatch(/AI3 has left/);
  });

  it("who:'targetController' scans every seat's zones", () => {
    const four = state({ ai3Battlefield: [bear('ai3', 'ai3_target')] });
    expect(audiencesFor({ who: 'targetController' }, { controller: 'player', state: four, targetId: 'ai3_target' })).toEqual({ seats: ['ai3'] });
    const gone = state({ ai2Graveyard: [{ ...bear('ai2', 'ai2_gone'), controller: 'ai2' }] });
    expect(audienceFor('targetController', { controller: 'player', state: gone, targetId: 'ai2_gone' })).toBe('ai2');
    expect(audiencesFor({ who: 'targetController' }, { controller: 'player', state: four, targetId: 'nope' })).toEqual({ seats: [], reason: 'there is no such player' });
  });
});

describe('audienceFor (singular) — two-seat regression and the state-aware opponent', () => {
  it("'opponent' is the one other seat at two seats and state-less, and null when several are live", () => {
    expect(audienceFor('opponent', { controller: 'player', state: twoSeatState() })).toBe('ai');
    expect(audienceFor('opponent', { controller: 'ai', state: twoSeatState() })).toBe('player');
    expect(audienceFor('opponent', { controller: 'player' })).toBe('ai');
    expect(audienceFor('opponent', { controller: 'ai' })).toBe('player');
    expect(audienceFor('opponent', { controller: 'player', state: fourSeatState() })).toBeNull();
    expect(audienceFor('opponent', { controller: 'player', state: fourSeatState({}, { eliminated: ['ai2', 'ai3'] }) })).toBe('ai');
  });

  it('the other tags are unchanged: you/each/target → the controller, a seat id → itself, targetController → the lookup', () => {
    expect(audienceFor('you', { controller: 'ai' })).toBe('ai');
    expect(audienceFor('each', { controller: 'ai' })).toBe('ai');
    expect(audienceFor('target', { controller: 'player' })).toBe('player');
    expect(audienceFor(undefined, { controller: 'ai' })).toBe('ai');
    expect(audienceFor('player', { controller: 'ai' })).toBe('player');
    expect(audienceFor('ai2', { controller: 'ai' })).toBe('ai2');
    expect(audienceFor('targetController', { controller: 'ai' })).toBeNull();
    const two = twoSeatState({ aiBattlefield: [bear('ai', 'ai_t')], playerExile: [{ ...bear('player', 'p_x'), controller: 'player' }] });
    expect(audienceFor('targetController', { controller: 'ai', state: two, targetId: 'ai_t' })).toBe('ai');
    expect(audienceFor('targetController', { controller: 'ai', state: two, targetId: 'p_x' })).toBe('player');
  });
});
