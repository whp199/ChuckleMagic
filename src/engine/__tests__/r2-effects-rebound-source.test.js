// Emerge Unscathed, Center Soul, Terramorph, Enduring Ideal: the table asks the person before the spell is put away.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../components/Tabletop.jsx', import.meta.url), 'utf8');

describe('a spell with rebound cast from hand (CR 702.88a), when its caster is asked something first', () => {
  it('is exiled to be cast again, whether a card, a choice or the library is asked for', () => {
    expect(src.match(/const rebounds = !deferDisposal && !itemToResolve\??\.exileOnResolve && reboundsOnResolution\(itemToResolve\);/g)).toHaveLength(2);
    expect(src.match(/rebounds \? exileForRebound\(/g)).toHaveLength(2);
    expect(src).toMatch(/if \(librarySearch\.rebound \|\| hasEpic\(librarySearch\.card\) \|\|/);
  });
});
