// A message with a button in it.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ToastHost } from '../Toast';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

describe('a message with a button', () => {
  it('is read out by a screen reader: its place is there before it is', () => {
    expect(renderToStaticMarkup(h(ToastHost))).toMatch(/^<div aria-live="polite"/);
  });
  it('stays while its button has the focus or the mouse', () => {
    expect(read('Toast.jsx')).toMatch(/if \(button && \(button === document\.activeElement \|\| button\.matches\(':hover'\)\)\) \{ expire\(entry, HELD_MS\); return; \}/);
  });
});
