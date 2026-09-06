// 0.6.4 J3 — the six "any target" cards that never reached the E7b rung.
//
// 0.6.3 H7a tried the other route: adding `damage` to TARGETING_KINDS, a
// battlefield target spec. Measured over the 710-card corpus that delivered ONE
// new working effect — and it was a bug — while 18 rows gained a spec the
// emitter could not serve, so they asked for a target, charged a cost and did
// nothing. It was taken back out, and the note said what the real fix was: widen
// the decision rung to spells and activated abilities. That is this.
//
// "any target" is not a battlefield filter. It is a CHOICE between a permanent
// and a face (CR 115.4), and the chooseOne channel is the only thing shaped
// like that.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compileAbilities } from '../abilities';

const SIEGE_TEXT = 'When this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.';
const PRIEST_TEXT = 'Blood Chalice — Whenever another creature you control dies, this creature deals 1 damage to any target.';
const HELLKITE_TEXT = 'Flying\n{1}{R}: This creature deals 1 damage to any target.';
const VALKAS_TEXT = 'Whenever this creature or another Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.';
const ALIBOU_TEXT = 'Whenever one or more artifact creatures you control attack, Alibou deals X damage to any target and you scry X, where X is the number of tapped artifacts you control.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `j3_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const triggerItem = (name, typeLine, text, eventType, controller = 'player') => ({
  instanceId: `j3_t_${name.replace(/\W/g, '')}`,
  card: {
    name: `${name} Trigger`, typeLine: 'Triggered Ability', rulesText: text,
    instanceId: `j3_tc_${name.replace(/\W/g, '')}`, isTrigger: true,
    originalCard: card(name, typeLine, text, { owner: controller })
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType, subjectName: 'Some Creature', payload: null,
    subject: { name: 'Some Creature', typeLine: 'Creature — Dragon', power: 3, toughness: 3, rulesText: '', manaCost: '{2}{R}', cmc: 3, color: 'R' }
  }
});

// An activated ability on the stack: a synthetic "<source> Ability" card whose
// originalCard is the permanent, exactly as Tabletop builds it.
const abilityItem = (name, typeLine, cardText, effectText, controller = 'player') => ({
  instanceId: `j3_a_${name.replace(/\W/g, '')}`,
  card: {
    name: `${name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: effectText, instanceId: `j3_ac_${name.replace(/\W/g, '')}`,
    isAbility: true, originalCard: card(name, typeLine, cardText, { owner: controller })
  },
  controller, targetCardId: null, countered: false, isAbility: true
});

const labelsOf = (res) => res.requests?.[0]?.labels || [];

describe('J3 — flat "any target" damage on a TRIGGER', () => {
  it('Sanguinary Priest offers both faces and a legal creature', () => {
    const item = triggerItem('Sanguinary Priest', 'Creature — Human Cleric', PRIEST_TEXT, 'dies');
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j3_bear' });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [bear], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]?.type).toBe('chooseOne');
    expect(labelsOf(res)).toEqual([
      'Deal 1 to the AI',
      'Deal 1 to "Plain Bear"',
      'Deal 1 to yourself'
    ]);
  });

  it('Outpost Siege reaches this rung now (0.6.5 K2 + 0.6.6 L2)', () => {
    // At 0.6.4 this asserted a REFUSAL, because the chapter compiled as unparsed
    // spell text (K2 fixed the bullet strip) and "leaves the battlefield" was
    // not an event (L2 added it). Two milestones later the same card arrives
    // here with the damage atom J3 always knew how to serve.
    const item = triggerItem('Outpost Siege', 'Enchantment', SIEGE_TEXT, 'leavesBattlefield');
    item.card.rulesText = '• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.';
    item.card.originalCard.chosenMode = 'Dragons';
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j3_os' });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [bear], stack: [item] }), item, {});
    expect(labelsOf(res)).toContain('Deal 1 to "Plain Bear"');
  });

  it('the AI answers by policy — damage to the opponent, no request', () => {
    const item = triggerItem('Sanguinary Priest', 'Creature — Human Cleric', PRIEST_TEXT, 'dies', 'ai');
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeFalsy();
    expect(res.state.playerLife).toBe(39);
  });

  it('a shroud creature is not offered here either — one option builder', () => {
    const item = triggerItem('Sanguinary Priest', 'Creature — Human Cleric', PRIEST_TEXT, 'dies');
    const bear = card('Guarded Bear', 'Creature — Bear', 'Shroud', { owner: 'ai', instanceId: 'j3_shroud' });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [bear], stack: [item] }), item, {});
    expect(labelsOf(res)).not.toContain('Deal 1 to "Guarded Bear"');
  });

  it('a planeswalker is offered', () => {
    const item = triggerItem('Sanguinary Priest', 'Creature — Human Cleric', PRIEST_TEXT, 'dies');
    const daretti = card('Daretti, Scrap Savant', 'Legendary Planeswalker — Daretti', '',
      { owner: 'ai', instanceId: 'j3_dar', counters: { loyalty: 3 } });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [daretti], stack: [item] }), item, {});
    expect(labelsOf(res)).toContain('Deal 1 to "Daretti, Scrap Savant"');
  });
});

describe('J3 — flat "any target" damage on an ACTIVATED ability', () => {
  it('Shivan Hellkite asks instead of doing nothing', () => {
    const item = abilityItem('Shivan Hellkite', 'Creature — Dragon', HELLKITE_TEXT,
      'This creature deals 1 damage to any target.');
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j3_hb' });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [bear], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]?.type).toBe('chooseOne');
    expect(res.requests?.[0]?.sourceCardName).toBe('Shivan Hellkite');
    expect(labelsOf(res)).toContain('Deal 1 to "Plain Bear"');
  });

  it("the AI's activation burns the player rather than its own controller", () => {
    // The pre-0.6.3 behaviour sent this to the ability controller's OWN face.
    const item = abilityItem('Shivan Hellkite', 'Creature — Dragon', HELLKITE_TEXT,
      'This creature deals 1 damage to any target.', 'ai');
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(39);
    expect(res.state.aiLife).toBe(40);
  });
});

describe('J3b — an X the closed count vocabulary can evaluate', () => {
  const valkasItem = (controller = 'player') => {
    const it = triggerItem('Scourge of Valkas', 'Creature — Dragon', VALKAS_TEXT, 'etb', controller);
    it.card.ability=compileAbilities(it.card.originalCard).find(a=>a.kind==='triggered');
    it.targetCardId='ai';
    it.zoneTargetAnnounced=true;
    it.triggerContext.subjectController=controller;
    it.triggerContext.subject = {
      instanceId:'j3_baby',name: 'Baby Dragon', typeLine: 'Creature — Dragon', power: 2, toughness: 2,
      rulesText: '', manaCost: '{2}{R}', cmc: 3, color: 'R'
    };
    return it;
  };

  it('Scourge of Valkas deals X = the number of Dragons you control', () => {
    // The old test asserted this REFUSED and passed for the wrong reason: its
    // board had no Dragons, so X was 0 and the rung correctly dealt nothing.
    // A refusal and a zero look identical from the outside — assert the number.
    const dragons = [
      card('Scourge of Valkas', 'Creature — Dragon', VALKAS_TEXT),
      card('Baby Dragon', 'Creature — Dragon', '', { instanceId: 'j3_baby' })
    ];
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j3_vb' });
    const item = valkasItem();
    const res = resolveScriptedItem(
      baseState({ playerBattlefield: dragons, aiBattlefield: [bear], stack: [item] }), item, {});
    expect(res.state.aiLife).toBe(38);
    expect(res.requests).toBeFalsy();
  });

  it('the count is the CONTROLLER\'s Dragons, not the whole board', () => {
    const mine = [card('Scourge of Valkas', 'Creature — Dragon', VALKAS_TEXT)];
    const theirs = [
      card('Their Dragon A', 'Creature — Dragon', '', { owner: 'ai', instanceId: 'j3_td1' }),
      card('Their Dragon B', 'Creature — Dragon', '', { owner: 'ai', instanceId: 'j3_td2' })
    ];
    const item = valkasItem();
    const res = resolveScriptedItem(
      baseState({ playerBattlefield: mine, aiBattlefield: theirs, stack: [item] }), item, {});
    expect(res.state.aiLife).toBe(39);
  });

  it('X of zero deals nothing rather than offering a choice', () => {
    const item = valkasItem();
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeFalsy();
  });
});

describe('J3b — an amount carried from the COST (Bosh, Iron Golem)', () => {
  const BOSH_TEXT = '{3}{R}, Sacrifice an artifact: Bosh, Iron Golem deals damage equal to the sacrificed artifact\u2019s mana value to any target.';
  const BOSH_EFFECT = 'Bosh, Iron Golem deals damage equal to the sacrificed artifact\u2019s mana value to any target.';

  const boshItem = (costPaid, controller = 'player') => {
    const it = abilityItem('Bosh, Iron Golem', 'Legendary Artifact Creature — Golem', BOSH_TEXT, BOSH_EFFECT, controller);
    it.costPaid = costPaid;
    return it;
  };

  it('deals the sacrificed artifact\'s mana value', () => {
    const bear = card('Plain Bear', 'Creature — Bear', '', { owner: 'ai', instanceId: 'j3_bb' });
    const item = boshItem({ sacrificed: [{ name: 'Wurmcoil Engine', cmc: 6 }] });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [bear], stack: [item] }), item, {});
    expect(labelsOf(res)).toContain('Deal 6 to "Plain Bear"');
  });

  it('REFUSES when the payment recorded nothing — no record, no number', () => {
    // The whole reason the value travels on the stack item: by resolution the
    // artifact is a graveyard card and no board scan can answer. An ability
    // that invented a number here would be the 0.6.2 NaN bug with better
    // manners — it would look like it worked.
    const item = boshItem(undefined);
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.requests).toBeFalsy();
  });

  it('a zero-cost artifact deals nothing rather than offering a choice', () => {
    const item = boshItem({ sacrificed: [{ name: 'Ornithopter', cmc: 0 }] });
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.requests).toBeFalsy();
  });
});

describe('J3b2 — paying a cost must not resolve the source onto the battlefield', () => {
  // applyMutations ends with a "resolving spell the mutations didn't move goes
  // to the battlefield" fallback. A permanent paying its OWN ability's sacrifice
  // cost is neither a trigger nor an ability nor moved by that cost, so it took
  // the isPermanentCard branch and entered a SECOND time. Measured in a driven
  // game: activating Bosh left two Bosh entries sharing one instanceId.
  //
  // 0.4.2 Y1b found this class and fixed the mana-ability call site, whose
  // comment says plainly "NO resolvingCard — nothing is resolving; this is a
  // cost being paid". The non-mana and AI siblings kept passing it.
  it('applyMutations only re-enters a resolvingCard that is actually resolving', () => {
    const source = card('Bosh, Iron Golem', 'Legendary Artifact Creature — Golem', '', { instanceId: 'j3b2_src' });
    const fodder = card('Sol Ring', 'Artifact', '', { instanceId: 'j3b2_fodder' });
    const state = baseState({ playerBattlefield: [source, fodder] });
    const costMuts = [{ type: 'MOVE_CARD', cardId: 'j3b2_fodder', to: 'graveyard', controller: 'player' }];

    // How the cost sites call it now: no resolvingCard.
    const paid = applyMutations(state, costMuts, 'player', {});
    expect(paid.playerBattlefield.filter(c => /Bosh/.test(c.name))).toHaveLength(1);
    expect(paid.playerGraveyard.map(c => c.name)).toContain('Sol Ring');
  });
});

describe('J3 — what still refuses, and why that is correct', () => {

  it('Alibou refuses: the scry clause must not be silently dropped', () => {
    // 0.6.0 E1's swallowed-remainder rule. Offering the damage and losing the
    // scry would be a half-resolution that logs success — 0.6.3 H6's defect.
    const item = triggerItem('Alibou, Ancient Witness', 'Legendary Artifact Creature — Golem', ALIBOU_TEXT, 'attack');
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.requests).toBeFalsy();
  });
});
