// 0.3.1 S2 — decklist paste parsing.
//
// Moxfield put its public API behind Cloudflare bot protection, so link import
// returns 403 no matter what the app does. Pasting text is now the PRIMARY
// route, which makes this parser load-bearing rather than a convenience.
//
// Every line below is a real line from a real "export for Moxfield" file.

import { describe, it, expect } from 'vitest';
import { COMMANDER_MARK, declaredCommanders, parseDecklist, parseDecklistLine, tagDeclared } from '../decklist';
import { normalizeDecklist } from '../deckLibrary';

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

// 0.97.0 — a list may say who leads it. Until now the commander was only ever
// guessed (the first card in the list the rules let lead), which seats the
// wrong card for a Rule 0 deck: a commander the rules do not allow is passed
// over for the first legend in the ninety-nine.
describe('a list that names its own commander', () => {
  it('reads the *CMDR* tag off the end of a line, wherever the export put it', () => {
    expect(COMMANDER_MARK).toBe('*CMDR*');
    expect(parseDecklistLine('1 Tasha, Unholy Archmage *CMDR*')).toEqual({ qty: 1, name: 'Tasha, Unholy Archmage', commander: true });
    expect(parseDecklistLine('1x Atraxa, Praetors\' Voice *cmdr*')).toEqual({ qty: 1, name: 'Atraxa, Praetors\' Voice', commander: true });
    expect(parseDecklistLine('1 Tasha, Unholy Archmage (HBG) 51 *F* *CMDR*')).toEqual({ qty: 1, name: 'Tasha, Unholy Archmage', commander: true });
    expect(parseDecklistLine('1 Tasha, Unholy Archmage (HBG) 51 *CMDR* *F*')).toEqual({ qty: 1, name: 'Tasha, Unholy Archmage', commander: true });
    expect(parseDecklistLine('Tasha, Unholy Archmage *CMDR*')).toEqual({ qty: 1, name: 'Tasha, Unholy Archmage', commander: true });
  });

  it('reads a bracketed category that opens "Commander", and takes any other category off without a word', () => {
    expect(parseDecklistLine('1x Atraxa, Praetors\' Voice (2x2) 190 [Commander{top}]'))
      .toEqual({ qty: 1, name: 'Atraxa, Praetors\' Voice', commander: true });
    expect(parseDecklistLine('1x Sol Ring (ltc) 284 [Ramp]')).toEqual({ qty: 1, name: 'Sol Ring' });
    expect(parseDecklistLine('1x Sol Ring (ltc) 284 *F* [Ramp,Artifact]')).toEqual({ qty: 1, name: 'Sol Ring' });
    // A category that merely mentions the word is not the commander.
    expect(parseDecklistLine('1x Command Tower [Lands for the commander]')).toEqual({ qty: 1, name: 'Command Tower' });
  });

  it('leaves a line with no mark exactly as it was read before', () => {
    expect(parseDecklistLine('1 Sol Ring')).toEqual({ qty: 1, name: 'Sol Ring' });
    expect(Object.hasOwn(parseDecklistLine('1 Sol Ring (LTC) 288 *E*'), 'commander')).toBe(false);
  });

  it('names the commander from a tag, a category or a "Commander" header', () => {
    expect(declaredCommanders('1 Tasha, Unholy Archmage *CMDR*\n1 Sol Ring\n1 Syr Konrad, the Grim')).toEqual(['Tasha, Unholy Archmage']);
    expect(declaredCommanders('1x Sol Ring [Ramp]\n1x Atraxa, Praetors\' Voice [Commander{top}]')).toEqual(['Atraxa, Praetors\' Voice']);
    expect(declaredCommanders('Commander\n1 Tasha, Unholy Archmage\n\nDeck\n1 Sol Ring\n1 Swamp')).toEqual(['Tasha, Unholy Archmage']);
    expect(declaredCommanders('Deck\n1 Sol Ring\n\nCommander:\n1 Wilson, Refined Grizzly\n1 Agent of the Iron Throne'))
      .toEqual(['Wilson, Refined Grizzly', 'Agent of the Iron Throne']);
    // A blank line straight after the header does not close a section that has said nothing yet.
    expect(declaredCommanders('Commander\n\n1 Tasha, Unholy Archmage\n\n1 Sol Ring')).toEqual(['Tasha, Unholy Archmage']);
    // A tagged line outranks a headed one, and a card named twice is named once.
    expect(declaredCommanders('Commander\n1 Meren of Clan Nel Toth\n\n1 Tasha, Unholy Archmage *CMDR*\n1 Tasha, Unholy Archmage *CMDR*'))
      .toEqual(['Tasha, Unholy Archmage', 'Meren of Clan Nel Toth']);
  });

  it('does not take a whole deck written under the word "Commander" for a hundred commanders', () => {
    expect(declaredCommanders('Commander\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp\n1 Forest')).toEqual([]);
    expect(declaredCommanders('Commander\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp')).toEqual([]);
  });

  it('says nothing for a list that does not say — most do not', () => {
    expect(declaredCommanders('1 Meren of Clan Nel Toth\n1 Sol Ring\n# a note\n// another')).toEqual([]);
    expect(declaredCommanders('Deck\n1 Sol Ring\n\nSideboard\n1 Swamp')).toEqual([]);
    expect(declaredCommanders('')).toEqual([]);
    expect(declaredCommanders(undefined)).toEqual([]);
  });

  it('does not change what a list holds: the tag is not a card and not part of a name', () => {
    expect(parseDecklist('1 Tasha, Unholy Archmage *CMDR*\n2 Swamp')).toEqual(['Tasha, Unholy Archmage', 'Swamp', 'Swamp']);
  });
});

// A category that merely OPENS with the word is not the commander: people
// file Sol Ring under "Commander Staples", and reading that as a crown seats
// an artifact where a legend should be — for every list, Rule 0 or not.
describe('a category names the commander only when it is the word', () => {
  it('reads "Commander", its plural, and the flags a deck tool hangs on it', () => {
    for (const line of ['1x Meren of Clan Nel Toth (c15) 49 [Commander]', '1x Meren of Clan Nel Toth [Commander{top}]',
      '1x Meren of Clan Nel Toth [Commanders]', '1x Meren of Clan Nel Toth [commander{top}{noDeck}]',
      '1x Meren of Clan Nel Toth [Legendary,Commander{top}]', '1x Meren of Clan Nel Toth [Commander{top},Ramp] *F*']) {
      expect(parseDecklistLine(line), line).toEqual({ qty: 1, name: 'Meren of Clan Nel Toth', commander: true });
    }
  });

  it('does not read a category that only starts with it, or mentions it', () => {
    for (const line of ['1x Sol Ring (cmm) 410 [Commander Staples]', '1x Sol Ring [Commander Synergy]', '1x Sol Ring [Commander-Specific]',
      '1x Sol Ring [Commander Staples,Ramp]', '1x Sol Ring [Lands for the commander]', '1x Sol Ring [Not Commander]']) {
      expect(parseDecklistLine(line), line).toEqual({ qty: 1, name: 'Sol Ring' });
    }
    const list = ['1x Sol Ring (cmm) 410 [Commander Staples]', '1x Meren of Clan Nel Toth (c15) 49 [Commander{top}]', '1x Swamp [Land]'].join('\n');
    expect(declaredCommanders(list)).toEqual(['Meren of Clan Nel Toth']);
    expect(declaredCommanders('1x Sol Ring [Commander Staples]\n1x Meren of Clan Nel Toth [Creatures]')).toEqual([]);
  });

  it('reads a "Commanders" header as it reads "Commander"', () => {
    expect(declaredCommanders('Commanders:\n1 Wilson, Refined Grizzly\n1 Agent of the Iron Throne\n\nDeck\n1 Sol Ring'))
      .toEqual(['Wilson, Refined Grizzly', 'Agent of the Iron Throne']);
    expect(parseDecklist('Commanders\n1 Sol Ring')).toEqual(['Sol Ring']);
  });
});

// A header's word lasts only as long as the blank line under it, and the
// Deck Box keeps a list with its blank lines taken out. So the Deck Box tags
// the commander on its own line first — or the deck that seated its named
// commander when pasted would seat a different card when picked off the shelf.
describe('a header-named commander survives the Deck Box', () => {
  const PASTED = 'Commander\n1 Tasha, Unholy Archmage\n\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp';

  it('tags the lines a Commander header covers, and nothing else', () => {
    expect(tagDeclared(PASTED)).toBe('Commander\n1 Tasha, Unholy Archmage *CMDR*\n\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp');
    // Already tagged, or no header to speak for it: the very same text.
    for (const same of ['1 Tasha, Unholy Archmage *CMDR*\n1 Sol Ring', 'Commander\n1 Tasha, Unholy Archmage *CMDR*\n\n1 Sol Ring',
      '1 Meren of Clan Nel Toth\n1 Sol Ring', 'Deck\n1 Sol Ring\n\nSideboard\n1 Swamp', '', 'Commander\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp']) {
      expect(tagDeclared(same), same).toBe(same);
    }
    expect(tagDeclared(undefined)).toBe('');
  });

  it('names the same commander before and after the Deck Box has normalised the list', () => {
    expect(declaredCommanders(PASTED)).toEqual(['Tasha, Unholy Archmage']);
    const kept = normalizeDecklist(PASTED);
    expect(kept).toBe('Commander\n1 Tasha, Unholy Archmage *CMDR*\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp');
    expect(declaredCommanders(kept)).toEqual(['Tasha, Unholy Archmage']);
    // Said twice, it is the same text: a list picked off the shelf and saved again does not collect a copy.
    expect(normalizeDecklist(kept)).toBe(kept);
    expect(parseDecklist(kept)).toEqual(parseDecklist(PASTED));
  });

  it('normalises a list with nothing to tag exactly as it always did', () => {
    expect(normalizeDecklist('  1 Meren of Clan Nel Toth \r\n\r\n1 Sol Ring\n\n\n2 Swamp  ')).toBe('1 Meren of Clan Nel Toth\n1 Sol Ring\n2 Swamp');
    expect(normalizeDecklist('Commander\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp')).toBe('Commander\n1 Sol Ring\n1 Meren of Clan Nel Toth\n1 Swamp');
  });
});
