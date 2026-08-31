// 0.7.15 ZG — a card's OWN death trigger is not an observer of everybody
// else's death.
//
// Reported live (debug-2026-08-31T03-05-02): the AI's Ashen Rider exiled the
// PLAYER's Island when the PLAYER's Elephant token died, having already fired
// its ETB half correctly two turns earlier. That is why the report read as "no
// ETB trigger, but a death trigger without a death" — it was ONE trigger
// watching the wrong subject, not two broken ones. Nothing downstream
// re-checks: resolution.js re-frames the listener as its own subject on
// purpose, so a wrongly-stacked self trigger resolves fully and silently.
//
// `observesDies` is the sole gate, and it re-derives "is this a self trigger?"
// from raw oracle text with ^-anchored regexes. FOUR different wordings walked
// past it, and the first fix here caught only the first of them:
//
//   1. the printed compound  — "When this creature ENTERS OR dies" put a verb
//      between the self noun and the anchor;
//   2. the long form         — "When this Aura IS PUT INTO A GRAVEYARD FROM
//      THE BATTLEFIELD" has no "dies" at all, so the line finder came back
//      empty and `condition` fell back to a verbless fragment;
//   3. an ABILITY WORD       — "Battle Cannon — When this creature enters or
//      dies" (Chaos Defiler), "Martyrdom — When this creature dies" (Sister
//      Repentia) — a prefix in front of the ^ anchor disabled the guard
//      outright, for the PLAIN wording too;
//   4. REMINDER TEXT         — Undying and Modular spell "(When this creature
//      dies …)" and "(… When it dies …)", and neither keyword has a server
//      anywhere in this engine, so reading them here stacked a phantom at the
//      enactor on every death.
//
// Corpus sweep over all 760 cached cards, before and after: ELEVEN cards stop
// observing, ZERO start, and no victim set changes. Rancor and Audacity were
// the worst — naming no gated type, they woke for a dying LAND and bounced
// themselves. Stitcher's Supplier resolves DETERMINISTICALLY: a free mill
// three per death, on either side.
//
// STRUCTURAL NOTE, so the next session does not patch this regex a sixth time:
// `triggerScopeOf` (abilityTriggers.js) already answers "self?" from the
// COMPILED trigger, and answers it correctly for Ashen Rider, Chaos Defiler
// and Sister Repentia today. Making it the single source — skipping a listener
// in the observer loop when every compiled ability for this event is
// scope 'self' — is the change that ends the treadmill. It cannot be the WHOLE
// fix, because the reminder-text cards compile no dies-ability at all and the
// test is vacuously false for them, so the reminder strip is load-bearing
// either way.
//
// EVERY ORACLE STRING IS VERBATIM SCRYFALL, and this file does not hold any of
// them. The first version fabricated Chaos Defiler's text — dropping the
// "Battle Cannon —" prefix that is the entire reason the card was still
// broken — and scored it green while it was live-defective on the board. The
// second version fixed that by reading `.scryfall-cache` at run time, which is
// GITIGNORED: green on every local run, and it took the RELEASE TAG BUILD down
// with ENOENT. That is the same failure, caught the same way, as the six files
// that created `real-cards.js` in 0.7.9 — so the text lives there, which is
// what that file is for, and the cache cross-check below now validates
// `real-cards.js` itself rather than being the only guard.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { emitEvent } from '../events';
import { REAL_CARDS, realCard } from './real-cards';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `zg_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
});
const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'ai', ...over
});
const died = (listener, subject, controller) => {
  const res = emitEvent(baseState({ aiBattlefield: [listener] }),
    { type: 'dies', subject, controller });
  return [...(res.stacked || []), ...(res.fired || [])];
};
const elephant = () => card('Elephant Token', 'Artifact Creature — Elephant', '',
  { owner: 'player', instanceId: 'zg_victim' });

// One per defeated wording. Keys into `real-cards.js`; nothing is retyped here,
// which is the only way a fixture can be verbatim by construction rather than
// by inspection.
const SELF_ONLY = [
  // 1. the printed compound
  'ashen rider',
  "stitcher's supplier",
  // 2. the long form, with no "dies" in it
  'rancor',
  'audacity',
  'ichor wellspring',
  'mycosynth wellspring',
  // 3. an ability word in front of the anchor — compound AND plain.
  //    Sister Repentia SHIPS in presetDecks.js.
  'chaos defiler',
  'sister repentia',
  // 4. reminder text for a keyword with no server — "this creature", "it",
  //    and one buried inside a quoted grant
  'flayer of the hatebound',
  'scrapyard recombiner',
  'haunted one',
];

// The cards whose dies clause is PRINTED text, so they must still fire on their
// OWN death. The reminder-text four have no dies ability to fire, which is the
// whole reason reading them here was wrong.
const PRINTED_SELF = ['ashen rider', "stitcher's supplier", 'chaos defiler', 'sister repentia'];

// Cards that MUST keep watching. Two carry ability words themselves, which is
// what pins the slice-from-the-trigger-word change to "narrow the condition",
// never "drop the card" — and Sanguinary Priest's side gate has to keep finding
// "you control" inside the narrowed condition.
const REAL_OBSERVERS = [
  ['scrap trawler', card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'zg_sr', cmc: 1 }), 'ai'],
  ['assault intercessor', elephant(), 'player'],
  ['poison-tip archer', elephant(), 'player'],
  ['sanguinary priest', card('Ox Token', 'Creature — Ox', '', { owner: 'ai', instanceId: 'zg_ox' }), 'ai'],
];

const listener = (key) => realCard(key, { instanceId: 'zg_listener', owner: 'ai', counters: 0, tapped: false });
const nameOf = (key) => REAL_CARDS[key].name;

describe('ZG — a self-only death trigger ignores somebody else dying', () => {
  SELF_ONLY.forEach(key => {
    it(`${nameOf(key)} does not wake for an unrelated death`, () => {
      expect(died(listener(key), elephant(), 'player')).toEqual([]);
    });
  });
});

describe('ZG — …and still fires on its OWN death', () => {
  // The half that stops a future "fix" from closing the observer hole by
  // muting the card outright.
  PRINTED_SELF.forEach(key => {
    it(`${nameOf(key)} fires when it dies`, () => {
      const self = listener(key);
      const res = emitEvent(baseState(), { type: 'dies', subject: self, controller: 'ai' });
      expect([...res.stacked, ...res.fired]).toContain(nameOf(key));
    });
  });
});

describe('ZG — the observers that must keep watching', () => {
  REAL_OBSERVERS.forEach(([key, subject, controller]) => {
    it(`${nameOf(key)} still observes`, () => {
      expect(died(listener(key), subject, controller)).toContain(nameOf(key));
    });
  });
});

// The guard against the FIRST defect this test shipped: a fabricated oracle
// string scoring a card green. It now checks `real-cards.js` against the live
// cache rather than being the only thing standing between a fixture and the
// truth — so when it skips (the cache is gitignored, so it skips in CI) the
// fixtures above are still verbatim, because they are not copies at all.
//
// LAZY, and that is not a style choice. `describe.skipIf` still EXECUTES the
// describe callback to collect its tests; it only marks the results skipped. A
// `readdirSync` in the callback body therefore runs even when the condition
// says skip, which is exactly how the second version of this file took CI down.
// Force the skip path with `SCRYFALL_CACHE_ABSENT=1 npm test`.
const CACHE = path.resolve(url.fileURLToPath(new URL('.', import.meta.url)), '../../../.scryfall-cache');
const cacheAvailable = () => {
  if (globalThis.process?.env?.SCRYFALL_CACHE_ABSENT === '1') return false;
  try { return fs.statSync(CACHE).isDirectory(); } catch { return false; }
};
const oracle = () => {
  const out = new Map();
  let entries;
  try { entries = fs.readdirSync(CACHE); } catch { return out; }
  for (const f of entries) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8')).card;
      if (d?.name) out.set(d.name, d.oracle_text || '');
    } catch { /* a partial cache entry is not this test's problem */ }
  }
  return out;
};

describe.skipIf(!cacheAvailable())('ZG — real-cards.js matches live Scryfall', () => {
  [...SELF_ONLY, ...REAL_OBSERVERS.map(o => o[0])].forEach(key => {
    it(`${nameOf(key)} is verbatim`, () => {
      const cached = oracle();
      expect(cached.has(nameOf(key))).toBe(true);
      expect(REAL_CARDS[key].oracle_text).toBe(cached.get(nameOf(key)));
    });
  });
});
