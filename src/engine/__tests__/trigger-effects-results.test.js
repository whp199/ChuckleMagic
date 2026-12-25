// What is on the table once the ability has done what its text says.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { triggerTargetSpec } from '../abilities';
import { computeStatics, effectiveStats, hasKeywordWithStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { resumeRequest } from '../requests';
import { zoneTargetCandidates, announcedItemSpec, chooseZoneTriggerTarget } from '../zoneTargets';
import { card, table, fire, resolveTop, settle, human, names, find } from './trigger-effects.fixture';

const enters = (permanent, zones = {}, prepare = s => s) => fire(prepare(table({ ...zones, playerBattlefield: [permanent, ...(zones.playerBattlefield || [])] })),
  { type: 'etb', controller: 'player', subject: permanent, payload: {} });
const has = (state, id, keyword) => !!hasKeywordWithStatics(find(state, id), keyword, computeStatics(state));
const size = (state, id) => { const s = effectiveStats(state, find(state, id)); return [s.power, s.toughness]; };
const attacks = (state, attacker, controller = 'player', defender = 'ai') => fire(state, { type: 'attack', controller, subject: attacker, defender, payload: { defender } });
const attacker = name => card(name, 'player', { attacking: true, attackingPlayer: 'ai' });
const cast = (name, zones, over = {}) => { const item = { instanceId: 'cast', card: card(name), controller: 'player', ...over };
  return resolveScriptedItem(table({ stack: [item], ...zones }), item, {}).state; };

describe('its own casting', () => {
  it('Ugin triggers once for himself, and only a coloured permanent is a target', () => {
    const ugin = card('Ugin, Eye of the Storms');
    const s = fire(table({ stack: [{ instanceId: 'cast', card: ugin, controller: 'player' }], aiBattlefield: [card('Memnite', 'ai'), card('Grizzly Bears', 'ai')] }),
      { type: 'cast', controller: 'player', subject: ugin, payload: {} });
    expect(s.stack).toHaveLength(2);
    expect(zoneTargetCandidates(s, announcedItemSpec(s.stack.at(-1)), 'player').map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});

describe('a card back from a graveyard', () => {
  it('is a Phyrexian in addition to its other types (Portal to Phyrexia)', () => {
    const s = settle(fire(table({ playerBattlefield: [card('Portal to Phyrexia')], aiGraveyard: [card('Grizzly Bears', 'ai')] }), { type: 'upkeep', controller: 'player' }));
    expect(effectiveTypeLine(s.playerBattlefield.at(-1), computeStatics(s))).toMatch(/Bear.*Phyrexian/);
  });
  it('Necroskitter: a person may leave it there (CR 603.5)', () => {
    const bears = card('Grizzly Bears', 'ai', { counters: { '-1/-1': 1 } });
    const s = applyMutations(human(table({ playerBattlefield: [card('Necroskitter')], aiBattlefield: [bears] }), 'player'),
      [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], 'player', {});
    const asked = resolveTop(s).state;
    expect(asked.pendingResolutionChoice?.controller).toBe('player');
    expect(names(asked.aiGraveyard)).toEqual(['Grizzly Bears']);
  });
  describe('Emeria Shepherd', () => {
    const land = (name, prepare = s => s) => { const played = card(name);
      let s = fire(prepare(table({ playerBattlefield: [card('Emeria Shepherd'), played], playerGraveyard: [card('Memnite')] })), { type: 'landfall', controller: 'player', subject: played, payload: {} });
      if (s.pendingZoneTarget) s = chooseZoneTriggerTarget(s, 'player_Memnite');
      return resolveTop(s).state; };
    it('a Plains offers the battlefield as well', () => {
      expect(land('Plains', s => human(s, 'player')).pendingResolutionChoice.labels).toHaveLength(3);
      expect(names(land('Plains').playerBattlefield)).toContain('Memnite');
    });
    it('another land offers the hand only', () => {
      expect(land('Forest', s => human(s, 'player')).pendingResolutionChoice.labels).toHaveLength(2);
      expect(names(land('Forest').playerHand)).toEqual(['Memnite']);
    });
  });
  it('Razor Hippogriff gains life equal to its mana value', () => {
    const s = settle(enters(card('Razor Hippogriff'), { playerGraveyard: [card('Stone Golem')] }));
    expect([names(s.playerHand), s.playerLife - table().playerLife]).toEqual([['Stone Golem'], card('Stone Golem').cmc]);
  });
  it('Screams from Within enchants another creature as it returns (CR 303.4f)', () => {
    const aura = card('Screams from Within'), host = card('Grizzly Bears'); aura.attachedTo = host.instanceId;
    const s = settle(applyMutations(table({ playerBattlefield: [aura, host], aiBattlefield: [card('Stone Golem', 'ai')] }), [{ type: 'MOVE_CARD', cardId: host.instanceId, to: 'graveyard' }], 'player', {}));
    expect(find(s, aura.instanceId)?.attachedTo).toBe('ai_Stone Golem');
  });
  it('a creature exiled instead of dying does not leave its killer in the graveyard twice (Kalitas)', () => {
    const s = cast('Murder', { playerBattlefield: [card('Kalitas, Traitor of Ghet')], aiBattlefield: [card('Grizzly Bears', 'ai')] }, { targetCardId: 'ai_Grizzly Bears' });
    expect([names(s.playerGraveyard), names(s.aiExile)]).toEqual([['Murder'], ['Grizzly Bears']]);
  });
});

describe('a target measured against something', () => {
  const targets = (state) => { const { card: item, controller } = state.stack.at(-1);
    return legalTargetsForSpec(state, triggerTargetSpec(item.ability, item.originalCard), item.originalCard, controller).map(c => c.name); };
  const theirs = () => [card('Memnite', 'ai'), card('Grizzly Bears', 'ai'), card('Siege Mastodon', 'ai')];
  it('the mana value of the spell just cast (Hammerhead Tyrant)', () => {
    const spell = name => targets(fire(table({ playerBattlefield: [card('Hammerhead Tyrant')], aiBattlefield: theirs() }), { type: 'cast', controller: 'player', subject: card(name), payload: {} }));
    expect(spell('Shock')).toEqual(['Memnite']);
    expect(spell('Divination')).toEqual(['Memnite', 'Grizzly Bears']);
  });
  it('the number of Vampires you control (Dominating Vampire)', () => {
    const others = n => Array.from({ length: n }, (_, i) => card('Dominating Vampire', 'player', { n: i }));
    expect(targets(enters(card('Dominating Vampire'), { aiBattlefield: theirs() }))).toEqual(['Memnite']);
    expect(targets(enters(card('Dominating Vampire'), { playerBattlefield: others(1), aiBattlefield: theirs() }))).toEqual(['Memnite', 'Grizzly Bears']);
  });
});

describe('gifts go to one\'s own side, harm to another\'s', () => {
  it('Rattlechains and Blacklance Paragon help their controller', () => {
    const spirit = card('Rattlechains'), paragon = card('Blacklance Paragon');
    expect(has(settle(enters(spirit)), spirit.instanceId, 'hexproof')).toBe(true);
    const s = settle(enters(paragon, { aiBattlefield: [card('Siege Mastodon', 'ai')] }));
    expect([has(s, paragon.instanceId, 'deathtouch'), has(s, 'ai_Siege Mastodon', 'deathtouch')]).toEqual([true, false]);
  });
  it('an opponent\'s aim draws a card, one\'s own does not (Shapers\' Sanctuary)', () => {
    const aimed = sourceSide => { const bears = card('Grizzly Bears');
      return fire(table({ playerBattlefield: [card("Shapers' Sanctuary"), bears] }), { type: 'becameTarget', controller: 'player', subject: bears, isSpell: true, sourceSide, payload: { isSpell: true, sourceSide } }).stack.length; };
    expect([aimed('ai'), aimed('player')]).toEqual([1, 0]);
  });
});

describe('attacks and combat damage', () => {
  it('"that player" is the one whose spell aims (Ashenmoor Liege) or who is attacked (Calculating Lich)', () => {
    const start = table(), liege = card('Ashenmoor Liege'), lich = card('Calculating Lich'), bears = attacker('Grizzly Bears');
    const lost = s => ['playerLife', 'aiLife', 'ai2Life', 'ai3Life'].map(seat => start[seat] - s[seat]);
    expect(lost(settle(fire(table({ playerBattlefield: [liege] }), { type: 'becameTarget', controller: 'player', subject: liege, isSpell: true, sourceSide: 'ai2', payload: { isSpell: true, sourceSide: 'ai2' } })))).toEqual([0, 0, 4, 0]);
    expect(lost(settle(attacks(table({ playerBattlefield: [lich, bears] }), bears, 'player', 'ai2')))).toEqual([0, 0, 1, 0]);
  });
  it('investigating "that many times" makes Clues, not blank tokens (Piper Wright)', () => {
    const piper = attacker('Piper Wright, Publick Reporter');
    const s = settle(fire(table({ playerBattlefield: [piper] }), { type: 'combatDamageToPlayer', controller: 'player', subject: piper, defender: 'ai', payload: { damage: 2, defender: 'ai' }, damage: 2 }));
    expect(names(s.playerBattlefield.slice(1))).toEqual(['Clue Token', 'Clue Token']);
  });
  it('"defending player" holds for the ability that follows as well (Auron, CR 603.12)', () => {
    const auron = attacker('Auron, Venerated Guardian');
    const s = settle(attacks(table({ playerBattlefield: [auron, card('Memnite')], aiBattlefield: [card('Grizzly Bears', 'ai')], ai2Battlefield: [card('Memnite', 'ai2')] }), auron));
    expect([names(s.playerBattlefield), names(s.aiExile), names(s.ai2Battlefield)]).toEqual([['Auron, Venerated Guardian', 'Memnite'], ['Grizzly Bears'], ['Memnite']]);
  });
  it('Hero of Bladehold: both abilities happen', () => {
    const hero = attacker('Hero of Bladehold'), bears = attacker('Grizzly Bears');
    const s = settle(attacks(table({ playerBattlefield: [hero, bears] }), hero));
    expect(names(s.playerBattlefield).filter(n => /Soldier/.test(n))).toHaveLength(2);
    expect(size(s, bears.instanceId)).toEqual([3, 2]);
  });
  it('Fervent Charge: "it" is the creature that attacks', () => {
    const bears = attacker('Grizzly Bears');
    expect(size(settle(attacks(table({ playerBattlefield: [card('Fervent Charge'), bears] }), bears)), bears.instanceId)).toEqual([4, 4]);
  });
  it('Sword of War and Peace counts the hand of the player it hit', () => {
    const sword = card('Sword of War and Peace'), bears = attacker('Grizzly Bears'); sword.attachedTo = bears.instanceId;
    const s = settle(fire(table({ playerBattlefield: [sword, bears], playerHand: [card('Forest')], aiHand: [card('Forest', 'ai'), card('Shock', 'ai'), card('Divination', 'ai')] }),
      { type: 'combatDamageToPlayer', controller: 'player', subject: bears, defender: 'ai', payload: { damage: 4, defender: 'ai' } }));
    const start = table();
    expect([s.aiLife - start.aiLife, s.ai2Life - start.ai2Life, s.playerLife - start.playerLife]).toEqual([-3, 0, 1]);
  });
  it('Sinkhole Surveyor: a life lost, then a person chooses', () => {
    const rat = attacker('Sinkhole Surveyor');
    expect(resolveTop(attacks(human(table({ playerBattlefield: [rat] }), 'player'), rat)).requests?.map(q => q.type)).toEqual(['chooseOne']);
    expect(settle(attacks(table({ playerBattlefield: [rat] }), rat)).playerLife).toBe(table().playerLife - 1);
  });
});

describe('"that player" where nobody was attacked', () => {
  const hands = () => ({ playerHand: [card('Forest'), card('Shock')], ai2Hand: [card('Forest', 'ai2'), card('Shock', 'ai2')] });
  const left = s => [s.playerHand.length, s.ai2Hand.length];
  it('is the player whose step it is (Necrogen Mists)', () => {
    const upkeep = seat => left(settle(fire(table({ playerBattlefield: [card('Necrogen Mists')], ...hands() }), { type: 'upkeep', controller: seat })));
    expect([upkeep('player'), upkeep('ai2')]).toEqual([[1, 2], [2, 1]]);
  });
  it('a person chooses the card to discard', () => {
    const s = settle(fire(human(table({ playerBattlefield: [card('Necrogen Mists')], ...hands() }), 'player'), { type: 'upkeep', controller: 'player' }));
    expect([left(s), s.pendingDiscardRequest?.side, s.pendingDiscardRequest?.count]).toEqual([[2, 2], 'player', 1]);
  });
  it('is the one who cast the spell (Oppression)', () => {
    const casts = seat => left(settle(fire(table({ playerBattlefield: [card('Oppression')], ...hands() }), { type: 'cast', controller: seat, subject: card('Memnite', seat), payload: {} })));
    expect([casts('player'), casts('ai2')]).toEqual([[1, 2], [2, 1]]);
  });
  it('is the owner of the permanent that went back to the hand (Dinrova Horror)', () => {
    const s = settle(enters(card('Dinrova Horror'), { ai2Battlefield: [card('Memnite', 'ai2')], ...hands() }));
    expect([left(s), names(s.ai2Battlefield), s.ai2Graveyard.length]).toEqual([[2, 2], [], 1]);
  });
});

describe('creature types', () => {
  it('a changeling is an Egg to sacrifice (Palani\'s Hatcher, CR 702.73a)', () => {
    const combat = other => names(settle(fire(table({ playerBattlefield: [card("Palani's Hatcher"), card(other)] }), { type: 'beginCombat', controller: 'player' })).playerBattlefield);
    expect(combat('Mothdust Changeling')).toEqual(["Palani's Hatcher", 'Dinosaur Token']);
    expect(combat('Grizzly Bears')).toEqual(["Palani's Hatcher", 'Grizzly Bears']);
  });
  it('"Skeletons and Zombies you control" are creatures of either type', () => {
    const corpse = card('Walking Corpse'), bears = card('Grizzly Bears'), theirs = card('Walking Corpse', 'ai');
    const s = table({ playerBattlefield: [card('Gisa, the Hellraiser'), corpse, bears], aiBattlefield: [theirs] });
    expect([corpse, bears, theirs].map(c => [size(s, c.instanceId)[0], has(s, c.instanceId, 'menace')])).toEqual([[3, true], [2, false], [2, false]]);
  });
  it('"Other Orcs and Goblins you control": a Goblin is one, a Bear is not (Orcish Siegemaster)', () => {
    const piker = card('Goblin Piker'), bears = card('Grizzly Bears');
    const s = table({ playerBattlefield: [card('Orcish Siegemaster'), piker, bears] });
    expect([piker, bears].map(c => has(s, c.instanceId, 'trample'))).toEqual([true, false]);
  });
  it('"You and Humans you control": the Humans alone (Sigarda, Heron\'s Grace)', () => {
    const vanguard = card('Elite Vanguard'), bears = card('Grizzly Bears');
    const s = table({ playerBattlefield: [card("Sigarda, Heron's Grace"), vanguard, bears] });
    expect([vanguard, bears].map(c => has(s, c.instanceId, 'hexproof'))).toEqual([true, false]);
  });
  it('"Creatures and lands you control": both, and no artifact (Spiritual Asylum)', () => {
    const permanents = ['Grizzly Bears', 'Forest', "Wizard's Rockets"].map(n => card(n));
    const s = table({ playerBattlefield: [card('Spiritual Asylum'), ...permanents] });
    expect(permanents.map(c => has(s, c.instanceId, 'shroud'))).toEqual([true, true, false]);
  });
});

describe('counters put on two things by one instruction', () => {
  const counters = (s, ...cards) => cards.map(c => find(s, c.instanceId).counters['+1/+1'] || 0);
  it('the creature that entered and the Ranger itself (Juniper Order Ranger)', () => {
    const ranger = card('Juniper Order Ranger'), bears = card('Grizzly Bears'), memnite = card('Memnite');
    const s = settle(fire(table({ playerBattlefield: [ranger, bears, memnite] }), { type: 'etb', controller: 'player', subject: bears, payload: {} }));
    expect(counters(s, ranger, bears, memnite)).toEqual([1, 1, 0]);
  });
  it('one by name and each of a type (Ich-Tekik, Salvage Splicer)', () => {
    const splicer = card('Ich-Tekik, Salvage Splicer'), golem = card('Stone Golem'), bears = card('Grizzly Bears'), memnite = card('Memnite');
    const s = settle(applyMutations(table({ playerBattlefield: [splicer, golem, bears, memnite] }), [{ type: 'MOVE_CARD', cardId: memnite.instanceId, to: 'graveyard' }], 'player', {}));
    expect(counters(s, splicer, golem, bears)).toEqual([1, 1, 0]);
  });
  it('a target and the permanent itself (Claim the Kingdom)', () => {
    const plan = card('Claim the Kingdom'), bears = card('Grizzly Bears'), forest = card('Forest');
    const s = settle(fire(table({ playerBattlefield: [plan, bears, forest] }), { type: 'landfall', controller: 'player', subject: forest, payload: {} }));
    expect([...counters(s, bears), find(s, plan.instanceId).counters.plan]).toEqual([1, 1]);
  });
  it('"up to one other target attacking creature" is never the attacker that says it, and may be nobody (Trygon Prime, CR 115.6)', () => {
    const trygon = attacker('Trygon Prime'), bears = attacker('Grizzly Bears'), memnite = card('Memnite');
    const two = settle(attacks(table({ playerBattlefield: [trygon, bears, memnite] }), trygon));
    expect([counters(two, trygon, bears, memnite), has(two, bears.instanceId, 'unblockable'), has(two, trygon.instanceId, 'unblockable')]).toEqual([[1, 1, 0], true, false]);
    const alone = settle(attacks(table({ playerBattlefield: [trygon, memnite] }), trygon));
    expect([counters(alone, trygon, memnite), has(alone, trygon.instanceId, 'unblockable')]).toEqual([[1, 0], false]);
  });
  it('two targets are not carried out by halves (Evolutionary Escalation)', () => {
    const s = fire(table({ playerBattlefield: [card('Evolutionary Escalation'), card('Grizzly Bears')], aiBattlefield: [card('Memnite', 'ai')] }), { type: 'upkeep', controller: 'player' });
    expect(resolveTop(s).handled).toBe(false);
  });
});

describe('"an opponent gains control of it" (Akroan Horse, CR 608.2d)', () => {
  const horse = prepare => fire(prepare(table({ playerBattlefield: [card('Akroan Horse')] })), { type: 'etb', controller: 'player', subject: card('Akroan Horse'), payload: {} });
  it('at a table of four a seat hands it to one of them', () => {
    const s = settle(horse(s => s));
    expect([s.playerBattlefield, ['ai', 'ai2', 'ai3'].flatMap(seat => names(s[`${seat}Battlefield`]))]).toEqual([[], ['Akroan Horse']]);
  });
  it('a person says who gets it', () => {
    const asked = horse(s => human(s, 'player'));
    expect([asked.pendingPlayerChoice.among, names(asked.playerBattlefield)]).toEqual([['ai', 'ai2', 'ai3'], ['Akroan Horse']]);
    expect(names(resumeRequest(asked, asked.pendingPlayerChoice, 'ai2', {}).state.ai2Battlefield)).toEqual(['Akroan Horse']);
  });
});

describe('a die rolled', () => {
  it('draws as many cards as it shows (Ancient Silver Dragon)', () => {
    const dragon = attacker('Ancient Silver Dragon');
    const s = settle(fire(table({ playerBattlefield: [dragon], playerLibrary: Array.from({ length: 25 }, (_, n) => card('Forest', 'player', { n: n + 1 })) }),
      { type: 'combatDamageToPlayer', controller: 'player', subject: dragon, defender: 'ai', payload: { damage: 8, defender: 'ai' } }));
    const rolled = Number(s.logHistory.map(l => /rolls a d20 for .+: (\d+)\.$/.exec(l)?.[1]).find(Boolean));
    expect(rolled).toBeGreaterThan(0);
    expect(s.playerHand).toHaveLength(rolled);
    expect(s.logHistory.some(l => /no maximum hand size/.test(l))).toBe(true);
  });
});

describe('two abilities that return a card', () => {
  it('each looks for its own kind (Nucklavee)', () => {
    // Neither a red instant nor a blue sorcery is one: both are removed for want of a target (CR 603.3d).
    const s = settle(enters(card('Nucklavee'), { playerGraveyard: [card('Shock'), card('Divination')] }));
    expect([s.playerHand, s.logHistory.filter(l => /"Nucklavee" has no legal target/.test(l)).length]).toEqual([[], 2]);
  });
});

describe('two things in one instruction', () => {
  it('Circle of Power: the Wizard it made has lifelink too (CR 608.2c)', () => {
    const s = cast('Circle of Power', { playerLibrary: [card('Forest'), card('Divination')] });
    const wizard = s.playerBattlefield.find(c => /Wizard/.test(c.name));
    expect(has(s, wizard.instanceId, 'lifelink')).toBe(true);
  });
  it('Clay-Fired Bricks: the search and the life', () => {
    const s = settle(enters(card('Clay-Fired Bricks'), { playerLibrary: [card('Shock'), card('Plains')] }));
    expect([names(s.playerHand), s.playerLife - table().playerLife]).toEqual([['Plains'], 2]);
  });
  it('Pondering Mage: the cards looked at, then the draw', () => {
    const s = settle(enters(card('Pondering Mage'), { playerLibrary: ['Shock', 'Forest', 'Swamp', 'Divination'].map(n => card(n)) }));
    expect(s.playerHand).toHaveLength(1);
  });
  it('Skittering Cicada gains trample for a spell with mana value 0, and nothing for a coloured one', () => {
    const after = name => { const bug = card('Skittering Cicada');
      const s = settle(fire(table({ playerBattlefield: [bug] }), { type: 'cast', controller: 'player', subject: card(name), payload: {} }));
      return [size(s, bug.instanceId)[0], has(s, bug.instanceId, 'trample')]; };
    expect([after('Memnite'), after('Stone Golem'), after('Divination')]).toEqual([[2, true], [2 + card('Stone Golem').cmc, true], [2, false]]);
  });
  it('a token has the keywords it is given, not those of what it will make (Nesting Dragon)', () => {
    const forest = card('Forest');
    const s = settle(fire(table({ playerBattlefield: [card('Nesting Dragon'), forest] }), { type: 'landfall', controller: 'player', subject: forest, payload: {} }));
    const egg = s.playerBattlefield.at(-1);
    expect([has(s, egg.instanceId, 'defender'), has(s, egg.instanceId, 'flying')]).toEqual([true, false]);
    const hatched = settle(applyMutations(s, [{ type: 'MOVE_CARD', cardId: egg.instanceId, to: 'graveyard' }], 'player', {}));
    expect(has(hatched, hatched.playerBattlefield.at(-1).instanceId, 'flying')).toBe(true);
  });
});
