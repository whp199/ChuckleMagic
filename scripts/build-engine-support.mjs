#!/usr/bin/env node
// scripts/build-engine-support.mjs — the engine index Brew Night ships (0.96.0).
//
//   node scripts/build-engine-support.mjs <report.json> --pool-date 2026-11-11
//   node scripts/build-engine-support.mjs <report.json> --pool-date 2026-11-11 --out src/data/engine-support.json
//
// `<report.json>` is a `coverage-report --json` report over EVERY
// Commander-legal card; `--pool-date` is the day that pool was fetched.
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
// A level is the classifier's result, not proof that every interaction works.
//
// The names are written in plain order, one to a line, so the diff between
// two releases' indexes lists the cards that moved and nothing else; report
// order is play rank, which reshuffles daily. The report's path is an
// argument and nothing about where it was read from reaches the index.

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

/**
 * A coverage report as the index: the cards that are not fully engine-run,
 * and the facts a reader needs to trust an absence. Throws, in a plain
 * sentence, on anything it cannot build honestly.
 */
export const buildSupportIndex = (report, { version, poolDate, minPoolSize = MIN_POOL_SIZE } = {}) => {
  const rows = Array.isArray(report) ? report[0]?.perCard : null;
  if (!Array.isArray(rows)) throw new Error('That is not a coverage-report --json file: its first deck has no perCard rows.');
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
    levels.set(key, { name, level: levelOf(row), served: row.served, total: row.total });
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
    partial: Object.fromEntries(named('partial').map(entry => [entry.name, [entry.served, entry.total]])),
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
  console.log(`usage: node scripts/build-engine-support.mjs <report.json> --pool-date YYYY-MM-DD [--out ${DEFAULT_OUT}]`);
  process.exit(2);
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
  const out = takeFlag('--out');
  const [reportPath, ...rest] = args;
  if (!reportPath || rest.length) usage();
  if (!poolDate) usage('--pool-date is required: without it no absent card can be called engine-run.');

  let report;
  try { report = JSON.parse(await readFile(reportPath, 'utf8')); }
  catch (err) { usage(`cannot read the report: ${err.message}`); }

  // The engine the report measured is taken to be this tree's: the report is
  // meant to be made and indexed in one sitting, at the release it ships in.
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const index = buildSupportIndex(report, { version, poolDate });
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
  console.log(`wrote ${out || DEFAULT_OUT} (${Math.round(Buffer.byteLength(text, 'utf8') / 1024)} KB)`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.log(`build-engine-support: ${err.message}`);
    process.exit(1);
  });
}
