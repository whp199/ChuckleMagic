// 0.101: the game log said how many lands an AI's opening hand held, kept or
// thrown back. The log is public and every other seat's prompt repeats it, so
// no line or notice about a mulligan may say anything about what a hand holds.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../../', import.meta.url));
const files = readdirSync(src, { recursive: true }).map(String)
  .filter(f => /\.jsx?$/.test(f) && !/__tests__/.test(f));
const lines = files.flatMap(f => readFileSync(src + f, 'utf8').split('\n').map((text, i) => ({ at: `${f}:${i + 1}`, text })));
const said = lines.filter(({ text }) => /logs?\.push\(|addLog\(|logHistory|LOG_MESSAGE|showToast|addToast|setToast|notify\(/.test(text));

describe('what the table reads about an opening hand', () => {
  const about = said.filter(({ text }) => /mulligan|(?:opening|starting) hand/i.test(text));
  it('finds the lines it is about', () => {
    expect(about.filter(({ text }) => /keeps (?:its|their) starting hand|decides to MULLIGAN/.test(text)).length).toBeGreaterThanOrEqual(5);
  });
  it('no line counts lands or names a card', () => {
    const allowed = /^(?:label|mullCount|numToBottom|labelFor\([^}]*\))$/;
    for (const { at, text } of about) {
      expect(text, at).not.toMatch(/\blands?\b/i);
      const inserts = [...text.matchAll(/\$\{([^}]*)\}/g)].map(m => m[1].trim());
      expect(inserts.filter(name => !allowed.test(name)), at).toEqual([]);
    }
  });
  it('no line anywhere prints a hand\'s land count', () => {
    expect(said.filter(({ text }) => /\blandCount\b|\(Lands:/i.test(text)).map(l => l.at)).toEqual([]);
  });
});
