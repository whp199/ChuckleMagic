import { describe, it, expect } from 'vitest';
import { emitEvent, pushSpellToStack } from '../events';
import { applyMutations } from '../mutations';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W/g, '')}_${Math.random().toString(36).slice(2, 6)}`,
  name,
  typeLine: over.typeLine || 'Creature',
  rulesText: over.rulesText || '',
  power: over.power ?? null,
  toughness: over.toughness ?? null,
  cmc: over.cmc ?? 2,
  counters: 0,
  tapped: false,
  ...over
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  activePlayer: 'player',
  stack: [],
  logHistory: [],
  ...over
});

const bloodArtist = (over = {}) => card('Blood Artist', {
  typeLine: 'Creature — Vampire',
  rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.',
  ...over
});

describe("'dies' event", () => {
  it('registry observer (Blood Artist) drains on an own-side death', () => {
    const state = baseState({ playerBattlefield: [bloodArtist()] });
    const dead = card('Grizzly Bears', { typeLine: 'Creature — Bear' });
    const res = emitEvent(state, { type: 'dies', controller: 'player', subject: dead }, {});
    expect(res.fired).toEqual(['Blood Artist']);
    expect(res.state.playerLife).toBe(41);
    expect(res.state.aiLife).toBe(39);
  });

  it('Blood Artist drains on an OPPONENT-side death too (any creature)', () => {
    const state = baseState({ playerBattlefield: [bloodArtist()] });
    const dead = card('Llanowar Elves', { typeLine: 'Creature — Elf Druid' });
    const res = emitEvent(state, { type: 'dies', controller: 'ai', subject: dead }, {});
    expect(res.fired).toEqual(['Blood Artist']);
    expect(res.state.playerLife).toBe(41);
    expect(res.state.aiLife).toBe(39);
  });

  it('Zulaport Cutthroat (own-side only) ignores opponent deaths via `when`', () => {
    const zula = card('Zulaport Cutthroat', {
      typeLine: 'Creature — Human Rogue Ally',
      rulesText: 'Whenever Zulaport Cutthroat or another creature you control dies, each opponent loses 1 life and you gain 1 life.'
    });
    const state = baseState({ playerBattlefield: [zula] });
    const oppDead = card('Elf Warrior', { typeLine: 'Creature — Elf Warrior' });
    const res = emitEvent(state, { type: 'dies', controller: 'ai', subject: oppDead }, {});
    expect(res.fired).toEqual([]);
    expect(res.state.playerLife).toBe(40);
  });

  it('unknown self death trigger goes to the stack; observer side-words respected', () => {
    const wurmcoil = card('Wurmcoil Engine', {
      typeLine: 'Artifact Creature — Phyrexian Wurm',
      rulesText: 'Deathtouch, lifelink\nWhen Wurmcoil Engine dies, create a 3/3 colorless Phyrexian Wurm artifact creature token with deathtouch and a 3/3 colorless Phyrexian Wurm artifact creature token with lifelink.'
    });
    const res = emitEvent(baseState(), { type: 'dies', controller: 'ai', subject: wurmcoil }, {});
    expect(res.stacked).toEqual(['Wurmcoil Engine']);
    expect(res.state.stack[0].card.name).toBe('Wurmcoil Engine Death Trigger');
    expect(res.state.stack[0].controller).toBe('ai');

    // "creatures you control" observer must not fire for the other side's death
    const observer = card('Cruel Celebrant', {
      rulesText: 'Whenever Cruel Celebrant or another creature or planeswalker you control dies, each opponent loses 1 life and you gain 1 life.'
    });
    const res2 = emitEvent(baseState({ playerBattlefield: [observer] }),
      { type: 'dies', controller: 'ai', subject: card('Bear', { typeLine: 'Creature' }) }, {});
    expect(res2.stacked).toEqual([]);
  });

  it('MOVE_CARD battlefield→graveyard emits dies; bounce does not', () => {
    const dead = card('Grizzly Bears', { typeLine: 'Creature — Bear', instanceId: 'player_bear1' });
    const artist = bloodArtist();
    const state = baseState({ playerBattlefield: [dead, artist] });
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'player_bear1', to: 'graveyard' }], 'player', {});
    expect(next.playerLife).toBe(41); // Blood Artist fired
    expect(next.aiLife).toBe(39);

    const bounced = card('Kraken', { typeLine: 'Creature — Kraken', instanceId: 'player_kraken1' });
    const state2 = baseState({ playerBattlefield: [bounced, bloodArtist()] });
    const next2 = applyMutations(state2, [{ type: 'MOVE_CARD', cardId: 'player_kraken1', to: 'hand' }], 'player', {});
    expect(next2.playerLife).toBe(40); // no death on bounce
  });

  it('DESTROY_ALL emits dies per creature casualty', () => {
    const b1 = card('Bear One', { typeLine: 'Creature — Bear' });
    const b2 = card('Bear Two', { typeLine: 'Creature — Bear' });
    const artist = bloodArtist({ rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.', power: '0', toughness: '1' });
    // Blood Artist on the player side dies in the wipe too — three total deaths
    const state = baseState({ playerBattlefield: [artist], aiBattlefield: [b1, b2] });
    const next = applyMutations(state, [{ type: 'DESTROY_ALL', filter: { types: ['creature'] } }], 'player', {});
    // Death triggers look back to the battlefield before the simultaneous
    // wipe, so Blood Artist observes its own death and both opposing Bears.
    expect(next.playerGraveyard.map(c => c.name)).toContain('Blood Artist');
    expect(next.aiGraveyard).toHaveLength(2);
    expect(next.playerLife).toBe(43);
    expect(next.aiLife).toBe(37);
  });
});

describe("'cast' event via pushSpellToStack", () => {
  const rhystic = () => card('Rhystic Study', {
    typeLine: 'Enchantment',
    rulesText: 'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.'
  });

  it('an UNREADABLE cast observer stacks its trigger ON TOP of the spell', () => {
    // Ordering is what this asserts, so the observer must stay on the enactor
    // rung — a readable effect would resolve immediately (see the next test).
    const oracle = card('Inscrutable Oracle', {
      typeLine: 'Legendary Creature — Merfolk Wizard',
      rulesText: 'Whenever you cast an instant or sorcery spell, do something entirely novel.'
    });
    const state = baseState({ aiBattlefield: [oracle] });
    const spell = card('Brainstorm', { typeLine: 'Instant' });
    const item = { instanceId: 'stk1', card: spell, controller: 'ai', targetCardId: null, countered: false };
    const res = pushSpellToStack(state, item, {});
    expect(res.stacked).toEqual(['Inscrutable Oracle']);
    // Trigger sits ON TOP of the spell (resolves first)
    expect(res.state.stack.map(s => s.card.name)).toEqual(['Brainstorm', 'Inscrutable Oracle Cast Trigger']);
    expect(res.state.stack[1].controller).toBe('ai');
    expect(res.state.stack[1].triggerContext.eventType).toBe('cast');
  });

  // 0.3.0 R4: a readable cast trigger makes its token with no enactor at all.
  it('a readable cast observer creates its token deterministically', () => {
    const talrand = card('Talrand, Sky Summoner', {
      typeLine: 'Legendary Creature — Merfolk Wizard',
      rulesText: 'Flying\nWhenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.'
    });
    const state = baseState({ aiBattlefield: [talrand] });
    const spell = card('Brainstorm', { typeLine: 'Instant' });
    const item = { instanceId: 'stk1', card: spell, controller: 'ai', targetCardId: null, countered: false };
    const res = pushSpellToStack(state, item, {});
    expect(res.fired).toEqual(['Talrand, Sky Summoner']);
    expect(res.state.stack.map(s => s.card.name)).toEqual(['Brainstorm']); // no trigger item
    const drake = res.state.aiBattlefield.find(c => c.name !== 'Talrand, Sky Summoner');
    expect(drake).toMatchObject({ power: 2, toughness: 2 });
    expect(drake.typeLine).toMatch(/Drake/);
    expect(drake.rulesText).toMatch(/flying/i); // keywords survive into combat
  });

  it('"you cast" observer does NOT trigger on the opponent’s cast', () => {
    const talrand = card('Talrand, Sky Summoner', {
      typeLine: 'Legendary Creature — Merfolk Wizard',
      rulesText: 'Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.'
    });
    const state = baseState({ aiBattlefield: [talrand] });
    const spell = card('Cultivate', { typeLine: 'Sorcery' });
    const item = { instanceId: 'stk2', card: spell, controller: 'player', targetCardId: null, countered: false };
    const res = pushSpellToStack(state, item, {});
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(1);
  });

  it('spell-type qualifiers filter (instant-or-sorcery observer ignores creatures)', () => {
    const talrand = card('Talrand, Sky Summoner', {
      typeLine: 'Legendary Creature — Merfolk Wizard',
      rulesText: 'Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.'
    });
    const state = baseState({ aiBattlefield: [talrand] });
    const creature = { instanceId: 's3', card: card('Grizzly Bears', { typeLine: 'Creature — Bear' }), controller: 'ai', countered: false };
    expect(pushSpellToStack(state, creature, {}).stacked).toEqual([]);
  });

  it('trigger pseudo-items push silently (no cast event)', () => {
    const state = baseState({ aiBattlefield: [rhystic()] });
    const trig = { instanceId: 't1', card: { name: 'X Trigger', isTrigger: true, typeLine: 'Triggered Ability' }, controller: 'player', isTrigger: true };
    const res = pushSpellToStack(state, trig, {});
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(1);
  });
});

describe('intervention taxes (P3)', () => {
  const rhystic = () => card('Rhystic Study', {
    typeLine: 'Enchantment',
    rulesText: 'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.'
  });

  it('player as payer gets a pendingTaxRequests entry (no immediate effect)', () => {
    const state = baseState({ aiBattlefield: [rhystic()], aiLibrary: [card('Top', { typeLine: 'Sorcery' })] });
    const spell = { instanceId: 'sp1', card: card('Cultivate', { typeLine: 'Sorcery' }), controller: 'player', countered: false };
    const res = pushSpellToStack(state, spell, {});
    const req = res.state.pendingTaxRequests?.[0];
    expect(req?.type).toBe('taxChoice');
    expect(req?.cardName).toBe('Rhystic Study');
    expect(req?.listenerController).toBe('ai');
    expect(req?.cost).toEqual({ generic: 1 });
    expect(res.state.aiHand).toHaveLength(0);          // nothing resolved yet
    expect(res.state.stack).toHaveLength(1);           // no generic trigger stacked
  });

  it('AI as payer with an empty pool declines — the player draws', () => {
    const playerRhystic = rhystic();
    const state = baseState({
      playerBattlefield: [playerRhystic],
      playerLibrary: [card('Top', { typeLine: 'Sorcery' })],
      aiManaPool: {}
    });
    const spell = { instanceId: 'sp2', card: card('Brainstorm', { typeLine: 'Instant' }), controller: 'ai', countered: false };
    const res = pushSpellToStack(state, spell, {});
    expect(res.fired).toEqual(['Rhystic Study']);
    expect(res.state.playerHand).toHaveLength(1);      // decline → player draws
    expect(res.state.pendingTaxRequests || []).toHaveLength(0);
  });

  it('AI as payer with floating mana pays — no draw, pool reduced', () => {
    const state = baseState({
      playerBattlefield: [rhystic()],
      playerLibrary: [card('Top', { typeLine: 'Sorcery' })],
      aiManaPool: { G: 2 }
    });
    const spell = { instanceId: 'sp3', card: card('Cultivate', { typeLine: 'Sorcery' }), controller: 'ai', countered: false };
    const res = pushSpellToStack(state, spell, {});
    expect(res.state.playerHand).toHaveLength(0);
    expect(res.state.aiManaPool.G).toBe(1);
  });

  it('Smothering Tithe decline creates a Treasure for the beneficiary', () => {
    const tithe = card('Smothering Tithe', {
      typeLine: 'Enchantment',
      rulesText: 'Whenever an opponent draws a card... Whenever an opponent casts a spell...' // registry matches by name
    });
    const state = baseState({ playerBattlefield: [tithe], aiManaPool: {} });
    const spell = { instanceId: 'sp4', card: card('Divination', { typeLine: 'Sorcery' }), controller: 'ai', countered: false };
    const res = pushSpellToStack(state, spell, {});
    expect(res.state.playerBattlefield.some(c => (c.name || '').includes('Treasure'))).toBe(true);
  });

  // Play report 2026-10-27 — the request is a modal, not a stack object, and
  // the log said otherwise: '"Swords to Plowshares" is cast — "Rhystic
  // Study" trigger(s) go on the Stack' over a stack holding Swords alone.
  it('the player\'s tax request is logged as a request, never as a trigger on the stack', () => {
    const state = baseState({ aiBattlefield: [rhystic()], aiLibrary: [card('Top', { typeLine: 'Sorcery' })] });
    const swords = card('Swords to Plowshares', { typeLine: 'Instant', rulesText: 'Exile target creature. Its controller gains life equal to its power.' });
    const res = pushSpellToStack(state, { instanceId: 'sp6', card: swords, controller: 'player', countered: false }, {});
    expect(res.state.stack).toHaveLength(1);
    expect(res.state.pendingTaxRequests).toHaveLength(1);
    // Callers still count it as something that triggered…
    expect(res.stacked).toContain('Rhystic Study');
    // …and the log tells the two apart.
    expect(res.state.logHistory).toContain('[Trigger] "Rhystic Study" asks PLAYER to pay its tax.');
    expect(res.state.logHistory.filter(l => /go on the Stack|pushed onto the Stack/.test(l))).toEqual([]);
  });

  it('the intervention does not fire on its own controller’s cast', () => {
    const state = baseState({ aiBattlefield: [rhystic()], aiLibrary: [card('Top', { typeLine: 'Sorcery' })] });
    const spell = { instanceId: 'sp5', card: card('Brainstorm', { typeLine: 'Instant' }), controller: 'ai', countered: false };
    const res = pushSpellToStack(state, spell, {});
    expect(res.state.pendingTaxRequests || []).toHaveLength(0);
    expect(res.state.aiHand).toHaveLength(0);
  });
});

describe("'attack' event", () => {
  it('self attack trigger goes to the stack', () => {
    const hero = card('Hero of Bladehold', {
      typeLine: 'Creature — Human Knight',
      rulesText: 'Battle cry\nWhenever Hero of Bladehold attacks, create two 1/1 white Soldier creature tokens that are tapped and attacking.'
    });
    const state = baseState({ playerBattlefield: [hero] });
    const res = emitEvent(state, { type: 'attack', controller: 'player', subject: hero }, {});
    expect(res.stacked).toEqual(['Hero of Bladehold']);
    expect(res.state.stack[0].card.name).toBe('Hero of Bladehold Attack Trigger');
  });

  it('"creatures you control attack" observer respects side', () => {
    const marshal = card('Mentor of the Meek', {
      typeLine: 'Creature — Human Soldier',
      rulesText: 'Whenever a creature you control attacks, draw a card.' // simplified oracle for the test
    });
    const attacker = card('Bear', { typeLine: 'Creature — Bear' });
    // Observer on the player side; the AI attacks → must not trigger
    const state = baseState({ playerBattlefield: [marshal], aiBattlefield: [attacker] });
    const res = emitEvent(state, { type: 'attack', controller: 'ai', subject: attacker }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
    // Player attacks with another creature → triggers. Since 0.3.0 R4 "draw a
    // card" is readable, so it resolves deterministically rather than stacking.
    const mine = card('Knight', { typeLine: 'Creature — Knight' });
    const state2 = baseState({
      playerBattlefield: [marshal, mine],
      playerLibrary: [card('Top', { typeLine: 'Sorcery' })]
    });
    const res2 = emitEvent(state2, { type: 'attack', controller: 'player', subject: mine }, {});
    expect(res2.fired).toEqual(['Mentor of the Meek']);
    expect(res2.state.playerHand).toHaveLength(1);
  });

  it('a vanilla attacker triggers nothing', () => {
    const bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', rulesText: '' });
    const res = emitEvent(baseState({ playerBattlefield: [bear] }),
      { type: 'attack', controller: 'player', subject: bear }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });
});
