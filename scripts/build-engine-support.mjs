#!/usr/bin/env node
// scripts/build-engine-support.mjs — the engine index Brew Night ships (0.96.0).
//
//   node scripts/build-engine-support.mjs <report.json> --cards <pool.json> --pool-date 2026-11-11
//        [--jobs 3] [--known scripts/known-faults.json] [--out src/data/engine-support.json]
//
// `<report.json>` is a `coverage-report --json` report over EVERY
// Commander-legal card; `--cards` is the list of cards that report measured,
// as Scryfall gave them ({ "cards": [...] } or the bare array); `--pool-date`
// is the day that pool was fetched. Nothing is fetched here.
//
// THE PROBLEM THIS SOLVES. Brew Night puts thousands of cards in front of the
// player in an evening and owes each of them an honest badge: does the rules
// engine run this card, or does it need the AI judge — which means it does
// nothing at all in Practice Mode? The one thing that knows is the coverage
// report's classifier, and that is a Node script wrapped round forty engine
// modules which takes about ten minutes over the whole pool. A release gate
// can afford that; a renderer opening a pack cannot. So the question is
// answered ONCE a release, here, and the answer ships as data.
//
// ONLY THE EXCEPTIONS ARE WRITTEN. Most of the pool is fully served, so the
// index names the cards that are NOT — `partial` with served and total rows,
// `none` by name — and a card it does not name is engine-run. That keeps the
// file to a third of the size, and it puts one duty on whoever reads it: an
// absent card is "engine-run" only if it was in the pool at all, which is what
// `poolDate` is for (src/services/engineSupport.js reads it). It is also why a
// NARROW report is refused below: an index built from the top 5,000 would
// call every card beneath them engine-run, and a report that lies in that
// direction is worse than none.
//
// THE LEVEL COMES FROM THE ABILITY ROWS, not from the card's bucket. The two
// measures disagree — in the 0.95.0 pool 316 cards have every row served
// under a non-executable bucket, and 15 the reverse — and the rows are the
// measure that says how MUCH of a card works. The bucket speaks only for a
// card with no rows at all (a vanilla creature, a card that is nothing but
// cast-time properties): 395 of them in that pool.
//
// AN INSTANT OR SORCERY IS ASKED ONCE MORE, whole. The rows judge its text
// line by line, and the resolver can refuse the spell all the same (Slip
// Through Space: three rows served, and nothing happens). Practice Mode warns
// about such a card before it is paid for, by the question asked here
// (src/engine/unreadEffects.js), so the index must not call it engine-run.
// That runs the resolver some four thousand times, which is why the cards are
// shared out among `--jobs` processes: about two minutes with three.
//
// AND SOME CARDS ARE KNOWN TO PLAY WRONGLY though every row is served: the
// classifier says that a line is carried out, not that it is carried out as
// printed. `scripts/known-faults.json` names those cards, found by playing
// them, each with one sentence on what goes wrong (0.102.0). They are listed
// as `partial`, and the sentence travels with them, so the deck list can say
// it before the match. A repaired card is taken off that list by hand.
//
// A level is the classifier's result, not proof that every interaction works.
//
// The names are written in plain order, one to a line, so the diff between
// two releases' indexes lists the cards that moved and nothing else; report
// order is play rank, which reshuffles daily. The report's path is an
// argument and nothing about where it was read from reaches the index.

import { fork } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Both halves of coverage-report.mjs BUCKETS, copied (that file is the
// release-gate instrument and is not imported for a list). BOTH are kept so a
// bucket added there and not here stops the build: guessing "executable" for
// a name this script has never seen is the flattering mistake.
const EXECUTABLE = new Set(['registry', 'mana', 'manaAbility', 'attackTax', 'keywords', 'landEntry', 'statics',
  'abilityExecutes', 'spellExecutes', 'searchExecutes', 'modalExecutes', 'reorderExecutes', 'choiceExecutes',
  'replacementExecutes', 'drawLimit']);
const NOT_EXECUTABLE = new Set(['abilityCostOnly', 'staticPartial', 'spellParsedNoEmit', 'spellRefused', 'silent']);

/**
 * The fewest cards a report may cover and still be called the pool. The
 * Commander pool held 32,642 cards on 2026-11-11 and only ever grows.
 */
export const MIN_POOL_SIZE = 30000;

const DEFAULT_OUT = 'src/data/engine-support.json';
const DEFAULT_KNOWN = 'scripts/known-faults.json';
const DEFAULT_JOBS = 3;
/** The argument that makes a run one of its own helpers. */
const ASK = '--ask-share';

const frontOf = (name) => name.split(' // ')[0];
const inOrder = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isRealDate = (text) => {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const at = new Date(`${text}T00:00:00Z`);
  // 2026-02-31 parses, as the third of March: only a date that reads back
  // the same is one the calendar has.
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === text;
};

/** One report row's level: 'full' | 'partial' | 'none'. The rows decide; the bucket only when there are none. */
export const levelOf = ({ bucket, served, total }) => {
  if (total === 0) return EXECUTABLE.has(bucket) ? 'full' : 'none';
  if (served === total) return 'full';
  return served > 0 ? 'partial' : 'none';
};

const rowsOf = (report) => {
  const rows = Array.isArray(report) ? report[0]?.perCard : null;
  if (!Array.isArray(rows)) throw new Error('That is not a coverage-report --json file: its first deck has no perCard rows.');
  return rows;
};

const isSpell = (typeLine) => /\b(?:instant|sorcery)\b/i.test(typeLine || '');

/**
 * The cards still to be asked about: the instants and sorceries, on any face,
 * whose every row is served. A report and a card list that do not belong
 * together are refused, since a card that was not asked would pass as read.
 */
export const spellsToAsk = (report, cards) => {
  const byName = new Map((cards || []).map(card => [card.name, card]));
  return rowsOf(report).filter(row => levelOf(row) === 'full').map(row => {
    const card = byName.get(row.name);
    if (!card) throw new Error(`The card list has no ${row.name}, which the report measured: --cards must be the list the report was made from.`);
    return card;
  }).filter(card => isSpell(card.type_line));
};

/**
 * What the engine refuses of a card (in the engine's shape): 'all' when a cast
 * does nothing and nothing else on the card works, 'some' when another face or
 * an ability used without casting it does (cycling, a discard trigger), or null.
 */
export const refusalOf = (card, { isUnreadSpell, isUnreadAbility, compileAbilities, castableFaces, faceForCast }) => {
  const indices = [...new Set([...castableFaces(card, 'hand'), ...castableFaces(card, 'graveyard')])];
  const faces = indices.length ? indices.map(index => faceForCast(card, index)) : [card];
  const refused = faces.filter(face => isUnreadSpell(face));
  if (!refused.length) return null;
  const aside = refused.length < faces.length || compileAbilities(card).some(ability =>
    ability.kind === 'activated' ? !isUnreadAbility(card, ability) : ability.kind === 'triggered' && /\bthis card\b/i.test(ability.raw || ''));
  return aside ? 'some' : 'all';
};

/**
 * A coverage report as the index: the cards that are not fully engine-run,
 * and the facts a reader needs to trust an absence. `refused` maps a card's
 * name to its `refusalOf`; `known` a card's name to the sentence that says how
 * it plays wrongly. Throws, in a plain sentence, on anything it cannot build
 * honestly.
 */
export const buildSupportIndex = (report, { version, poolDate, minPoolSize = MIN_POOL_SIZE, refused = new Map(), known = {} } = {}) => {
  const rows = rowsOf(report);
  if (!isRealDate(poolDate)) throw new Error('--pool-date must be the day the pool was fetched, as YYYY-MM-DD.');
  if (typeof version !== 'string' || !version) throw new Error('The index needs the version of the engine the report measured.');

  const levels = new Map();   // lower-cased name → { name, level, served, total }
  for (const row of rows) {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    if (!name) throw new Error('The report has a row with no card name.');
    if (!isCount(row.served) || !isCount(row.total) || row.served > row.total) {
      throw new Error(`The report's row for ${name} has no usable served/total counts.`);
    }
    if (!EXECUTABLE.has(row.bucket) && !NOT_EXECUTABLE.has(row.bucket)) {
      throw new Error(`The report files ${name} under "${row.bucket}", a bucket this script does not know. ` +
        'Bring its two lists in step with coverage-report.mjs BUCKETS.');
    }
    const key = name.toLowerCase();
    // One name, one verdict: the reader looks a card up by name alone.
    if (levels.has(key)) throw new Error(`The report lists ${name} twice.`);
    const refusal = levelOf(row) === 'full' ? refused.get(name) : null;
    // The spell itself is the part that is not served.
    const total = refusal ? Math.max(row.total, 2) : row.total;
    levels.set(key, refusal ? { name, level: refusal === 'all' ? 'none' : 'partial', served: total - 1, total }
      : { name, level: levelOf(row), served: row.served, total: row.total });
  }
  for (const [name, fault] of Object.entries(known)) {
    // A name nobody finds would leave the card passing as engine-run.
    const entry = levels.get(name.toLowerCase());
    if (!entry || entry.name !== name) throw new Error(`The list of known faults names ${name}, which the report does not have under that name.`);
    if (typeof fault !== 'string' || !fault.trim()) throw new Error(`The list of known faults does not say what is wrong with ${name}.`);
    // The part that goes wrong is not served; a card the engine plays nothing of has no fault to add.
    if (entry.level === 'none') continue;
    const total = Math.max(entry.total, 2);
    if (entry.level === 'full') Object.assign(entry, { level: 'partial', served: total - 1, total });
    entry.fault = fault.trim();
  }
  if (levels.size < minPoolSize) {
    throw new Error(`The report covers ${levels.size} cards, not the Commander pool (at least ${minPoolSize}). ` +
      'A card outside it would read as engine-run.');
  }

  const listed = [...levels.values()].filter(entry => entry.level !== 'full');
  // The reader also finds a two-faced card by its front face alone. That is
  // only safe while no fully served card is NAMED what a listed card's front
  // face is called; no such pair exists today, and one that appeared would
  // otherwise hand the served card the other's verdict in silence.
  for (const entry of listed) {
    const front = frontOf(entry.name);
    const namesake = front === entry.name ? null : levels.get(front.toLowerCase());
    if (namesake && namesake.level === 'full') {
      throw new Error(`${entry.name} would answer for ${namesake.name}, which is fully served: ` +
        'the front-face lookup in src/services/engineSupport.js cannot tell them apart.');
    }
  }

  const named = (level) => listed.filter(entry => entry.level === level).sort((a, b) => inOrder(a.name, b.name));
  return {
    app: 'ChuckleMagic',
    version,
    poolDate,
    poolSize: levels.size,
    partial: Object.fromEntries(named('partial').map(entry => [entry.name, [entry.served, entry.total, ...(entry.fault ? [entry.fault] : [])]])),
    none: named('none').map(entry => entry.name)
  };
};

/** The index as the text of its file: compact, one card to a line. */
export const serializeSupportIndex = (index) => {
  const head = ['app', 'version', 'poolDate', 'poolSize']
    .map(key => `${JSON.stringify(key)}:${JSON.stringify(index[key])}`).join(',');
  const partial = Object.entries(index.partial).map(([name, row]) => `${JSON.stringify(name)}:${JSON.stringify(row)}`);
  const none = index.none.map(name => JSON.stringify(name));
  return `{${head},\n"partial":{\n${partial.join(',\n')}\n},\n"none":[\n${none.join(',\n')}\n]}\n`;
};

const usage = (msg) => {
  if (msg) console.log(`build-engine-support: ${msg}`);
  console.log(`usage: node scripts/build-engine-support.mjs <report.json> --cards <pool.json> --pool-date YYYY-MM-DD [--jobs ${DEFAULT_JOBS}] [--known ${DEFAULT_KNOWN}] [--out ${DEFAULT_OUT}]`);
  process.exit(2);
};

/** One process's share: the cards arrive in a message, the refusals go back in one. */
const askShare = async (cards) => {
  const { createServer } = await import('vite');
  const { toEngineCard } = await import('./lib/deck-source.mjs');
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
  const engine = Object.assign({}, ...await Promise.all(['unreadEffects', 'abilities', 'castFaces'].map(name => server.ssrLoadModule(`/src/engine/${name}.js`))));
  const refusals = cards.map((card, index) => [card.name, refusalOf(toEngineCard(card, index), engine)]).filter(([, refusal]) => refusal);
  await server.close();
  return refusals;
};

/** Every card's refusal, by name, asked in `jobs` processes at once. */
const askRefusals = async (cards, jobs) => {
  const shares = Array.from({ length: Math.min(jobs, cards.length) }, (_, part) => cards.filter((_card, index) => index % jobs === part));
  const answers = await Promise.all(shares.map(share => new Promise((done, failed) => {
    const child = fork(fileURLToPath(import.meta.url), [ASK]);
    let answer = null;
    child.on('message', refusals => { answer = refusals; });
    child.on('error', failed);
    child.on('exit', code => (answer ? done(answer) : failed(new Error(`a process asking about the spells stopped (${code}).`))));
    child.send(share);
  })));
  return new Map(answers.flat());
};

const main = async () => {
  const args = process.argv.slice(2);
  const takeFlag = (flag) => {
    const i = args.indexOf(flag);
    if (i === -1) return null;
    const val = args[i + 1];
    args.splice(i, 2);
    return val;
  };
  const poolDate = takeFlag('--pool-date');
  const cardsPath = takeFlag('--cards');
  const jobs = Number(takeFlag('--jobs') ?? DEFAULT_JOBS);
  const knownPath = takeFlag('--known');
  const out = takeFlag('--out');
  const [reportPath, ...rest] = args;
  if (!reportPath || rest.length) usage();
  if (!poolDate) usage('--pool-date is required: without it no absent card can be called engine-run.');
  if (!cardsPath) usage('--cards is required: a spell is only engine-run when the engine takes it whole.');
  if (!Number.isInteger(jobs) || jobs < 1) usage('--jobs must be a number of processes.');

  const readJson = async (path, what) => {
    try { return JSON.parse(await readFile(path, 'utf8')); }
    catch (err) { return usage(`cannot read the ${what}: ${err.message}`); }
  };
  const report = await readJson(reportPath, 'report');
  const pool = await readJson(cardsPath, 'card list');
  const known = await readJson(knownPath ? resolve(knownPath) : new URL(`../${DEFAULT_KNOWN}`, import.meta.url), 'list of known faults');

  // The engine the report measured is taken to be this tree's: the report is
  // meant to be made and indexed in one sitting, at the release it ships in.
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  // Built once without the spells, so a report it cannot use is refused before the wait.
  buildSupportIndex(report, { version, poolDate, known });
  const spells = spellsToAsk(report, Array.isArray(pool) ? pool : pool?.cards);
  process.stderr.write(`asking the engine about ${spells.length} instants and sorceries …\n`);
  const refused = await askRefusals(spells, jobs);
  const index = buildSupportIndex(report, { version, poolDate, refused, known });
  const text = serializeSupportIndex(index);

  const target = out ? resolve(out) : fileURLToPath(new URL(`../${DEFAULT_OUT}`, import.meta.url));
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, text, 'utf8');

  const count = (n) => n.toLocaleString('en-US').padStart(7);
  const partial = Object.keys(index.partial).length;
  console.log(`build-engine-support: ${index.poolSize.toLocaleString('en-US')} cards, pool of ${poolDate}, engine ${version}`);
  console.log(`  engine-run          ${count(index.poolSize - partial - index.none.length)}`);
  console.log(`  partly engine-run   ${count(partial)}`);
  console.log(`  needs the AI judge  ${count(index.none.length)}`);
  console.log(`  (${refused.size} spells moved down: every row served, but the engine refuses the cast)`);
  console.log(`  (${Object.keys(known).length} cards on the list of known faults)`);
  console.log(`wrote ${out || DEFAULT_OUT} (${Math.round(Buffer.byteLength(text, 'utf8') / 1024)} KB)`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failed = (err) => {
    console.log(`build-engine-support: ${err.message}`);
    process.exit(1);
  };
  if (process.argv[2] === ASK && process.send) {
    process.once('message', cards => askShare(cards).then(refusals => process.send(refusals, () => process.exit(0))).catch(failed));
  } else {
    main().catch(failed);
  }
}
