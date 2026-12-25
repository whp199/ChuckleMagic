// 0.101 — which spells and abilities the engine cannot read, asked before the
// cost is paid (unreadEffects.js). In Practice Mode there is no AI to work one
// out, so the answer decides whether the player is warned; an effect the
// engine reads and that has nothing to do must never be called unread. Every
// oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { isUnreadItem, isUnreadSpell, isUnreadAbility, isLostItem, spellItem, abilityItem } from '../unreadEffects';
import { compileAbilities } from '../abilities';
import { twoSeatState, perm, bear } from './deckd.fixture';

const spell = (name, typeLine, manaCost, rulesText, more = {}) => perm('player', name.toLowerCase().replace(/\W/g, ''), name, typeLine, { manaCost, rulesText, ...more });
const MIND_MELD = spell('Vulcan Mind-Meld', 'Sorcery', '{U}', 'Target opponent looks at the top card of your library, then exiles it face down. You look at the top two cards of their library, then exile them face down. For each card exiled this way, the player who exiled it may play it for as long as it remains exiled. Mana of any type can be spent to cast spells this way.');
const GOOD_DAY = spell('A Good Day to Die', 'Instant', '{B}', 'Target creature gets +2/+0 until end of turn. When that creature dies this turn, you draw a card.');
const MINE_WORKER = perm('player', 'worker', 'Mine Worker', 'Artifact Creature — Assembly-Worker', { rulesText: '{T}: You gain 1 life. If you control creatures named Power Plant Worker and Tower Worker, you gain 3 life instead.', power: '1', toughness: '1' });
const PRODIGAL = perm('player', 'tim', 'Prodigal Sorcerer', 'Creature — Human Wizard Sorcerer', { rulesText: '{T}: This creature deals 1 damage to any target.', power: '1', toughness: '1' });

const empty = () => twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
const activated = source => compileAbilities(source).find(a => a.kind === 'activated');
const unread = (card, state = empty()) => isUnreadItem(state, spellItem(card));

describe('a spell the engine cannot read', () => {
  it('is unread on any table, before it is paid for', () => {
    expect(unread(MIND_MELD)).toBe(true);
    expect(unread(GOOD_DAY)).toBe(true);
    expect(unread(GOOD_DAY, { ...empty(), playerBattlefield: [bear('player')], aiBattlefield: [bear('ai')] })).toBe(true);
    expect(isUnreadSpell(MIND_MELD)).toBe(true);
  });
  it('the question changes nothing on the table', () => {
    const state = { ...empty(), playerHand: [MIND_MELD] };
    const before = JSON.stringify(state);
    unread(MIND_MELD, state);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('a spell that legitimately does nothing is not unread', () => {
  it.each([
    ['a board wipe on an empty board', spell('Wrath of God', 'Sorcery', '{2}{W}{W}', "Destroy all creatures. They can't be regenerated.")],
    ['removal with nothing to aim at', spell('Murder', 'Instant', '{1}{B}{B}', 'Destroy target creature.')],
    ['a counterspell on an empty stack', spell('Counterspell', 'Instant', '{U}{U}', 'Counter target spell.')],
    ['a return from an empty graveyard', spell('Raise Dead', 'Sorcery', '{B}', 'Return target creature card from your graveyard to your hand.')],
    ['a card draw', spell('Divination', 'Sorcery', '{2}{U}', 'Draw two cards.')],
    ['damage of size X', spell('Blaze', 'Sorcery', '{X}{R}', 'Blaze deals X damage to any target.')],
    ['a modal spell', spell('Boros Charm', 'Instant', '{R}{W}', 'Choose one —\n• Boros Charm deals 4 damage to target player or planeswalker.\n• Permanents you control gain indestructible until end of turn.\n• Target creature gains double strike until end of turn.')]
  ])('%s', (_, card) => {
    expect(unread(card)).toBe(false);
    expect(isUnreadSpell(card)).toBe(false);
  });
  it('a spell whose target has left still counts as read', () => {
    const murder = spell('Murder', 'Instant', '{1}{B}{B}', 'Destroy target creature.');
    expect(isUnreadItem(empty(), { ...spellItem(murder), targetCardId: 'ai_gone' })).toBe(false);
  });
  it('a countered spell is not unread, whatever its text', () => {
    expect(isUnreadItem(empty(), { ...spellItem(MIND_MELD), countered: true })).toBe(false);
  });
  it('a permanent is never asked about: its lines are its own business once it is in play', () => {
    const queen = perm('player', 'q', 'The Borg Queen', 'Legendary Artifact Creature — Borg Noble', { rulesText: 'Whenever The Borg Queen enters or attacks, target opponent exiles cards from the top of their library until they exile a creature card. Assimilate that card.' });
    expect(unread(queen)).toBe(false);
    expect(isUnreadSpell(queen)).toBe(false);
  });
});

describe('an activated ability', () => {
  it('is judged by its own text', () => {
    expect(isUnreadAbility(MINE_WORKER, activated(MINE_WORKER))).toBe(true);
    expect(isUnreadAbility(PRODIGAL, activated(PRODIGAL))).toBe(false);
    expect(isUnreadItem(empty(), abilityItem(MINE_WORKER, activated(MINE_WORKER)))).toBe(true);
    expect(isUnreadItem(empty(), abilityItem(PRODIGAL, activated(PRODIGAL)))).toBe(false);
  });
  it.each([
    // Read from the ability's text, not its compiled form.
    ["Volrath's Stronghold", 'Legendary Land', '{1}{B}, {T}: Put target creature card from your graveyard on top of your library.'],
    ['Academy Ruins', 'Legendary Land', '{1}{U}, {T}: Put target artifact card from your graveyard on top of your library.'],
    // Does nothing unless somebody holds a card that is not theirs.
    ['Homeward Path', 'Land', '{T}: Each player gains control of all creatures they own.'],
    // Aimed at a kind of card most tables do not have.
    ['Mech Hangar', 'Land', '{3}, {T}: Target Vehicle becomes an artifact creature until end of turn.'],
    ["Witch's Clinic", 'Land', '{2}, {T}: Target commander gains lifelink until end of turn.'],
    ['Tinder Wall', 'Creature — Plant Wall', "{R}, Sacrifice this creature: It deals 2 damage to target creature it's blocking."]
  ])('%s is read, whatever the live table holds', (name, typeLine, rulesText) => {
    const source = perm('player', 'src', name, typeLine, { rulesText });
    expect(isUnreadAbility(source, activated(source))).toBe(false);
    expect(isUnreadItem(empty(), abilityItem(source, activated(source)))).toBe(false);
  });
  // Read only with the graveyard card recorded, as an activation records it:
  // the source's own visit there (unearth) or the target's.
  it.each([
    ['Molten Gatekeeper', 'Artifact Creature — Golem', 'Whenever another creature you control enters, this creature deals 1 damage to each opponent.\nUnearth {R} ({R}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)'],
    ['Cityscape Leveler', 'Artifact Creature — Construct', 'Trample\nWhen you cast this spell and whenever this creature attacks, destroy up to one target nonland permanent. Its controller creates a tapped Powerstone token.\nUnearth {8}'],
    ['Sacred Cat', 'Creature — Cat', "Lifelink\nEmbalm {W} ({W}, Exile this card from your graveyard: Create a token that's a copy of it, except it's a white Zombie Cat with no mana cost. Embalm only as a sorcery.)"],
    ['Champion of Wits', 'Creature — Snake Wizard', "When this creature enters, you may draw cards equal to its power. If you do, discard two cards.\nEternalize {5}{U}{U} ({5}{U}{U}, Exile this card from your graveyard: Create a token that's a copy of it, except it's a 4/4 black Zombie Snake Wizard with no mana cost. Eternalize only as a sorcery.)"],
    ['Slitherhead', 'Creature — Plant Zombie', "Scavenge {0} ({0}, Exile this card from your graveyard: Put a number of +1/+1 counters equal to this card's power on target creature. Scavenge only as a sorcery.)"],
    ['Impulsive Pilferer', 'Creature — Goblin Pirate', 'When this creature dies, create a Treasure token.\nEncore {3}{R} ({3}{R}, Exile this card from your graveyard: For each opponent, create a token copy that attacks that opponent this turn if able. They gain haste. Sacrifice them at the beginning of the next end step. Activate only as a sorcery.)'],
    ['Reassembling Skeleton', 'Creature — Skeleton Warrior', '{1}{B}: Return this card from your graveyard to the battlefield tapped.']
  ])('%s: the ability of a card in the graveyard is read', (name, typeLine, rulesText) => {
    const source = perm('player', 'src', name, typeLine, { rulesText, manaCost: '{2}{R}', power: '2', toughness: '3' });
    const ability = compileAbilities(source).find(a => a.activationZone === 'graveyard');
    expect(ability).toBeTruthy();
    expect(isUnreadAbility(source, ability)).toBe(false);
    expect(isUnreadItem({ ...empty(), playerGraveyard: [source] }, abilityItem(source, ability))).toBe(false);
  });
  it.each([
    // Played on an opponent's turn, with a target in the graveyard.
    ['The Beamtown Bullies', 'Legendary Creature — Ogre Devil Warrior', 'Vigilance, haste\n{T}: Target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. It gains haste. Goad it. At the beginning of the next end step, exile it. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)'],
    // Two different players, in order.
    ['Cybernetica Datasmith', 'Artifact Creature — Human Artificer', 'Protection from Robots\nField Reprogramming — {U}, {T}: Target player draws a card. Another target player creates a 4/4 colorless Robot artifact creature token with "This token can\'t block."'],
    ['Forge of Heroes', 'Land', "{T}: Add {C}.\n{T}: Choose target commander that entered this turn. Put a +1/+1 counter on it if it's a creature and a loyalty counter on it if it's a planeswalker."],
    ['Worldwalker Helm', 'Artifact', "{1}{U}, {T}: Create a token that's a copy of target artifact token you control."]
  ])('%s: an ability with a target few tables have is read', (name, typeLine, rulesText) => {
    const source = perm('player', 'src', name, typeLine, { rulesText, ...(/Creature/.test(typeLine) ? { power: '4', toughness: '4' } : {}) });
    const ability = compileAbilities(source).find(a => a.kind === 'activated');
    expect(isUnreadAbility(source, ability)).toBe(false);
    expect(isUnreadItem(empty(), abilityItem(source, ability))).toBe(false);
  });
  it('is asked about as the very item the table puts on the stack', () => {
    const item = abilityItem(PRODIGAL, activated(PRODIGAL), { targetCardId: 'ai_a' });
    expect(item).toMatchObject({ isAbility: true, targetCardId: 'ai_a', card: { name: 'Prodigal Sorcerer Ability', typeLine: 'Activated Ability', isAbility: true, originalCard: PRODIGAL } });
    expect(item.card.rulesText).toMatch(/1 damage to any target/);
  });
  it('two abilities of one card get two answers', () => {
    const both = { ...PRODIGAL, rulesText: `${PRODIGAL.rulesText}\n${MINE_WORKER.rulesText}` };
    expect(compileAbilities(both).filter(a => a.kind === 'activated').map(a => isUnreadAbility(both, a))).toEqual([false, true]);
  });
});

describe('a spell sized by the colours spent on it', () => {
  it('is judged as one that was paid for', () => {
    const omens = spell('Arcane Omens', 'Sorcery', '{4}{B}', 'Converge — Target player discards X cards, where X is the number of colors of mana spent to cast this spell.');
    expect(unread(omens)).toBe(false);
    // This one is aimed as it is cast (CR 601.2c), and read as well.
    const scorch = spell('Kaleidoscorch', 'Sorcery', '{1}{R}', 'Converge — Kaleidoscorch deals X damage to any target, where X is the number of colors of mana spent to cast this spell.');
    expect(isUnreadSpell(scorch)).toBe(false);
  });
});

describe('the item a cast is about to make', () => {
  it('carries the form, the modes and the targets already chosen', () => {
    const plain = spellItem(MIND_MELD, { isKicked: true, xValue: 2, targetCardId: 'ai_a' });
    expect(plain).toMatchObject({ controller: 'player', targetCardId: 'ai_a', card: { isKicked: true, xValue: 2 } });
    const modal = spellItem({ ...MIND_MELD, chosenModes: [1], modeTargets: [{ modeIndex: 1, targetId: 'ai_b' }] });
    expect(modal).toMatchObject({ chosenModes: [1], targetCardId: 'ai_b', targetCardIds: ['ai_b'] });
    expect(spellItem({ ...MIND_MELD, multiTargets: ['ai_c', 'ai_d'] })).toMatchObject({ targetCardId: 'ai_c', targetCardIds: ['ai_c', 'ai_d'] });
  });
  it('one face of a split card is asked about by that face', () => {
    const tear = { ...spell('Tear', 'Instant', '{W}', 'Destroy target enchantment.'), layout: 'split' };
    expect(unread(tear)).toBe(false);
    expect(unread({ ...tear, name: 'Half', rulesText: MIND_MELD.rulesText })).toBe(true);
  });
});

describe('what an AI that failed cost the player', () => {
  it('an unread spell and one the engine was told to leave to the AI are lost; one with nothing to do is not', () => {
    const divination = spell('Divination', 'Sorcery', '{2}{U}', 'Draw two cards.');
    const murder = spell('Murder', 'Instant', '{1}{B}{B}', 'Destroy target creature.');
    const state = { ...empty(), playerLibrary: [bear('player', 'l1'), bear('player', 'l2'), bear('player', 'l3')] };
    expect(isLostItem(state, spellItem(MIND_MELD))).toBe(true);
    expect(isLostItem(state, spellItem(divination))).toBe(true);
    expect(isLostItem(state, { ...spellItem(murder), targetCardId: 'ai_gone' })).toBe(false);
  });
});
