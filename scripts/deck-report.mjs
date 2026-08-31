#!/usr/bin/env node
// Deck diagnostic: how much of a real deck can the engine actually read?
//
//   node scripts/deck-report.mjs <deck> [deck2] [--md out.md]
//
// Each <deck> is either:
//   - a path to a decklist text file ("1 Card Name" per line), or
//   - a Moxfield deck URL / id (see the note on Cloudflare below).
//
// It fetches oracle text from Scryfall, runs the 0.3.0 ability compiler over
// every card, and reports what compiled, what fell through to the LLM enactor,
// and which unreadable phrasings are most worth turning into templates next.
//
// The point is to aim the next milestone at the cards people actually play
// rather than at the ~56 cards in the local database.

import { writeFile } from 'node:fs/promises';
// Deck loading, Scryfall fetching and the engine card shape are shared with
// coverage-report.mjs (0.3.3 U1). The decklist parser in particular was
// hardened in 0.3.1 S2 after silently dropping 23 of 200 cards — one copy.
import { loadDeck, fetchCards, toEngineCard, loadEngine } from './lib/deck-source.mjs';

// ---------------------------------------------------------------------------
// Mechanics the engine does not model at all (docs/PROJECT_STATE.md §3)
// ---------------------------------------------------------------------------

const MECHANIC_FLAGS = [
  ['owner/controller split (0.3.1 R6)', /\bgain control\b|\buntil end of turn.*gain control|\bexchange control\b/i],
  ['replacement effects ("instead")', /\binstead\b/i],
  ['copy effects', /\bcopy of\b|\bcopies\b|\bbecomes a copy\b/i],
  ['priority / instant-speed interaction (0.4.0)', /\bflash\b|\bcounter target spell\b|\bunless .*pays?\b/i],
  ['CR 613 layers (type/characteristic changing)', /\bbecomes? a\b|\bloses all abilities\b|\bbase power and toughness\b/i],
  ['alternative & additional costs', /\bwithout paying its mana cost\b|\bas an additional cost\b|\bconvoke\b|\bdelve\b|\bimprovise\b/i],
  ['zone-shifting casts', /\bcast .* from (?:your )?(?:graveyard|exile)\b|\bflashback\b|\bescape\b|\badventure\b/i],
  ['modal / choice spells', /\bchoose one\b|\bchoose two\b|\bchoose up to\b/i],
  ['X spells and variable costs', /\{X\}/],
  ['tokens that arrive attacking or tapped', /\btokens?\b[^.]*\b(?:tapped and attacking|attacking)\b/i]
];

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const bar = (n, total, width = 28) => {
  const filled = total === 0 ? 0 : Math.round((n / total) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
};
const pct = (n, total) => total === 0 ? '0.0%' : `${((n / total) * 100).toFixed(1)}%`;

/** Collapse an unparsed sentence into a shape, so near-identical text groups. */
const shapeOf = (text) => String(text)
  .toLowerCase()
  .replace(/\{[^}]+\}/g, '{M}')
  .replace(/\b\d+\b/g, 'N')
  .replace(/\b(a|an|the|target|each|another|other|its|their|your|you|controller|owner)\b/g, '')
  .replace(/[^\w\s{}]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .split(' ').slice(0, 7).join(' ');

// Bare keyword lines ("Deathtouch, lifelink") are keyword abilities handled by
// hasKeyword, not clauses the compiler should be scored against.
const KEYWORDS = new Set([
  'flying', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'trample',
  'haste', 'hexproof', 'indestructible', 'vigilance', 'menace', 'reach', 'shroud',
  'defender', 'flash', 'infect', 'wither', 'skulk', 'intimidate', 'fear',
  'protection', 'ward', 'prowess', 'convoke', 'delve', 'cascade', 'storm',
  'annihilator', 'persist', 'undying', 'exalted', 'battle cry', 'melee',
  'partner', 'myriad', 'horsemanship', 'banding', 'changeling', 'devoid'
]);

const isKeywordLine = (text) => {
  const parts = String(text || '').split(/,|\band\b/).map(s => s.trim().toLowerCase()).filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every(p => KEYWORDS.has(p) || [...KEYWORDS].some(k => p === k || p.startsWith(`${k} `)));
};

const analyse = async (deck, engine) => {
  const { compileAbilities } = engine.abilities;
  const { isPlaneswalker } = engine.planeswalkers;
  const { matchEffect } = engine.effects;
  const { hasRegisteredTrigger, getInterventionByName } = engine.triggers;
  const LE = engine.landEntry;

  // Special-land entry text ("This land enters tapped", karoo bounce, shock
  // land life, check/reveal conditions) is owned by landEntry.js, exactly as
  // anthems are owned by statics.js. Scoring it as unreadable would have
  // aimed the roadmap at 28 clauses that already work.
  const isLandEntryOwned = (card) => LE.isLand(card) && (
    LE.isShockLand(card) || LE.isCheckLand(card) || LE.isRevealLand(card) ||
    LE.isKarooLand(card) || LE.isScryLand(card) || LE.isSurveilLand(card) ||
    LE.isFetchLand(card) || LE.entersTappedAlways(card));

  // A card with a named registry entry already works in game — it must not be
  // counted as enactor-dependent, or the roadmap aims at cards that are fine.
  const registryCovered = (card) => {
    if (matchEffect(card)) return true;
    if (getInterventionByName(card.name)) return true;
    return ['etb', 'landfall', 'upkeep', 'endStep', 'dies', 'cast', 'attack', 'combatDamageToPlayer']
      .some(ev => hasRegisteredTrigger(ev, card));
  };

  const { found, missing } = await fetchCards(deck.cards.map(c => c.name));

  const stats = {
    deckName: deck.name,
    cardCount: deck.cards.reduce((n, c) => n + c.count, 0),
    uniqueResolved: found.size,
    missing,
    kinds: {}, confidence: {},
    unparsedShapes: new Map(),
    silentCards: [],      // nothing compiled AND no registry entry
    registryCards: [],    // covered by a named registry entry
    landEntryCards: [],   // special-land text owned by landEntry.js
    walkersNoLoyalty: [],
    mechanics: new Map()
  };

  let index = 0;
  for (const [, raw] of found) {
    const card = toEngineCard(raw, index++);
    const abilities = compileAbilities(card);
    const text = card.rulesText || '';

    MECHANIC_FLAGS.forEach(([label, re]) => {
      if (re.test(text)) {
        if (!stats.mechanics.has(label)) stats.mechanics.set(label, []);
        stats.mechanics.get(label).push(card.name);
      }
    });

    if (isPlaneswalker(card) && !card.loyalty) stats.walkersNoLoyalty.push(card.name);

    const inRegistry = registryCovered(card);
    if (inRegistry) stats.registryCards.push(card.name);
    const landOwned = isLandEntryOwned(card);
    if (landOwned) stats.landEntryCards.push(card.name);

    // Score only real clauses: statics belong to statics.js, and a bare
    // keyword line is a keyword ability, not something to compile.
    const scorable = abilities.filter(a =>
      a.kind !== 'static' && !isKeywordLine(a.raw) && !landOwned);
    let readable = 0;
    scorable.forEach(a => {
      stats.kinds[a.kind] = (stats.kinds[a.kind] || 0) + 1;
      stats.confidence[a.confidence] = (stats.confidence[a.confidence] || 0) + 1;
      const unreadable = (a.effects || []).filter(e => e.kind === 'unparsed');
      if (unreadable.length === 0) readable += 1;
      unreadable.forEach(e => {
        if (isKeywordLine(e.raw)) return;
        const shape = shapeOf(e.raw);
        if (!shape) return;
        if (!stats.unparsedShapes.has(shape)) stats.unparsedShapes.set(shape, { count: 0, examples: new Set() });
        const row = stats.unparsedShapes.get(shape);
        row.count += 1;
        if (row.examples.size < 3) row.examples.add(`${card.name}: "${e.raw}"`);
      });
    });
    // Statics are counted separately so the summary can name them
    abilities.filter(a => a.kind === 'static').forEach(() => {
      stats.kinds.static = (stats.kinds.static || 0) + 1;
    });
    if (scorable.length > 0 && readable === 0 && !inRegistry) stats.silentCards.push(card.name);
  }
  return stats;
};

const render = (all) => {
  const L = [];
  const say = (s = '') => L.push(s);

  say('═'.repeat(72));
  say('  ChuckleMagic deck diagnostic — what can the engine actually read?');
  say('═'.repeat(72));

  all.forEach(s => {
    const totalAbilities = Object.values(s.kinds).reduce((a, b) => a + b, 0);
    const statics = s.kinds.static || 0;
    const scored = totalAbilities - statics;
    const unparsedAb = s.confidence.unparsed || 0;
    const partial = s.confidence.partial || 0;
    const clean = scored - unparsedAb - partial;

    say();
    say(`── ${s.deckName} ${'─'.repeat(Math.max(0, 66 - s.deckName.length))}`);
    say(`   ${s.cardCount} cards · ${s.uniqueResolved} unique resolved` +
        (s.missing.length ? ` · ${s.missing.length} NOT FOUND on Scryfall` : ''));
    if (s.missing.length) say(`   not found: ${s.missing.slice(0, 8).join(', ')}${s.missing.length > 8 ? '…' : ''}`);
    say();
    say(`   Abilities compiled: ${scored} (plus ${statics} statics owned by statics.js)`);
    say(`     fully readable  ${bar(clean, scored)}  ${clean} (${pct(clean, scored)})`);
    say(`     cost only       ${bar(partial, scored)}  ${partial} (${pct(partial, scored)})  cost charged, effect to the enactor`);
    say(`     unreadable      ${bar(unparsedAb, scored)}  ${unparsedAb} (${pct(unparsedAb, scored)})`);
    say();
    say(`   By kind: ${Object.entries(s.kinds).map(([k, v]) => `${k} ${v}`).join(' · ')}`);

    if (s.registryCards.length) {
      say(`   Registry-covered (already exact, not counted as gaps): ${s.registryCards.length} — ` +
          `${s.registryCards.slice(0, 6).join(', ')}${s.registryCards.length > 6 ? ', …' : ''}`);
    }
    if (s.landEntryCards.length) {
      say(`   Special lands owned by landEntry.js (also not gaps): ${s.landEntryCards.length}`);
    }

    if (s.silentCards.length) {
      say();
      say(`   ⚠ ${s.silentCards.length} card(s) with no registry entry and nothing compiled —`);
      say(`     these are fully enactor-dependent, and do nothing at all in Practice Mode:`);
      s.silentCards.forEach(n => say(`       ${n}`));
    }
    if (s.walkersNoLoyalty.length) {
      say();
      say(`   ⚠ planeswalkers with no loyalty data: ${s.walkersNoLoyalty.join(', ')}`);
    }
  });

  // Combined roadmap driver
  const combined = new Map();
  all.forEach(s => s.unparsedShapes.forEach((row, shape) => {
    if (!combined.has(shape)) combined.set(shape, { count: 0, examples: new Set() });
    const c = combined.get(shape);
    c.count += row.count;
    row.examples.forEach(e => { if (c.examples.size < 3) c.examples.add(e); });
  }));

  say();
  say('═'.repeat(72));
  say('  TOP UNREADABLE PHRASINGS — each is one template away from working');
  say('═'.repeat(72));
  [...combined.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 20).forEach(([shape, row], i) => {
    say();
    say(`${String(i + 1).padStart(2)}. ×${row.count}  "${shape}…"`);
    [...row.examples].forEach(e => say(`       ${e}`));
  });

  // Mechanic exposure
  const mech = new Map();
  all.forEach(s => s.mechanics.forEach((names, label) => {
    if (!mech.has(label)) mech.set(label, new Set());
    names.forEach(n => mech.get(label).add(n));
  }));

  say();
  say('═'.repeat(72));
  say('  UNMODELLED MECHANICS PRESENT IN THESE DECKS — roadmap exposure');
  say('═'.repeat(72));
  [...mech.entries()].sort((a, b) => b[1].size - a[1].size).forEach(([label, names]) => {
    say();
    say(`   ${names.size.toString().padStart(3)} cards — ${label}`);
    say(`         ${[...names].slice(0, 6).join(', ')}${names.size > 6 ? ', …' : ''}`);
  });

  say();
  return L.join('\n');
};

// ---------------------------------------------------------------------------

const main = async () => {
  const args = process.argv.slice(2);
  const mdIdx = args.indexOf('--md');
  const mdOut = mdIdx !== -1 ? args[mdIdx + 1] : null;
  const specs = args.filter((a, i) => mdIdx === -1 ? true : (i !== mdIdx && i !== mdIdx + 1));

  if (specs.length === 0) {
    console.error('usage: node scripts/deck-report.mjs <deck.txt | moxfield-url> [deck2] [--md report.md]');
    process.exit(1);
  }

  const engine = await loadEngine();

  const results = [];
  for (const spec of specs) {
    process.stderr.write(`loading ${spec} …\n`);
    const deck = await loadDeck(spec);
    results.push(await analyse(deck, engine));
  }
  await engine.close();

  const report = render(results);
  console.log(report);
  if (mdOut) {
    await writeFile(mdOut, '```\n' + report + '\n```\n');
    process.stderr.write(`\nwrote ${mdOut}\n`);
  }
};

main().catch(err => { console.error(`\n${err.message}\n`); process.exit(1); });
