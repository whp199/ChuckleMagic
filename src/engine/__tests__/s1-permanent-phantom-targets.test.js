// 0.7.3 S1 — a PERMANENT whose ability text matches a removal regex is not a
// removal SPELL. Reported live: "I tried casting Unstable Obelisk for 3 mana
// and it asked me to select a target first."
//
// Three whole-card-text readers never received the 0.7.0 P2 gate
// (scriptedSpellShapeOk) that four registry entries already have: the
// getEffectTargetSpec fallback, generic-removal's match, and blink's match.
// The class, measured over the corpus: Unstable Obelisk, Ashen Rider, Titan
// of Industry and Nautiloid Ship mis-ASKED at cast time (with the fizzle gate
// making the phantom target lethal to the spell itself); Reclamation Sage and
// Y'shtola Rhul mis-RESOLVED — the Sage's optional ETB ran as mandatory
// cast-time removal, and casting Y'shtola resolved as a blink spell.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { getEffectTargetSpec, matchEffect } from '../effects';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `s1_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, keywords: [], ...over
});

/** The wrapper Tabletop builds when the permanent's own ability resolves. */
const abilityWrapper = (source, clause) => ({
  name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '',
  rulesText: clause, instanceId: `${source.instanceId}_a`,
  isAbility: true, originalCard: source
});
const triggerWrapper = (source, clause) => ({
  name: `${source.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
  rulesText: clause, instanceId: `${source.instanceId}_t`,
  isTrigger: true, originalCard: source
});

const OBELISK = card('Unstable Obelisk', 'Artifact',
  '{T}: Add {C}.\n{7}, {T}, Sacrifice this artifact: Destroy target permanent.');
const RIDER = card('Ashen Rider', 'Creature — Archon',
  'Flying\nWhen this creature enters or dies, exile target permanent.');
const TITAN = card('Titan of Industry', 'Creature — Elemental',
  'Reach, trample\nWhen this creature enters, choose two —\n• Destroy target artifact or enchantment.\n• Target player gains 5 life.\n• Create a 4/4 green Rhino Warrior creature token.\n• Put a shield counter on a creature you control.');
const SHIP = card('Nautiloid Ship', 'Artifact — Vehicle',
  "Flying\nWhen this Vehicle enters, exile target player's graveyard.\nWhenever this Vehicle deals combat damage to a player, you may put a creature card exiled with this Vehicle onto the battlefield under your control.\nCrew 3");
const SAGE = card('Reclamation Sage', 'Creature — Elf Shaman',
  'When this creature enters, you may destroy target artifact or enchantment.');
const YSHTOLA = card('Y\'shtola Rhul', 'Legendary Creature — Cat Druid',
  "At the beginning of your end step, exile target creature you control, then return it to the battlefield under its owner's control. Then if it's the first end step of the turn, there is an additional end step after this step.");

describe('S1 — permanents no longer ask for cast-time targets they do not have', () => {
  [OBELISK, RIDER, TITAN, SHIP, SAGE, YSHTOLA].forEach(c => {
    it(`${c.name} has no cast-time target spec`, () => {
      expect(getEffectTargetSpec(c)).toBeNull();
    });
  });

  it('Reclamation Sage the CARD is not claimed by generic-removal', () => {
    expect(matchEffect(SAGE)).toBeNull();
  });

  it("Y'shtola Rhul the CARD is not claimed by blink", () => {
    expect(matchEffect(YSHTOLA)).toBeNull();
  });
});

describe('S1 — the wrappers keep their claims: there the ability IS what resolves', () => {
  it("Unstable Obelisk's activated-ability wrapper still reads as removal", () => {
    const w = abilityWrapper(OBELISK, 'Destroy target permanent.');
    const entry = matchEffect(w);
    expect(entry?.id).toBe('generic-removal');
    expect(getEffectTargetSpec(w)?.hint).toMatch(/destroy target permanent/i);
  });

  it("Ashen Rider's trigger wrapper still exposes its exile spec", () => {
    const w = triggerWrapper(RIDER, 'Exile target permanent.');
    expect(getEffectTargetSpec(w)).toBeTruthy();
  });

  it('a real removal INSTANT keeps its spec (the 0.4.2 fallback reason)', () => {
    const swords = card('Swords to Plowshares', 'Instant',
      'Exile target creature. Its controller gains life equal to its power.');
    expect(getEffectTargetSpec(swords)).toBeTruthy();
  });
});
