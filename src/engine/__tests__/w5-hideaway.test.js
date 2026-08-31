// 0.7.7 W5 — Hideaway N is a real ETB.
//
// Reported live: "No hideaway triggers for Cemetery Tampering." Like
// Fabricate before it, the keyword's rules meaning lives ONLY in the reminder
// text stripReminder deletes, so the line compiled as unparsed spell text —
// and the bus still stacked a HOLLOW ETB (hasSelfTrigger reads the raw
// reminder), handing the enactor a wrapper whose text read only "Enters the
// battlefield ability of Cemetery Tampering." The enactor could not serve it
// either: it is not allowed to grant play permissions, by design.
//
// Verified from the user's saved log: one narrated hideaway, zero cards
// exiled, and finalState.playerExile empty.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleLookPick, decisionServedTrigger } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';

const TAMPERING = 'Hideaway 5 (When this enchantment enters, look at the top five cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nAt the beginning of your upkeep, you may mill three cards. Then if there are twenty or more cards in your graveyard, you may play the exiled card without paying its mana cost.';
const MOSSWORT = 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {G}.\n{G}, {T}: You may play the exiled card without paying its mana cost if creatures you control have total power 10 or greater.';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `w5_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Enchantment', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: null, toughness: null, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

const lib = (n, side = 'ai') => Array.from({ length: n }, (_, i) =>
  card(`Lib${i}`, { instanceId: `w5_l_${side}_${i}`, owner: side, typeLine: 'Sorcery', cmc: i }));

describe('W5 — the keyword compiles', () => {
  it('Hideaway 5 is an ETB look-pick, not unparsed spell text', () => {
    const ct = card('Cemetery Tampering', { rulesText: TAMPERING });
    const hide = compileAbilities(ct).find(a => a.keyword === 'hideaway');
    expect(hide).toBeTruthy();
    expect(hide.kind).toBe('triggered');
    expect(hide.confidence).toBe('exact');
    expect(triggerEventsOf(hide.trigger)).toContain('etb');
    const shape = soleLookPick(hide);
    expect(shape).toMatchObject({ amount: 5, to: 'exile', hideaway: true });
    expect(decisionServedTrigger(hide)).toBe(true);
  });

  it('REFUSES Hideaway 4 on Mosswort Bridge — it could never give the card back', () => {
    // This assertion inverted during the whole-diff review, and the inversion
    // is the finding. Exiling is hideaway's COST half; the payoff is a separate
    // clause with its own condition, and only a payoff the `playHideaway`
    // template reads can return the card. Cemetery Tampering's condition is
    // LEADING ("Then if there are twenty or more cards in your graveyard, you
    // may play the exiled card"), which H1 taught the compiler to read.
    // Mosswort Bridge's is TRAILING ("play the exiled card without paying its
    // mana cost IF creatures you control have total power 10 or greater") and
    // is not read — so the card would be exiled with nothing able to return it.
    // The enactor cannot substitute either; it is explicitly forbidden from
    // granting play permissions.
    //
    // 0.7.7 H4 made this land's ETB fire for the first time, which is what
    // turned a keyword that did nothing into a strict one-card loss every
    // game. Rule 9: refuse the keyword whole and the land behaves as it did at
    // v0.7.6 — no hideaway, and no card down.
    const bridge = card('Mosswort Bridge', { typeLine: 'Land', rulesText: MOSSWORT });
    expect(compileAbilities(bridge).find(a => a.keyword === 'hideaway')).toBeUndefined();
  });

  it('still serves Cemetery Tampering, whose payoff IS readable', () => {
    const tampering = card('Cemetery Tampering', { typeLine: 'Enchantment', rulesText: TAMPERING });
    const hide = compileAbilities(tampering).find(a => a.keyword === 'hideaway');
    expect(soleLookPick(hide)).toMatchObject({ amount: 5, to: 'exile', hideaway: true });
  });
});

describe('W5 — the AI actually hides a card away', () => {
  it('exiles exactly one, bottoms the rest, and tags it with its source', () => {
    const ct = card('Cemetery Tampering', { owner: 'ai', rulesText: TAMPERING, instanceId: 'w5_ct' });
    const state = baseState({ aiBattlefield: [ct], aiLibrary: lib(9), activePlayer: 'ai' });
    const item = {
      instanceId: 'w5_item',
      card: { name: 'Cemetery Tampering ETB Trigger', typeLine: 'Triggered Ability',
        rulesText: TAMPERING, instanceId: 'w5_ct_t', isTrigger: true, originalCard: ct },
      controller: 'ai', targetCardId: null, countered: false, isTrigger: true,
      triggerContext: { eventType: 'etb', subjectName: ct.name, subject: ct }
    };
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile).toHaveLength(1);
    expect(res.state.aiExile[0].hideawayOf).toBe('w5_ct');
    // five looked at, one exiled, four back on the bottom
    expect(res.state.aiLibrary).toHaveLength(8);
    expect(res.state.logHistory.join('\n')).toMatch(/hides "[^"]+" away in exile/);
  });

  it('the hidden card is NOT castable yet — no permission is stamped', async () => {
    const { castableFromExile, ghostHandEntries } = await import('../abilities');
    const ct = card('Cemetery Tampering', { owner: 'ai', rulesText: TAMPERING, instanceId: 'w5_ct2' });
    const state = baseState({ aiBattlefield: [ct], aiLibrary: lib(6), activePlayer: 'ai' });
    const item = {
      instanceId: 'w5_item2',
      card: { name: 'Cemetery Tampering ETB Trigger', typeLine: 'Triggered Ability',
        rulesText: TAMPERING, instanceId: 'w5_ct2_t', isTrigger: true, originalCard: ct },
      controller: 'ai', targetCardId: null, countered: false, isTrigger: true,
      triggerContext: { eventType: 'etb', subjectName: ct.name, subject: ct }
    };
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    const hidden = res.state.aiExile[0];
    expect(hidden.castPermission).toBeUndefined();
    expect(castableFromExile(hidden, res.state, 'ai')).toBe(false);
    expect(ghostHandEntries(res.state, 'ai')).toHaveLength(0);
  });
});

describe('W5 — the PLAYER is asked', () => {
  it('the request names the exile destination and its source', () => {
    const ct = card('Cemetery Tampering', { rulesText: TAMPERING, instanceId: 'w5_ct3' });
    const state = baseState({ playerBattlefield: [ct], playerLibrary: lib(7, 'player') });
    const item = {
      instanceId: 'w5_item3',
      card: { name: 'Cemetery Tampering ETB Trigger', typeLine: 'Triggered Ability',
        rulesText: TAMPERING, instanceId: 'w5_ct3_t', isTrigger: true, originalCard: ct },
      controller: 'player', targetCardId: null, countered: false, isTrigger: true,
      triggerContext: { eventType: 'etb', subjectName: ct.name, subject: ct }
    };
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.requests?.[0]).toMatchObject({
      type: 'lookPick', amount: 5, destination: 'exile', hideawayOf: 'w5_ct3'
    });
  });
});
