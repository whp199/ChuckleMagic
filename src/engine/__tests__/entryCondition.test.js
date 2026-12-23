// "This land enters tapped unless <condition>": every condition printed on a
// land in the card pool, met and not met, for the human seat and an AI seat,
// in two- and four-player games, through the real entry path.
import { describe, it, expect } from 'vitest';
import { readEntryCondition } from '../entryCondition';
import { isCheckLand, isRevealLand, entersTappedAlways, hasUnreadEntryCondition, evaluateLandEntry } from '../landEntry';
import { enterBattlefield, enterBattlefieldBatch } from '../mutations';
import { seatTurnNumber } from '../phases';
import { opponentsOf } from '../seats';
import { progressPhase } from '../../services/gameEngine';

let ids = 0;
const card = (name, typeLine, over = {}) => ({
  instanceId: `x_${++ids}`, name, typeLine, rulesText: '', manaCost: '', tapped: false, counters: {}, ...over
});
const BASIC = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
const basic = (type) => card(type, `Basic Land — ${type}`, { rulesText: `({T}: Add {${BASIC[type]}}.)` });
const many = (n, make) => Array.from({ length: n }, make);
const nonbasic = () => card('Reliquary Tower', 'Land', { rulesText: 'You have no maximum hand size.\n{T}: Add {C}.' });
const creature = (name, line, cost) => card(name, line, { manaCost: cost, power: 1, toughness: 1 });

const table = (seats) => {
  const order = ['player', 'ai', 'ai2', 'ai3'].slice(0, seats);
  const state = { turnNumber: 5, activePlayer: 'player', currentPhase: 'main1', stack: [], logHistory: [] };
  if (seats > 2) {
    state.turnOrder = order;
    state.seats = Object.fromEntries(order.map(s => [s, { kind: s === 'player' ? 'human' : 'ai', personaId: null }]));
  }
  for (const seat of order) {
    for (const zone of ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library']) state[seat + zone] = [];
    state[`${seat}Life`] = 40;
  }
  return state;
};
const own = (...cards) => (s, seat) => { s[`${seat}Battlefield`] = cards.flat(); };
const theirs = (...cards) => (s, seat) => { s[`${opponentsOf(s, seat).at(-1)}Battlefield`] = cards.flat(); };
const spread = (cards) => (s, seat) => {
  const foes = opponentsOf(s, seat);
  cards.forEach((c, i) => s[`${foes[i % foes.length]}Battlefield`].push(c));
};
const life = (n, who) => (s, seat) => { s[`${who === 'you' ? seat : opponentsOf(s, seat).at(-1)}Life`] = n; };
const hand = (...cards) => (s, seat) => { s[`${seat}Hand`] = cards; };
const turn = (n) => (s, seat) => { s.turnNumber = n; s.activePlayer = seat; };
const nothing = () => {};

const elf = () => creature('Llanowar Elves', 'Creature — Elf Druid', '{G}');
const greenLegend = () => creature('Ezuri, Renegade Leader', 'Legendary Creature — Elf Warrior', '{1}{G}{G}');
const blackLegend = () => creature('Yawgmoth, Thran Physician', 'Legendary Creature — Human Cleric', '{2}{B}{B}');
const walker = () => card('Jace Beleren', 'Legendary Planeswalker — Jace', { manaCost: '{1}{U}{U}', loyalty: 3 });
const dragon = () => creature('Shivan Dragon', 'Creature — Dragon', '{4}{R}{R}');
const soldier = () => creature('Elite Vanguard', 'Creature — Human Soldier', '{W}');
const changeling = () => creature('Mistform Mask', 'Creature — Shapeshifter', '{2}');
changeling.rules = 'Changeling (This card is every creature type.)';

const named = (types) => ({
  met: types.map(t => own(basic(t))),
  unmet: [own(Object.keys(BASIC).filter(t => !types.includes(t)).map(basic)), theirs(basic(types[0])), nothing]
});
const threeOther = (type) => {
  const wrong = type === 'Island' ? 'Swamp' : 'Island';
  return {
    met: [own(many(3, () => basic(type)))],
    // The one the engine used to get wrong: enough other lands, too few of the type.
    unmet: [own(many(2, () => basic(type)), many(3, () => basic(wrong))), own(many(5, () => basic(wrong)))]
  };
};

const CONDITIONS = {
  'you control two or more other lands': { met: [own(many(2, nonbasic))], unmet: [nothing, own(nonbasic())] },
  'you control two or fewer other lands': { met: [nothing, own(nonbasic()), own(many(2, nonbasic))], unmet: [own(many(3, nonbasic)), own(many(6, nonbasic))] },
  'you control two or more basic lands': { met: [own(basic('Swamp'), basic('Island'))], unmet: [own(basic('Swamp'), many(3, nonbasic))] },
  'a player has 13 or less life': { met: [life(13, 'you'), life(1, 'them')], unmet: [nothing, life(14, 'you')] },
  'you control a planeswalker': { met: [own(walker())], unmet: [own(greenLegend(), nonbasic()), theirs(walker())] },
  'your opponents control eight or more lands': { met: [spread(many(8, nonbasic))], unmet: [spread(many(7, nonbasic)), own(many(8, nonbasic))] },
  'you control a legendary creature': { met: [own(blackLegend())], unmet: [own(elf(), walker()), theirs(blackLegend())] },
  'you control a legendary green creature': { met: [own(greenLegend())], unmet: [own(elf(), blackLegend())] },
  'you control a basic land': { met: [own(basic('Forest'))], unmet: [own(card('Overgrown Tomb', 'Land — Swamp Forest'))] },
  'you control a Mount or Vehicle': {
    met: [own(creature('Bulwark Ox', 'Creature — Ox Mount', '{1}{W}')), own(card("Smuggler's Copter", 'Artifact — Vehicle'))],
    unmet: [own(elf(), card('Sol Ring', 'Artifact'))]
  },
  'you control an Equipment': { met: [own(card('Bonesplitter', 'Artifact — Equipment'))], unmet: [own(card('Sol Ring', 'Artifact'))] },
  "it's your first, second, or third turn of the game": {
    met: [turn(1), turn(2), turn(3)],
    unmet: [turn(4), (s, seat) => { s.turnNumber = 2; s.activePlayer = opponentsOf(s, seat)[0]; }]
  },
  'you revealed a Dragon card this way or you control a Dragon': { met: [own(dragon()), hand(dragon())], unmet: [hand(elf()), theirs(dragon())] },
  'you revealed a Soldier card this way or you control a Soldier': { met: [own(soldier()), hand(soldier())], unmet: [hand(elf()), own(elf())] },
  ...Object.fromEntries(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map(t => [`you control ${/^I/.test(t) ? 'an' : 'a'} ${t}`, named([t])])),
  ...Object.fromEntries([['Swamp', 'Mountain'], ['Plains', 'Island'], ['Island', 'Swamp'], ['Mountain', 'Forest'], ['Forest', 'Plains'],
    ['Island', 'Mountain'], ['Mountain', 'Plains'], ['Plains', 'Swamp'], ['Forest', 'Island'], ['Swamp', 'Forest']]
    .map(([a, b]) => [`you control ${/^I/.test(a) ? 'an' : 'a'} ${a} or ${/^I/.test(b) ? 'an' : 'a'} ${b}`, named([a, b])])),
  ...Object.fromEntries([['Islands', 'Island'], ['Swamps', 'Swamp'], ['Mountains', 'Mountain'], ['Forests', 'Forest'], ['Plains', 'Plains']]
    .map(([word, type]) => [`you control three or more other ${word}`, threeOther(type)]))
};

const landWith = (condition) => card('Probe Land', 'Land', { rulesText: `This land enters tapped unless ${condition}.\n{T}: Add {C}.` });

describe('enters tapped unless: every printed condition', () => {
  it.each(Object.keys(CONDITIONS))('%s', (condition) => {
    const { met, unmet } = CONDITIONS[condition];
    for (const seats of [2, 4]) for (const seat of ['player', seats === 2 ? 'ai' : 'ai2']) {
      for (const [setups, tapped] of [[met, false], [unmet, true]]) setups.forEach((setup, i) => {
        const state = table(seats);
        setup(state, seat);
        const land = landWith(condition);
        const label = `${seats} seats, ${seat}, ${tapped ? 'unmet' : 'met'} board ${i}`;
        expect(evaluateLandEntry(state, land, seat).tapped, label).toBe(tapped);
        // The whole entry once per side of the condition: it is much slower.
        if (i > 0) return;
        const after = enterBattlefield(state, land, seat, {});
        expect(after[`${seat}Battlefield`].find(c => c.instanceId === land.instanceId)?.tapped, label).toBe(tapped);
      });
    }
  });

  it('two or more opponents: a pod, not a duel', () => {
    const land = landWith('you have two or more opponents');
    for (const seat of ['player', 'ai']) {
      expect(evaluateLandEntry(table(2), land, seat).tapped).toBe(true);
      expect(evaluateLandEntry(table(4), land, seat).tapped).toBe(false);
    }
  });

  it('reads the older wording of the same sentence', () => {
    const land = card('Blackcleave Cliffs', 'Land', { rulesText: 'Blackcleave Cliffs enters the battlefield tapped unless you control two or fewer other lands.' });
    expect(evaluateLandEntry(table(2), land, 'player').tapped).toBe(false);
  });
});

describe('enters tapped if: the condition the other way round', () => {
  const LAIRS = ['Lair of the Hydra', 'Den of the Bugbear', 'Hall of Storm Giants', 'Cave of the Frost Dragon', 'Hive of the Eye Tyrant'];
  const WORDINGS = [() => 'this land enters tapped', name => `${name} enters the battlefield tapped`];

  it.each(LAIRS)('%s enters untapped with no or one other land, tapped with two or more', (name) => {
    for (const wording of WORDINGS) {
      const lair = card(name, 'Land', { rulesText: `If you control two or more other lands, ${wording(name)}.\n{T}: Add {C}.` });
      expect([isCheckLand(lair), entersTappedAlways(lair), hasUnreadEntryCondition(lair)]).toEqual([true, false, false]);
      for (const seats of [2, 4]) for (const seat of ['player', seats === 2 ? 'ai' : 'ai3']) for (const others of [0, 1, 2, 3]) {
        const state = table(seats);
        // Another seat's lands are never "you control".
        own(many(others, nonbasic))(state, seat);
        theirs(many(5, nonbasic))(state, seat);
        const after = enterBattlefield(state, lair, seat, {});
        expect(after[`${seat}Battlefield`].find(c => c.instanceId === lair.instanceId).tapped, `${seats} seats, ${seat}, ${others} others`).toBe(others >= 2);
      }
    }
  });

  it('a condition it cannot read enters tapped and says so; "if you don\'t" stays with its choice', () => {
    const odd = card('Odd Land', 'Land', { rulesText: 'If the moon is full, this land enters tapped.\n{T}: Add {C}.' });
    expect([isCheckLand(odd), entersTappedAlways(odd), hasUnreadEntryCondition(odd)]).toEqual([false, false, true]);
    expect(evaluateLandEntry(table(2), odd, 'player')).toMatchObject({ tapped: true, log: expect.stringMatching(/cannot check/) });
    const shock = card('Overgrown Tomb', 'Land — Swamp Forest', { rulesText: "As this land enters, you may pay 2 life. If you don't, it enters tapped." });
    const reveal = card('Foreboding Ruins', 'Land', { rulesText: "As this land enters, you may reveal a Swamp or Mountain card from your hand. If you don't, this land enters tapped." });
    expect([hasUnreadEntryCondition(shock), hasUnreadEntryCondition(reveal), isRevealLand(reveal)]).toEqual([false, false, true]);
  });
});

describe('what counts', () => {
  const enters = (condition, setup, seat = 'player', seats = 2) => {
    const state = table(seats);
    setup(state, seat);
    return evaluateLandEntry(state, landWith(condition), seat);
  };

  it('a type an effect gives counts, and a type an effect takes does not', () => {
    const tomb = card('Overgrown Tomb', 'Land — Swamp Forest');
    const moon = card('Blood Moon', 'Enchantment', { rulesText: 'Nonbasic lands are Mountains.' });
    expect(enters('you control a Forest', own(tomb)).tapped).toBe(false);
    expect(enters('you control a Forest', own(tomb, moon)).tapped).toBe(true);
    expect(enters('you control a Mountain', own(tomb, moon)).tapped).toBe(false);
  });

  it('a land named after a basic land type is not one', () => {
    expect(enters('you control a Forest', own(card('Forest of Echoes', 'Land'))).tapped).toBe(true);
  });

  it('a phased-out permanent does not count', () => {
    expect(enters('you control a planeswalker', own({ ...walker(), phasedOut: true })).tapped).toBe(true);
  });

  it('a player who has left the game is not a player or an opponent', () => {
    const gone = (s) => { s.seats.ai3 = { ...s.seats.ai3, eliminated: true }; s.ai3Life = 0; s.ai3Battlefield = many(8, nonbasic); };
    expect(enters('a player has 13 or less life', gone, 'player', 4).tapped).toBe(true);
    expect(enters('your opponents control eight or more lands', gone, 'player', 4).tapped).toBe(true);
  });

  it('a changeling is a Dragon, in play and in hand', () => {
    const shape = () => ({ ...changeling(), rulesText: changeling.rules });
    const condition = 'you revealed a Dragon card this way or you control a Dragon';
    expect(enters(condition, own(shape())).tapped).toBe(false);
    expect(enters(condition, hand(shape())).tapped).toBe(false);
  });

  it('lands entering together do not count each other', () => {
    const duo = [landWith('you control two or fewer other lands'), landWith('you control two or fewer other lands')];
    const slow = [landWith('you control two or more other lands'), basic('Forest'), basic('Forest')];
    const start = { ...table(2), playerBattlefield: many(2, nonbasic) };
    const after = enterBattlefieldBatch(start, duo, 'player', {});
    expect(duo.map(l => after.playerBattlefield.find(c => c.instanceId === l.instanceId).tapped)).toEqual([false, false]);
    const empty = enterBattlefieldBatch(table(2), slow, 'player', {});
    expect(empty.playerBattlefield.find(c => c.instanceId === slow[0].instanceId).tapped).toBe(true);
  });
});

describe("a seat's own turns, not the round", () => {
  const toNextTurn = (state) => {
    let s = state;
    for (let i = 0; i < 40; i += 1) {
      const next = progressPhase(s);
      const passed = next.activePlayer !== s.activePlayer || next.turnNumber !== s.turnNumber || !!next.currentExtraTurn !== !!s.currentExtraTurn;
      s = next;
      if (passed) return s;
    }
    throw new Error('the turn never passed');
  };
  const start = () => ({ ...table(2), turnNumber: 2, currentPhase: 'end', playerLibrary: many(9, () => basic('Forest')), aiLibrary: many(9, () => basic('Forest')) });

  it('an extra turn is one more turn for the seat that takes it', () => {
    const extra = toNextTurn({ ...start(), extraTurns: [{ id: 'xt', seat: 'player' }] });
    expect(extra.activePlayer).toBe('player');
    expect(seatTurnNumber(extra, 'player')).toBe(3);
    const later = toNextTurn({ ...toNextTurn({ ...extra, currentPhase: 'end' }), currentPhase: 'end' });
    expect([later.activePlayer, later.turnNumber, seatTurnNumber(later, 'player'), seatTurnNumber(later, 'ai')]).toEqual(['player', 3, 4, 3]);
    expect(evaluateLandEntry(later, landWith("it's your first, second, or third turn of the game"), 'player').tapped).toBe(true);
  });

  it('an extra turn before the seat\'s own turn of the round is not counted twice', () => {
    const town = () => landWith("it's your first, second, or third turn of the game");
    const third = toNextTurn({ ...start(), turnNumber: 3, extraTurns: [{ id: 'xt', seat: 'ai' }] });
    expect([third.activePlayer, third.turnNumber, seatTurnNumber(third, 'ai')]).toEqual(['ai', 3, 3]);
    expect(evaluateLandEntry(third, town(), 'ai').tapped).toBe(false);
    const fourth = toNextTurn({ ...third, currentPhase: 'end' });
    expect([fourth.activePlayer, fourth.turnNumber, seatTurnNumber(fourth, 'ai')]).toEqual(['ai', 3, 4]);
    expect(evaluateLandEntry(fourth, town(), 'ai').tapped).toBe(true);
  });

  it('a skipped turn is one fewer, and nothing is recorded in an ordinary game', () => {
    const skipped = toNextTurn({ ...start(), turnSkips: { ai: 1 } });
    expect([skipped.activePlayer, skipped.turnNumber]).toEqual(['player', 3]);
    expect([seatTurnNumber(skipped, 'player'), seatTurnNumber(skipped, 'ai')]).toEqual([3, 2]);
    expect('turnCountShift' in toNextTurn(start())).toBe(false);
  });
});

describe('reveal lands: "you may reveal a <type> card from your hand"', () => {
  const REVEAL = [
    ['Foreboding Ruins', 'a Swamp or Mountain', basic('Mountain'), basic('Forest')],
    ['Flamekin Village', 'an Elemental', creature('Air Elemental', 'Creature — Elemental', '{3}{U}{U}'), elf()],
    ['Murmuring Bosk', 'a Treefolk', creature('Treefolk Harbinger', 'Creature — Treefolk Druid', '{G}'), basic('Forest')],
    ['Gilt-Leaf Palace', 'an Elf', elf(), dragon()],
    ['Secluded Glen', 'a Faerie', creature('Bitterblossom', 'Kindred Enchantment — Faerie', '{1}{B}'), elf()],
    ["Auntie's Hovel", 'a Goblin', creature('Goblin Guide', 'Creature — Goblin Scout', '{R}'), elf()],
    ['Ancient Amphitheater', 'a Giant', creature('Hill Giant', 'Creature — Giant', '{3}{R}'), elf()],
    ['Wanderwine Hub', 'a Merfolk', creature('Merfolk of the Pearl Trident', 'Creature — Merfolk', '{U}'), elf()],
    ['Rustic Clachan', 'a Kithkin', creature('Goldmeadow Harrier', 'Creature — Kithkin Soldier', '{W}'), elf()]
  ];
  it.each(REVEAL)('%s reveals %s card', (name, what, yes, no) => {
    const land = card(name, 'Land', { rulesText: `As this land enters, you may reveal ${what} card from your hand. If you don't, this land enters tapped.\n{T}: Add {C}.` });
    expect([isRevealLand(land), isCheckLand(land), entersTappedAlways(land)]).toEqual([true, false, false]);
    for (const seat of ['player', 'ai']) {
      expect(evaluateLandEntry({ ...table(2), [`${seat}Hand`]: [no, yes] }, land, seat).tapped).toBe(false);
      expect(evaluateLandEntry({ ...table(2), [`${seat}Hand`]: [no] }, land, seat).tapped).toBe(true);
    }
  });

  it('says that no card was revealed, never what a hand holds', () => {
    const land = landWith('you revealed a Dragon card this way or you control a Dragon');
    expect(evaluateLandEntry({ ...table(2), aiHand: [elf()] }, land, 'ai').log).toBe('Probe Land enters tapped (no card was revealed).');
    // The board is enough, so no card has to be shown.
    expect(evaluateLandEntry({ ...table(2), aiHand: [dragon()], aiBattlefield: [dragon()] }, land, 'ai').log).toBe('Probe Land enters untapped (condition met).');
  });
});

describe('a condition the reader does not know', () => {
  it.each([
    'you pay {2}',
    'you control a commander',
    'you control two or more artifacts and enchantments',
    'you control a creature with power 4 or greater',
    'you cast it from exile',
    'you control a Forest or you drew a card this turn'
  ])('refuses "%s" whole, and is not credited', (condition) => {
    const land = landWith(condition);
    expect(readEntryCondition(condition)).toBe(null);
    expect([isCheckLand(land), isRevealLand(land), entersTappedAlways(land), hasUnreadEntryCondition(land)]).toEqual([false, false, false, true]);
    const entry = evaluateLandEntry({ ...table(2), playerBattlefield: many(3, () => basic('Forest')) }, land, 'player');
    expect(entry).toEqual({ tapped: true, log: "Probe Land enters tapped. The game cannot check this land's condition yet." });
  });
});
