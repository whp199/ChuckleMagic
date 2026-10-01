// 0.51.0 — the battlefield keyword/status strip and live P/T
// (components/keywordBadges.js). Every answer is the rules engine's, so
// these build real boards and read them through `computeStatics`: a printed
// keyword, one granted by an anthem, an Equipment, a counter or a temporary
// grant, one taken away by Darksteel Mutation, an animated land, a star CDA,
// a face-down 2/2, the sickness/haste status and the P/T tones.
import { describe, it, expect } from 'vitest';
import { computeStatics } from '../../engine/statics';
import { faceDownObject } from '../../engine/faceDown';
import { BADGE_KEYWORDS, badgesFor, liveViewsForSeat, createLiveViewMemo } from '../keywordBadges';

const creature = (id, extra = {}) => ({
  instanceId: id, name: 'Grizzly Bears', typeLine: 'Creature — Bear', power: '2', toughness: '2',
  counters: {}, keywords: [], rulesText: '', owner: 'player', ...extra
});
const permanent = (id, typeLine, rulesText, extra = {}) => ({
  instanceId: id, name: id, typeLine, rulesText, counters: {}, keywords: [], owner: 'player', ...extra
});
const state = (player = [], ai = [], over = {}) => ({
  playerBattlefield: player, aiBattlefield: ai,
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player', ...over
});
// The view of `card` on a board of `player` (it must be on that board).
const viewOf = (card, player = [card], opts = { active: true }) => badgesFor(card, computeStatics(state(player)), opts);
const slugs = (view) => view.keywords.map(k => k.slug);

describe('BADGE_KEYWORDS', () => {
  it('is the six owner keywords, in display order', () => {
    expect(BADGE_KEYWORDS.map(k => k.key)).toEqual(['flying', 'reach', 'double strike', 'first strike', 'deathtouch', 'trample']);
    expect(Object.isFrozen(BADGE_KEYWORDS)).toBe(true);
    for (const k of BADGE_KEYWORDS) expect(k.title).toMatch(new RegExp(`^${k.label} — `));
  });
});

describe('keywords — printed, granted, lost', () => {
  it('reads printed keywords (each of the six)', () => {
    expect(slugs(viewOf(creature('a', { keywords: ['Flying', 'Deathtouch'] })))).toEqual(['flying', 'deathtouch']);
    expect(slugs(viewOf(creature('b', { keywords: ['Reach', 'Trample'] })))).toEqual(['reach', 'trample']);
    expect(slugs(viewOf(creature('c', { keywords: ['First strike'] })))).toEqual(['first-strike']);
    expect(slugs(viewOf(creature('d', { keywords: ['Double strike'] })))).toEqual(['double-strike']);
  });

  it('double strike hides first strike (it includes it)', () => {
    expect(slugs(viewOf(creature('a', { keywords: ['First strike', 'Double strike'] })))).toEqual(['double-strike']);
  });

  it('shows what an anthem grants, with its pump', () => {
    const bear = creature('b');
    expect(slugs(viewOf(bear, [bear, permanent('anthem', 'Enchantment', 'Creatures you control have first strike and trample.')]))).toEqual(['first-strike', 'trample']);
    const v = viewOf(bear, [bear, permanent('anthem2', 'Enchantment', 'Creatures you control get +1/+1 and have deathtouch.')]);
    expect(slugs(v)).toEqual(['deathtouch']);
    expect(v.pt).toMatchObject({ power: 3, toughness: 3, powerTone: 'up', toughnessTone: 'up', tone: 'up' });
  });

  it('an anthem granting double strike hides a printed first strike', () => {
    const knight = creature('k', { keywords: ['First strike'] });
    expect(slugs(viewOf(knight, [knight, permanent('anthem', 'Enchantment', 'Creatures you control have double strike.')]))).toEqual(['double-strike']);
  });

  it('a keyword counter and a temporary grant both show', () => {
    expect(slugs(viewOf(creature('a', { counters: { flying: 1 } })))).toEqual(['flying']);
    expect(slugs(viewOf(creature('b', { tempGrants: ['trample'], trample: true })))).toEqual(['trample']);
  });

  it('a token with no keywords array reads its text, as the engine does', () => {
    const spirit = { instanceId: 't', name: 'Spirit', typeLine: 'Token Creature — Spirit', power: '1', toughness: '1', rulesText: 'Flying', counters: {}, owner: 'player' };
    expect(slugs(viewOf(spirit))).toEqual(['flying']);
  });

  it('Darksteel Mutation takes the flier\'s keywords away and sets it to 0/1', () => {
    const flier = creature('f', { keywords: ['Flying'], rulesText: 'Flying' });
    const mutation = permanent('dm', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities, card types, and creature types.',
      { attachedTo: 'f', keywords: ['Enchant'] });
    const v = viewOf(flier, [flier, mutation]);
    expect(v.keywords).toEqual([]);
    expect(v.pt).toMatchObject({ power: 0, toughness: 1, powerTone: 'down', toughnessTone: 'down', tone: 'down' });
    expect(v.pt.title).toContain('(printed 2/2)');
  });

  it('a static that takes one keyword away beats the printed one', () => {
    const flier = creature('f', { keywords: ['Flying'] });
    const statics = new Map([['f', { lostKeywords: ['flying'], grantedKeywords: [] }]]);
    expect(badgesFor(flier, statics).keywords).toEqual([]);
  });
});

describe('what counts as a creature', () => {
  it('lands, enchantments, uncrewed Vehicles and phased-out creatures get no view', () => {
    expect(viewOf(permanent('l', 'Basic Land — Forest', '', { summoningSickness: true }))).toBeNull();
    expect(viewOf(permanent('e', 'Enchantment', 'Creatures you control get +1/+1.'))).toBeNull();
    expect(viewOf(permanent('v', 'Artifact — Vehicle', 'Crew 3', { power: '6', toughness: '6' }))).toBeNull();
    expect(viewOf(creature('p', { phasedOut: true }))).toBeNull();
    expect(badgesFor(null, null)).toBeNull();
  });

  it('an animated land counts, at its animated base', () => {
    const vault = permanent('m', 'Land', '{T}: Add {C}.', {
      tempCharacteristics: [{ addTypes: ['Creature'], power: 2, toughness: 2, timestamp: 5, allCreatureTypes: true }]
    });
    const v = viewOf(vault);
    expect(v).not.toBeNull();
    expect(v.pt).toMatchObject({ power: 2, toughness: 2, tone: 'same' });
  });

  it('a crewed Vehicle counts', () => {
    const v = viewOf(permanent('v', 'Artifact Creature — Vehicle', 'Trample\nCrew 3', { power: '6', toughness: '6', keywords: ['Trample', 'Crew'], crewedThisTurn: true }));
    expect(slugs(v)).toEqual(['trample']);
  });

  it('a star CDA creature reads neutral at its CDA value', () => {
    const colossus = creature('c', {
      name: 'Cultivator Colossus', typeLine: 'Creature — Plant Beast', power: '*', toughness: '*', keywords: ['Trample'],
      rulesText: 'Trample\nCultivator Colossus\'s power and toughness are each equal to the number of lands you control.'
    });
    const v = viewOf(colossus, [colossus, permanent('F', 'Basic Land — Forest', '')]);
    expect(v.pt).toMatchObject({ power: 1, toughness: 1, tone: 'same' });
    expect(slugs(v)).toEqual(['trample']);
  });

  it('a face-down 2/2 shows none of its front\'s keywords', () => {
    const shell = faceDownObject(creature('fd', { keywords: ['Flying'], rulesText: 'Flying' }), 'morph');
    const v = viewOf(shell);
    expect(v.keywords).toEqual([]);
    expect(v.pt).toMatchObject({ power: 2, toughness: 2, tone: 'same' });
  });
});

describe('the status chip — summoning sick, or haste doing its work', () => {
  it('a fresh creature without haste is sick: full strength on its controller\'s turn, dimmed otherwise', () => {
    const elf = creature('e', { summoningSickness: true });
    const mine = viewOf(elf, [elf], { active: true });
    expect(mine.status).toMatchObject({ slug: 'sick', dim: false });
    expect(mine.status.title).toMatch(/can't attack or use \{T\} abilities this turn/);
    const theirs = viewOf(elf, [elf], { active: false });
    expect(theirs.status).toMatchObject({ slug: 'sick', dim: true });
    expect(theirs.status.title).toMatch(/can't use \{T\} abilities until its controller's next turn/);
  });

  it('a creature that is not fresh has no status chip', () => {
    expect(viewOf(creature('b')).status).toBeNull();
    expect(viewOf(creature('h', { keywords: ['Haste'] })).status).toBeNull();
  });

  it('haste shows while it is what lets a fresh creature attack — printed or from Lightning Greaves', () => {
    expect(viewOf(creature('h', { keywords: ['Haste'], summoningSickness: true })).status).toMatchObject({ slug: 'haste', dim: false });
    const aesi = creature('a', { summoningSickness: true });
    const greaves = permanent('g', 'Artifact — Equipment', 'Equipped creature has haste and shroud. (It can\'t be the target of spells or abilities.)\nEquip {0}', { attachedTo: 'a', keywords: ['Equip'] });
    expect(viewOf(aesi, [aesi, greaves]).status).toMatchObject({ slug: 'haste' });
    // the Greaves grant no other badge keyword
    expect(viewOf(aesi, [aesi, greaves]).keywords).toEqual([]);
  });

  it('"activate as though it had haste" keeps the chip and says the abilities still work', () => {
    const elf = creature('e', { summoningSickness: true });
    const elixir = permanent('x', 'Artifact', 'You may activate abilities of creatures you control as though those creatures had haste.\n{1}, {T}: Untap target creature.');
    const v = viewOf(elf, [elf, elixir]);
    expect(v.status.slug).toBe('sick');
    expect(v.status.title).toMatch(/Its abilities can be activated anyway\.$/);
  });
});

describe('live P/T tones', () => {
  it('+1/+1 counters read up, -1/-1 counters down', () => {
    expect(viewOf(creature('a', { counters: { '+1/+1': 2 } })).pt).toMatchObject({ power: 4, toughness: 4, shownToughness: 4, tone: 'up' });
    expect(viewOf(creature('b', { counters: { '-1/-1': 1 } })).pt).toMatchObject({ power: 1, toughness: 1, tone: 'down' });
    expect(viewOf(creature('c')).pt).toMatchObject({ power: 2, toughness: 2, tone: 'same', title: 'Power 2, toughness 2.' });
  });

  it('marked damage shows as the toughness left, in the down tone', () => {
    const pt = viewOf(creature('d', { power: '3', toughness: '3', damageMarked: 2 })).pt;
    expect(pt).toMatchObject({ power: 3, toughness: 3, shownToughness: 1, damage: 2, powerTone: 'same', toughnessTone: 'down', tone: 'down' });
    expect(pt.title).toBe('Power 3, toughness 3 — 2 damage marked, 1 toughness left this turn.');
  });

  it('a pump with a shrink reads mixed', () => {
    expect(viewOf(creature('m', { tempPower: 2, tempToughness: -1 })).pt).toMatchObject({ power: 4, toughness: 1, powerTone: 'up', toughnessTone: 'down', tone: 'mixed' });
  });
});

describe('liveViewsForSeat', () => {
  it('has an entry for each creature only, and takes `active` from the active player', () => {
    const elf = creature('e', { summoningSickness: true });
    const s = state([elf, permanent('F', 'Basic Land — Forest', '', { summoningSickness: true })], [creature('o', { summoningSickness: true, owner: 'ai' })]);
    const statics = computeStatics(s);
    const mine = liveViewsForSeat(s, statics, 'player');
    expect([...mine.keys()]).toEqual(['e']);
    expect(mine.get('e').status.dim).toBe(false);
    const theirs = liveViewsForSeat(s, statics, 'ai');
    expect(theirs.get('o').status.dim).toBe(true);
    expect(liveViewsForSeat(s, statics, 'ai3').size).toBe(0);
  });
});

describe('createLiveViewMemo — the lane memo keeps skipping', () => {
  it('hands back the same Map for a state whose views draw the same thing', () => {
    const stable = createLiveViewMemo();
    const s1 = state([creature('a', { keywords: ['Flying'] })]);
    const first = stable('player', liveViewsForSeat(s1, computeStatics(s1), 'player'));
    // a priority pass: a new state object, the same board
    const s2 = { ...s1, priorityPlayer: 'ai', logHistory: ['passed'] };
    expect(stable('player', liveViewsForSeat(s2, computeStatics(s2), 'player'))).toBe(first);
    // a counter changes what is drawn: a new Map
    const s3 = { ...s1, playerBattlefield: [{ ...s1.playerBattlefield[0], counters: { '+1/+1': 1 } }] };
    const third = stable('player', liveViewsForSeat(s3, computeStatics(s3), 'player'));
    expect(third).not.toBe(first);
    expect(third.get('a').pt.power).toBe(3);
  });

  it('keeps each seat apart', () => {
    const stable = createLiveViewMemo();
    const s = state([creature('a')], [creature('b', { owner: 'ai' })]);
    const statics = computeStatics(s);
    const mine = stable('player', liveViewsForSeat(s, statics, 'player'));
    const theirs = stable('ai', liveViewsForSeat(s, statics, 'ai'));
    expect(theirs).not.toBe(mine);
    expect([...theirs.keys()]).toEqual(['b']);
    expect(stable('player', liveViewsForSeat(s, statics, 'player'))).toBe(mine);
    expect(stable('ai', liveViewsForSeat(s, statics, 'ai'))).toBe(theirs);
  });

  it('a turn change that dims a sick chip is a new Map', () => {
    const stable = createLiveViewMemo();
    const s = state([creature('e', { summoningSickness: true })]);
    const before = stable('player', liveViewsForSeat(s, computeStatics(s), 'player'));
    const next = { ...s, activePlayer: 'ai' };
    const after = stable('player', liveViewsForSeat(next, computeStatics(next), 'player'));
    expect(after).not.toBe(before);
    expect(after.get('e').status.dim).toBe(true);
  });
});
