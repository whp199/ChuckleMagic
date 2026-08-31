// 0.6.3 H1 — the attach clause that grants ONLY keywords.
//
// statics.js has read "Equipped creature gets +X/+Y and has <kw>" since 0.2.2
// Q2, and GRANT_RE learned the keyword-only LORD shape in 0.3.1 S4 ("Other
// artifacts you control have ward {2}"). Its attach sibling was never taught
// the same thing, so a card whose whole text is a keyword grant matched
// nothing: Lightning Greaves, Swiftfoot Boots, Whispersilk Cloak.
//
// The shipped symptom, from a real game log: cast your commander, equip
// Lightning Greaves to it, walk to declare-attackers, and the swing is refused
// for summoning sickness. Three "declares ALL viable creatures as attackers"
// lines in a row, no attacker ever declared — the haste the Equipment grants
// never reached the host, and canDeclareAttacker only ever read the card.
//
// So this is two fixes that only work together: statics has to GRANT the
// keyword, and every consumer that decides something by it has to ASK statics.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, hasKeywordWithStatics } from '../statics';
import { canDeclareAttacker, isUsableManaSource } from '../../services/rules';
import { blockPairError, menaceError } from '../../services/combat';
import { validateCosts } from '../abilityCosts';
import { compileAbilities } from '../abilities';

const GREAVES = 'Equipped creature has haste and shroud.\nEquip {0}';
const BOOTS = 'Equipped creature has hexproof and haste.\nEquip {1}';
const CLOAK = 'Equipped creature has shroud and can\'t be blocked.\nEquip {2}';
const RANCOR = 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.\nWhen Rancor is put into a graveyard from the battlefield, return Rancor to its owner\'s hand.';
const SWIFT_FOOT_AURA = 'Enchant creature\nEnchanted creature has flying.';
// The conditional / quoted-ability forms this must NOT read as a keyword list
const COMBAT_RESEARCH = 'Enchant creature\nEnchanted creature gets +1/+0 and has "Whenever this creature deals combat damage to a player, draw a card."';
const SECURITY_BYPASS = 'Enchant creature\nAs long as enchanted creature is attacking alone, it can\'t be blocked.\nEnchanted creature has "Whenever this creature deals combat damage to a player, it connives."';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h1_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const equipment = (name, rulesText, hostId) =>
  card(name, 'Artifact — Equipment', rulesText, { attachedTo: hostId });

const aura = (name, rulesText, hostId) =>
  card(name, 'Enchantment — Aura', rulesText, { attachedTo: hostId });

const aesi = (over = {}) => card('Aesi, Tyrant of Gyre Strait', 'Legendary Creature — Serpent',
  'Whenever you play a land, draw a card.\nYou may play an additional land on each of your turns.',
  { power: 6, toughness: 6, summoningSickness: true, ...over });

const stateWith = (playerField) => ({ playerBattlefield: playerField, aiBattlefield: [] });

const granted = (field, host) =>
  (computeStatics(stateWith(field)).get(host.instanceId)?.grantedKeywords) || [];

describe('0.6.3 H1 — keyword-only attach grants reach the host', () => {
  it('Lightning Greaves grants haste and shroud', () => {
    const host = aesi();
    expect(granted([host, equipment('Lightning Greaves', GREAVES, host.instanceId)], host))
      .toEqual(expect.arrayContaining(['haste', 'shroud']));
  });

  it('Swiftfoot Boots grants hexproof and haste', () => {
    const host = aesi();
    expect(granted([host, equipment('Swiftfoot Boots', BOOTS, host.instanceId)], host))
      .toEqual(expect.arrayContaining(['hexproof', 'haste']));
  });

  it('an aura grants its keyword too', () => {
    const host = aesi();
    expect(granted([host, aura('Wings', SWIFT_FOOT_AURA, host.instanceId)], host)).toContain('flying');
  });

  it('the "+X/+Y and has …" form still works and is not double-counted', () => {
    const host = aesi();
    const field = [host, aura('Rancor', RANCOR, host.instanceId)];
    const rec = computeStatics(stateWith(field)).get(host.instanceId);
    expect(rec.powerDelta).toBe(2);
    expect(rec.toughnessDelta).toBe(0);
    expect(rec.grantedKeywords.filter(k => k === 'trample')).toEqual(['trample']);
  });

  it('an unattached Equipment grants nothing', () => {
    const host = aesi();
    const loose = card('Lightning Greaves', 'Artifact — Equipment', GREAVES);
    expect(granted([host, loose], host)).toEqual([]);
  });

  it('a QUOTED granted ability is not mined for keyword words', () => {
    // "…has \"Whenever this creature deals combat damage to a player, draw a
    // card.\"" grants a triggered ability, not the words inside it.
    const host = aesi();
    expect(granted([host, aura('Combat Research', COMBAT_RESEARCH, host.instanceId)], host))
      .toEqual([]);
    expect(granted([host, aura('Security Bypass', SECURITY_BYPASS, host.instanceId)], host))
      .toEqual([]);
  });

  it('Whispersilk Cloak grants shroud alongside E6\'s unblockable', () => {
    const host = aesi();
    expect(granted([host, equipment('Whispersilk Cloak', CLOAK, host.instanceId)], host))
      .toEqual(expect.arrayContaining(['shroud', 'unblockable']));
  });

  it('an aura on the OPPONENT\'s creature still finds its host', () => {
    // auras.js picks a host from either battlefield; this scan used to look
    // only inside the aura's own field, so a Control-Magic-shaped aura or any
    // aura played on an opponent's creature granted nothing at all.
    const victim = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2, owner: 'ai' });
    const enchant = aura('Wings', SWIFT_FOOT_AURA, victim.instanceId);
    const map = computeStatics({ playerBattlefield: [enchant], aiBattlefield: [victim] });
    expect(map.get(victim.instanceId)?.grantedKeywords).toEqual(['flying']);
  });
});

describe('0.6.3 H1 — what the attach scan must REFUSE', () => {
  const refuses = (rulesText) => {
    const host = aesi();
    return granted([host, equipment('Probe', rulesText, host.instanceId)], host);
  };

  it('an ACTIVATED grant is not a static grant', () => {
    expect(refuses('{2}: Equipped creature gains flying until end of turn.\nEquip {1}')).toEqual([]);
  });

  it('a TRIGGERED grant is not a static grant', () => {
    expect(refuses('Whenever equipped creature attacks, equipped creature gains trample until end of turn.'))
      .toEqual([]);
  });

  it('a CONDITIONAL grant refuses whole rather than granting it unconditionally', () => {
    expect(refuses('Equipped creature has flying if you control an Island.')).toEqual([]);
    expect(refuses('Equipped creature has haste while it is attacking.')).toEqual([]);
    expect(refuses('Equipped creature has vigilance as long as you control a Soldier.')).toEqual([]);
  });

  it('a QUALIFIED keyword is not the bare keyword', () => {
    // "hexproof from monocolored" is narrower than hexproof; granting the
    // bare word is the over-claim direction.
    expect(refuses('Equipped creature has hexproof from monocolored.')).toEqual([]);
  });

  it('Brotherhood Regalia grants no KEYWORD — its ward and type grant are inexpressible', () => {
    // The lone `unblockable` is 0.6.0 E6's separate plain-"can't be blocked"
    // scan, unchanged by this work. What matters here is that the ward cost
    // and the type grant produce nothing, and unclaimedStaticRestriction
    // (e1-report-truth) still names the sentence for the coverage report.
    expect(refuses("Equipped creature has ward {2}, is an Assassin in addition to its other types, and can't be blocked.\nEquip legendary creature {1}\nEquip {3}"))
      .toEqual(['unblockable']);
  });
});

describe('0.6.3 H1 — the consumers ask statics', () => {
  it('canDeclareAttacker refuses the fresh commander bare, allows it with Greaves', () => {
    const host = aesi();
    const field = [host, equipment('Lightning Greaves', GREAVES, host.instanceId)];

    expect(canDeclareAttacker(host).ok).toBe(false);
    expect(canDeclareAttacker(host).reason).toMatch(/summoning sickness/i);
    expect(canDeclareAttacker(host, computeStatics(stateWith(field))).ok).toBe(true);
  });

  it('a tapped or non-creature host is still refused with the map', () => {
    const host = aesi({ tapped: true });
    const statics = computeStatics(stateWith([host, equipment('Lightning Greaves', GREAVES, host.instanceId)]));
    expect(canDeclareAttacker(host, statics).ok).toBe(false);
    expect(canDeclareAttacker(host, statics).reason).toMatch(/tapped/i);
  });

  it('hasKeywordWithStatics falls back to the printed keyword with no map', () => {
    const hasty = card('Goblin', 'Creature — Goblin', 'Haste', { summoningSickness: true });
    expect(hasKeywordWithStatics(hasty, 'haste', null)).toBe(true);
    expect(canDeclareAttacker(hasty).ok).toBe(true);
  });

  it('a {T} ability unlocks under granted haste', () => {
    const dork = card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.',
      { power: 1, toughness: 1, summoningSickness: true });
    const field = [dork, equipment('Lightning Greaves', GREAVES, dork.instanceId)];
    const ability = compileAbilities(dork).find(a => (a.costs || []).some(c => c.kind === 'tap'));
    expect(ability).toBeTruthy();

    const sick = validateCosts(ability, dork, { playerBattlefield: [dork], aiBattlefield: [] }, 'player');
    expect(sick.ok).toBe(false);
    expect(sick.reason).toMatch(/summoning sickness/i);

    expect(validateCosts(ability, dork, stateWith(field), 'player').ok).toBe(true);
  });

  it('the mana solver counts a Greaves-wearing dork as a source', () => {
    const dork = card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.',
      { power: 1, toughness: 1, summoningSickness: true });
    const field = [dork, equipment('Lightning Greaves', GREAVES, dork.instanceId)];

    expect(isUsableManaSource(dork, { battlefield: field })).toBe(false);
    expect(isUsableManaSource(dork, {
      battlefield: field, staticsMap: computeStatics(stateWith(field))
    })).toBe(true);
  });
});

describe('0.6.3 H1 — granted evasion gates blocks', () => {
  const FLIGHT = 'Enchant creature\nEnchanted creature has flying.';
  const MENACE_CLOAK = 'Equipped creature has menace.\nEquip {1}';

  const bear = (name, over = {}) =>
    card(name, 'Creature — Bear', '', { power: 2, toughness: 2, ...over });

  it('a granted flier cannot be blocked by a ground creature', () => {
    const attacker = bear('Attacker');
    const blocker = bear('Ground Blocker');
    const map = computeStatics({
      playerBattlefield: [attacker, aura('Flight', FLIGHT, attacker.instanceId)],
      aiBattlefield: [blocker]
    });
    expect(blockPairError(attacker, blocker)).toBeNull();          // statics-blind: allowed
    expect(blockPairError(attacker, blocker, map)).toMatch(/Flying/);
  });

  it('granted menace still needs two blockers', () => {
    const attacker = bear('Attacker');
    const map = computeStatics({
      playerBattlefield: [attacker, equipment('Cloak', MENACE_CLOAK, attacker.instanceId)],
      aiBattlefield: []
    });
    expect(menaceError(attacker, 1)).toBeNull();                   // statics-blind: allowed
    expect(menaceError(attacker, 1, map)).toMatch(/Menace/);
    expect(menaceError(attacker, 2, map)).toBeNull();
  });
});
