// 0.7.8 W8 — the SECOND half of 0.7.7 W2's CR 400.7 scrub.
//
// W2 made a permanent that changes zones a NEW OBJECT — for the fields it
// happened to name. A whole-diff review then measured freshOnEntry against the
// end-of-turn sweep in gameEngine.js and found the two lists disagreed: the
// sweep tore down six kinds of until-end-of-turn residue that entry did not,
// so a creature granted protection from red, or handed haste by an Act of
// Treason, or crewed, could DIE and come back still carrying it.
//
// Every oracle string below is real Scryfall text, taken from .scryfall-cache.
// Each test fails if its scrub is removed from freshOnEntry.

import { describe, it, expect } from 'vitest';
import { applyMutations, enterBattlefield } from '../mutations';
import { canTarget, legalTargets, protectionFrom } from '../targeting';
import { canDeclareAttacker } from '../../services/rules';
import { canActivateLoyalty, markLoyaltyActivated } from '../planeswalkers';
import { activatableAbilities, toMutations } from '../abilities';
import { resolveCombatSide } from '../../services/combat';

const ARCHON = {
  instanceId: 'w8_archon', owner: 'player', name: 'Archon of Cruelty',
  typeLine: 'Creature — Archon', manaCost: '{6}{B}{B}', power: '6', toughness: '6',
  rulesText: 'Flying\nWhenever this creature enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life. You draw a card and gain 3 life.',
  counters: 0, tapped: false, summoningSickness: false
};
// "Spit Flame deals 4 damage to target creature." — a RED source, the reader
// that protection from red is supposed to stop and must stop stopping.
const SPIT_FLAME = {
  instanceId: 'w8_spit', owner: 'ai', name: 'Spit Flame', typeLine: 'Instant',
  manaCost: '{2}{R}',
  rulesText: 'Spit Flame deals 4 damage to target creature.\nWhenever a Dragon you control enters, you may pay {R}. If you do, return this card from your graveyard to your hand.'
};
const BEARS = {
  instanceId: 'w8_bears', owner: 'ai', name: 'Grizzly Bears',
  typeLine: 'Creature — Bear', manaCost: '{1}{G}', power: '2', toughness: '2',
  rulesText: '', counters: 0, tapped: false, summoningSickness: false
};
const KLAUTH = {
  instanceId: 'w8_klauth', owner: 'player', name: 'Klauth, Unrivaled Ancient',
  typeLine: 'Legendary Creature — Dragon', manaCost: '{5}{R}{G}', power: '4', toughness: '4',
  rulesText: "Flying, haste\nWhenever Klauth attacks, add X mana in any combination of colors, where X is the total power of attacking creatures. Spend this mana only to cast spells. Until end of turn, you don't lose this mana as steps and phases end.",
  counters: 0, tapped: false, summoningSickness: false
};
const WEATHERLIGHT = {
  instanceId: 'w8_ship', owner: 'player', name: 'Weatherlight',
  typeLine: 'Legendary Artifact — Vehicle', manaCost: '{4}', power: '4', toughness: '5',
  rulesText: 'Flying\nWhenever Weatherlight deals combat damage to a player, look at the top five cards of your library. You may reveal a historic card from among them and put it into your hand. Put the rest on the bottom of your library in a random order. (Artifacts, legendaries, and Sagas are historic.)\nCrew 3',
  counters: 0, tapped: false, summoningSickness: false
};
const PRIEST = {
  instanceId: 'w8_priest', owner: 'ai', name: 'Priest of Titania',
  typeLine: 'Creature — Elf Druid', manaCost: '{1}{G}', power: '1', toughness: '1',
  rulesText: '{T}: Add {G} for each Elf on the battlefield.',
  counters: 0, tapped: false, summoningSickness: false
};
const LILIANA = {
  instanceId: 'w8_lili', owner: 'player', name: "Liliana, Death's Majesty",
  typeLine: 'Legendary Planeswalker — Liliana', manaCost: '{3}{B}{B}', loyalty: '5',
  rulesText: '+1: Create a 2/2 black Zombie creature token. Mill two cards.\n−3: Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types.\n−7: Destroy all non-Zombie creatures.',
  counters: 0, tapped: false
};
const bear = (id, power) => ({
  instanceId: id, owner: 'player', name: `Crewhand ${power}`, typeLine: 'Creature — Human',
  rulesText: '', power: String(power), toughness: '2', counters: 0,
  tapped: false, summoningSickness: false
});

const st = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  turnNumber: 3, ...over
});
const die = (s, id, side = 'player') =>
  applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], side, {});
const reanimate = (s, id, side = 'player') =>
  applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller: side }], side, {});
const on = (s, key, id) => (s[key] || []).find(c => c.instanceId === id);

describe('W8 — until-end-of-turn residue does not ride a zone change', () => {
  // THE HEADLINE. Akroma's Will's second mode: "Creatures you control gain
  // lifelink, indestructible, and protection from each color until end of
  // turn." GRANT_TEMP writes protection OUTSIDE tempGrants (it is a list of
  // COLOUR WORDS, and tempGrants is torn down with `delete card[flag]`), so
  // freshOnEntry's tempGrants loop could never reach it.
  it('a creature granted protection from red dies and comes back TARGETABLE by red', () => {
    let s = st({ playerBattlefield: [ARCHON, { ...ARCHON, instanceId: 'w8_archon2', name: 'Archon of Cruelty' }] });
    s = applyMutations(s, [{
      type: 'GRANT_TEMP', cardIds: ['w8_archon'],
      flags: ['lifelink', 'indestructible'],
      protection: ['white', 'blue', 'black', 'red', 'green']
    }], 'player', {});

    const granted = on(s, 'playerBattlefield', 'w8_archon');
    // The disjointness that is the whole bug: no colour is a tempGrants member.
    expect(granted.tempGrants).toEqual(['lifelink', 'indestructible']);
    expect(granted.tempProtection).toEqual(['white', 'blue', 'black', 'red', 'green']);
    expect(canTarget(SPIT_FLAME, 'ai', granted, 'player')).toBe(false);

    s = die(s, 'w8_archon');
    s = reanimate(s, 'w8_archon');
    const back = on(s, 'playerBattlefield', 'w8_archon');

    expect(back.tempProtection).toBeUndefined();
    expect(protectionFrom(back)).toEqual([]);
    expect(back.indestructible).toBeUndefined(); // W2 already had this half
    expect(canTarget(SPIT_FLAME, 'ai', back, 'player')).toBe(true);

    // And it is a legal target again for a real targeting session.
    const { legalIds } = legalTargets({
      spec: { legal: (c) => (c.typeLine || '').toLowerCase().includes('creature') },
      source: SPIT_FLAME, sourceController: 'ai',
      playerField: s.playerBattlefield, aiField: s.aiBattlefield
    });
    expect(legalIds.has('w8_archon')).toBe(true);
  });

  it('PRINTED protection is untouched — Chameleon Colossus still has protection from black', () => {
    const colossus = {
      instanceId: 'w8_colossus', owner: 'player', name: 'Chameleon Colossus',
      typeLine: 'Creature — Shapeshifter', manaCost: '{2}{G}{G}', power: '4', toughness: '4',
      rulesText: 'Changeling (This card is every creature type.)\nProtection from black\n{2}{G}{G}: This creature gets +X/+X until end of turn, where X is its power.',
      counters: 0, tapped: false, summoningSickness: false
    };
    let s = st({ playerBattlefield: [colossus] });
    s = reanimate(die(s, 'w8_colossus'), 'w8_colossus');
    expect(protectionFrom(on(s, 'playerBattlefield', 'w8_colossus'))).toEqual(['black']);
  });

  it('a GRANT_TEMP that lands AFTER entry still works — the fix costs the live case nothing', () => {
    let s = st({ playerBattlefield: [ARCHON] });
    s = reanimate(die(s, 'w8_archon'), 'w8_archon');
    s = applyMutations(s, [{ type: 'GRANT_TEMP', cardIds: ['w8_archon'], protection: ['red'] }], 'player', {});
    expect(protectionFrom(on(s, 'playerBattlefield', 'w8_archon'))).toEqual(['red']);
  });

  // GAIN_CONTROL sets `taken.haste = true` BARE, with no tempGrants entry —
  // the same shape as tempProtection, in the other direction.
  it('an Act of Treason-class haste grant does not survive a death (CR 302.6)', () => {
    let s = st({ aiBattlefield: [BEARS] });
    s = applyMutations(s, [{
      type: 'GAIN_CONTROL', cardId: 'w8_bears', controller: 'player',
      untap: true, haste: true, duration: 'endOfTurn'
    }], 'player', {});
    const stolen = on(s, 'playerBattlefield', 'w8_bears');
    expect(stolen.haste).toBe(true);
    expect(stolen.tempGrants).toBeUndefined(); // never recorded, so the loop cannot help
    expect(canDeclareAttacker(stolen)).toMatchObject({ ok: true });

    s = die(s, 'w8_bears', 'player');
    s = reanimate(s, 'w8_bears', 'player');
    const back = on(s, 'playerBattlefield', 'w8_bears');
    expect(back.haste).toBeUndefined();
    expect(back.summoningSickness).toBe(true);
    expect(canDeclareAttacker(back)).toMatchObject({ ok: false, reason: /summoning sickness/ });
  });

  it('PRINTED haste is untouched — Klauth reanimated can still attack', () => {
    // Both paths `hasKeyword` can take, because scrubbing the `haste` FLAG must
    // not reach either. A real imported card carries the structured `keywords`
    // array (services/scryfall stamps it) and is read from there first; an
    // engine-made token or a hand-written fixture has no array and falls back
    // to the oracle text. Klauth's real cache entry is ["Flying","Haste"].
    [KLAUTH, { ...KLAUTH, keywords: ['Flying', 'Haste'] }].forEach(fixture => {
      let s = st({ playerBattlefield: [fixture] });
      s = reanimate(die(s, 'w8_klauth'), 'w8_klauth');
      const back = on(s, 'playerBattlefield', 'w8_klauth');
      expect(canDeclareAttacker(back)).toMatchObject({ ok: true });
      // The grant is gone even so — only the printed keyword is carrying it.
      expect(back.haste).toBeUndefined();
    });
  });

  // Crew is DURATIONAL (CR 702.122b) and the stamp is restore-then-delete, not
  // a bare delete: deleting originalTypeLine without restoring typeLine would
  // disarm the end-of-turn restore forever and strand the Vehicle as a creature.
  it('a crewed Vehicle that dies comes back a VEHICLE, not a creature', () => {
    const crew = activatableAbilities(WEATHERLIGHT).find(a => a.keyword === 'crew');
    let s = st({ playerBattlefield: [WEATHERLIGHT, bear('w8_crew1', 3)] });
    s = applyMutations(s, toMutations(crew, { controller: 'player', sourceCard: WEATHERLIGHT, state: s }), 'player', {});
    const crewed = on(s, 'playerBattlefield', 'w8_ship');
    expect(crewed.typeLine).toBe('Legendary Artifact Creature — Vehicle');
    expect(crewed.originalTypeLine).toBe('Legendary Artifact — Vehicle');

    s = die(s, 'w8_ship');
    s = reanimate(s, 'w8_ship');
    const back = on(s, 'playerBattlefield', 'w8_ship');
    expect(back.typeLine).toBe('Legendary Artifact — Vehicle');
    expect(back.originalTypeLine).toBeUndefined();
    expect(back.crewedThisTurn).toBeUndefined();
    expect(canDeclareAttacker({ ...back, summoningSickness: false }))
      .toMatchObject({ ok: false, reason: /is not a creature/ });
  });

  it('the restore is a RESTORE — an uncrewed Vehicle keeps its printed line and can be crewed again', () => {
    let s = st({ playerBattlefield: [WEATHERLIGHT, bear('w8_crew1', 3)] });
    s = reanimate(die(s, 'w8_ship'), 'w8_ship');
    expect(on(s, 'playerBattlefield', 'w8_ship').typeLine).toBe('Legendary Artifact — Vehicle');
    const crew = activatableAbilities(WEATHERLIGHT).find(a => a.keyword === 'crew');
    s = applyMutations(s, toMutations(crew, { controller: 'player', sourceCard: on(s, 'playerBattlefield', 'w8_ship'), state: s }), 'player', {});
    expect(on(s, 'playerBattlefield', 'w8_ship').typeLine).toBe('Legendary Artifact Creature — Vehicle');
  });

  // "Tap all nonland permanents target opponent controls. They don't untap
  // during their controller's next untap step." — Kiora Bests the Sea God, II.
  it("a \"doesn't untap next untap step\" lock does not follow the card back", () => {
    let s = st({ aiBattlefield: [{ ...PRIEST, tapped: true, skipNextUntap: true }] });
    s = reanimate(die(s, 'w8_priest', 'ai'), 'w8_priest', 'ai');
    const back = on(s, 'aiBattlefield', 'w8_priest');
    expect(back.skipNextUntap).toBeUndefined();
    expect(back.tapped).toBe(false);
  });

  it('a walker that used a loyalty ability may use one again after it is blinked (CR 606.3)', () => {
    const used = markLoyaltyActivated({ ...LILIANA, counters: { loyalty: 6 } });
    expect(canActivateLoyalty(used)).toMatchObject({ ok: false });
    let s = st({ playerBattlefield: [used] });
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'w8_lili', to: 'exile' }], 'player', {});
    s = reanimate(s, 'w8_lili');
    const back = on(s, 'playerBattlefield', 'w8_lili');
    expect(back.loyaltyActivatedThisTurn).toBeFalsy();
    expect(canActivateLoyalty(back)).toMatchObject({ ok: true });
  });

  // freshOnEntry deleted `attacking` but not the walker it was attacking, and
  // handleDeclareAllAttackers spreads the stale id straight into a live attack.
  it('a creature that was attacking a planeswalker does not come back aimed at it (CR 506.4)', () => {
    const attacker = { ...BEARS, owner: 'player', instanceId: 'w8_atk', attacking: true, attackingWalkerId: 'w8_lili', tapped: true };
    let s = st({ playerBattlefield: [attacker], aiBattlefield: [LILIANA] });
    s = reanimate(die(s, 'w8_atk'), 'w8_atk');
    const back = on(s, 'playerBattlefield', 'w8_atk');
    expect(back.attackingWalkerId).toBeUndefined();

    // The consequence, through the real combat resolver: the redeclared
    // attacker's damage goes to the DEFENDER, not to a walker it never attacked.
    const declared = { ...back, attacking: true, tapped: true, blocking: null, blockedBy: [] };
    const out = resolveCombatSide({ attackers: [declared], defenders: [], statics: null });
    expect(out.damageToDefender).toBe(2);
    expect([...out.walkerDamage.keys()]).toEqual([]);
  });

  it('the load-bearing EXCLUSIONS still hold: as-enters answers and Aura attachment survive', () => {
    const cavern = {
      instanceId: 'w8_cavern', owner: 'player', name: 'Cavern of Souls',
      typeLine: 'Land', rulesText: 'As Cavern of Souls enters, choose a creature type.',
      counters: 0, tapped: false, chosenType: 'Elf'
    };
    const aura = {
      instanceId: 'w8_aura', owner: 'player', name: 'Aether Tunnel', typeLine: 'Enchantment — Aura',
      rulesText: 'Enchant creature\nEnchanted creature gets +1/+0 and can\'t be blocked.',
      counters: 0, attachedTo: 'w8_bears', attachedToName: 'Grizzly Bears'
    };
    const s1 = enterBattlefield(st(), cavern, 'player', {});
    expect(on(s1, 'playerBattlefield', 'w8_cavern').chosenType).toBe('Elf');
    const s2 = enterBattlefield(st({aiBattlefield:[BEARS]}), aura, 'player', {},
      {auraAttachment:{kind:'permanent',cardId:'w8_bears',enteredAt:null}});
    const back = on(s2, 'playerBattlefield', 'w8_aura');
    expect(back.attachedTo).toBe('w8_bears');
    expect(back.attachedToName).toBe('Grizzly Bears');
  });
});
