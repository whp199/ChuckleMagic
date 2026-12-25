// A card is not taken for unread because the practice table happens to hold
// nothing of the kind its target asks for (CR 115.1: a target is what the
// text says): such a card is laid on the table from the printed words.

import { describe, it, expect } from 'vitest';
import { activatableAbilities } from '../abilities';
import { isUnreadAbility, abilityItem, __forTests } from '../unreadEffects';
import { strangersFor } from '../practiceFit';
import { practiceBoard } from '../practiceBoard';

const { onPracticeTable, fitted, trialAims } = __forTests;
const permanent = (name, typeLine, rulesText, more = {}) => ({ instanceId: 'ai_x', owner: 'ai', name, typeLine, rulesText, manaCost: '{2}', cmc: 2, ...more });
const targeted = (card, words) => { const found = activatableAbilities(card).filter(a => words.test(a.raw)); expect(found, card.name).toHaveLength(1); return found[0]; };

const CARDS = [
  [permanent('Assault Formation', 'Enchantment', 'Each creature you control assigns combat damage equal to its toughness rather than its power.\n{G}: Target creature with defender can attack this turn as though it didn\'t have defender.\n{2}{G}: Creatures you control get +0/+1 until end of turn.'), /defender can attack/],
  [permanent("Magewright's Stone", 'Artifact', '{1}, {T}: Untap target creature that has an activated ability with {T} in its cost.'), /Untap target/],
  [permanent('Drannith Ruins', 'Land', '{T}: Add {C}.\n{2}, {T}: Put two +1/+1 counters on target non-Human creature that entered this turn.'), /non-Human/],
  [permanent('Spear of Heliod', 'Legendary Enchantment Artifact', 'Creatures you control get +1/+1.\n{1}{W}{W}, {T}: Destroy target creature that dealt damage to you this turn.'), /dealt damage/],
  [permanent('Mishra\'s Foundry', 'Land', '{T}: Add {C}.\n{2}: This land becomes a 2/2 Assembly-Worker artifact creature until end of turn. It\'s still a land.\n{1}, {T}: Target attacking Assembly-Worker gets +2/+2 until end of turn.'), /attacking Assembly-Worker/],
  [permanent('Scarecrone', 'Artifact Creature — Scarecrow', '{1}, Sacrifice a Scarecrow: Draw a card.\n{4}, {T}: Return target artifact creature card from your graveyard to the battlefield.', { power: '1', toughness: '2' }), /Return target/],
  [permanent('Rime Tender', 'Snow Creature — Human Druid', '{T}: Untap another target snow permanent.', { power: '2', toughness: '2' }), /snow/],
  [permanent('Banewhip Punisher', 'Creature — Human Warrior', 'When this creature enters, you may put a -1/-1 counter on target creature.\n{2}{B}, Sacrifice this creature: Destroy target creature that has a -1/-1 counter on it.', { power: '2', toughness: '2' }), /Destroy target/],
  [permanent('Whip Vine', 'Creature — Plant Wall', "Defender; reach (This creature can block creatures with flying.)\nYou may choose not to untap this creature during your untap step.\n{T}: Tap target creature with flying blocked by this creature. That creature doesn't untap during its controller's untap step for as long as this creature remains tapped.", { power: '1', toughness: '4' }), /Tap target/],
  [permanent('Nosy Goblin', 'Creature — Goblin', '{T}, Sacrifice this creature: Destroy target face-down creature.', { power: '2', toughness: '1' }), /face-down/]
];

describe('a target the practice table has nothing for', () => {
  it.each(CARDS.map(([card, words]) => [card.name, card, words]))('%s is read', (_name, card, words) => {
    const ability = targeted(card, words), { board, trial } = fitted(onPracticeTable(abilityItem(card, ability)));
    expect(trialAims(board, trial).some(aim => aim.targetCardId)).toBe(true);
    expect(isUnreadAbility(card, ability)).toBe(false);
  });
  it('fits only the words: what the text does not name is no target', () => {
    const [stone, words] = CARDS[1], { board, trial } = fitted(onPracticeTable(abilityItem(stone, targeted(stone, words))));
    const aimed = trialAims(board, trial).map(aim => aim.targetCardId).filter(Boolean);
    expect(aimed.length).toBeGreaterThan(0);
    expect(aimed.every(id => /_fit\d/.test(id))).toBe(true);
  });
  it('the table is left as it was where it has a target, and is never changed for the next card', () => {
    const before = JSON.stringify(practiceBoard()), slayer = permanent('Royal Assassin', 'Creature — Human Assassin', '{T}: Destroy target tapped creature.', { power: '1', toughness: '1' });
    const plain = onPracticeTable(abilityItem(slayer, targeted(slayer, /Destroy/)));
    expect(fitted(plain)).toEqual(plain);
    CARDS.forEach(([card, words]) => fitted(onPracticeTable(abilityItem(card, targeted(card, words)))));
    expect(JSON.stringify(practiceBoard())).toBe(before);
  });
  it('words nobody can read make no card', () => {
    expect(strangersFor('creature whose artist is left-handed', null, '5:player')).toBeNull();
    const odd = permanent('Odd Relic', 'Artifact', '{T}: Destroy target creature whose artist is left-handed.');
    const plain = onPracticeTable(abilityItem(odd, targeted(odd, /artist/)));
    expect(fitted(plain)).toEqual(plain);
  });
});
