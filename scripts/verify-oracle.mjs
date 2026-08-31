#!/usr/bin/env node
// Oracle-text drift check (0.3.1 S1).
//
//   node scripts/verify-oracle.mjs          # report drift, exit 1 if any
//   node scripts/verify-oracle.mjs --fix    # rewrite cardDatabase.js in place
//
// WHY THIS EXISTS
//
// cardDatabase.js is the offline fallback AND the source of most test
// fixtures. Scryfall is what the app actually reads when online. When Wizards
// rewords oracle text those two silently diverge, and every regex written
// against the local wording keeps passing its tests while failing in real games.
//
// That is not hypothetical: Wizards reworded "CARDNAME enters the battlefield
// tapped" to "This land enters tapped" in 2024, and ChuckleMagic shipped for
// months with every triome and check land entering UNTAPPED in online play,
// behind a fully green suite.
//
// Run this in CI. A failure here means the fixtures are lying to the tests.

import { createServer } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';

// Scryfall asks API clients to identify themselves with a contactable
// User-Agent. The repository URL satisfies that without carrying a
// personal email address in a tracked file.
const UA = 'ChuckleMagic/0.3.1 (https://gitgud.io/PunishedChuckle/ChuckleMagic)';
const DB_PATH = 'src/services/cardDatabase.js';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const norm = (s) => String(s || '').replace(/\r\n/g, '\n').trim();

const fetchOracle = async (names) => {
  const out = new Map();
  const missing = [];
  for (let i = 0; i < names.length; i += 75) {
    const batch = names.slice(i, i + 75);
    const res = await fetch('https://api.scryfall.com/cards/collection', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifiers: batch.map(name => ({ name })) })
    });
    if (!res.ok) throw new Error(`Scryfall returned HTTP ${res.status}`);
    const json = await res.json();
    (json.data || []).forEach(c => {
      const face = c.card_faces?.[0];
      out.set(c.name, {
        oracle: c.oracle_text ?? face?.oracle_text ?? '',
        typeLine: c.type_line ?? face?.type_line ?? ''
      });
    });
    (json.not_found || []).forEach(x => missing.push(x.name));
    await sleep(120);
  }
  return { out, missing };
};

const main = async () => {
  const fix = process.argv.includes('--fix');

  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const { LOCAL_CARD_DATABASE } = await server.ssrLoadModule(`/${DB_PATH}`);
  await server.close();

  const entries = Object.values(LOCAL_CARD_DATABASE).filter(c => c?.name);
  const { out: live, missing } = await fetchOracle(entries.map(c => c.name));

  const drifted = [];
  entries.forEach(card => {
    const remote = live.get(card.name);
    if (!remote) return;
    if (norm(card.rulesText) !== norm(remote.oracle)) {
      drifted.push({ name: card.name, local: card.rulesText || '', remote: remote.oracle || '' });
    }
  });

  if (missing.length) {
    console.log(`\n⚠ ${missing.length} local card(s) Scryfall could not resolve (name drift?):`);
    missing.forEach(n => console.log(`   ${n}`));
  }

  if (drifted.length === 0) {
    console.log(`\n✓ oracle text matches Scryfall for all ${entries.length} local cards.\n`);
    process.exit(missing.length ? 1 : 0);
  }

  console.log(`\n✗ ${drifted.length} of ${entries.length} local cards have stale oracle text:\n`);
  drifted.forEach(d => {
    console.log(`── ${d.name}`);
    console.log(`   local : ${d.local.replace(/\n/g, ' ⏎ ')}`);
    console.log(`   scryfall: ${d.remote.replace(/\n/g, ' ⏎ ')}\n`);
  });

  if (!fix) {
    console.log('Run with --fix to rewrite cardDatabase.js from Scryfall.\n');
    process.exit(1);
  }

  // Rewrite in place. Each entry's rulesText is a single JS string literal;
  // replace only that, so hand-tuned fields (art, ids) survive untouched.
  let source = await readFile(DB_PATH, 'utf8');
  let rewritten = 0;
  drifted.forEach(d => {
    const literal = JSON.stringify(d.remote);
    // Find the entry block by name, then its rulesText literal within it
    const nameIdx = source.indexOf(`name: ${JSON.stringify(d.name)}`);
    if (nameIdx === -1) {
      console.log(`   ! could not locate entry for ${d.name} — skipped`);
      return;
    }
    const after = source.slice(nameIdx);
    const m = after.match(/rulesText:\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/);
    if (!m) {
      console.log(`   ! no rulesText literal for ${d.name} — skipped`);
      return;
    }
    const start = nameIdx + m.index;
    source = source.slice(0, start) + `rulesText: ${literal}` + source.slice(start + m[0].length);
    rewritten += 1;
  });
  await writeFile(DB_PATH, source);
  console.log(`\n✓ rewrote ${rewritten} entr${rewritten === 1 ? 'y' : 'ies'} in ${DB_PATH}.`);
  console.log('  Re-run the suite: fixture changes can legitimately break tests written\n' +
              '  against the old wording — that is the drift becoming visible.\n');
};

main().catch(err => { console.error(`\n${err.message}\n`); process.exit(1); });
