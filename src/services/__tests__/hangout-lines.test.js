// 0.96.0 — the scripted voices of Brew Night.
//
// With no AI provider every word a guest says comes out of `hangoutLines.js`,
// so the first night most players have is judged on those lines. Whether they
// are funny is not something a test can hold. Three things are:
//
//   * A line FITS — its kind's length, its kind's slots, one character's
//     register. Seven voices, a neutral one and fourteen kinds come to over
//     seven hundred lines, and the only reader who checks all of them every
//     time is this file.
//   * A line does not LIE. It cannot see the table, so everything it says
//     about the table has to arrive through a slot: no number of its own, no
//     rarity, no other guest's name, no price stated flat.
//   * `lineFor` never hands back a hole. A line whose slot nobody could fill
//     is not chosen, and whatever is chosen comes back with every slot said
//     — for every real card in the test pool, the two-faced ones and the ones
//     with no price included.

import { describe, it, expect } from 'vitest';
import {
  LINE_KINDS, LINE_SLOTS, KIND_SLOTS, LINE_WORD_CAPS, HANGOUT_LINES, NEUTRAL_LINES, RULE_ZERO_NOTE, lineFor
} from '../hangoutLines';
import { OPPONENTS, getOpponent, normalizePersona } from '../opponents';
import { ROLES } from '../hangoutTypes';
import { priceOf } from '../cardCatalogue';
import { fixtureCards, fixtureCard } from './hangout-fixture';

const WALKERS = OPPONENTS.map(o => o.id);

/** A persona the player wrote, as the roster holds it. */
const CUSTOM = normalizePersona({ name: 'Storm Crow', description: 'A bird of few words.' });

const VOICES = { ...HANGOUT_LINES, neutral: NEUTRAL_LINES };

/** Every line in the file, with whose it is and what it is for. */
const everyLine = () => Object.entries(VOICES).flatMap(([who, voice]) =>
  LINE_KINDS.flatMap(kind => voice[kind].map(line => ({ who, kind, line }))));

// Deliberately looser than the module's own pattern: a misspelt slot, an
// empty one and a stray brace all have to be SEEN here to be refused.
const slotsOf = (line) => [...line.matchAll(/\{([^{}]*)\}/g)].map(hit => hit[1]);

// A slot is one word; a dash standing on its own between two spaces is none.
const wordsOf = (line) => line.split(/\s+/).filter(token => /[\p{L}\p{N}{]/u.test(token)).length;

const tooLong = (kind, line) => wordsOf(line) > LINE_WORD_CAPS[kind];
const strangeSlots = (kind, line) => slotsOf(line).filter(slot => !KIND_SLOTS[kind].includes(slot));

/** What the caller of each kind always has in hand, on real cards. */
const HANDED = {
  greeting: {},
  brief: { rule: 'only commons' },
  pack: { card: 'Sol Ring' },
  rare: { card: 'Sol Ring' },
  pick: { card: 'Sol Ring' },
  fresh: { card: 'Sol Ring' },
  crown: { card: 'Hapatra, Vizier of Poisons' },
  ask: { role: 'ramp' },
  aside: { card: 'Sol Ring' },
  refused: { card: 'Rhystic Study', rule: '$1 a card' },
  gloat: {},
  rule: { rule: 'only commons' },
  finish: { name: 'Pocket Change Zombies', count: 100 },
  nothing: {}
};

/** Everything at once, with the awkward spellings: a name that ends in "!", a rule that brought its own full stop. */
const EVERYTHING = {
  card: 'Fear, Fire, Foes!', price: 1.2, count: 100, role: 'land',
  name: 'Pocket Change Zombies', player: 'Brewer', rule: 'Only commons.'
};

const fitsWith = (line, slots) => slotsOf(line).every(slot => slot in slots);

/**
 * Every line a guest has for a kind, by the front door: ask, hand back what
 * was said as `avoid`, ask again, until it repeats itself.
 */
const sayAll = (persona, kind, slots, seed = 5) => {
  const said = [];
  for (let i = 0; i < 40; i += 1) {
    const line = lineFor(persona, kind, seed, slots, { avoid: said });
    if (line === '' || said.includes(line)) break;
    said.push(line);
  }
  return said;
};

describe('the table of lines', () => {
  it('has the fourteen kinds, in the order a night meets them', () => {
    expect(LINE_KINDS).toEqual([
      'greeting', 'brief', 'pack', 'rare', 'pick', 'fresh', 'crown',
      'ask', 'aside', 'refused', 'gloat', 'rule', 'finish', 'nothing'
    ]);
    expect(LINE_SLOTS).toEqual(['card', 'price', 'count', 'role', 'name', 'player', 'rule']);
    expect(Object.keys(KIND_SLOTS)).toEqual(LINE_KINDS);
    expect(Object.keys(LINE_WORD_CAPS)).toEqual(LINE_KINDS);
  });

  it('gives each of the seven planeswalkers a voice, and nobody else', () => {
    expect(WALKERS).toHaveLength(7);
    expect(Object.keys(HANGOUT_LINES)).toEqual(WALKERS);
    for (const voice of Object.values(VOICES)) expect(Object.keys(voice)).toEqual(LINE_KINDS);
  });

  it('has at least five lines for every planeswalker and kind, and for a custom persona', () => {
    for (const [who, voice] of Object.entries(VOICES)) {
      for (const kind of LINE_KINDS) expect(voice[kind].length, `${who} ${kind}`).toBeGreaterThanOrEqual(5);
    }
  });

  it('keeps five of them sayable on what the kind is always handed — a missing price thins a pool, never empties it', () => {
    for (const [who, voice] of Object.entries(VOICES)) {
      for (const kind of LINE_KINDS) {
        const sayable = voice[kind].filter(line => fitsWith(line, HANDED[kind]));
        expect(sayable.length, `${who} ${kind}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('still has something to say when the caller has less than that: no role asked for, no rule named, a deck with no name', () => {
    for (const [who, voice] of Object.entries(VOICES)) {
      expect(voice.ask.filter(line => fitsWith(line, {})).length, `${who} ask`).toBeGreaterThanOrEqual(2);
      expect(voice.refused.filter(line => fitsWith(line, { card: 1 })).length, `${who} refused`).toBeGreaterThanOrEqual(2);
      expect(voice.finish.filter(line => fitsWith(line, {})).length, `${who} finish`).toBeGreaterThanOrEqual(2);
      expect(voice.brief.filter(line => fitsWith(line, {})).length, `${who} brief`).toBeGreaterThanOrEqual(1);
    }
  });

  it('never has the same line twice, in one voice or across two', () => {
    const lines = everyLine().map(entry => entry.line);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('keeps a line to twenty-five words, and an aside or a gloat to sixteen', () => {
    expect(LINE_WORD_CAPS.aside).toBe(16);
    expect(LINE_WORD_CAPS.gloat).toBe(16);
    for (const kind of LINE_KINDS.filter(k => k !== 'aside' && k !== 'gloat')) expect(LINE_WORD_CAPS[kind], kind).toBe(25);
    expect(everyLine().filter(({ kind, line }) => tooLong(kind, line))).toEqual([]);
  });

  it('uses only known slots, and only the ones its kind is handed', () => {
    for (const slots of Object.values(KIND_SLOTS)) for (const slot of slots) expect(LINE_SLOTS).toContain(slot);
    expect(everyLine().filter(({ kind, line }) => strangeSlots(kind, line).length > 0)).toEqual([]);
    // and no brace that is not part of a slot
    for (const { line } of everyLine()) expect(line.replace(/\{\w+\}/g, ''), line).not.toMatch(/[{}]/);
  });

  it('those two checks bite: an over-long line, a misspelt slot and a slot from the wrong kind are each caught', () => {
    expect(wordsOf('{card} — I would add it.')).toBe(5);
    expect(tooLong('aside', 'I would not add {card} to this deck or to any other deck that I can think of at all.')).toBe(true);
    expect(tooLong('pick', 'I would not add {card} to this deck or to any other deck that I can think of at all.')).toBe(false);
    expect(strangeSlots('pick', 'Take {cardd}, or {}, at {price}.')).toEqual(['cardd', '']);
    expect(strangeSlots('aside', '{card}? At {price}?')).toEqual(['price']);
    expect(strangeSlots('pick', '{card}? At {price}?')).toEqual([]);
  });

  it('is frozen all the way down: a caller cannot teach Jace a new line by accident', () => {
    for (const table of [LINE_KINDS, LINE_SLOTS, KIND_SLOTS, LINE_WORD_CAPS, HANGOUT_LINES, NEUTRAL_LINES]) {
      expect(Object.isFrozen(table)).toBe(true);
    }
    for (const voice of Object.values(VOICES)) {
      expect(Object.isFrozen(voice)).toBe(true);
      for (const kind of LINE_KINDS) expect(Object.isFrozen(voice[kind])).toBe(true);
    }
  });
});

describe('what a line may say', () => {
  it('carries no figure of its own: every number in a line arrives through a slot', () => {
    for (const { line } of everyLine()) expect(line, line).not.toMatch(/\d/);
  });

  it('hedges every price — Scryfall’s prices are a day old and approximate', () => {
    const priced = everyLine().filter(({ line }) => line.includes('{price}'));
    expect(priced.length).toBeGreaterThanOrEqual(Object.keys(VOICES).length);
    for (const { line } of priced) expect(line, line).toMatch(/\b(about|around|near|like) \{price\}/);
  });

  it('always says a count OF CARDS, so a count is never mistaken for anything else', () => {
    const counted = everyLine().filter(({ line }) => line.includes('{count}'));
    expect(counted.length).toBeGreaterThanOrEqual(Object.keys(VOICES).length);
    for (const { line } of counted) expect(line, line).toMatch(/\{count\} cards\b/);
  });

  it('sets every rule in quotation marks, so the brief’s own wording for it always reads', () => {
    for (const { line } of everyLine()) {
      expect(line.replace(/“\{rule\}”/g, ''), line).not.toContain('{rule}');
    }
  });

  it('names no rarity — the last card turned is whatever the pack was holding back', () => {
    for (const { line } of everyLine()) expect(line, line).not.toMatch(/\b(commons?|uncommons?|rares?|mythics?)\b/i);
  });

  it('names no planeswalker: the code never tells a line who else is at the table', () => {
    // "Jace", "Beleren" — but not the "Hero" and "of" in "Teferi, Hero of Dominaria".
    const called = OPPONENTS.flatMap(o => (o.name.includes(',') ? [o.short] : [o.short, ...o.name.split(' ')]));
    expect(called).toContain('Nalaar');
    const names = new RegExp(`\\b(${[...new Set(called)].join('|')})\\b`);
    expect('Ask Liliana.').toMatch(names);
    for (const { line } of everyLine()) expect(line, line).not.toMatch(names);
  });

  it('does not borrow the match banter: no greeting, remark or taunt from the roster, whole or by the sentence', () => {
    const straight = (text) => text.replace(/’/g, '\'').toLowerCase();
    const lines = everyLine().map(entry => straight(entry.line));
    for (const persona of OPPONENTS) {
      const said = [persona.greeting, persona.tagline, ...persona.banter, ...Object.values(persona.taunts)];
      for (const sentence of said.flatMap(text => text.split(/(?<=[.!?])\s+/))) {
        // "Take your time." is three words of ordinary speech, not a borrowed line.
        if (sentence.split(/\s+/).length < 4) continue;
        expect(lines.filter(line => line.includes(straight(sentence))), sentence).toEqual([]);
      }
    }
  });

  it('keeps each voice its own', () => {
    const linesOf = (who) => LINE_KINDS.flatMap(kind => VOICES[who][kind]);
    // Only Liliana says "darling", and she does say it.
    for (const who of Object.keys(VOICES)) {
      const darlings = linesOf(who).filter(line => /darling/i.test(line)).length;
      if (who === 'liliana') expect(darlings).toBeGreaterThanOrEqual(10);
      else expect(darlings, who).toBe(0);
    }
    // Only Chandra shouts or clips her words; the others speak in whole ones.
    const shouts = /\b\p{Lu}{3,}\b/u;
    const clips = /(n’t|’m|’re|’ll|’ve|’d)\b|\b(it|that|let|there|what|who|here)’s\b/i;
    for (const who of Object.keys(VOICES).filter(id => id !== 'chandra')) {
      expect(linesOf(who).filter(line => shouts.test(line) || clips.test(line)), who).toEqual([]);
    }
    expect(linesOf('chandra').filter(line => shouts.test(line)).length).toBeGreaterThanOrEqual(30);
    // Chandra is loud about everything; four of them never raise their voices at all.
    for (const kind of LINE_KINDS) expect(HANGOUT_LINES.chandra[kind].some(line => line.includes('!')), kind).toBe(true);
    for (const who of ['jace', 'nissa', 'teferi', 'elspeth']) {
      expect(linesOf(who).filter(line => line.includes('!')), who).toEqual([]);
    }
  });

  it('is written in one hand: typographic quotes, and the house spelling', () => {
    for (const { line } of everyLine()) {
      expect(line, line).not.toMatch(/['"]/);
      expect(line, line).not.toMatch(/\.\.\./);
      expect(line, line).not.toMatch(/\b(favorite|color|honor|humor|specialty|math|gray|center|realize|practiced)\b/i);
      expect(line, line).toBe(line.trim());
    }
  });
});

describe('lineFor', () => {
  it('is deterministic for a seed', () => {
    for (const who of [...WALKERS, CUSTOM]) {
      for (const kind of LINE_KINDS) {
        for (const seed of [0, 7, 'room-3|beat-12', 4294967295]) {
          const once = lineFor(who, kind, seed, EVERYTHING);
          expect(once).not.toBe('');
          expect(lineFor(who, kind, seed, { ...EVERYTHING })).toBe(once);
        }
      }
    }
  });

  it('lets the seed choose: over enough seeds every line that fits is said, and nothing else', () => {
    for (const who of WALKERS) {
      const sayable = HANGOUT_LINES[who].greeting.filter(line => fitsWith(line, {}));
      const said = new Set();
      for (let seed = 0; seed < 300; seed += 1) said.add(lineFor(who, 'greeting', seed));
      expect([...said].sort(), who).toEqual([...sayable].sort());
    }
  });

  it('does not walk two planeswalkers through their pools in lockstep on the same seed', () => {
    // Jace and Teferi both have six `rare` lines. A pick made from the bare
    // seed would give both the same index every beat.
    expect(HANGOUT_LINES.jace.rare).toHaveLength(HANGOUT_LINES.teferi.rare.length);
    const indexOf = (who, seed) => {
      const line = lineFor(who, 'rare', seed, { card: 'Sol Ring' });
      return HANGOUT_LINES[who].rare.findIndex(template => template.replaceAll('{card}', 'Sol Ring') === line);
    };
    const seeds = Array.from({ length: 40 }, (unused, seed) => seed);
    const jace = seeds.map(seed => indexOf('jace', seed));
    const teferi = seeds.map(seed => indexOf('teferi', seed));
    expect(jace).not.toContain(-1);
    expect(teferi).not.toContain(-1);
    expect(jace).not.toEqual(teferi);
  });

  it('never chooses a line whose slot has no value', () => {
    const sol = fixtureCard('Sol Ring');
    for (const who of [...WALKERS, CUSTOM]) {
      const pool = (who === CUSTOM ? NEUTRAL_LINES : HANGOUT_LINES[who]).pick;
      const cardOnly = pool.filter(line => fitsWith(line, { card: 1 })).map(line => line.replaceAll('{card}', sol.name));
      expect(cardOnly.length).toBeLessThan(pool.length);
      for (let seed = 0; seed < 120; seed += 1) {
        expect(cardOnly).toContain(lineFor(who, 'pick', seed, { card: sol.name }));
        // an empty string, a null and an undefined are all "no value"
        expect(cardOnly).toContain(lineFor(who, 'pick', seed, { card: sol.name, role: '', price: null, rule: undefined }));
      }
    }
  });

  it('returns an empty string when nothing fits', () => {
    for (const who of [...WALKERS, CUSTOM]) {
      for (const kind of ['pack', 'rare', 'pick', 'fresh', 'crown', 'aside', 'rule']) {
        for (let seed = 0; seed < 20; seed += 1) {
          expect(lineFor(who, kind, seed), `${kind}`).toBe('');
          expect(lineFor(who, kind, seed, { card: '   ', rule: ' . ' }), `${kind}`).toBe('');
        }
      }
      expect(lineFor(who, 'banter', 1, EVERYTHING)).toBe('');
      // a kind is looked up in the list, never on an object that has a `toString`
      expect(lineFor(who, 'toString', 1, EVERYTHING)).toBe('');
      expect(lineFor(who, undefined, 1, EVERYTHING)).toBe('');
    }
  });

  it('never hands back an unfilled slot, whatever it was handed', () => {
    const braces = {
      card: '{card} of {rule}', price: '{price}', count: '{count}', role: '{role}',
      name: '{name}', player: '{player}', rule: '{rule}.'
    };
    const personas = [...WALKERS, CUSTOM, 'nobody-by-this-id', null, undefined, {}, 42];
    for (const who of personas) {
      for (const kind of LINE_KINDS) {
        for (const slots of [EVERYTHING, HANDED[kind], {}, braces, null]) {
          for (let seed = 0; seed < 25; seed += 1) {
            const line = lineFor(who, kind, seed, slots);
            expect(line, `${kind}: ${line}`).not.toMatch(/[{}]/);
            expect(line, `${kind}: ${line}`).not.toMatch(/undefined|null|NaN/);
            if (slots === EVERYTHING || slots === HANDED[kind]) expect(line, kind).not.toBe('');
          }
        }
      }
    }
  });

  it('says every real card in the pool whole, by its front face, inside what the room lets a guest say', () => {
    // The room clamps a guest's line at forty-five words and an aside at
    // twenty-five. A line that only fits by losing its ending is not a line.
    const ROOM_WORDS = { said: 45, muttered: 25 };
    const cardKinds = LINE_KINDS.filter(kind => KIND_SLOTS[kind].includes('card'));
    const cards = fixtureCards();
    expect(cards.length).toBeGreaterThan(400);
    for (const card of cards) {
      for (const who of [...WALKERS, CUSTOM]) {
        for (const kind of cardKinds) {
          const slots = { ...EVERYTHING, card: card.name, price: priceOf(card) };
          const line = lineFor(who, kind, card.name, slots);
          expect(line, `${card.name} ${kind}`).not.toBe('');
          expect(line, line).not.toContain(' // ');
          expect(line, line).not.toMatch(/[{}]/);
          const limit = kind === 'aside' || kind === 'gloat' ? ROOM_WORDS.muttered : ROOM_WORDS.said;
          expect(wordsOf(line), line).toBeLessThanOrEqual(limit);
        }
        // and where the card is the point of the line, it is named
        expect(lineFor(who, 'pack', card.name, { card: card.name })).toContain(card.frontName);
      }
    }
  });

  it('calls a two-faced card by its front face', () => {
    const rebirth = fixtureCard('Malakir Rebirth');
    expect(rebirth.name).toBe('Malakir Rebirth // Malakir Mire');
    for (const line of sayAll('liliana', 'pick', { card: rebirth.name })) {
      expect(line).toContain('Malakir Rebirth');
      expect(line).not.toContain('Malakir Mire');
    }
    // a name with a diacritic goes through untouched
    expect(sayAll('nissa', 'fresh', { card: fixtureCard('Nazgûl').name }).every(line => line.includes('Nazgûl'))).toBe(true);
  });

  it('reads a price as dollars and cents, and a card with no price gets no price line', () => {
    const sol = fixtureCard('Sol Ring');
    const price = priceOf(sol);
    expect(price).toBeGreaterThan(0);
    const said = sayAll('jace', 'pick', { card: sol.name, price });
    expect(said.filter(line => line.includes(`$${price.toFixed(2)}`))).toHaveLength(1);

    const crypt = fixtureCard('Blood Crypt');
    expect(priceOf(crypt)).toBeNull();
    for (const who of [...WALKERS, CUSTOM]) {
      for (const line of sayAll(who, 'pick', { card: crypt.name, price: priceOf(crypt) })) expect(line).not.toContain('$');
    }

    const priceLine = (value) => sayAll('nissa', 'pick', { card: sol.name, price: value }).find(line => line.includes('around'));
    expect(priceLine(1.2)).toContain('around $1.20.');
    expect(priceLine('0.5')).toContain('around $0.50.');
    expect(priceLine('$3.10')).toContain('around $3.10.');
    expect(priceLine(0)).toContain('around $0.00.');
    // not a price: the room's own mark for "unknown", a negative, a word, not-a-number
    for (const value of ['$?', -1, 'cheap', NaN, Infinity, true, {}]) expect(priceLine(value), String(value)).toBeUndefined();
  });

  it('says a role the way people say it, with a capital where it opens a sentence, and has no word for "other"', () => {
    const words = { land: 'lands', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes', theme: 'theme cards', win: 'finishers' };
    expect(Object.keys(words).sort()).toEqual(ROLES.filter(role => role !== 'other').sort());
    for (const who of [...WALKERS, CUSTOM]) {
      const pool = (who === CUSTOM ? NEUTRAL_LINES : HANGOUT_LINES[who]).ask;
      const roleless = pool.filter(line => fitsWith(line, {}));
      for (const [role, word] of Object.entries(words)) {
        const said = sayAll(who, 'ask', { role });
        expect(said).toHaveLength(pool.length);
        for (const line of said) {
          if (!roleless.includes(line)) expect(line.toLowerCase(), line).toContain(word);
          expect(line, line).not.toMatch(/(^|[.!?] )[a-z]/);
        }
      }
      expect(sayAll(who, 'ask', { role: 'other' }).sort()).toEqual([...roleless].sort());
    }
    expect(sayAll('elspeth', 'ask', { role: 'wipe' })).toContain('Board wipes, reporting. I picked them for discipline, not for show.');
    // anything that is not a role key is said as it came: a tribe, a theme's label
    expect(sayAll('elspeth', 'ask', { role: 'Zombies' })).toContain('You asked for Zombies. These answered the call. Choose who serves.');
  });

  it('greets a player by name, and never as "Player" or "You"', () => {
    for (const who of [...WALKERS, CUSTOM]) {
      const pool = (who === CUSTOM ? NEUTRAL_LINES : HANGOUT_LINES[who]).greeting;
      const nameless = pool.filter(line => fitsWith(line, {}));
      for (const player of ['Player', 'player', 'You', 'YOU', '', '  ', null, undefined, 7]) {
        expect(sayAll(who, 'greeting', { player }).sort(), String(player)).toEqual([...nameless].sort());
      }
      const named = sayAll(who, 'greeting', { player: 'Brewer' });
      expect(named).toHaveLength(pool.length);
      expect(named.filter(line => line.includes('Brewer'))).toHaveLength(pool.length - nameless.length);
    }
  });

  it('counts cards in whole numbers, and has no line for a deck of one', () => {
    const verdicts = (count) => sayAll('elspeth', 'finish', { name: 'Pocket Change Zombies', count });
    expect(verdicts(100)).toContain('Pocket Change Zombies: 100 cards. Dismissed, all of you, until the first shuffle.');
    expect(verdicts('99').some(line => line.includes('99 cards'))).toBe(true);
    expect(verdicts(98.0).some(line => line.includes('98 cards'))).toBe(true);
    for (const count of [1, 0, -5, NaN, 'many', null]) {
      for (const line of verdicts(count)) expect(line, String(count)).not.toMatch(/\d/);
      expect(verdicts(count).length, String(count)).toBeGreaterThanOrEqual(2);
    }
  });

  it('drops the full stop a rule brought with it, and lets a name that ends its own sentence end it', () => {
    for (const who of [...WALKERS, CUSTOM]) {
      for (const kind of LINE_KINDS) {
        for (const line of sayAll(who, kind, EVERYTHING)) {
          expect(line, line).not.toContain('commons.”');
          expect(line, line).not.toMatch(/[!?]\.(?!\.)/);
          expect(line, line).not.toContain('..');
        }
      }
    }
    expect(sayAll('teferi', 'refused', EVERYTHING)).toContain(
      'The table declines Fear, Fire, Foes! Quite right too. “Only commons” was here before I was.'
    );
  });

  it('answers a custom persona in the neutral voice — an id it does not know is nobody, not Jace', () => {
    expect(CUSTOM.custom).toBe(true);
    for (let seed = 0; seed < 60; seed += 1) {
      expect(NEUTRAL_LINES.greeting).toContain(lineFor(CUSTOM, 'greeting', seed));
      expect(NEUTRAL_LINES.greeting).toContain(lineFor(CUSTOM.id, 'greeting', seed));
      expect(NEUTRAL_LINES.greeting).toContain(lineFor('nobody-by-this-id', 'greeting', seed));
      // a custom card that took a built-in's id is still the player's own character
      expect(NEUTRAL_LINES.greeting).toContain(lineFor({ id: 'liliana', custom: true }, 'greeting', seed));
      // ids are looked up as own keys
      expect(NEUTRAL_LINES.greeting).toContain(lineFor('constructor', 'greeting', seed));
      expect(NEUTRAL_LINES.greeting).toContain(lineFor('__proto__', 'greeting', seed));
    }
    // The roster answers an unknown id with Jace. That is the roster's rule;
    // this module is never the one that asks it.
    expect(getOpponent('nobody-by-this-id').id).toBe('jace');
  });

  it('takes a persona record or its id, and they are the same voice on the same seed', () => {
    for (const who of WALKERS) {
      for (const kind of LINE_KINDS) {
        for (let seed = 0; seed < 12; seed += 1) {
          expect(lineFor(getOpponent(who), kind, seed, EVERYTHING)).toBe(lineFor(who, kind, seed, EVERYTHING));
        }
        expect(HANGOUT_LINES[who].greeting).toContain(lineFor(getOpponent(who), 'greeting', 3));
      }
    }
  });

  it('passes over what the table has already heard, with the same card or another', () => {
    const first = lineFor('liliana', 'pack', 7, { card: 'Sol Ring' });
    const second = lineFor('liliana', 'pack', 7, { card: 'Sol Ring' }, { avoid: [first] });
    expect(second).not.toBe('');
    expect(second).not.toBe(first);
    expect(lineFor('liliana', 'pack', 7, { card: 'Sol Ring' }, { avoid: [first] })).toBe(second);

    // The same line about a different card is the same line to whoever heard it.
    const aboutAnother = lineFor('liliana', 'pack', 7, { card: 'Rhystic Study' });
    expect(aboutAnother).toBe(first.replaceAll('Sol Ring', 'Rhystic Study'));
    expect(lineFor('liliana', 'pack', 7, { card: 'Sol Ring' }, { avoid: [aboutAnother] })).toBe(second);

    // What somebody else said is no reason to change the pick.
    expect(lineFor('liliana', 'pack', 7, { card: 'Sol Ring' }, { avoid: ['Deal me in.', '', null, 12] })).toBe(first);
  });

  it('works through a whole pool before it repeats itself, awkward names and all', () => {
    for (const who of [...WALKERS, CUSTOM]) {
      const voice = who === CUSTOM ? NEUTRAL_LINES : HANGOUT_LINES[who];
      for (const kind of LINE_KINDS) {
        const said = sayAll(who, kind, EVERYTHING);
        expect(said.length, `${kind}`).toBe(voice[kind].length);
        // and with everything said, it would sooner repeat itself than say nothing
        const again = lineFor(who, kind, 5, EVERYTHING, { avoid: said });
        expect(said, `${kind}`).toContain(again);
      }
    }
  });

  it('never throws on what it should not have been handed', () => {
    const junk = [null, undefined, 0, '', [], {}, Symbol('seed'), () => 'seed', 12n];
    for (const persona of junk) {
      for (const seed of junk) {
        for (const slots of junk) {
          for (const options of [null, undefined, 4, 'avoid', [], { avoid: 'Sol Ring' }, { avoid: [Symbol('said')] }]) {
            expect(() => lineFor(persona, 'greeting', seed, slots, options)).not.toThrow();
            expect(NEUTRAL_LINES.greeting).toContain(lineFor(persona, 'greeting', seed, slots, options));
          }
        }
      }
    }
    expect(lineFor('jace', 'pick', 1, { card: Symbol('card') })).toBe('');
    expect(lineFor('jace', 'pick', 1, { card: ['Sol Ring'] })).toBe('');
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────

describe('the Rule 0 note', () => {
  it('is two plain sentences in the house hand, inside any line\'s cap, and no kind of line', () => {
    expect(RULE_ZERO_NOTE).not.toMatch(/['"]/);
    expect(RULE_ZERO_NOTE).not.toMatch(/\.\.\./);
    expect(RULE_ZERO_NOTE).not.toMatch(/\b(favorite|color|honor|humor|specialty|math|gray|center|realize|practiced)\b/i);
    expect(RULE_ZERO_NOTE).toBe(RULE_ZERO_NOTE.trim());
    expect(slotsOf(RULE_ZERO_NOTE)).toEqual([]);
    expect(wordsOf(RULE_ZERO_NOTE)).toBeLessThanOrEqual(25);
    // It says whose switch it is and where, and never offers to throw it.
    expect(RULE_ZERO_NOTE).toMatch(/your call/);
    expect(RULE_ZERO_NOTE).toMatch(/rules menu/);
    expect(RULE_ZERO_NOTE).not.toMatch(/\b(?:I will|I can|let me) (?:turn|switch|set)\b/i);
    expect(LINE_KINDS).not.toContain('ruleZero');
    expect(everyLine().some(({ line }) => line === RULE_ZERO_NOTE)).toBe(false);
  });
});
