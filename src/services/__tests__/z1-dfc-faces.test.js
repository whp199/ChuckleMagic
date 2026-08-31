// 0.7.12 Z1 — a double-faced card's FRONT face is the only face the engine sees.
//
// Reported live, three symptoms in one game (debug-2026-08-30T14-41-50-897Z):
//
//   "somehow the game tapped Tunnel Grinder (not a mana source unless
//    transformed) to pay for it"
//
// Brass's Tunnel-Grinder // Tecutlan, the Searing Rift was stored as ONE object
// whose rulesText was "[Front] <front>\n\n[Back] <back>". `rulesText` is what
// every rung reads, so the BACK face was live while the FRONT face sat on the
// battlefield:
//
//   1. the back face's "{T}: Add {R}." made a Legendary Artifact a mana source,
//      and the solver tapped it to pay for four spells;
//   2. the back face's "Whenever you cast a permanent spell ..." trigger went on
//      the stack every time its controller cast anything;
//   3. and the literal "[Front] " marker defeated the trigger-word anchor on the
//      front face's FIRST sentence, so the card's own ETB never fired at all —
//      the same failure statics.js records for Thranduil, one rung over.
//
// A fourth, found while proving the first three: Scryfall's `keywords` array is
// card-level and has no per-face form, so Delver of Secrets — a 1/1 Human Wizard
// — reported Flying off its back face and could not be blocked on the ground.
//
// These assert the CONTRACT at the folding site rather than at any one reader,
// because the reader list is open-ended and four of them were missed the first
// time this was swept.

import { describe, it, expect } from 'vitest';
import { extractCardProperties } from '../scryfall';
import { getManaProduction } from '../rules';
import { compileAbilities } from '../../engine/abilities';
import { computeStatics } from '../../engine/statics';

const GRINDER = {
  id: 'g', oracle_id: 'g', name: "Brass's Tunnel-Grinder // Tecutlan, the Searing Rift",
  cmc: 3, colors: ['R'], color_identity: ['R'], keywords: ['Transform', 'Discover'],
  card_faces: [
    {
      name: "Brass's Tunnel-Grinder", mana_cost: '{2}{R}', type_line: 'Legendary Artifact',
      oracle_text: "When Brass's Tunnel-Grinder enters, discard any number of cards, then draw that many cards plus one.\nAt the beginning of your end step, if you descended this turn, put a bore counter on Brass's Tunnel-Grinder. Then if there are three or more bore counters on it, remove those counters and transform it.",
      image_uris: { normal: 'front.png' }
    },
    {
      name: 'Tecutlan, the Searing Rift', mana_cost: '', type_line: 'Legendary Land — Cave',
      oracle_text: "(Transforms from Brass's Tunnel-Grinder.)\n{T}: Add {R}.\nWhenever you cast a permanent spell using mana produced by Tecutlan, discover X, where X is that spell's mana value.",
      image_uris: { normal: 'back.png' }
    }
  ]
};

const DELVER = {
  id: 'd', oracle_id: 'd', name: 'Delver of Secrets // Insectile Aberration',
  cmc: 1, colors: ['U'], color_identity: ['U'], keywords: ['Flying', 'Transform'],
  card_faces: [
    {
      name: 'Delver of Secrets', mana_cost: '{U}', type_line: 'Creature — Human Wizard',
      power: '1', toughness: '1',
      oracle_text: 'At the beginning of your upkeep, look at the top card of your library. You may reveal that card. If an instant or sorcery card is revealed this way, transform Delver of Secrets.'
    },
    {
      name: 'Insectile Aberration', mana_cost: '', type_line: 'Creature — Human Insect',
      power: '3', toughness: '2', oracle_text: 'Flying'
    }
  ]
};

const onBattlefield = (card) => ({
  playerBattlefield: [card], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: []
});

describe('Z1 — the folded card', () => {
  const grinder = extractCardProperties(GRINDER);

  it('keeps ONLY the front face in rulesText, and no [Front]/[Back] marker', () => {
    expect(grinder.rulesText).not.toMatch(/\[Front\]|\[Back\]/);
    expect(grinder.rulesText).toContain("When Brass's Tunnel-Grinder enters");
    expect(grinder.rulesText).not.toContain('{T}: Add {R}');
    expect(grinder.rulesText).not.toContain('discover X');
  });

  it('keeps the back face reachable, so nothing is lost', () => {
    expect(grinder.backRulesText).toContain('{T}: Add {R}.');
    expect(grinder.backImageUrl).toBe('back.png');
  });

  it('takes name, type line, mana cost and art from the front face', () => {
    // The COMBINED name is Scryfall's and is load-bearing for the importer.
    expect(grinder.name).toBe("Brass's Tunnel-Grinder // Tecutlan, the Searing Rift");
    expect(grinder.typeLine).toBe('Legendary Artifact');
    expect(grinder.manaCost).toBe('{2}{R}');
    expect(grinder.imageUrl).toBe('front.png');
  });
});

describe('Z1 — symptom 1: it is not a mana source', () => {
  it('produces no mana at all', () => {
    const grinder = extractCardProperties(GRINDER);
    // getManaProduction returns null when nothing on the card makes mana.
    expect(getManaProduction(grinder)?.options || []).toEqual([]);
  });
});

describe('Z1 — symptoms 2 and 3: the compiled abilities are the front face\'s', () => {
  const abilities = compileAbilities({ ...extractCardProperties(GRINDER), instanceId: 'g1' });

  it('compiles the front face ETB as a TRIGGER, not as unreadable spell text', () => {
    const etb = abilities.find(a => /enters/i.test(a.trigger || ''));
    expect(etb).toBeDefined();
    expect(etb.kind).toBe('triggered');
  });

  it('compiles no back-face mana ability', () => {
    expect(abilities.some(a => a.kind === 'mana')).toBe(false);
  });

  it('compiles no back-face cast trigger', () => {
    expect(abilities.some(a => /cast a permanent spell/i.test(a.trigger || ''))).toBe(false);
  });

  it('still compiles the front face end-step trigger', () => {
    expect(abilities.some(a => /beginning of your end step/i.test(a.trigger || ''))).toBe(true);
  });
});

describe('Z1 — symptom 4: the keyword union', () => {
  it('does not give a 1/1 Human Wizard its back face\'s flying', () => {
    const delver = extractCardProperties(DELVER);
    expect(delver.keywords).not.toContain('Flying');
  });

  it('keeps a keyword printed on the FRONT face', () => {
    const flier = extractCardProperties({
      ...DELVER,
      keywords: ['Flying', 'Transform'],
      card_faces: [
        { ...DELVER.card_faces[0], oracle_text: 'Flying\nAt the beginning of your upkeep, transform this.' },
        DELVER.card_faces[1]
      ]
    });
    expect(flier.keywords).toContain('Flying');
  });

  it('keeps a keyword neither face prints in its text, rather than guessing', () => {
    // 0.6.3 H4 made this array authoritative; it is narrowed only on evidence.
    expect(extractCardProperties(DELVER).keywords).toContain('Transform');
  });

  it('leaves a single-faced card\'s keywords exactly as Scryfall gave them', () => {
    const bear = extractCardProperties({
      id: 'b', name: 'Bear', type_line: 'Creature — Bear', oracle_text: 'Flying',
      keywords: ['Flying'], power: '2', toughness: '2'
    });
    expect(bear.keywords).toEqual(['Flying']);
    expect(bear.backRulesText).toBe('');
  });
});

describe('Z1 — the LEGACY folded shape is still gated (saved matches carry it)', () => {
  // matchPersistence.js persists whole card objects, so a save written before
  // 0.7.12 still holds "[Front] …\n\n[Back] …". staticClauses always gated it;
  // attachClauses did not, and handed the host BOTH faces' grants.
  it('an Equipment does not grant its back face\'s bonus', () => {
    const host = {
      instanceId: 'bear', name: 'Bear', typeLine: 'Creature — Bear',
      power: '2', toughness: '2', rulesText: ''
    };
    const equip = {
      instanceId: 'eq', name: 'Two-Faced Blade', typeLine: 'Artifact — Equipment',
      attachedTo: 'bear',
      rulesText: '[Front] Equipped creature gets +1/+1.\n\n[Back] Equipped creature gets +5/+5.'
    };
    const statics = computeStatics({ ...onBattlefield(host), playerBattlefield: [host, equip] });
    expect(statics.get('bear')?.powerDelta ?? 0).toBe(1);
  });
});
