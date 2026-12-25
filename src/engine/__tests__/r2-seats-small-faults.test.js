// Small things found while computer seats played whole games: an Aura left on
// a card in a graveyard, a creature that untapped although its Aura says it
// doesn't, a cost named after the wrong zone, a second menu entry for mana
// the tap already offers.

import { describe, it, expect } from 'vitest';
import { twoSeatState, perm, basic } from './deckd.fixture';
import { compileAbilities, describeCost } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats, unclaimedStaticRestriction } from '../statics';
import { cardMenuModel } from '../../components/cardMenuModel';

const ctx = { forceStackTriggers: true };
const bears = (owner, id = 'bears', more = {}) => perm(owner, id, 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', manaCost: '{1}{G}', ...more });
const DANCE = 'Enchant creature card in a graveyard\nWhen this Aura enters, if it\'s on the battlefield, it loses "enchant creature card in a graveyard" and gains "enchant creature put onto the battlefield with this Aura." Put enchanted creature card onto the battlefield tapped under your control and attach this Aura to it. When this Aura leaves the battlefield, that creature\'s controller sacrifices it.\nEnchanted creature gets +1/+1 and doesn\'t untap during its controller\'s untap step.\nAt the beginning of the upkeep of enchanted creature\'s controller, that player may pay {1}{B}. If the player does, untap that creature.';
const dance = () => perm('ai', 'dance', 'Dance of the Dead', 'Enchantment — Aura', { manaCost: '{1}{B}', cmc: 2, colors: ['B'], keywords: ['Enchant'], rulesText: DANCE });
const own = (state, name) => state.aiBattlefield.find(c => c.name === name);

describe('Dance of the Dead', () => {
  // CR 303.4 — the Aura enchants the card in the graveyard first; its own trigger moves both.
  it('puts the creature card onto the battlefield tapped, and the Aura on it', () => {
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [dance()], aiBattlefield: [basic('ai', 's1', 'Swamp', 'B'), basic('ai', 's2', 'Swamp', 'B')], playerGraveyard: [bears('player')] });
    let state = applyAiAction(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardId: s.playerGraveyard[0].instanceId }, ctx).state;
    for (let i = 0; i < 2; i++) state = resolveScriptedItem(state, state.stack.at(-1), ctx).state;
    const creature = own(state, 'Grizzly Bears');
    expect(creature.tapped).toBe(true);
    expect(own(state, 'Dance of the Dead')).toMatchObject({ attachedTo: creature.instanceId });
    expect(own(state, 'Dance of the Dead').attachedToGraveyardCardId).toBeUndefined();
    expect(state.playerGraveyard).toEqual([]);
    expect(effectiveStats(state, creature)).toMatchObject({ power: 3, toughness: 3 });
    expect(computeStatics(state).get(creature.instanceId).doesntUntap).toBe(true);
  });
});

describe('"gets a bonus and doesn\'t untap", in one sentence', () => {
  const on = (text, type) => { const host = bears('player'), state = twoSeatState({ playerBattlefield: [host, perm('player', 'att', 'Attachment', type, { rulesText: text, attachedTo: host.instanceId })] }); return computeStatics(state).get(host.instanceId); };
  it('keeps both halves, for an Aura and for an Equipment', () => {
    expect(on("Equipped creature gets +4/+2 and doesn't untap during its controller's untap step.\nEquip {3}", 'Artifact — Equipment')).toMatchObject({ powerDelta: 4, toughnessDelta: 2, doesntUntap: true });
    expect(on("Enchant creature\nEnchanted creature gets +3/+3 and doesn't untap during its controller's untap step.", 'Enchantment — Aura')).toMatchObject({ powerDelta: 3, doesntUntap: true });
  });
  it('a plain bonus holds nothing', () => {
    expect(on('Equipped creature gets +4/+2.\nEquip {3}', 'Artifact — Equipment')?.doesntUntap).toBeFalsy();
  });
  it('is no longer called unread, and an unread half still is', () => {
    const gauntlets = rest => ({ name: 'X', typeLine: 'Artifact — Equipment', rulesText: `Equipped creature gets +4/+2 and ${rest}.` });
    expect(unclaimedStaticRestriction(gauntlets("doesn't untap during its controller's untap step"))).toBeNull();
    expect(unclaimedStaticRestriction(gauntlets('has whistling'))).toBeTruthy();
  });
});

describe('the words a cost is shown with', () => {
  const cost = text => describeCost(compileAbilities(perm('player', 'x', 'X', 'Enchantment', { rulesText: text })).find(a => a.costs?.length));
  it('a creature exiled from the battlefield is not called a card in a graveyard', () => {
    expect(cost('Exile a creature you control: Add X mana of any one color, where X is 1 plus the exiled creature\'s mana value. Spend this mana only to cast creature spells.')).toBe('Exile a creature you control');
    expect(cost('Exile an artifact you control: Draw a card.')).toBe('Exile an artifact you control');
  });
  it('and one exiled from the graveyard still is', () => {
    expect(cost('Exile a creature card from your graveyard: Draw a card.')).toMatch(/from your graveyard$/);
  });
});

describe('a mana source\'s menu', () => {
  const RELIC = '{T}: Add two mana in any combination of {U}, {B}, and/or {R}.\n{3}, {T}: Draw two cards, then discard a card.';
  const entries = (text, more = {}) => { const card = perm('player', 'rock', 'Rock', 'Artifact', { rulesText: text, ...more }), state = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerBattlefield: [card, basic('player', 'f1', 'Forest', 'G')] });
    return cardMenuModel(state, { card, zone: 'battlefield' }).sections.flatMap(s => s.items).filter(i => i.key === 'tap' || /^activate:/.test(i.key)); };
  it('offers "two mana in any combination" once, with the tap', () => {
    const items = entries(RELIC);
    expect(items.filter(i => i.key === 'tap')).toHaveLength(1);
    expect(items.filter(i => i.key !== 'tap')).toHaveLength(1);
    expect(JSON.stringify(items.filter(i => i.key !== 'tap'))).toMatch(/Draw two cards/);
  });
  it('an ability that does more than add mana keeps its entry', () => {
    expect(entries('{T}: Add {C}.\n{T}: Add two mana in any combination of colors. Draw a card.').filter(i => i.key !== 'tap')).toHaveLength(1);
  });
});
