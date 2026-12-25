// The table raises toasts from inside its state updates, which React works out
// while it draws the table: the host of the toasts may not be changed then
// ("Cannot update a component while rendering a different component"). Pinned
// in the text, because the component has no DOM runner; the console was read in
// the running app, before and after.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { toast, dismissToasts } from '../Toast';

const CODE = readFileSync(fileURLToPath(new URL('../Toast.jsx', import.meta.url)), 'utf8')
  .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('a toast raised while the table is drawn', () => {
  it('reaches the host after the drawing, never during it', () => {
    expect([...CODE.matchAll(/listeners\.forEach\(/g)]).toHaveLength(1);
    expect(CODE).toMatch(/const tell = entry => queueMicrotask\(\(\) => listeners\.forEach\(/);
  });
  it('and every message goes that way', () => {
    const later = vi.spyOn(globalThis, 'queueMicrotask').mockImplementation(() => {});
    toast('Shuffled.');
    dismissToasts('stack');
    dismissToasts(null); // nothing named, nothing said
    expect(later).toHaveBeenCalledTimes(2);
    later.mockRestore();
  });
});
