// Abilities that work from the graveyard because they exile their own card as
// the cost (CR 113.6m): renew, the Souls, "{3}, Exile this card from your
// graveyard: Draw a card."
import { describe, it, expect } from 'vitest';
import { card, table, activate, abilityWith, drain, names, RICH, manaOf } from './costs.fixture';
import { SEATS } from './deckd.fixture';
import { manuallyActivatedAbilities } from '../abilities';
import { validateCosts } from '../abilityCosts';

const inGrave = (who, name, over = {}) => {
  const c = card(name, who);
  return { c, s: table(who, { [who + 'Graveyard']: [c], [who + 'ManaPool']: { ...RICH }, ...over }) };
};

describe('an ability that exiles its own card from the graveyard', () => {
  it.each(SEATS)('Qarsi Revenant renews for %s: exiled at once, three counters as it resolves', who => {
    const bear = card('Grizzly Bears', who);
    const { c, s } = inGrave(who, 'Qarsi Revenant', { [who + 'Battlefield']: [bear] });
    const activated = activate(s, who, c, 'Renew', { targetCardId: bear.instanceId });
    expect(names(activated[who + 'Exile'])).toEqual(['Qarsi Revenant']);
    expect(activated[who + 'Graveyard']).toEqual([]);
    expect(activated[who + 'Battlefield'][0].counters).toEqual({});
    expect(drain(activated)[who + 'Battlefield'][0].counters).toMatchObject({ flying: 1, deathtouch: 1, lifelink: 1 });
  });

  it('is offered from the graveyard only, and as a sorcery where the card says so', () => {
    const { c, s } = inGrave('ai', 'Qarsi Revenant', { aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(manuallyActivatedAbilities(c, 'battlefield')).toEqual([]);
    const renew = abilityWith(c, 'Renew', 'graveyard');
    expect(validateCosts(renew, c, s, 'ai', { manaSolvable: true }).ok).toBe(true);
    const bear = s.aiBattlefield[0].instanceId;
    expect(names(activate(s, 'ai', c, 'Renew', { targetCardId: bear }).aiExile)).toEqual(['Qarsi Revenant']);
    expect(names(activate({ ...s, activePlayer: 'player', priorityPlayer: 'ai' }, 'ai', c, 'Renew', { targetCardId: bear }).aiExile)).toEqual([]);
    // In the hand, the exile or another player's graveyard it can't be used.
    expect(validateCosts(renew, c, { ...s, aiGraveyard: [], aiHand: [c] }, 'ai', { manaSolvable: true }).ok).toBe(false);
    expect(validateCosts(renew, c, { ...s, aiGraveyard: [], playerGraveyard: [c] }, 'ai', { manaSolvable: true }).ok).toBe(false);
  });

  it.each([
    ['Soul of New Phyrexia', 'Permanents you control'], ['Suspicious Shambler', 'Create two 2/2'], ['Faerie Dreamthief', 'You draw a card'], ['Spectral Steel', 'Return another target']
  ])('%s exiles itself and does what it says', (name, text) => {
    const { c, s } = inGrave('ai', name, { aiBattlefield: [card('Grizzly Bears', 'ai')], aiLibrary: [card('Forest', 'ai')] });
    const blade = card('Short Sword', 'ai');
    s.aiGraveyard = [...s.aiGraveyard, blade];
    const done = drain(activate(s, 'ai', c, text, name === 'Spectral Steel' ? { targetCardId: blade.instanceId } : {}));
    expect(names(done.aiExile)).toEqual([name]);
    if (name === 'Suspicious Shambler') expect(names(done.aiBattlefield).filter(n => /Zombie/.test(n))).toHaveLength(2);
    if (name === 'Faerie Dreamthief') { expect(names(done.aiHand)).toEqual(['Forest']); expect(done.aiLife).toBe(39); }
    if (name === 'Spectral Steel') expect(names(done.aiHand)).toEqual(['Short Sword']);
  });

  it("Mudflat Village's list of creature types is what it may aim at", () => {
    const land = card('Mudflat Village', 'ai'), rat = card('Pack Rat', 'ai'), bear = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiBattlefield: [land], aiGraveyard: [rat, bear], aiManaPool: { ...RICH } });
    expect(names(drain(activate(s, 'ai', land, 'Return target Bat', { targetCardId: rat.instanceId })).aiHand)).toEqual(['Pack Rat']);
    expect(names(activate(s, 'ai', land, 'Return target Bat', { targetCardId: bear.instanceId }).aiBattlefield)).toEqual(['Mudflat Village']);
  });

  it("Leonin Surveyor's needs max speed", () => {
    const { c, s } = inGrave('ai', 'Leonin Surveyor', { aiLibrary: [card('Forest', 'ai')] });
    const draw = abilityWith(c, 'Draw a card', 'graveyard');
    expect(validateCosts(draw, c, s, 'ai', { manaSolvable: true }).ok).toBe(false);
    expect(validateCosts(draw, c, { ...s, speed: { ai: { level: 4 } } }, 'ai', { manaSolvable: true }).ok).toBe(true);
  });

  it("Jack-o'-Lantern adds mana from the graveyard and from nowhere else", () => {
    const { c, s } = inGrave('ai', "Jack-o'-Lantern");
    const done = activate(s, 'ai', c, 'Add one mana', { manaColors: ['G'] });
    expect(done.stack).toEqual([]);
    expect(names(done.aiExile)).toEqual(["Jack-o'-Lantern"]);
    expect(done.aiManaPool.G).toBe(RICH.G + 1);
    const onTable = card("Jack-o'-Lantern", 'ai'), t = table('ai', { aiBattlefield: [onTable] });
    expect(manaOf(t, 'ai', onTable)).toEqual([]);
    expect(manuallyActivatedAbilities(onTable, 'battlefield').filter(a => a.kind === 'mana')).toEqual([]);
  });
});
