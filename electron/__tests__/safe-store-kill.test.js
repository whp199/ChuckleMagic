// The proof the save format is judged by (0.101.0): a process that saves
// without a pause is killed 200 times, each time at a moment nobody chose, and
// after every kill both files must read back whole — the newest save the
// process had finished, or the one it was in the middle of, and never the
// backup, because the live file is never missing or half written.
//
// The same process writing straight onto the live file, as the app did up to
// 0.100, left it unreadable after about one kill in three.
//
// A kill cannot show what a power cut does to data the system has not put on
// the disk yet; that the text is flushed before the swap is in safe-store.test.js.
import { afterAll, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { makeStores, matchText, DECKS } = require('./fixtures/save-stores.cjs');
const WRITER = fileURLToPath(new URL('./fixtures/save-writer.cjs', import.meta.url));

const LANES = 8;
const KILLS = 25; // a lane

const root = mkdtempSync(join(tmpdir(), 'chuckle-kill-'));
const children = new Set();
afterAll(() => {
  children.forEach(child => child.kill('SIGKILL'));
  rmSync(root, { recursive: true, force: true });
});

/**
 * Starts the writer, kills it `wait` ms after it began to save (or, with
 * `after`, `wait` ms after its first save), and answers the last number it said was saved.
 */
const killOnce = (dir, wait, after = false) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [WRITER, dir], { stdio: ['ignore', 'pipe', 'pipe'] });
  children.add(child);
  let said = '';
  let complaint = '';
  let timer = null;
  child.stdout.on('data', chunk => {
    said += chunk;
    if (!timer && (!after || /\d/.test(said))) timer = setTimeout(() => child.kill('SIGKILL'), wait);
  });
  child.stderr.on('data', chunk => { complaint += chunk; });
  child.on('close', (code) => {
    children.delete(child);
    if (code !== null && complaint) reject(new Error(complaint));
    else resolve(Number(said.trim().split('\n').at(-1)) || 0);
  });
});

describe('a save interrupted by a crash', () => {
  it('is about the size of a long four-player match', () => {
    expect(matchText(1).length).toBeGreaterThan(3 * 1000 * 1000);
  });

  it(`never damages or loses anything in ${LANES * KILLS} kills`, async () => {
    const lane = async (index) => {
      const dir = join(root, `lane-${index}`);
      const least = { match: 0, decks: 0 }; // the oldest save each file may still hold
      for (let i = 0; i < KILLS; i += 1) {
        // Every fifth lives to finish one, so that a slow machine saves too.
        const finished = await killOnce(dir, Math.random() * 120, i % 5 === 0);
        const stores = makeStores(dir);
        for (const name of ['match', 'decks']) {
          const where = `lane ${index}, kill ${i}, ${name}`;
          const answer = await stores[name].read();
          expect(answer.ok, `${where}: ${answer.error}`).toBe(true);
          expect(answer.recovered, `${where} needed the backup`).toBeUndefined();
          const { number = 0, decks } = JSON.parse(answer.contents) || {};
          // Nothing on file is right only when no save was ever finished.
          expect(number, where).toBeGreaterThanOrEqual(Math.max(least[name], finished));
          if (decks) expect(decks, where).toHaveLength(DECKS);
          least[name] = number;
        }
      }
      return least.match;
    };
    const saves = await Promise.all(Array.from({ length: LANES }, (_one, i) => lane(i)));
    // The writers were really saving, not just being started.
    expect(Math.min(...saves)).toBeGreaterThanOrEqual(KILLS / 5);
  }, 180000);
});
