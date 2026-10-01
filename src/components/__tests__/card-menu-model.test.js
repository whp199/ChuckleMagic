// 0.28.0 — the card menu's model: what the human can do with one card, here,
// now (cardMenuModel.js). Reported: the old icon menu "is ugly and doesn't
// respect context" — Attack and Block in a main phase, Tap on an opponent's
// land, the manual tools with the rules enforced.

import { describe, it, expect } from 'vitest';
import { cardMenuModel, manaOptionsText, handAbilityVerb } from '../cardMenuModel';
import { twoSeatState, fourSeatState, human, perm, basic } from '../../engine/__tests__/deckd.fixture';

const items = (model) => model.sections.flatMap(s => s.items);
const item = (model, key) => items(model).find(i => i.key === key);
const keys = (model) => items(model).map(i => i.key);

const bolt = perm('player', 'bolt', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.', manaCost: '{R}' });
const divination = perm('player', 'div', 'Divination', 'Sorcery', { rulesText: 'Draw two cards.', manaCost: '{2}{U}' });
const forestInHand = basic('player', 'hforest', 'Forest', 'G');
const bears = (owner, id = 'bears', over = {}) => perm(owner, id, 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', manaCost: '{1}{G}', ...over });

// The human's own main phase, holding priority, nothing on the stack.
const myMain = (over = {}) => twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });

describe('a card in hand', () => {
  it('offers the land play and the cast, each with its gate', () => {
    const s = myMain({ playerHand: [forestInHand, divination, bolt] });
    const land = cardMenuModel(s, { card: forestInHand, zone: 'hand' });
    expect(item(land, 'play_land')).toMatchObject({ domId: 'btn-cast-player_hforest', label: 'Play land', reason: null });
    expect(item(cardMenuModel(s, { card: divination, zone: 'hand' }), 'cast')).toMatchObject({ domId: 'btn-cast-player_div', label: 'Cast', detail: '{2}{U}', reason: null });
    const used = cardMenuModel({ ...s, landsPlayedThisTurn: 1 }, { card: forestInHand, zone: 'hand' });
    expect(item(used, 'play_land').reason).toMatch(/already played a land/);
  });
  it('on the opponent’s turn the instant is castable and the sorcery says why not', () => {
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'main1', playerHand: [divination, bolt, forestInHand] });
    expect(item(cardMenuModel(s, { card: bolt, zone: 'hand' }), 'cast').reason).toBeNull();
    expect(item(cardMenuModel(s, { card: divination, zone: 'hand' }), 'cast').reason).toMatch(/your own turn/);
    expect(item(cardMenuModel(s, { card: forestInHand, zone: 'hand' }), 'play_land').reason).toBeTruthy();
  });
  it('the manual Discard is sandbox-only', () => {
    const s = myMain({ playerHand: [divination] });
    expect(keys(cardMenuModel(s, { card: divination, zone: 'hand' }))).not.toContain('discard');
    const sandbox = cardMenuModel(s, { card: divination, zone: 'hand', sandbox: true });
    expect(item(sandbox, 'discard')).toMatchObject({ domId: 'btn-discard-player_div' });
    expect(items(sandbox).every(i => !i.reason)).toBe(true);
  });
  it('a hand ability is named by its printed keyword and gated like its handler', () => {
    const abomination = perm('player', 'abom', 'Twisted Abomination', 'Creature — Zombie Mutant', {
      manaCost: '{5}{B}', rulesText: '{B}: Regenerate Twisted Abomination.\nSwampcycling {2} ({2}, Discard this card: Search your library for a Swamp card, reveal it, put it into your hand, then shuffle.)'
    });
    const m = cardMenuModel(myMain({ playerHand: [abomination] }), { card: abomination, zone: 'hand' });
    expect(item(m, 'hand_ability:0')).toMatchObject({ domId: 'btn-cycle-player_abom', label: 'Swampcycling', detail: '{2}, Discard this card', title: 'Swampcycling — {2}, Discard this card' });
    expect(handAbilityVerb({ keyword: 'channel' })).toBe('Channel');
    expect(handAbilityVerb({ kind: 'mana' })).toBe('Exile for mana');
  });
  it('a ghost card from a land-only permission offers no cast', () => {
    const s = myMain();
    expect(keys(cardMenuModel(s, { card: divination, zone: 'hand', ghostZone: 'graveyard', landPlayOnly: true }))).not.toContain('cast');
    expect(item(cardMenuModel(s, { card: forestInHand, zone: 'hand', ghostZone: 'graveyard', landPlayOnly: true }), 'play_land').label).toBe('Play from graveyard');
  });
  it('a seat the human is not playing offers only what can be looked at', () => {
    const s = { ...myMain({ playerHand: [divination] }), seats: { player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } } };
    expect(cardMenuModel(s, { card: divination, zone: 'hand' }).sections).toEqual([]);
  });
});

describe('a permanent', () => {
  it('a mana source taps for its mana; a tapped one untaps only to take back what it floated', () => {
    const forest = basic('player', 'forest', 'Forest', 'G');
    const s = myMain({ playerBattlefield: [forest] });
    const m = cardMenuModel(s, { card: forest });
    expect(item(m, 'tap')).toMatchObject({ domId: 'btn-tap-player_forest', label: 'Tap for mana', detail: '{G}', reason: null });
    expect(m.primary).toBe('tap');
    const floatedForest = { ...forest, tapped: true, floatingFrom: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 } };
    expect(item(cardMenuModel(myMain({ playerBattlefield: [floatedForest] }), { card: floatedForest }), 'untap')).toMatchObject({ label: 'Untap', detail: 'take back {G}' });
    const spent = { ...forest, tapped: true };
    const none = cardMenuModel(myMain({ playerBattlefield: [spent] }), { card: spent });
    expect(none.sections).toEqual([]);
    expect(none.primary).toBeNull();
  });
  it('a creature offers no combat outside the declare steps and nothing manual', () => {
    const bear = bears('player');
    const m = cardMenuModel(myMain({ playerBattlefield: [bear] }), { card: bear });
    expect(keys(m)).toEqual([]);
  });
  it('in its own declare attackers step: Attack, or why not, or Remove from attack', () => {
    const bear = bears('player');
    const sick = bears('player', 'sick', { summoningSickness: true });
    const marked = bears('player', 'marked', { proposedAttack: true });
    const s = myMain({ currentPhase: 'declareAttackers', playerBattlefield: [bear, sick, marked] });
    expect(item(cardMenuModel(s, { card: bear }), 'attack')).toMatchObject({ domId: 'btn-attack-player_bears', label: 'Attack', reason: null });
    expect(item(cardMenuModel(s, { card: sick }), 'attack').reason).toMatch(/summoning sickness/);
    expect(item(cardMenuModel(s, { card: marked }), 'attack').label).toBe('Remove from attack');
    expect(keys(cardMenuModel({ ...s, attackersDeclared: true }, { card: bear }))).not.toContain('attack');
    // 0.51.0 — a double-click marks (or unmarks) the attacker; the
    // summoning-sick one has nothing enabled to run.
    expect(cardMenuModel(s, { card: bear }).primary).toBe('attack');
    expect(cardMenuModel(s, { card: marked }).primary).toBe('attack');
    expect(cardMenuModel(s, { card: sick }).primary).toBeNull();
  });
  it('when the human is attacked, in the declare blockers step: Block…, or why not, or Cancel block', () => {
    const attacker = bears('ai', 'attacker', { attacking: true, tapped: true });
    const mine = bears('player', 'mine');
    const tired = bears('player', 'tired', { tapped: true });
    const blocking = bears('player', 'blocking', { blocking: 'ai_attacker' });
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers',
      aiBattlefield: [attacker], playerBattlefield: [mine, tired, blocking] });
    expect(item(cardMenuModel(s, { card: mine }), 'block')).toMatchObject({ domId: 'btn-block-player_mine', label: 'Block…', reason: null });
    expect(item(cardMenuModel(s, { card: tired }), 'block').reason).toMatch(/tapped/);
    expect(item(cardMenuModel(s, { card: blocking }), 'block').label).toBe('Cancel block');
    expect(keys(cardMenuModel({ ...s, currentPhase: 'combatDamage' }, { card: mine }))).not.toContain('block');
    // 0.51.0 — a double-click arms (or cancels) the block; a tapped creature
    // has nothing enabled to run.
    expect(cardMenuModel(s, { card: mine }).primary).toBe('block');
    expect(cardMenuModel(s, { card: blocking }).primary).toBe('block');
    expect(cardMenuModel(s, { card: tired }).primary).toBeNull();
  });
  it('a mana creature: the combat shortcut in its windows, its tap everywhere else and in sandbox', () => {
    const elves = perm('player', 'elves', 'Llanowar Elves', 'Creature — Elf Druid', { power: '1', toughness: '1', manaCost: '{G}', rulesText: '{T}: Add {G}.' });
    expect(cardMenuModel(myMain({ playerBattlefield: [elves] }), { card: elves }).primary).toBe('tap');
    expect(cardMenuModel(myMain({ playerBattlefield: [elves] }), { card: elves, sandbox: true }).primary).toBe('tap');
    const declaring = myMain({ currentPhase: 'declareAttackers', playerBattlefield: [elves] });
    expect(cardMenuModel(declaring, { card: elves }).primary).toBe('attack');
    expect(cardMenuModel(declaring, { card: elves, sandbox: true }).primary).toBe('tap');
  });
  // 0.51.0 — the block shortcut asked only whether a Block item was
  // enabled, and Block… / Cancel block stay on the menu for the whole step,
  // so after Confirm Blocks a double-click on a blocking Llanowar Elves (to
  // float {G} for a trick) took its block back, and on an idle one armed a
  // late block. The shortcut belongs to the seat's OPEN window only.
  describe('a mana creature in the declare blockers step', () => {
    const elves = (id, over = {}) => perm('player', id, 'Llanowar Elves', 'Creature — Elf Druid', { power: '1', toughness: '1', manaCost: '{G}', rulesText: '{T}: Add {G}.', ...over });
    const attacker = bears('ai', 'attacker', { attacking: true, tapped: true, blockedBy: ['player_blocking'] });
    const blocking = elves('blocking', { blocking: 'ai_attacker' });
    const idle = elves('idle');
    const window = (over = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers',
      aiBattlefield: [attacker], playerBattlefield: [blocking, idle], ...over });
    const confirmed = (over = {}) => window({ blocksDeclared: true, blocksDeclaredBy: { player: true }, ...over });

    it('in your own open window a double-click arms (or cancels) the block — the menu still offers the tap beside it', () => {
      const m = cardMenuModel(window(), { card: idle });
      expect(m.primary).toBe('block');
      expect(item(m, 'tap')).toMatchObject({ label: 'Tap for mana', reason: null });
      expect(item(m, 'block')).toMatchObject({ label: 'Block…', reason: null });
      expect(cardMenuModel(window(), { card: blocking }).primary).toBe('block');
    });

    it('after Confirm Blocks the double-click taps for mana again; Block… and Cancel block stay on the menu', () => {
      const blockingMenu = cardMenuModel(confirmed(), { card: blocking });
      expect(blockingMenu.primary).toBe('tap');
      expect(item(blockingMenu, 'block').label).toBe('Cancel block');
      const idleMenu = cardMenuModel(confirmed(), { card: idle });
      expect(idleMenu.primary).toBe('tap');
      expect(item(idleMenu, 'block')).toMatchObject({ label: 'Block…', reason: null });
    });

    it('in the response rounds of the combat — a pump spell on the stack, the declare attackers round, damage — the tap', () => {
      const pump = { instanceId: 'ai_pump', name: 'Giant Growth', controller: 'ai', typeLine: 'Instant' };
      expect(cardMenuModel(confirmed({ stack: [pump] }), { card: blocking }).primary).toBe('tap');
      expect(cardMenuModel(confirmed({ stack: [pump] }), { card: idle }).primary).toBe('tap');
      const attackRound = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareAttackers', attackersDeclared: true,
        aiBattlefield: [bears('ai', 'attacker', { attacking: true, tapped: true })], playerBattlefield: [idle] });
      expect(cardMenuModel(attackRound, { card: idle }).primary).toBe('tap');
      expect(cardMenuModel(confirmed({ currentPhase: 'combatDamage' }), { card: blocking }).primary).toBe('tap');
    });

    it('at a pod, once you have confirmed and a later seat declares, the tap', () => {
      // ai2 attacks: APNAP after it is ai3, the player, then ai — so the
      // player declares first and ai is still to come.
      const pod = (declaredBy) => human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'player', currentPhase: 'declareBlockers', blocksDeclaredBy: declaredBy,
        ai2Battlefield: [bears('ai2', 'a', { attacking: true, attackingPlayer: 'player', blockedBy: ['player_blocking'] }), bears('ai2', 'b', { attacking: true, attackingPlayer: 'ai' })],
        playerBattlefield: [{ ...blocking, blocking: 'ai2_a' }, idle] }), 'player');
      expect(cardMenuModel(pod({}), { card: blocking }).primary).toBe('block');
      expect(cardMenuModel(pod({}), { card: idle }).primary).toBe('block');
      expect(cardMenuModel(pod({ player: true }), { card: blocking }).primary).toBe('tap');
      expect(cardMenuModel(pod({ player: true }), { card: idle }).primary).toBe('tap');
    });

    it('in sandbox the double-click is the tap, window or not', () => {
      expect(cardMenuModel(window(), { card: idle, sandbox: true }).primary).toBe('tap');
      expect(cardMenuModel(confirmed(), { card: blocking, sandbox: true }).primary).toBe('tap');
    });
  });
  it('a pod seat blocks in its turn of the APNAP order', () => {
    const attackerA = bears('ai', 'a', { attacking: true, attackingPlayer: 'player' });
    const attackerB = bears('ai', 'b', { attacking: true, attackingPlayer: 'ai2' });
    const mine = bears('player', 'mine');
    const base = human(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers',
      aiBattlefield: [attackerA, attackerB], playerBattlefield: [mine] }), 'player');
    const m = cardMenuModel(base, { card: mine, nameOf: seat => seat.toUpperCase() });
    const block = item(m, 'block');
    expect(block).toBeTruthy();
    if (block.reason) expect(block.reason).toMatch(/Blocks are declared in turn/);
  });
  it('an activated ability is listed with its cost, and a sorcery-speed one says why not', () => {
    const run = perm('player', 'run', 'Kessig Wolf Run', 'Land', { rulesText: '{T}: Add {C}.\n{X}{R}{G}, {T}: Target creature gets +X/+0 and gains trample until end of turn.' });
    const m = cardMenuModel(myMain({ playerBattlefield: [run] }), { card: run });
    expect(item(m, 'activate:0')).toMatchObject({ domId: 'btn-activate-player_run', label: '{X}{R}{G}, {T}' });
    expect(m.sections.find(s => s.key === 'abilities').label).toBe('Abilities');
    const greaves = perm('player', 'greaves', 'Lightning Greaves', 'Artifact — Equipment', { rulesText: 'Equipped creature has haste and shroud.\nEquip {0}' });
    const theirTurn = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'main1', playerBattlefield: [greaves, bears('player')] });
    const equip = items(cardMenuModel(theirTurn, { card: greaves })).find(i => i.action.type === 'activate');
    expect(equip.reason).toMatch(/sorcery-speed — use it only during your own turn/);
  });
  it('another seat’s permanent offers nothing with the rules on, and the manual tools in sandbox', () => {
    const theirs = bears('ai', 'theirs', { counters: { '+1/+1': 1 } });
    const s = myMain({ aiBattlefield: [theirs] });
    expect(cardMenuModel(s, { card: theirs, seat: 'ai' }).sections).toEqual([]);
    const sandbox = cardMenuModel(s, { card: theirs, seat: 'ai', sandbox: true });
    expect(keys(sandbox)).toEqual(['tap', 'counter_add', 'counter_remove', 'to_hand', 'to_exile', 'to_graveyard']);
    expect(sandbox.sections.map(sec => sec.label)).toEqual(['Manual · sandbox']);
    expect(item(sandbox, 'to_graveyard').domId).toBe('btn-destroy-ai_theirs');
  });
  it('a double-faced card can always be turned over to read', () => {
    const dfc = bears('ai', 'dfc', { backImageUrl: 'x', backRulesText: 'Back' });
    const m = cardMenuModel(myMain({ aiBattlefield: [dfc] }), { card: dfc, seat: 'ai' });
    expect(keys(m)).toEqual(['flip']);
    expect(cardMenuModel(myMain({ aiBattlefield: [dfc] }), { card: dfc, seat: 'ai', flipped: true }).sections[0].items[0].label).toBe('Show front face');
  });
  it('names the permanent’s state under its name', () => {
    const bear = bears('player', 'b', { tapped: true, attacking: true, summoningSickness: false });
    expect(cardMenuModel(myMain({ playerBattlefield: [bear] }), { card: bear }).status).toEqual(['Attacking', 'Tapped']);
  });
});

describe('the mana a tap floats', () => {
  it('reads one bundle, a choice, or any color', () => {
    const b = (c) => ({ bundle: { [c]: 1 }, cost: 0 });
    expect(manaOptionsText([b('G')])).toBe('{G}');
    expect(manaOptionsText([b('W'), b('U')])).toBe('{W} or {U}');
    expect(manaOptionsText(['W', 'U', 'B', 'R', 'G'].map(b))).toBe('one mana of any color');
  });
});
