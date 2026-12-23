// Four-seat series, step 3F — the programmatic seat entry's pure half
// (services/podSetup.js): what `window.__chuckleSeatPod` accepts, what it
// hands `onStart`, and that the two-seat Start button and the entry build
// the setup contract through ONE `startPayload` (§0.4 M3: `seats` stays the
// OBJECT; the pod rides its own key). The applied-state pins run the
// payload through `initializeGameFromSeats` / `initializeGame` — the seats
// the table will mint from it once 3A branches on `setupData.pod`.

import { describe, it, expect } from 'vitest';
import { normalizePodConfig, startPayload, podStartPayload, commanderOf, PRESET_KEYS } from '../podSetup';
import { initializeGame, initializeGameFromSeats } from '../gameEngine';
import { PRESETS } from '../presetDecks';
import { seatsOf, liveSeats } from '../../engine/seats';

const FOUR = ['player', 'ai', 'ai2', 'ai3'];

// A resolved deck record as HomeScreen's `resolve` writes it: the deck, the
// legendary creatures found in it, the chosen commander's name.
const deckOf = (prefix, commanderName, n = 12) => {
  const cards = Array.from({ length: n }, (_, i) => ({
    name: `${prefix} Card ${i}`, typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', rulesText: '', imageUrl: ''
  }));
  const commander = { name: commanderName, typeLine: 'Legendary Creature — Elf', manaCost: '{2}{G}', cmc: 3, rulesText: '' };
  return { status: 'ready', deck: [...cards, commander], commanders: [commander], commanderName, error: '' };
};

const RESOLVED = {
  player: deckOf('P', 'Kefka'),
  ai: deckOf('A', 'Atraxa'),
  ai2: deckOf('B', 'Meren'),
  ai3: deckOf('C', 'Krenko')
};

const withoutPod = (payload) => { const legacy = { ...payload }; delete legacy.pod; return legacy; };

describe('3F — normalizePodConfig: what the entry accepts', () => {
  const pod3 = (over = {}) => ({
    seats: [{ id: 'player', kind: 'ai', personaId: 'nissa' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', personaId: 'liliana' }],
    ...over
  });

  it.each([
    ['two seats', { seats: [{ id: 'player' }, { id: 'ai' }] }, /3 or 4 seats/],
    ['five seats', { seats: ['player', 'ai', 'ai2', 'ai3', 'ai4'].map(id => ({ id })) }, /3 or 4 seats/],
    ['no seats at all', {}, /3 or 4 seats/],
    ['an id that is not a seat', { seats: [{ id: 'player' }, { id: 'ai' }, { id: 'bob' }] }, /"bob" is not a seat id/],
    ['no ai seat', { seats: [{ id: 'player' }, { id: 'ai2' }, { id: 'ai3' }] }, /must seat "player" and "ai"/],
    ['no player seat', { seats: [{ id: 'ai' }, { id: 'ai2' }, { id: 'ai3' }] }, /must seat "player" and "ai"/],
    ['a duplicate id', { seats: [{ id: 'player' }, { id: 'ai' }, { id: 'ai' }] }, /duplicate seat ids: player, ai, ai/],
    ['a human away from player', { seats: [{ id: 'player' }, { id: 'ai' }, { id: 'ai2', kind: 'human' }] }, /the human, when present, sits at "player"/],
    ['two humans', { seats: [{ id: 'player' }, { id: 'ai', kind: 'human' }, { id: 'ai2' }] }, /seat ai: the human, when present/],
    ['a kind that is neither', { seats: [{ id: 'player', kind: 'robot' }, { id: 'ai' }, { id: 'ai2', personaId: 'liliana' }] }, /kind must be "human" or "ai"/],
    ['an unknown persona (never the default, silently)', pod3({ seats: [{ id: 'player', kind: 'ai', personaId: 'vraska' }, { id: 'ai' }, { id: 'ai2', personaId: 'liliana' }] }), /seat player: unknown persona "vraska"/],
    ['a persona seated twice', pod3({ seats: [{ id: 'player', kind: 'ai', personaId: 'jace' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', personaId: 'liliana' }] }), /seat ai: persona "jace" is already seated/],
    ['an unknown preset key', pod3({ seats: [{ id: 'player' }, { id: 'ai', presetKey: 'dragons' }, { id: 'ai2', personaId: 'liliana' }] }), /seat ai: unknown preset "dragons" \(elves, lands/],
    ['a firstSeat nobody sits at', pod3({ firstSeat: 'ai3' }), /firstSeat "ai3" is not a seated id/]
  ])('rejects %s with a message', (_name, config, message) => {
    expect(() => normalizePodConfig(config)).toThrow(message);
    expect(() => normalizePodConfig(config)).toThrow(/^__chuckleSeatPod: /);
  });

  it('fills a seat in: kind defaults (human at player, AI elsewhere), presets by key, life, firstSeat', () => {
    const pod = normalizePodConfig({
      seats: [
        { id: 'player' },
        { id: 'ai', personaId: 'jace', presetKey: 'elves', startingLife: '27' },
        { id: 'ai2', personaId: 'liliana', presetKey: 'prosper', startingLife: 0 },
        { id: 'ai3', personaId: 'chandra', presetKey: 'vrondiss', startingLife: 'abc', name: 'The dragon pile' }
      ]
    });
    expect(pod.firstSeat).toBe('player');
    expect(pod.seats.map(s => s.id)).toEqual(FOUR);
    // the human: no persona; its deck the first unused preset (`lands` — elves is taken)
    expect(pod.seats[0]).toEqual({
      id: 'player', kind: 'human', personaId: null,
      decklist: PRESETS.lands.decklist, name: PRESETS.lands.commander, startingLife: 40
    });
    expect(pod.seats[1]).toMatchObject({ id: 'ai', kind: 'ai', personaId: 'jace', decklist: PRESETS.elves.decklist, name: PRESETS.elves.commander, startingLife: 27 });
    // a life that parses to nothing, or to 0, is the default 40
    expect(pod.seats[2]).toMatchObject({ id: 'ai2', kind: 'ai', personaId: 'liliana', decklist: PRESETS.prosper.decklist, startingLife: 40 });
    expect(pod.seats[3]).toMatchObject({ id: 'ai3', kind: 'ai', personaId: 'chandra', decklist: PRESETS.vrondiss.decklist, name: 'The dragon pile', startingLife: 40 });
  });

  it('an AI at player takes a persona; an AI seat without one takes the default opponent; firstSeat may be any seated id', () => {
    const pod = normalizePodConfig({
      seats: [{ id: 'player', kind: 'ai', personaId: 'nissa' }, { id: 'ai' }, { id: 'ai2', personaId: 'liliana' }],
      firstSeat: 'ai2'
    });
    expect(pod.firstSeat).toBe('ai2');
    expect(pod.seats.map(s => [s.id, s.kind, s.personaId])).toEqual([['player', 'ai', 'nissa'], ['ai', 'ai', 'jace'], ['ai2', 'ai', 'liliana']]);
  });

  it('presets by KEY: absent keys take the first key no other seat uses, in shipping order', () => {
    expect(PRESET_KEYS).toEqual(['elves', 'lands', 'prosper', 'vrondiss', 'osgir', 'nghathrod', 'greyfax']);
    const pod = normalizePodConfig({
      seats: [{ id: 'player' }, { id: 'ai', presetKey: 'elves' }, { id: 'ai2', personaId: 'liliana' }, { id: 'ai3', personaId: 'chandra', presetKey: 'prosper' }]
    });
    expect(pod.seats.map(s => s.name)).toEqual([
      PRESETS.lands.commander, PRESETS.elves.commander, PRESETS.vrondiss.commander, PRESETS.prosper.commander
    ]);
  });

  it('a decklist text is taken as given, named "Custom deck" unless named', () => {
    const text = '1 Sol Ring\n1 Llanowar Elves\n';
    const pod = normalizePodConfig({
      seats: [{ id: 'player', decklist: text }, { id: 'ai', personaId: 'jace', decklist: text, name: 'Two cards' }, { id: 'ai2', personaId: 'liliana' }]
    });
    expect(pod.seats[0]).toMatchObject({ decklist: text, name: 'Custom deck' });
    expect(pod.seats[1]).toMatchObject({ decklist: text, name: 'Two cards' });
    // a blank decklist falls through to a preset
    const blank = normalizePodConfig({ seats: [{ id: 'player', decklist: '   ' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', personaId: 'liliana' }] });
    expect(blank.seats[0].decklist).toBe(PRESETS.elves.decklist);
  });
});

describe('3F — the setup contract: one builder for the Start button and the entry', () => {
  it('commanderOf: the chosen commander by name, else the first card', () => {
    expect(commanderOf(RESOLVED.player).name).toBe('Kefka');
    expect(commanderOf({ ...RESOLVED.player, commanderName: '' }).name).toBe('P Card 0');
  });

  it('two seats (regression): startPayload is the pre-step onStart object, byte for byte', () => {
    const sides = { player: RESOLVED.player, ai: RESOLVED.ai };
    const human = startPayload({ sides, life: { player: 40, ai: 35 }, opponentId: 'jace', seatAi: false, seatPersonaId: 'chandra' });
    expect(human).toEqual({
      playerDeck: RESOLVED.player.deck,
      aiDeck: RESOLVED.ai.deck,
      playerCommander: RESOLVED.player.commanders[0],
      aiCommander: RESOLVED.ai.commanders[0],
      startingLife: { player: 40, ai: 35 },
      opponentId: 'jace',
      seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } }
    });
    expect(human).not.toHaveProperty('pod');
    // 0.8.0 S2 — an AI in the player's seat
    const seatAi = startPayload({ sides, life: { player: 40, ai: 40 }, opponentId: 'jace', seatAi: true, seatPersonaId: 'chandra' });
    expect(seatAi.seats).toEqual({ player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } });
  });

  it('two seats: the seat the roll chose rides the payload, and the game starts with it', () => {
    const sides = { player: RESOLVED.player, ai: RESOLVED.ai };
    const args = { sides, life: { player: 40, ai: 40 }, opponentId: 'jace', seatAi: false, seatPersonaId: 'chandra' };
    const { firstSeat, ...rest } = startPayload({ ...args, firstSeat: 'ai' });
    expect(firstSeat).toBe('ai');
    expect(rest).toEqual(startPayload(args));
    const start = (lead) => initializeGame(rest.playerDeck, rest.aiDeck, rest.playerCommander, rest.aiCommander, { startingLife: rest.startingLife, opponentId: 'jace', seats: rest.seats, firstSeat: lead });
    expect([start('ai').activePlayer, seatsOf(start('ai'))]).toEqual(['ai', ['ai', 'player']]);
    expect([start('player').activePlayer, seatsOf(start('player'))]).toEqual(['player', ['player', 'ai']]);
    // Left out — an older caller — the player leads, as it always did.
    expect(start(undefined).activePlayer).toBe('player');
  });

  it('two seats (regression, applied): the legacy fields seat a two-seat game exactly as today', () => {
    const p = startPayload({ sides: { player: RESOLVED.player, ai: RESOLVED.ai }, life: { player: 40, ai: 35 }, opponentId: 'liliana', seatAi: true, seatPersonaId: 'chandra' });
    const s = initializeGame(p.playerDeck, p.aiDeck, p.playerCommander, p.aiCommander, { startingLife: p.startingLife, opponentId: p.opponentId, seats: p.seats });
    expect(seatsOf(s)).toEqual(['player', 'ai']);
    expect(s).not.toHaveProperty('turnOrder');
    expect(s).not.toHaveProperty('spellStopsThisTurn');
    // 4D fourth fix pass — the ids the counter counted ride beside it, and a
    // two-seat game carries neither half.
    expect(s).not.toHaveProperty('spellStopIds');
    expect(s).not.toHaveProperty('ai2Life');
    expect(s.seats).toEqual({ player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'liliana' } });
    expect([s.playerLife, s.aiLife, s.opponentId]).toEqual([40, 35, 'liliana']);
    expect(s.playerCommandZone.commander.name).toBe('Kefka');
    expect(s.aiCommandZone.commander.name).toBe('Atraxa');
    expect(s.logHistory).toEqual(['Game Started!', 'Player designated Commander: Kefka', 'AI designated Commander: Atraxa', 'Both players draw 7 cards.']);
  });

  it('the entry: legacy fields through the SAME builder (seats stays the object) plus the pod', () => {
    const pod = normalizePodConfig({
      seats: [
        { id: 'player', kind: 'ai', personaId: 'nissa', startingLife: 33 },
        { id: 'ai', personaId: 'jace', startingLife: 27 },
        { id: 'ai2', personaId: 'liliana' },
        { id: 'ai3', personaId: 'chandra', startingLife: 25 }
      ],
      firstSeat: 'ai2'
    });
    const payload = podStartPayload(pod, RESOLVED);
    expect(withoutPod(payload)).toEqual(startPayload({
      sides: { player: RESOLVED.player, ai: RESOLVED.ai },
      life: { player: 33, ai: 27 },
      opponentId: 'jace',
      seatAi: true,
      seatPersonaId: 'nissa'
    }));
    expect(payload.seats).toEqual({ player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' } });
    expect(payload.pod).toEqual({
      seats: [
        { id: 'player', kind: 'ai', personaId: 'nissa', deck: RESOLVED.player.deck, commander: RESOLVED.player.commanders[0], startingLife: 33 },
        { id: 'ai', kind: 'ai', personaId: 'jace', deck: RESOLVED.ai.deck, commander: RESOLVED.ai.commanders[0], startingLife: 27 },
        { id: 'ai2', kind: 'ai', personaId: 'liliana', deck: RESOLVED.ai2.deck, commander: RESOLVED.ai2.commanders[0], startingLife: 40 },
        { id: 'ai3', kind: 'ai', personaId: 'chandra', deck: RESOLVED.ai3.deck, commander: RESOLVED.ai3.commanders[0], startingLife: 25 }
      ],
      firstSeat: 'ai2'
    });
    // a human at player: the legacy record says so, the persona is null
    const human = podStartPayload(normalizePodConfig({ seats: [{ id: 'player' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', personaId: 'liliana' }] }), RESOLVED);
    expect(human.seats.player).toEqual({ kind: 'human', personaId: null });
    expect(human.pod.seats[0]).toMatchObject({ id: 'player', kind: 'human', personaId: null });
  });

  it('four seats (applied): the pod payload seats four through initializeGameFromSeats — the seating rotated to firstSeat, an AI at player', () => {
    const pod = normalizePodConfig({
      seats: [
        { id: 'player', kind: 'ai', personaId: 'nissa', startingLife: 33 },
        { id: 'ai', personaId: 'jace', startingLife: 27 },
        { id: 'ai2', personaId: 'liliana' },
        { id: 'ai3', personaId: 'chandra', startingLife: 25 }
      ],
      firstSeat: 'ai2'
    });
    const payload = podStartPayload(pod, RESOLVED);
    const s = initializeGameFromSeats({ pod: payload.pod, opponentId: payload.opponentId });
    expect(s.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(seatsOf(s)).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(liveSeats(s)).toHaveLength(4);
    expect(s.activePlayer).toBe('ai2');
    expect(s.seats).toEqual({
      player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' }
    });
    expect([s.playerLife, s.aiLife, s.ai2Life, s.ai3Life]).toEqual([33, 27, 40, 25]);
    expect(s.opponentId).toBe('jace');
    FOUR.forEach(seat => {
      expect(s[`${seat}Hand`], `${seat}Hand`).toHaveLength(7);
      expect(s[`${seat}Library`], `${seat}Library`).toHaveLength(RESOLVED[seat].deck.length - 1 - 7);
      expect([...s[`${seat}Hand`], ...s[`${seat}Library`]].every(c => c.instanceId.startsWith(`${seat}_`) && c.owner === seat)).toBe(true);
      expect(s[`${seat}MulliganState`]).toBe('deciding');
    });
    expect(s.playerCommandZone.commander).toMatchObject({ name: 'Kefka', owner: 'player', isCommander: true });
    expect(s.aiCommandZone.commander.name).toBe('Atraxa');
    expect(s.ai2CommandZone.commander).toMatchObject({ name: 'Meren', owner: 'ai2' });
    expect(s.ai2CommandZone.commander.instanceId).toMatch(/^ai2_cmd_/);
    expect(s.ai3CommandZone.commander).toMatchObject({ name: 'Krenko', owner: 'ai3' });
    expect(s).toMatchObject({ mulliganPhase: true, spellStopsThisTurn: 0, spellStopIds: [], eliminationSweeps: 0 });
    expect(s.logHistory).toEqual([
      'Game Started!',
      'Player designated Commander: Kefka',
      'AI designated Commander: Atraxa',
      'AI2 designated Commander: Meren',
      'AI3 designated Commander: Krenko',
      'All players draw 7 cards.'
    ]);
  });

  it('three seats (applied): a human at player, the default lead', () => {
    const pod = normalizePodConfig({ seats: [{ id: 'player' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', personaId: 'liliana' }] });
    const s = initializeGameFromSeats({ pod: podStartPayload(pod, RESOLVED).pod, opponentId: 'jace' });
    expect(s.turnOrder).toEqual(['player', 'ai', 'ai2']);
    expect(s.activePlayer).toBe('player');
    expect(s.seats).toEqual({ player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' } });
    expect(s).not.toHaveProperty('ai3Life');
    expect(s.ai2Hand).toHaveLength(7);
  });
});
