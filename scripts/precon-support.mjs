#!/usr/bin/env node
// Offline ability audit for the five included official Commander decks.
// Classification is a gap finder. Passing it is necessary, not proof of full rules fidelity.
import { readFile, writeFile } from 'node:fs/promises';
import { loadEngine, loadPresetDecks } from './lib/deck-source.mjs';
import { classifyPerAbility } from './coverage-report.mjs';

const corpus = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8'));
const engine = await loadEngine();
try {
  const presets = await loadPresetDecks(engine);
  const cards = corpus.cards.map((c, i) => ({ ...c, instanceId: `precon_${i}` }));
  const results = cards.map(card => ({ name: card.name, decks: card.decks, oracle: card.rulesText, ...classifyPerAbility(card, engine) }));
  const decks = corpus.decks.map(name => {
    const preset = presets.find(p => p.name === `preset: ${name}`);
    if (!preset) throw new Error(`Included deck disappeared: ${name}`);
    const expected = new Set(preset.cards.map(c => c.name));
    const loaded = cards.filter(c => c.decks.includes(name));
    const names = new Set(loaded.map(c => c.name));
    const missing = [...expected].filter(n => !names.has(n));
    const extra = [...names].filter(n => !expected.has(n));
    if (missing.length || extra.length) throw new Error(`Refresh ${name} fixture: missing ${missing.join(', ')}; extra ${extra.join(', ')}`);
    const rows = results.filter(c => c.decks.includes(name));
    return { name, cards: rows.length, abilities: rows.reduce((n, c) => n + c.total, 0), served: rows.reduce((n, c) => n + c.served, 0) };
  });
  const report = { note: 'Ability classification only; see behavioral tests for verified interactions.', decks, cards: results };
  for (const d of decks) console.log(`${d.name}: ${d.served}/${d.abilities} ability rows; ${d.abilities - d.served} gaps`);
  const gaps = results.filter(c => c.served < c.total);
  console.log(`${cards.length} unique cards; ${gaps.length} cards with classified gaps.`);
  const outIndex = process.argv.indexOf('--json');
  if (outIndex >= 0) {
    if (!process.argv[outIndex + 1]) throw new Error('--json requires an output path');
    await writeFile(process.argv[outIndex + 1], JSON.stringify(report, null, 2) + '\n');
  }
  if (process.argv.includes('--gaps')) for (const c of gaps) {
    console.log(`\n${c.name} (${c.served}/${c.total})\n${c.rows.filter(r => !r.served).map(r => `  ${r.text}`).join('\n')}`);
  }
  if (process.argv.includes('--check') && gaps.length) process.exitCode = 1;
} finally {
  await engine.close();
}
