// 0.7.6 V2 — "whenever EQUIPPED creature dies" watches its host, not the board.
//
// Reported live as "skullclamp appeared to draw me 4 cards": it fired for the
// player's commander, for its actual host, AND for the AI's own Solemn
// Simulacrum (saved log lines 625-627), then six more times later in the same
// game while attached to nothing at all.
//
// TWO defects compound here, and fixing only the named one is worse than
// fixing neither: observesDies had no host arm (the S2 arm from the attack
// side), AND the combat path ran state-based actions BEFORE emitting its
// casualty events — and that sweep DETACHES equipment, so a host arm alone
// would leave Skullclamp permanently silent on the way creatures usually die.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `v2_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Human', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 2, toughness: over.toughness ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'combatDamage', activePlayer: 'player',
  ...over
});

const CLAMP = 'Equipped creature gets +1/-1.\nWhenever equipped creature dies, draw two cards.\nEquip {1}';
const BLADE = 'Equipped creature gets +3/+1.\nWhenever equipped creature dies, you may reveal cards from the top of your library until you reveal a creature card that shares a creature type with it. Put that card into your hand and the rest on the bottom of your library in a random order.\nEquip {1}';

const host = () => card('Sicarian Infiltrator', { instanceId: 'v2_host', typeLine: 'Artifact Creature — Human Soldier' });
const clamp = (hostId) => card('Skullclamp', {
  typeLine: 'Artifact — Equipment', rulesText: CLAMP, power: null, toughness: null,
  ...(hostId ? { attachedTo: hostId, attachedToName: 'Sicarian Infiltrator' } : {})
});

const firedFor = (state, subject, side = 'player') => {
  const res = emitEvent(state, { type: 'dies', controller: side, subject }, {});
  return [...(res.fired || []), ...(res.stacked || [])];
};

describe('V2 — the host arm', () => {
  it('Skullclamp fires for its OWN equipped creature', () => {
    const h = host(), k = clamp(h.instanceId);
    expect(firedFor(baseState({ playerBattlefield: [h, k] }), h)).toContain('Skullclamp');
  });

  it('…and not for a bystander on the same side (the player\'s commander)', () => {
    const h = host(), k = clamp(h.instanceId);
    const greyfax = card('Inquisitor Greyfax', { instanceId: 'v2_grey', typeLine: 'Legendary Creature — Human Inquisitor' });
    expect(firedFor(baseState({ playerBattlefield: [h, k, greyfax] }), greyfax)).not.toContain('Skullclamp');
  });

  it("…and not for the OPPONENT's creature (the reported Solemn Simulacrum)", () => {
    const h = host(), k = clamp(h.instanceId);
    const solemn = card('Solemn Simulacrum', {
      owner: 'ai', instanceId: 'v2_solemn', typeLine: 'Artifact Creature — Golem',
      rulesText: 'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen this creature dies, you may draw a card.'
    });
    const fired = firedFor(baseState({ playerBattlefield: [h, k], aiBattlefield: [solemn] }), solemn, 'ai');
    expect(fired).not.toContain('Skullclamp');
    expect(fired).toContain('Solemn Simulacrum');   // its OWN death trigger still fires
  });

  it('an UNATTACHED Skullclamp watches nothing (log lines 745-750)', () => {
    const h = host(), k = clamp(null);
    expect(firedFor(baseState({ playerBattlefield: [h, k] }), h)).not.toContain('Skullclamp');
  });

  it('Heirloom Blade obeys the same binding', () => {
    const h = host();
    const blade = card('Heirloom Blade', {
      typeLine: 'Artifact — Equipment', rulesText: BLADE, power: null, toughness: null,
      attachedTo: h.instanceId, attachedToName: h.name
    });
    const other = card('Bystander', { instanceId: 'v2_by' });
    const st = baseState({ playerBattlefield: [h, blade, other] });
    expect(firedFor(st, h)).toContain('Heirloom Blade');
    expect(firedFor(st, other)).not.toContain('Heirloom Blade');
  });

  it('"WHEN enchanted creature dies" reaches the gate at all now (Dead Man\'s Chest)', () => {
    const h = card('Enemy Creature', { owner: 'ai', instanceId: 'v2_enemy' });
    const chest = card("Dead Man's Chest", {
      typeLine: 'Enchantment — Aura', power: null, toughness: null,
      rulesText: "Enchant creature an opponent controls\nWhen enchanted creature dies, exile cards equal to its power from the top of its owner's library. You may cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them.",
      attachedTo: h.instanceId, attachedToName: h.name
    });
    const bystander = card('Other Enemy', { owner: 'ai', instanceId: 'v2_oe' });
    const st = baseState({ playerBattlefield: [chest], aiBattlefield: [h, bystander] });
    expect(firedFor(st, h, 'ai')).toContain("Dead Man's Chest");
    expect(firedFor(st, bystander, 'ai')).not.toContain("Dead Man's Chest");
  });

  it('an ordinary "When this creature dies" does NOT observe other deaths', () => {
    // 0.7.6 V2 review — the widening that let one-shot Auras through also let
    // every ordinary self-trigger match as an OBSERVER. Measured: 19 corpus
    // cards, two of them resolving deterministically (Solemn ramped a free
    // basic land, Myr Retriever returned an artifact) on EVERY death.
    const solemn = card('Solemn Simulacrum', {
      typeLine: 'Artifact Creature — Golem',
      rulesText: 'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen this creature dies, you may draw a card.'
    });
    const retriever = card('Myr Retriever', {
      typeLine: 'Artifact Creature — Myr',
      rulesText: 'When this creature dies, return another target artifact card from your graveyard to your hand.'
    });
    const victim = card('Grizzly Bears', { owner: 'ai', instanceId: 'v2_gb', typeLine: 'Creature — Bear' });
    const fired = firedFor(baseState({ playerBattlefield: [solemn, retriever], aiBattlefield: [victim] }), victim, 'ai');
    expect(fired).not.toContain('Solemn Simulacrum');
    expect(fired).not.toContain('Myr Retriever');
  });

  it('a COMPOUND self-plus-other clause keeps observing (Scrap Trawler)', () => {
    const trawler = card('Scrap Trawler', {
      typeLine: 'Artifact Creature — Construct',
      rulesText: 'Whenever this creature dies or another artifact you control is put into a graveyard from the battlefield, return to your hand target artifact card in your graveyard with lesser mana value.'
    });
    const signet = card('Dimir Signet', { typeLine: 'Artifact', instanceId: 'v2_sig', power: null, toughness: null });
    expect(firedFor(baseState({ playerBattlefield: [trawler, signet] }), signet))
      .toContain('Scrap Trawler');
  });

  it('an ordinary observer is untouched — Blood Artist still sees every death', () => {
    const artist = card('Blood Artist', {
      typeLine: 'Creature — Vampire',
      rulesText: 'Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const victim = card('Grizzly Bears', { owner: 'ai', instanceId: 'v2_bears', typeLine: 'Creature — Bear' });
    expect(firedFor(baseState({ playerBattlefield: [artist], aiBattlefield: [victim] }), victim, 'ai'))
      .toContain('Blood Artist');
  });
});
