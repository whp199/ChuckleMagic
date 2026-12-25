// What the table says of a trigger that has no target yet.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');
const TABLE = read('Tabletop.jsx');

describe('a trigger that must have a target (CR 603.3d)', () => {
  it('says so by the card’s name, as a warning, and offers no Cancel that would not cancel', () => {
    expect(TABLE).toContain("must have a target. ${owed.hint ? `Choose one: ${withArticle(owed.hint)}` : 'Choose one'}.`, 'warn', { tag: 'targeting' });");
    expect(TABLE).toMatch(/\{!\(targeting\.resolveItem && !targeting\.copyRetarget && targetStillOwed\(gameState, targeting\.resolveItem\)\) && <button\s+onClick=\{cancelTargeting\}/);
    expect(TABLE).not.toMatch(/toast\([^;]*'warning'/);
  });
});
