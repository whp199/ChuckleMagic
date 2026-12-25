import { describe, it, expect } from 'vitest';
import { emitEvent, EVENT_CATALOG } from '../events';
import { resolveScriptedItem } from '../resolution';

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
  stack: [],
  logHistory: [],
  ...over
});

describe('event catalog', () => {
  it('covers the five migrated event types', () => {
    ['etb', 'landfall', 'upkeep', 'endStep', 'combatDamageToPlayer'].forEach(t => {
      expect(EVENT_CATALOG[t], t).toBeTruthy();
      // etb became 'observed' in 0.6.0 E7b so "whenever another creature
      // enters" listeners (Terror of the Peaks) can fire at all.
      expect(EVENT_CATALOG[t].mode).toMatch(/^(subject|scan|observed)$/);
      const detector = EVENT_CATALOG[t].matches || EVENT_CATALOG[t].selfMatches || EVENT_CATALOG[t].patterns?.length;
      expect(detector, `${t} needs matches() or patterns`).toBeTruthy();
    });
  });

  it('unknown event types are a safe no-op', () => {
    const state = baseState();
    const res = emitEvent(state, { type: 'nonsense', controller: 'player' });
    expect(res.state).toBe(state);
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });
});

describe('subject mode (etb / combat damage)', () => {
  it('tier 1: a subject whose text is read does what it says', () => {
    const forest = card('Forest', { typeLine: 'Basic Land — Forest' });
    const avenger = card('Avenger of Zendikar', { typeLine: 'Creature — Elemental', power: '5', toughness: '5',
      rulesText: 'When this creature enters, create a 0/1 green Plant creature token for each land you control.' });
    const state = baseState({ playerBattlefield: [forest, avenger] });
    const res = emitEvent(state, { type: 'etb', controller: 'player', subject: avenger }, {});
    expect([...res.fired, ...res.stacked]).toEqual(['Avenger of Zendikar']);
    const done = res.state.stack.length ? resolveScriptedItem(res.state, res.state.stack[0]).state : res.state;
    expect(done.playerBattlefield.filter(c => (c.name || '').includes('Plant'))).toHaveLength(1);
  });

  it('tier 2: oracle-matched unknown subject goes to the stack with structured context', () => {
    const spectre = card('Nightveil Specter', {
      typeLine: 'Creature — Specter',
      rulesText: 'Whenever Nightveil Specter deals combat damage to a player, that player exiles the top card of their library.'
    });
    const state = baseState({ playerBattlefield: [spectre] });
    const res = emitEvent(state, {
      type: 'combatDamageToPlayer', controller: 'player', subject: spectre, payload: { damage: 2 }
    }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual(['Nightveil Specter']);
    const item = res.state.stack[0];
    expect(item.card.name).toBe('Nightveil Specter Combat Trigger');
    expect(item.card.isTrigger).toBe(true);
    expect(item.triggerContext).toMatchObject({
      eventType: 'combatDamageToPlayer', subjectName: 'Nightveil Specter', payload: { damage: 2 }
    });
    // 0.6.0 E8 — the serializable subject snapshot (Mirrorworks' copy token
    // reads it at resolution, when the artifact may already be gone).
    expect(item.triggerContext.subject).toMatchObject({ name: 'Nightveil Specter' });
  });

  it('tier 3: a subject with no trigger text is a no-op', () => {
    const bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', rulesText: '' });
    const state = baseState({ aiBattlefield: [bear] });
    const res = emitEvent(state, {
      type: 'combatDamageToPlayer', controller: 'ai', subject: bear, payload: { damage: 2 }
    }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('etb tier 2 matches genuine self-ETB triggers in both oracle phrasings', () => {
    const modern = card('Elvish Harbinger', {
      rulesText: 'When Elvish Harbinger enters, you may search your library for an Elf card, reveal it, put it into your hand, then shuffle.'
    });
    const legacy = card('Hostage Taker', {
      rulesText: 'When Hostage Taker enters the battlefield, exile another target artifact or creature until Hostage Taker leaves the battlefield.'
    });
    const shortRef = card('Aesi, Tyrant of Gyre Strait', {
      rulesText: 'When Aesi enters, draw a card.'  // short-name self-reference
    });
    // Detection is the point here, not which rung handles it. Since 0.3.0 R4 a
    // self-ETB whose effect the compiler can read resolves deterministically
    // (fired) instead of going to the enactor (stacked); Harbinger's tutor and
    // Hostage Taker's exile stay unreadable and still stack.
    [modern, legacy, shortRef].forEach(c => {
      const res = emitEvent(baseState(), { type: 'etb', controller: 'player', subject: c }, {});
      expect([...res.fired, ...res.stacked], c.name).toEqual([c.name]);
    });
    // Aesi's "draw a card" is the one that now resolves without the enactor
    const aesiRes = emitEvent(
      baseState({ playerLibrary: [card('Top', { typeLine: 'Sorcery' })] }),
      { type: 'etb', controller: 'player', subject: shortRef }, {});
    expect(aesiRes.fired).toEqual(['Aesi, Tyrant of Gyre Strait']);
    expect(aesiRes.state.playerHand).toHaveLength(1);
  });

  it('etb tier 2 ignores statics and observers while stacking a Temple trigger', () => {
    const tapland = card('Ice Tunnel', {
      typeLine: 'Snow Land — Island Swamp',
      rulesText: 'Ice Tunnel enters the battlefield tapped.'
    });
    const temple = card('Temple of Enlightenment', {
      typeLine: 'Land',
      rulesText: 'Temple of Enlightenment enters the battlefield tapped. When Temple of Enlightenment enters, scry 1.'
    });
    const felidar = card('Felidar Retreat', {
      typeLine: 'Enchantment',
      rulesText: 'Landfall — Whenever a land enters the battlefield under your control, choose one — • Create a 2/2 white Cat Beast creature token.'
    });
    const soulWarden = card('Soul Warden', {
      rulesText: 'Whenever another creature enters, you gain 1 life.'
    });
    const counterStatic = card('Deep Forest Hermit', {
      rulesText: 'Vanishing 3 (This creature enters the battlefield with three time counters on it...) When Deep Forest Hermit enters the battlefield, create four 1/1 green Squirrel creature tokens.'
    });
    expect(emitEvent(baseState(), {type:'etb',controller:'player',subject:temple}).state.stack).toHaveLength(1);
    [tapland, felidar, soulWarden].forEach(c => {
      const res = emitEvent(baseState(), { type: 'etb', controller: 'player', subject: c }, {});
      expect(res.stacked, c.name).toEqual([]);
      expect(res.state.stack, c.name).toHaveLength(0);
    });
    // …but a real self-ETB alongside a static still fires
    const hermit = emitEvent(baseState(), { type: 'etb', controller: 'player', subject: counterStatic }, {});
    expect(hermit.stacked).toEqual(['Deep Forest Hermit']);
  });

  it('a subject never fires twice for one event', () => {
    const lathril = card('Lathril, Blade of the Elves', {
      typeLine: 'Legendary Creature — Elf Noble',
      rulesText: 'Whenever Lathril, Blade of the Elves deals combat damage to a player, create that many 1/1 green Elf Warrior creature tokens.'
    });
    const state = baseState({ aiBattlefield: [lathril] });
    const res = emitEvent(state, {
      type: 'combatDamageToPlayer', controller: 'ai', subject: lathril, payload: { damage: 3 }
    }, {});
    expect([...res.fired, ...res.stacked]).toEqual(['Lathril, Blade of the Elves']);
    const done = res.state.stack.length ? resolveScriptedItem(res.state, res.state.stack[0]).state : res.state;
    expect(done.aiBattlefield.filter(c => (c.name || '').includes('Elf Warrior'))).toHaveLength(3);
  });
});

describe('scan mode (landfall / upkeep / endStep)', () => {
  it('registry entries fire once with copies semantics; fired names deduped', () => {
    const tatyova = card('Tatyova, Benthic Druid', { typeLine: 'Legendary Creature — Merfolk Druid' });
    const library = [card('A', { typeLine: 'Sorcery' }), card('B', { typeLine: 'Sorcery' })];
    const state = baseState({ aiBattlefield: [tatyova], aiLibrary: library });
    const res = emitEvent(state, { type: 'landfall', controller: 'ai' }, {});
    expect(res.fired).toEqual(['Tatyova, Benthic Druid']);
    expect(res.state.aiHand).toHaveLength(1); // draws copies=1
  });

  it('each unknown oracle-matched permanent gets its own stack trigger', () => {
    const omnath = card('Omnath, Locus of Creation', {
      rulesText: 'Landfall — Whenever a land enters the battlefield under your control, you gain 4 life if this is the first time...'
    });
    const felidar = card('Felidar Retreat', {
      typeLine: 'Enchantment',
      rulesText: 'Landfall — Whenever a land enters the battlefield under your control, choose one...'
    });
    const state = baseState({ playerBattlefield: [omnath, felidar] });
    const res = emitEvent(state, { type: 'landfall', controller: 'player' }, {});
    expect(res.stacked).toEqual(['Omnath, Locus of Creation', 'Felidar Retreat']);
    expect(res.state.stack).toHaveLength(2);
    expect(res.state.stack.every(i => i.isTrigger)).toBe(true);
  });

  it('mixed battlefield: registry fires AND unknowns stack in one emission', () => {
    const arena = card('Phyrexian Arena', { typeLine: 'Enchantment' });
    const sen = card('Sen Triplets', {
      typeLine: 'Legendary Artifact Creature',
      rulesText: 'At the beginning of your upkeep, choose target opponent...'
    });
    const state = baseState({ playerBattlefield: [arena, sen], playerLibrary: [card('Top', { typeLine: 'Sorcery' })] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toEqual(['Phyrexian Arena']);
    expect(res.stacked).toEqual(['Sen Triplets']);
    expect(res.state.playerHand).toHaveLength(1);       // Arena draw
    expect(res.state.playerLife).toBe(39);              // Arena life loss
    expect(res.state.stack).toHaveLength(1);            // Sen trigger
  });

  it('scan only sees the event controller battlefield', () => {
    const arena = card('Phyrexian Arena', { typeLine: 'Enchantment' });
    // Arena is on the AI side; the PLAYER's upkeep must not fire it
    const state = baseState({ aiBattlefield: [arena] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toEqual([]);
    expect(res.state.playerLife).toBe(40);
    expect(res.state.aiLife).toBe(40);
  });
});

// All oracle text below copied verbatim from Scryfall — §6's standing rule.
describe('"each upkeep" / "each end step" fire on BOTH sides (Koma)', () => {
  const KOMA_TEXT = "This spell can't be countered.\nAt the beginning of each upkeep, create a 3/3 blue Serpent creature token named Koma's Coil.\nSacrifice another Serpent: Choose one —\n• Tap target permanent. Its activated abilities can't be activated this turn.\n• Koma gains indestructible until end of turn.";
  const koma = () => card('Koma, Cosmos Serpent', {
    instanceId: 'koma1', typeLine: 'Legendary Creature — Serpent',
    rulesText: KOMA_TEXT, power: 6, toughness: 6, cmc: 7
  });

  it("fires on the OPPONENT's upkeep and the token lands on Koma's side", () => {
    const state = baseState({ playerBattlefield: [koma()] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect(res.fired).toEqual(['Koma, Cosmos Serpent']);
    const coils = res.state.playerBattlefield.filter(c => c.name === "Koma's Coil");
    expect(coils).toHaveLength(1);
    expect(res.state.aiBattlefield).toHaveLength(0);
  });

  it("still fires on its controller's own upkeep, deterministically (no stack item)", () => {
    const state = baseState({ playerBattlefield: [koma()] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toEqual(['Koma, Cosmos Serpent']);
    expect(res.state.stack).toHaveLength(0);
    expect(res.state.playerBattlefield.filter(c => c.name === "Koma's Coil")).toHaveLength(1);
  });

  it('"your upkeep" stays one-sided (Dark Confidant on the other battlefield)', () => {
    const bob = card('Dark Confidant', {
      typeLine: 'Creature — Human Wizard',
      rulesText: 'At the beginning of your upkeep, reveal the top card of your library and put that card into your hand. You lose life equal to its mana value.'
    });
    const state = baseState({ aiBattlefield: [bob], aiLibrary: [card('Top', { typeLine: 'Sorcery' })] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
    expect(res.state.stack).toHaveLength(0);
  });

  it('"each end step" reaches the other side too (The Gaffer stacks its conditional trigger)', () => {
    const gaffer = card('The Gaffer', {
      typeLine: 'Legendary Creature — Halfling Peasant',
      rulesText: 'At the beginning of each end step, if you gained 3 or more life this turn, draw a card.'
    });
    const state = baseState({ playerBattlefield: [gaffer], playerLibrary: [card('Island'), card('Island')], lifeGainedThisTurn: { player: 3 } });
    const res = emitEvent(state, { type: 'endStep', controller: 'ai' }, {});
    // EDHREC cluster 144 — the intervening-if is compiled now: met, the
    // trigger fires for its CONTROLLER on the other side's end step (silence
    // here is the Koma bug again); unmet, it does not trigger at all.
    expect([...res.fired, ...res.stacked]).toEqual(['The Gaffer']);
    if (res.state.stack.length > 0) {
      expect(res.state.stack[0].controller).toBe('player');
    } else {
      expect(res.state.playerHand).toHaveLength(1);
    }
    const unmet = emitEvent({ ...state, lifeGainedThisTurn: { player: 2 } }, { type: 'endStep', controller: 'ai' }, {});
    expect([...unmet.fired, ...unmet.stacked]).toEqual([]);
  });

  it('a curse does not double-fire from the cross-side pass', () => {
    const curse = card('Curse of the Bloody Tome', {
      typeLine: 'Enchantment — Aura Curse',
      rulesText: 'Enchant player\nAt the beginning of enchanted player\'s upkeep, that player mills two cards.',
      attachedToPlayer: 'player'
    });
    const state = baseState({ aiBattlefield: [curse] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.stacked.filter(n => n === 'Curse of the Bloody Tome')).toHaveLength(1);
    expect(res.state.stack).toHaveLength(1);
  });

  // 0.5.2 review — whose-step scoping is per ABILITY, not per card. A card
  // can carry BOTH a "your upkeep" and an "each opponent's upkeep" ability.
  it("Sheoldred: only the 'each opponent's upkeep' half reaches the stack cross-side", () => {
    const sheoldred = card('Sheoldred, Whispering One', {
      typeLine: 'Legendary Creature — Phyrexian Praetor',
      rulesText: "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.",
      power: 6, toughness: 6
    });
    // Sheoldred on the PLAYER's side; it is the AI's upkeep (the player's
    // opponent's upkeep, from Sheoldred's point of view).
    const state = baseState({ playerBattlefield: [sheoldred] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect([...res.fired, ...res.stacked]).toContain('Sheoldred, Whispering One');
    // The stack item's rules text must carry ONLY the each-opponent clause —
    // handing the enactor the reanimation clause on the wrong step is a
    // wrong game action waiting to happen.
    const item = res.state.stack.find(s => (s.card?.name || '').includes('Sheoldred'));
    if (item) {
      expect(item.card.rulesText).toMatch(/each opponent's upkeep/);
      expect(item.card.rulesText).not.toMatch(/your upkeep/);
    }
  });

  it('"each opponent\'s upkeep" does not fire on its controller\'s OWN upkeep (compiled path)', () => {
    // Real wording shape from Sheoldred's third ability, isolated so the
    // compiled path (rather than the enactor stack) is what's exercised.
    const c = card('Sheoldred, Whispering One', {
      typeLine: 'Legendary Creature — Phyrexian Praetor',
      rulesText: 'At the beginning of each opponent\'s upkeep, that player sacrifices a creature of their choice.'
    });
    const state = baseState({ playerBattlefield: [c] });
    const own = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(own.fired).toEqual([]);
    expect(own.stacked).toEqual([]);
    const cross = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect([...cross.fired, ...cross.stacked]).toContain('Sheoldred, Whispering One');
  });

  it('Verdant Force fires on BOTH upkeeps and the Saproling goes to ITS controller', () => {
    // Its registry entry was removed (it fired on half the upkeeps and
    // credited the token to the upkeep player); the compiled rung owns it.
    const vf = card('Verdant Force', {
      typeLine: 'Creature — Elemental',
      rulesText: 'At the beginning of each upkeep, create a 1/1 green Saproling creature token.',
      power: 7, toughness: 7
    });
    const state = baseState({ aiBattlefield: [vf] });
    const onPlayers = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(onPlayers.fired).toContain('Verdant Force');
    expect(onPlayers.state.aiBattlefield.filter(c => (c.name || '').includes('Saproling'))).toHaveLength(1);
    expect(onPlayers.state.playerBattlefield).toHaveLength(0);
    const onOwn = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect(onOwn.fired).toContain('Verdant Force');
    expect(onOwn.state.aiBattlefield.filter(c => (c.name || '').includes('Saproling'))).toHaveLength(1);
  });
});
