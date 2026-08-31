// 0.3.1 S2 — decklist paste parsing.
//
// Moxfield put its public API behind Cloudflare bot protection, so link import
// returns 403 no matter what the app does. Pasting text is now the PRIMARY
// route, which makes this parser load-bearing rather than a convenience.
//
// Every line below is a real line from a real "export for Moxfield" file.

import { describe, it, expect } from 'vitest';
import { parseDecklist, parseDecklistLine } from '../decklist';

describe('S2 — decklist lines from real exports', () => {
  it.each([
    ['1 Sol Ring', 1, 'Sol Ring'],
    ['1x Sol Ring', 1, 'Sol Ring'],
    ['Sol Ring', 1, 'Sol Ring'],
    ['13 Forest', 13, 'Forest'],
    ['1 Cayth, Famed Mechanist (M3C) 6', 1, 'Cayth, Famed Mechanist'],
    ['1 Arcane Signet (MIC) 157', 1, 'Arcane Signet']
  ])('%s', (line, qty, name) => {
    expect(parseDecklistLine(line)).toEqual({ qty, name });
  });

  it('handles collector numbers that are not numeric', () => {
    // These three silently vanished from imports before S2
    expect(parseDecklistLine('1 Felidar Guardian (PLST) AER-19')).toEqual({ qty: 1, name: 'Felidar Guardian' });
    expect(parseDecklistLine('1 Clifftop Retreat (PDOM) 239p')).toEqual({ qty: 1, name: 'Clifftop Retreat' });
    expect(parseDecklistLine('1 Shadowy Backstreet (PMKM) 268s')).toEqual({ qty: 1, name: 'Shadowy Backstreet' });
  });

  it('strips the foil marker, which comes AFTER the collector number', () => {
    // Stripping the set code first fails here — it can no longer anchor to $
    expect(parseDecklistLine('1 Oltec Matterweaver (PW24) 12 *F*')).toEqual({ qty: 1, name: 'Oltec Matterweaver' });
    expect(parseDecklistLine('1 Sol Ring (LTC) 288 *E*')).toEqual({ qty: 1, name: 'Sol Ring' });
  });

  it('takes the front face of a double-faced card', () => {
    expect(parseDecklistLine('1 Blightstep Pathway / Searstep Pathway'))
      .toEqual({ qty: 1, name: 'Blightstep Pathway' });
    expect(parseDecklistLine('1 Brass\'s Tunnel-Grinder // Tecutlan, the Searing Rift'))
      .toEqual({ qty: 1, name: 'Brass\'s Tunnel-Grinder' });
  });

  it('keeps commas and apostrophes inside card names', () => {
    expect(parseDecklistLine('1 Kroxa and Kunoros (MOM) 312')).toEqual({ qty: 1, name: 'Kroxa and Kunoros' });
    expect(parseDecklistLine('1 Liliana, Death\'s Majesty')).toEqual({ qty: 1, name: 'Liliana, Death\'s Majesty' });
  });

  it('skips blanks, comments and section headers', () => {
    ['', '   ', '# a comment', '// another', 'Deck', 'Sideboard', 'Commander:', 'Lands']
      .forEach(line => expect(parseDecklistLine(line)).toBeNull());
  });
});

describe('S2 — whole lists', () => {
  it('expands quantities and preserves order', () => {
    const list = parseDecklist('1 Sol Ring\n3 Forest\n\n1 Island (LEA) 291 *F*');
    expect(list).toEqual(['Sol Ring', 'Forest', 'Forest', 'Forest', 'Island']);
  });

  it('parses a Moxfield export block end to end', () => {
    const text = [
      'Deck',
      '1 Cayth, Famed Mechanist (M3C) 6',
      '1 Airbender Ascension (TLA) 6',
      '1 Felidar Guardian (PLST) AER-19',
      '1 Oltec Matterweaver (PW24) 12 *F*',
      '2 Blightstep Pathway / Searstep Pathway',
      '',
      '# sideboard below',
      '1 Arcane Signet (MIC) 157'
    ].join('\n');
    expect(parseDecklist(text)).toEqual([
      'Cayth, Famed Mechanist',
      'Airbender Ascension',
      'Felidar Guardian',
      'Oltec Matterweaver',
      'Blightstep Pathway',
      'Blightstep Pathway',
      'Arcane Signet'
    ]);
  });

  it('tolerates CRLF line endings', () => {
    expect(parseDecklist('1 Sol Ring\r\n2 Forest\r\n')).toEqual(['Sol Ring', 'Forest', 'Forest']);
  });
});
