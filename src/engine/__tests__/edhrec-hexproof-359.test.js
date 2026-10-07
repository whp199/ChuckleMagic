import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hexproof-359.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { computeStatics, unclaimedStaticRestriction, effectiveStats } from '../statics';
import { equipActivationError, resolveEquipAttachment } from '../equipment';
import { effectiveTypeLine } from '../replacements';
import { canTarget, legalTargets } from '../targeting';
import { printedHexproofFrom, hexproofQualitiesIn, targetingSourceKind } from '../hexproofFrom';
import { hasKeyword, hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_hex_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const ability = (c, over = {}) => ({ instanceId: `stack_${c.instanceId}`, isAbility: true, originalCard: c, name: `${c.name} Ability`, ...over });

describe('the reads (EDHREC cluster 359)', () => {
  it('reads printed and granted hexproof qualities, and drops the plain hexproof Scryfall lists beside them', () => {
    expect(printedHexproofFrom(card('Elenda, Saint of Dusk', 'ai'))).toEqual(['instants']);
    expect(printedHexproofFrom(card('Volatile Stormdrake', 'ai'))).toEqual(['activated and triggered abilities']);
    expect(printedHexproofFrom(card('Dragonfire Blade', 'ai'))).toEqual([]);
    expect(hexproofQualitiesIn('has hexproof from white and from blue')).toEqual(['white', 'blue']);
    expect(hasKeyword(card('Elenda, Saint of Dusk', 'ai'), 'hexproof')).toBe(false);
    expect(hasKeyword(card('Volatile Stormdrake', 'ai'), 'hexproof')).toBe(false);
    expect(hasKeyword(card('Elenda, Saint of Dusk', 'ai'), 'lifelink')).toBe(true);
    expect(unclaimedStaticRestriction(card('Dragonfire Blade', 'ai'))).toBeNull();
    expect(targetingSourceKind(card('Lightning Bolt', 'ai'))).toBe('spell');
    expect(targetingSourceKind(card('Prodigal Sorcerer', 'ai'))).toBe('activated');
    expect(targetingSourceKind({ isTrigger: true })).toBe('triggered');
    expect(targetingSourceKind(card('Grizzly Bears', 'ai'), 'spell')).toBe('spell');
  });
});

describe('hexproof from (EDHREC cluster 359)', () => {
  it.each(ENGINE)("%s: Elenda can't be targeted by an opponent's instant, but by their abilities and sorceries, and by its controller's instant", who => {
    const foe = foeOf(who), elenda = card('Elenda, Saint of Dusk', who), map = computeStatics(board(who, { [who + 'Battlefield']: [elenda] }));
    expect(canTarget(card('Lightning Bolt', foe), foe, elenda, who, map)).toBe(false);
    expect(canTarget(ability(card('Prodigal Sorcerer', foe)), foe, elenda, who, map)).toBe(true);
    expect(canTarget(card('Lightning Bolt', who), who, elenda, who, map)).toBe(true);
    expect(hasKeywordWithStatics(elenda, 'hexproof', map)).toBe(false);
  });

  it.each(ENGINE)("%s: Volatile Stormdrake can't be targeted by an opponent's activated or triggered ability, but by their spells and Auras", who => {
    const foe = foeOf(who), drake = card('Volatile Stormdrake', who), map = computeStatics(board(who, { [who + 'Battlefield']: [drake] }));
    const sorcerer = card('Prodigal Sorcerer', foe);
    expect(canTarget(ability(sorcerer), foe, drake, who, map)).toBe(false);
    expect(canTarget(sorcerer, foe, drake, who, map)).toBe(false);
    expect(canTarget({ isTrigger: true, originalCard: sorcerer }, foe, drake, who, map)).toBe(false);
    expect(canTarget(card('Lightning Bolt', foe), foe, drake, who, map)).toBe(true);
    expect(canTarget(card('Grizzly Bears', foe), foe, drake, who, map, 'spell')).toBe(true);
    expect(canTarget(ability(card('Prodigal Sorcerer', who)), who, drake, who, map)).toBe(true);
  });

  it.each(ENGINE)("%s: Dragonfire Blade's creature can't be targeted by an opponent's monocolored spell, but by a multicolored one; its equip works", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), blade = card('Dragonfire Blade', who, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [bears, blade] }), map = computeStatics(s);
    expect(canTarget(card('Lightning Bolt', foe), foe, bears, who, map)).toBe(false);
    expect(canTarget(card('Lightning Helix', foe), foe, bears, who, map)).toBe(true);
    expect(canTarget(card('Lightning Bolt', who), who, bears, who, map)).toBe(true);
    const spec = { legal: c => /creature/i.test(c.typeLine || '') };
    const { legalIds } = legalTargets({ spec, source: card('Shock', foe), sourceController: foe, fields: { [who]: s[who + 'Battlefield'] }, staticsMap: map });
    expect(legalIds.has(bears.instanceId)).toBe(false);
    const loose = card('Dragonfire Blade', who);
    expect(activatableAbilities(loose, computeStatics(board(who, { [who + 'Battlefield']: [loose, card('Hill Giant', who)] }))).some(a => a.keyword === 'equip')).toBe(true);
  });
});

describe('each colour, a commander, a planeswalker (EDHREC cluster 359)', () => {
  it.each(ENGINE)("%s: Breaker of Creation can't be targeted by an opponent's coloured spell, but by a colorless ability", who => {
    const foe = foeOf(who), breaker = card('Breaker of Creation', who), map = computeStatics(board(who, { [who + 'Battlefield']: [breaker] }));
    expect(hasKeywordWithStatics(breaker, 'hexproof', map)).toBe(false);
    expect(canTarget(card('Lightning Bolt', foe), foe, breaker, who, map)).toBe(false);
    expect(canTarget(ability(card('Ornithopter', foe)), foe, breaker, who, map)).toBe(true);
  });

  it.each(ENGINE)("%s: Commander's Plate's \"Equip commander {3}\" takes only a commander; Luxior's \"Equip planeswalker {1}\" a planeswalker, which becomes a creature", who => {
    const plate = card("Commander's Plate", who), commander = card('Hill Giant', who, { isCommander: true }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [plate, commander, bears] });
    const [cheap, full] = compileAbilities(plate).filter(a => a.keyword === 'equip');
    expect(cheap.effects).toMatchObject([{ kind: 'equip', commander: true }]);
    expect(equipActivationError(s, plate, who, commander.instanceId, { ability: cheap, ignoreTiming: true })).toBeNull();
    expect(equipActivationError(s, plate, who, bears.instanceId, { ability: cheap, ignoreTiming: true })).toBeTruthy();
    expect(equipActivationError(s, plate, who, bears.instanceId, { ability: full, ignoreTiming: true })).toBeNull();
    const luxior = card("Luxior, Giada's Gift", who), chandra = card('Chandra, Torch of Defiance', who, { counters: { loyalty: 4 } });
    const t = board(who, { [who + 'Battlefield']: [luxior, chandra, card('Grizzly Bears', who)] });
    const walker = compileAbilities(luxior).find(a => a.keyword === 'equip' && a.effects[0].planeswalker);
    expect(equipActivationError(t, luxior, who, chandra.instanceId, { ability: walker, ignoreTiming: true })).toBeNull();
    expect(equipActivationError(t, luxior, who, t[who + 'Battlefield'][2].instanceId, { ability: walker, ignoreTiming: true })).toBeTruthy();
    const done = resolveEquipAttachment(t, luxior, chandra.instanceId, who).state;
    const host = done[who + 'Battlefield'].find(c => c.instanceId === chandra.instanceId), map = computeStatics(done);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === luxior.instanceId).attachedTo).toBe(chandra.instanceId);
    expect(effectiveTypeLine(host, map)).toMatch(/Creature/);
    expect(effectiveStats(done, host)).toMatchObject({ power: 4, toughness: 4 });
  });
});
