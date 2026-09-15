#!/usr/bin/env node
// showcase-audit.mjs — decks/showcase-lmg/audit.json from the four lists.
//   node scripts/showcase-audit.mjs [--out decks/showcase-lmg/audit.json]
//   node scripts/showcase-audit.mjs --dir decks/showcase-lmg/round2 --files a.txt,b.txt,../glimmer-adrix-nev.txt
// `--dir` names the folder the lists (and, by default, audit.json) live in;
// `--files` names the lists inside it, comma-separated (a `../` entry reaches
// a list kept in the parent folder, as the round-2 set keeps the champions').
// Runs coverage-report over the lists, then adds the construction checks:
// count, singleton, colour identity, Scryfall Commander legality, and
// whether the app's own decklist parser reads the same cards.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchCards, parseDecklist } from './lib/deck-source.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const dirFlag = process.argv.indexOf('--dir');
const DIR = dirFlag > -1 ? resolve(process.argv[dirFlag + 1]) : join(ROOT, 'decks', 'showcase-lmg');
const filesFlag = process.argv.indexOf('--files');
const FILES = filesFlag > -1 ? process.argv[filesFlag + 1].split(',').map(f => f.trim()).filter(Boolean)
  : ['capybara-selvala.txt', 'gemma-nekusar.txt', 'glimmer-adrix-nev.txt', 'nemotron-osgir.txt'];
const outFlag = process.argv.indexOf('--out');
const OUT = outFlag > -1 ? resolve(process.argv[outFlag + 1]) : join(DIR, 'audit.json');
const BASIC = /^Basic Land\b/;

const { parseDecklist: appParse } = await import(pathToFileURL(join(ROOT, 'src/services/decklist.js')).href);

// The raw coverage-report JSON lands in the git-ignored tmp/ like every drive's output.
await mkdir(join(ROOT, 'tmp'), { recursive: true });
const coverageOut = join(ROOT, 'tmp', 'showcase-lmg-coverage.json');
execFileSync('node', ['scripts/coverage-report.mjs', ...FILES.map(f => join(DIR, f)), '--json', coverageOut], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
const coverage = Object.values(JSON.parse(await readFile(coverageOut, 'utf8')));

const decks = [];
for (const file of FILES) {
  const text = await readFile(join(DIR, file), 'utf8');
  const entries = parseDecklist(text);
  const names = entries.map(e => e.name);
  const { found: cards, missing } = await fetchCards(names);
  if (missing.length) throw new Error(`${file}: unresolved ${missing.join(", ")}`);
  const cardOf = (name) => cards.get(name.toLowerCase()) || [...cards.values()].find(c => c.name.toLowerCase() === name.toLowerCase() || (c.card_faces || []).some(f => f.name.toLowerCase() === name.toLowerCase()));
  const face = (c) => c.card_faces?.[0] || c;
  const commanderName = names[0];
  const commander = cardOf(commanderName);
  const identity = new Set(commander?.color_identity || []);
  const count = entries.reduce((n, e) => n + e.count, 0);
  const issues = [];
  if (count !== 100) issues.push({ name: file, issue: `count ${count}` });
  let startingLands = 0;
  const nonbasicDuplicates = [];
  for (const e of entries) {
    const c = cardOf(e.name);
    if (!c) { issues.push({ name: e.name, issue: 'unresolved' }); continue; }
    if (/\bLand\b/.test(face(c).type_line || '')) startingLands += e.count;
    if (e.count > 1 && !BASIC.test(c.type_line || '')) nonbasicDuplicates.push(e.name);
    const status = c.legalities?.commander;
    if (status !== 'legal') issues.push({ name: e.name, issue: `commander: ${status}` });
    if ((c.color_identity || []).some(col => !identity.has(col))) issues.push({ name: e.name, issue: `colour identity ${c.color_identity.join('')} outside ${[...identity].join('') || 'colourless'}` });
  }
  const seen = new Set(); for (const e of entries) { if (seen.has(e.name) && !BASIC.test(cardOf(e.name)?.type_line || '')) nonbasicDuplicates.push(e.name); seen.add(e.name); }
  const app = appParse(text);
  const mine = entries.flatMap(e => Array(e.count).fill(e.name));
  const appParserAgrees = app.length === mine.length && [...app].sort().join('\n') === [...mine].sort().join('\n');
  const cov = coverage.find(d => basename(d.deck) === basename(file));
  if (!cov) throw new Error(`coverage-report wrote no entry for ${file}`);
  decks.push({
    file, sha256: createHash('sha256').update(text).digest('hex'), commander: commander?.name || commanderName,
    count, startingLands, uniqueResolved: cov.uniqueResolved, executable: cov.executable,
    abilityServed: cov.abilityServed, abilityTotal: cov.abilityTotal,
    legalityIssues: issues, nonbasicDuplicates, appParserAgrees, cards: cov.perCard,
  });
}
const sum = (k) => decks.reduce((n, d) => n + d[k], 0);
const audit = {
  date: new Date().toISOString().slice(0, 10),
  scope: 'Static engine classification and deck construction checks. Not full printed-behavior or model-pilot certification.',
  legalitySource: 'Scryfall card metadata and Wizards Commander ban list',
  totals: { deckCardEntries: sum('count'), uniqueEntriesSummed: sum('uniqueResolved'), executableEntriesSummed: sum('executable'), abilityServed: sum('abilityServed'), abilityTotal: sum('abilityTotal') },
  decks,
};
await writeFile(OUT, JSON.stringify(audit, null, 1) + '\n');
for (const d of decks) console.log(`${d.file}: ${d.count} cards, ${d.startingLands} lands, ${d.executable}/${d.uniqueResolved} executable, ${d.abilityServed}/${d.abilityTotal} abilities, issues ${d.legalityIssues.length}, dup ${d.nonbasicDuplicates.length}, app parser ${d.appParserAgrees ? 'agrees' : 'DISAGREES'}`);
console.log(`totals ${JSON.stringify(audit.totals)} -> ${OUT}`);
