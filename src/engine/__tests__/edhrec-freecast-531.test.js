// EDHREC cluster 531 — the free casts off a search: a trigger finds a card
// (revealed from the top of a library, exiled until a kind of card appears,
// looked at in a hand, just discarded, waiting in the command zone) and its
// controller may cast it without paying its mana cost while the trigger
// resolves (CR 608.2g): whatever its type's timing, X is 0, a land is never
// cast, and the spell waits on the stack above everything. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-freecast-531.json';
import { fourSeatState, SEATS, human, spellItem, eliminated } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { findCastShape } from '../freeCastShape';
import { emitEvent, pushSpellToStack } from '../events';
import { fireUpkeepEndTriggers } from '../mutations';
import { resolveScriptedItem, resolveAutomaticCastChoice } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { answerResolutionChoice } from '../resolutionChoices';
import { resolutionCastCandidates } from '../resolutionCastPermission';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_fc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const waiting = s => s.pendingResolutionChoice || s.pendingResolutionCast || s.pendingZoneTarget;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !waiting(n); i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const said = (s, re) => s.logHistory.some(l => re.test(l));
const trigger = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered');
const board = (who, over = {}, phase = 'combatDamage') => {
  const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: phase }), ...over };
  return who === 'player' ? human(s, 'player') : s;
};
const connect = (s, who, subject, foe, damage = 2) => drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject, payload: { damage, defender: foe } }, ctx).state);
// The human's answers: a card choice by name, and the cast window (the cast
// the table makes for the modal's "Cast …", or its "Decline").
const pick = (s, ...cardNames) => drain(answerResolutionChoice(s, cardNames.map(n => s.pendingResolutionChoice.cards.find(c => c.name === n).instanceId), ctx));
const castIt = s => drain(resolveAutomaticCastChoice(s, ctx));
const decline = s => drain(finishResolutionCast(s, null, ctx));
const offered = s => s.pendingResolutionCast.cardIds.map(id => SEATS.flatMap(seat => [...s[seat + 'Exile'], ...s[seat + 'Graveyard']]).find(c => c.instanceId === id)?.name);
// A spell `who` casts (from their hand unless said otherwise), its cast triggers stacked above it.
const cast = (s, who, name, { card: stamps = {}, ...over } = {}) => pushSpellToStack(s, spellItem(card(name, who, stamps), who, { castFrom: 'hand', ...over }), ctx).state;
const deck = (who, list) => list.map(n => card(n, who));

describe('Malcolm, Alluring Scoundrel (EDHREC cluster 531)', () => {
  const table = (who, counters, hand, library = ['Island'], over = {}) => {
    const malcolm = card('Malcolm, Alluring Scoundrel', who, { counters: counters ? { chorus: counters } : {} });
    return { malcolm, foe: foeOf(who), s: board(who, { [who + 'Battlefield']: [malcolm], [who + 'Hand']: hand.map(n => card(n, who)), [who + 'Library']: library.map(n => card(n, who)), ...over }) };
  };
  const chorus = (s, who) => s[who + 'Battlefield'].find(c => c.name === 'Malcolm, Alluring Scoundrel')?.counters?.chorus || 0;

  it('reads the counter, the draw, the discard and the gated free cast of the discarded card', () => {
    const ab = trigger('Malcolm, Alluring Scoundrel');
    expect(ab.effects).toMatchObject([{ kind: 'counter', counterType: 'chorus', amount: 1 }, { kind: 'draw', amount: 1 }, { kind: 'discard', amount: 1 },
      { kind: 'findCastFree', find: 'discarded', counterType: 'chorus', min: 4 }]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['discarded', true]);
    // The cast without its counter, draw and discard is no shape at all.
    expect(findCastShape({ ...ab, effects: ab.effects.slice(1) })).toBe(null);
  });

  it.each(ENGINE)('%s with a fourth chorus counter discards its biggest spell and casts it from the graveyard for free', who => {
    const { s, foe, malcolm } = table(who, 3, ['Forest', 'Grizzly Bears'], ['Craw Wurm', 'Island']);
    const done = connect(s, who, malcolm, foe);
    expect([chorus(done, who), names(done[who + 'Battlefield']), names(done[who + 'Hand']), names(done[who + 'Graveyard']), names(done[who + 'Library']), done.stack])
      .toEqual([4, ['Malcolm, Alluring Scoundrel', 'Craw Wurm'], ['Forest', 'Grizzly Bears'], [], ['Island'], []]);
    expect(Object.values(done[who + 'ManaPool']).reduce((a, b) => a + b, 0)).toBe(0);
    expect(said(done, /"Malcolm, Alluring Scoundrel": \w+ casts "Craw Wurm" from their graveyard/)).toBe(true);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s with fewer counters sheds a surplus card and casts nothing', who => {
    const { s, foe, malcolm } = table(who, 1, ['Grizzly Bears'], ['Craw Wurm', 'Island']);
    const done = connect(s, who, malcolm, foe);
    expect([chorus(done, who), names(done[who + 'Battlefield']), done[who + 'Hand'].length, done[who + 'Graveyard'].length, done.stack, done.pendingResolutionCast ?? null])
      .toEqual([2, ['Malcolm, Alluring Scoundrel'], 1, 1, [], null]);
    expect(said(done, /"Malcolm, Alluring Scoundrel": 2 chorus counters — the discarded card is not cast/)).toBe(true);
  });

  it('the human chooses the discard, then whether to cast it: a sorcery in the combat damage step, cast or left in the graveyard', () => {
    const { s, malcolm } = table('player', 3, ['Forest', 'Divination'], ['Craw Wurm', 'Island', 'Mountain', 'Swamp']);
    const asked = connect(s, 'player', malcolm, 'ai');
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1, prompt: '"Malcolm, Alluring Scoundrel": discard a card.' });
    expect([names(asked.pendingResolutionChoice.cards), chorus(asked, 'player'), asked.stack.length]).toEqual([['Forest', 'Divination', 'Craw Wurm'], 4, 1]);
    const window = pick(asked, 'Divination');
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Malcolm, Alluring Scoundrel', sourceZone: 'Graveyard', cardIds: [asked.playerHand[1].instanceId] });
    expect(names(window.playerGraveyard)).toEqual(['Divination']);
    const cast = castIt(window);
    expect([names(cast.playerHand), names(cast.playerGraveyard), names(cast.playerLibrary), cast.stack, cast.pendingResolutionCast ?? null])
      .toEqual([['Forest', 'Craw Wurm', 'Island', 'Mountain'], ['Divination'], ['Swamp'], [], null]);
    const kept = decline(window);
    expect([names(kept.playerHand), names(kept.playerGraveyard), kept.stack, kept.pendingResolutionCast ?? null]).toEqual([['Forest', 'Craw Wurm'], ['Divination'], [], null]);
    expect(said(kept, /"Malcolm, Alluring Scoundrel": PLAYER does not cast "Divination"/)).toBe(true);
    expect(fallback(cast) || fallback(kept)).toBe(false);
  });

  it('a discarded land is never cast; with one card in hand there is nothing to choose; with no hand and no library nothing is discarded', () => {
    const { s, malcolm } = table('player', 3, ['Forest', 'Grizzly Bears'], ['Island']);
    const land = pick(connect(s, 'player', malcolm, 'ai'), 'Forest');
    expect([names(land.playerGraveyard), land.stack, land.pendingResolutionCast ?? null]).toEqual([['Forest'], [], null]);
    expect(said(land, /"Forest" is a land card and can't be cast/)).toBe(true);
    const one = table('player', 3, [], ['Grizzly Bears']);
    const window = connect(one.s, 'player', one.malcolm, 'ai');
    expect([window.pendingResolutionChoice ?? null, names(window.playerGraveyard), window.pendingResolutionCast?.cardIds.length]).toEqual([null, ['Grizzly Bears'], 1]);
    // No hand and no library: nothing is discarded, and the draw from an empty
    // library is the loss the state-based check finds as the trigger leaves.
    const none = table('player', 3, [], []);
    const empty = connect(none.s, 'player', none.malcolm, 'ai');
    expect([empty.stack, said(empty, /PLAYER has no card to discard/), !!empty.seats.player.eliminated]).toEqual([[], true, true]);
  });

  it('Blaze is cast with X = 0; Malcolm gone before the trigger resolves gets no counter and is counted as it last existed', () => {
    const { s, malcolm } = table('ai', 3, ['Blaze'], ['Island']);
    const done = connect(s, 'ai', malcolm, 'ai2');
    expect([names(done.aiGraveyard).sort(), SEATS.map(seat => done[seat + 'Life'])]).toEqual([['Blaze'], [40, 40, 40, 40]]);
    expect(said(done, /AI casts "Blaze" without paying its mana cost/)).toBe(true);
    for (const [counters, cast] of [[3, false], [4, true]]) {
      const t = table('ai', counters, ['Craw Wurm'], ['Island']);
      const fired = emitEvent(t.s, { type: 'combatDamageToPlayer', controller: 'ai', subject: t.malcolm, payload: { damage: 2, defender: 'ai2' } }, ctx).state;
      const gone = drain({ ...fired, aiBattlefield: [], aiGraveyard: [t.malcolm] });
      expect([counters, names(gone.aiBattlefield), names(gone.aiGraveyard).filter(n => n !== 'Malcolm, Alluring Scoundrel').length]).toEqual([counters, cast ? ['Craw Wurm'] : [], cast ? 0 : 1]);
    }
  });
});

describe("Sunbird's Invocation (EDHREC cluster 531)", () => {
  const LIBRARY = ['Forest', 'Grizzly Bears', 'Craw Wurm', 'Lightning Bolt', 'Island', 'Shivan Dragon'];
  const table = (who, library = LIBRARY, over = {}) => board(who, { [who + 'Battlefield']: [card("Sunbird's Invocation", who)], [who + 'Library']: deck(who, library), ...over }, 'main1');

  it('reads the reveal of X cards, the capped free cast and the random bottom as one search, off a cast from the hand', () => {
    const ab = trigger("Sunbird's Invocation");
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever you cast a spell from your hand', [{ kind: 'findCastFree', find: 'revealTopX' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['revealTopX', true]);
    // The same search on a trigger that names no spell has no X to read.
    expect(findCastShape({ ...ab, trigger: 'At the beginning of your upkeep' })).toBe(null);
  });

  it.each(ENGINE)('%s casts Hill Giant from its hand, reveals four cards and casts the biggest spell of mana value 4 or less; the rest go to the bottom', who => {
    const done = drain(cast(table(who), who, 'Hill Giant'));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Library']).slice(0, 2), names(done[who + 'Library']).slice(2).sort(), names(done[who + 'Exile']), done.stack])
      .toEqual([["Sunbird's Invocation", 'Grizzly Bears', 'Hill Giant'], ['Island', 'Shivan Dragon'], ['Craw Wurm', 'Forest', 'Lightning Bolt'], [], []]);
    expect(said(done, /\[Reveal\] "Sunbird's Invocation": \w+ reveals "Forest", "Grizzly Bears", "Craw Wurm", "Lightning Bolt" from the top of their library/)).toBe(true);
    // The bottom order is random and is never logged: only how many went.
    expect(done.logHistory.filter(l => /bottom/.test(l))).toEqual([`"Sunbird's Invocation": ${who.toUpperCase()} casts one of the revealed cards; 3 cards go to the bottom in a random order.`]);
    expect(fallback(done)).toBe(false);
  });

  it('the human is offered only the spells within the cap, casts one or none, and the free spell does not trigger it again', () => {
    const window = drain(cast(table('player'), 'player', 'Hill Giant'));
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: "Sunbird's Invocation", maxManaValueExclusive: 5 });
    expect([offered(window), window.stack.map(i => i.card.name)]).toEqual([['Grizzly Bears', 'Lightning Bolt'], ['Hill Giant', "Sunbird's Invocation Cast Trigger"]]);
    const took = resolveAutomaticCastChoice(window, ctx);
    expect(took.stack.map(i => i.card.name)).toEqual(['Hill Giant', 'Grizzly Bears']);
    // Revealed from the library, it is cast from there: no cast from exile, none from the hand.
    expect([took.stack.at(-1).castFrom, took.stack.at(-1).card.castFromExile ?? null, took.stack.at(-1).card.castPermission ?? null]).toEqual(['library', null, null]);
    const done = drain(took);
    expect([names(done.playerBattlefield), names(done.playerLibrary).slice(0, 2), done.playerLibrary.length, done.playerExile]).toEqual([["Sunbird's Invocation", 'Grizzly Bears', 'Hill Giant'], ['Island', 'Shivan Dragon'], 5, []]);
    const none = decline(window);
    expect([names(none.playerBattlefield), names(none.playerLibrary).slice(0, 2), names(none.playerLibrary).slice(2).sort(), none.playerExile])
      .toEqual([["Sunbird's Invocation", 'Hill Giant'], ['Island', 'Shivan Dragon'], ['Craw Wurm', 'Forest', 'Grizzly Bears', 'Lightning Bolt'], []]);
    expect(said(none, /PLAYER casts none of them; 4 cards go to the bottom in a random order/)).toBe(true);
  });

  it("X counts on the stack: Blaze with X = 3 reveals four; a spell cast from exile or a graveyard, or an opponent's, reveals nothing", () => {
    const blazed = cast(table('ai'), 'ai', 'Blaze', { card: { xValue: 3 }, targetCardId: 'ai2' });
    expect(blazed.stack.map(i => i.card.name)).toEqual(['Blaze', "Sunbird's Invocation Cast Trigger"]);
    const done = drain(blazed);
    expect([names(done.aiBattlefield), done.ai2Life, done.aiLibrary.length]).toEqual([["Sunbird's Invocation", 'Grizzly Bears'], 37, 5]);
    for (const over of [{ castFrom: 'exile' }, { castFrom: 'graveyard' }])
      expect(cast(table('ai'), 'ai', 'Hill Giant', over).stack.map(i => i.card.name)).toEqual(['Hill Giant']);
    expect(cast(table('ai'), 'ai2', 'Hill Giant').stack.map(i => i.card.name)).toEqual(['Hill Giant']);
  });

  it('a library shorter than X is revealed whole; with nothing castable among them all go to the bottom; an empty library reveals nothing', () => {
    const short = drain(cast(table('ai', ['Forest', 'Craw Wurm']), 'ai', 'Hill Giant'));
    expect([names(short.aiLibrary).sort(), names(short.aiBattlefield), short.aiExile]).toEqual([['Craw Wurm', 'Forest'], ["Sunbird's Invocation", 'Hill Giant'], []]);
    expect(said(short, /AI casts none of them; 2 cards go to the bottom in a random order/)).toBe(true);
    const empty = drain(cast(table('ai', []), 'ai', 'Hill Giant'));
    expect(said(empty, /AI reveals no cards — the library is empty/)).toBe(true);
    expect([names(empty.aiBattlefield), fallback(empty)]).toEqual([["Sunbird's Invocation", 'Hill Giant'], false]);
  });
});

describe('The Key to the Vault (EDHREC cluster 531)', () => {
  const LIBRARY = ['Forest', 'Hill Giant', 'Craw Wurm', 'Lightning Bolt', 'Island', 'Shivan Dragon'];
  const table = (who, library = LIBRARY) => {
    const bears = card('Grizzly Bears', who), key = card('The Key to the Vault', who, { attachedTo: bears.instanceId });
    return { bears, key, foe: foeOf(who), s: board(who, { [who + 'Battlefield']: [key, bears], [who + 'Library']: deck(who, library) }) };
  };

  it('reads the look at as many cards as the damage, the exile of a nonland card, the bottom and the free cast as one search', () => {
    const abilities = compileAbilities(card('The Key to the Vault', 'ai')), ab = abilities.find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever equipped creature deals combat damage to a player', [{ kind: 'findCastFree', find: 'lookDamage' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab), abilities.find(a => a.keyword === 'equip')?.confidence]).toEqual(['lookDamage', true, 'exact']);
  });

  it.each(ENGINE)('%s, its equipped Bears dealing 3, looks at three cards and exiles and casts the Craw Wurm; the other two go to the bottom unnamed', who => {
    const { s, bears, foe } = table(who);
    const done = connect(s, who, bears, foe, 3);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Library']).slice(0, 3), names(done[who + 'Library']).slice(3).sort(), done[who + 'Exile'], done.stack])
      .toEqual([['The Key to the Vault', 'Grizzly Bears', 'Craw Wurm'], ['Lightning Bolt', 'Island', 'Shivan Dragon'], ['Forest', 'Hill Giant'], [], []]);
    expect(said(done, new RegExp(`\\[Look\\] "The Key to the Vault": ${who.toUpperCase()} looks at the top 3 cards of their library`))).toBe(true);
    // A look is its looker's alone: the cards not cast are never named.
    expect(done.logHistory.some(l => /Forest|Hill Giant/.test(l))).toBe(false);
    expect(fallback(done)).toBe(false);
  });

  it('an engine seat that sees only lands exiles nothing; the damage dealt is the number of cards looked at, a short library is looked at whole', () => {
    const lands = table('ai', ['Forest', 'Island', 'Craw Wurm']);
    const none = connect(lands.s, 'ai', lands.bears, 'ai2', 2);
    expect([names(none.aiLibrary)[0], names(none.aiLibrary).slice(1).sort(), none.aiExile, names(none.aiBattlefield)]).toEqual(['Craw Wurm', ['Forest', 'Island'], [], ['The Key to the Vault', 'Grizzly Bears']]);
    expect(said(none, /"The Key to the Vault": AI exiles no card; 2 cards go to the bottom in a random order/)).toBe(true);
    const short = table('ai', ['Hill Giant']);
    const all = connect(short.s, 'ai', short.bears, 'ai2', 5);
    expect([names(all.aiBattlefield), all.aiLibrary, said(all, /looks at the top 1 card of their library/)]).toEqual([['The Key to the Vault', 'Grizzly Bears', 'Hill Giant'], [], true]);
    const empty = table('ai', []);
    expect(said(connect(empty.s, 'ai', empty.bears, 'ai2', 2), /AI has no cards to look at/)).toBe(true);
  });

  it('the human is shown the cards, may exile only a nonland one, and then casts it or leaves it exiled', () => {
    const { s, bears } = table('player');
    const asked = connect(s, 'player', bears, 'ai', 3);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'The Key to the Vault' });
    expect([names(asked.pendingResolutionChoice.cards), asked.pendingResolutionChoice.selectableIds.map(id => asked.playerLibrary.find(c => c.instanceId === id).name), names(asked.playerLibrary).slice(0, 3)])
      .toEqual([['Forest', 'Hill Giant', 'Craw Wurm'], ['Hill Giant', 'Craw Wurm'], ['Forest', 'Hill Giant', 'Craw Wurm']]);
    // A land is not an answer.
    expect(answerResolutionChoice(asked, [asked.playerLibrary[0].instanceId], ctx)).toBe(asked);
    const window = pick(asked, 'Hill Giant');
    expect([names(window.playerExile), names(window.playerLibrary).slice(0, 3), names(window.playerLibrary).slice(3).sort(), offered(window)])
      .toEqual([['Hill Giant'], ['Lightning Bolt', 'Island', 'Shivan Dragon'], ['Craw Wurm', 'Forest'], ['Hill Giant']]);
    expect(said(window, /"The Key to the Vault": PLAYER exiles "Hill Giant"; 2 cards go to the bottom in a random order/)).toBe(true);
    const cast = castIt(window);
    expect([names(cast.playerBattlefield), cast.playerExile, cast.stack]).toEqual([['The Key to the Vault', 'Grizzly Bears', 'Hill Giant'], [], []]);
    const kept = decline(window);
    expect([names(kept.playerExile), kept.playerExile[0].castPermission ?? null, kept.playerExile[0].faceDown ?? null, kept.stack]).toEqual([['Hill Giant'], null, null, []]);
    expect(said(kept, /PLAYER does not cast "Hill Giant"; it stays exiled/)).toBe(true);
    expect(fallback(cast) || fallback(kept)).toBe(false);
  });

  it('the human who exiles nothing puts every card on the bottom; an unattached Key hears no damage', () => {
    const { s, bears } = table('player');
    const none = pick(connect(s, 'player', bears, 'ai', 3));
    expect([names(none.playerLibrary).slice(0, 3), names(none.playerLibrary).slice(3).sort(), none.playerExile, none.stack])
      .toEqual([['Lightning Bolt', 'Island', 'Shivan Dragon'], ['Craw Wurm', 'Forest', 'Hill Giant'], [], []]);
    expect(said(none, /PLAYER exiles no card; 3 cards go to the bottom in a random order/)).toBe(true);
    const loose = table('ai');
    const quiet = connect({ ...loose.s, aiBattlefield: [{ ...loose.key, attachedTo: null }, loose.bears] }, 'ai', loose.bears, 'ai2', 3);
    expect([quiet.aiLibrary.length, names(quiet.aiBattlefield)]).toEqual([6, ['The Key to the Vault', 'Grizzly Bears']]);
  });
});

describe("Descendants' Path (EDHREC cluster 531)", () => {
  const table = (who, top, creatures = ['Llanowar Elves']) => board(who, { [who + 'Battlefield']: [card("Descendants' Path", who), ...deck(who, creatures)],
    [who + 'Library']: deck(who, [top, 'Island', 'Shivan Dragon']) }, 'upkeep');
  const upkeep = (s, who) => drain(fireUpkeepEndTriggers(s, 'upkeep', who, ctx).state);

  it('reads the reveal, the shared creature type and the bottom as one search at its controller\'s upkeep', () => {
    const ab = trigger("Descendants' Path");
    expect([ab.trigger, ab.effects]).toMatchObject(['At the beginning of your upkeep', [{ kind: 'findCastFree', find: 'revealTop', filter: 'sharedCreatureType', rest: 'bottom' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['revealTop', true]);
  });

  it.each(ENGINE)('%s controlling Llanowar Elves reveals Elvish Mystic at its upkeep and casts it for free', who => {
    const done = upkeep(table(who, 'Elvish Mystic'), who);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Library']), done[who + 'Exile'], done.stack])
      .toEqual([["Descendants' Path", 'Llanowar Elves', 'Elvish Mystic'], ['Island', 'Shivan Dragon'], [], []]);
    expect(said(done, /\[Reveal\] "Descendants' Path": \w+ reveals "Elvish Mystic" from the top of their library\./)).toBe(true);
    expect(fallback(done)).toBe(false);
    // Another player's upkeep is not its controller's.
    expect(fireUpkeepEndTriggers(table(who, 'Elvish Mystic'), 'upkeep', foeOf(who), ctx).state.stack).toEqual([]);
  });

  it('a card that is no creature sharing a type goes to the bottom: a Bear, an Elf sorcery, a land; a changeling is cast; with no creature nothing is shared', () => {
    for (const top of ['Grizzly Bears', 'Elvish Promenade', 'Forest']) {
      const done = upkeep(table('ai', top), 'ai');
      expect([top, names(done.aiLibrary), names(done.aiBattlefield), done.stack]).toEqual([top, ['Island', 'Shivan Dragon', top], ["Descendants' Path", 'Llanowar Elves'], []]);
      expect(said(done, new RegExp(`reveals "${top}" from the top of their library — .*; it goes to the bottom of their library`))).toBe(true);
    }
    expect(names(upkeep(table('ai', 'Universal Automaton'), 'ai').aiBattlefield)).toEqual(["Descendants' Path", 'Llanowar Elves', 'Universal Automaton']);
    const alone = upkeep(table('ai', 'Elvish Mystic', []), 'ai');
    expect([names(alone.aiLibrary), names(alone.aiBattlefield)]).toEqual([['Island', 'Shivan Dragon', 'Elvish Mystic'], ["Descendants' Path"]]);
    expect(said(upkeep({ ...table('ai', 'Forest'), aiLibrary: [] }, 'ai'), /AI has no card to reveal — the library is empty/)).toBe(true);
  });

  it('the human may cast the revealed Elf or not: not cast, it goes to the bottom', () => {
    const window = upkeep(table('player', 'Elvish Mystic'), 'player');
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: "Descendants' Path", libraryOwner: 'player' });
    expect([offered(window), names(window.playerLibrary)]).toEqual([['Elvish Mystic'], ['Island', 'Shivan Dragon']]);
    const cast = castIt(window);
    expect([names(cast.playerBattlefield), names(cast.playerLibrary), cast.playerExile]).toEqual([["Descendants' Path", 'Llanowar Elves', 'Elvish Mystic'], ['Island', 'Shivan Dragon'], []]);
    const kept = decline(window);
    expect([names(kept.playerBattlefield), names(kept.playerLibrary), kept.playerExile, kept.playerLibrary.at(-1).castPermission ?? null, kept.stack])
      .toEqual([["Descendants' Path", 'Llanowar Elves'], ['Island', 'Shivan Dragon', 'Elvish Mystic'], [], null, []]);
    expect(said(kept, /PLAYER does not cast "Elvish Mystic"; it goes to the bottom of their library/)).toBe(true);
  });
});

describe('Powerbalance (EDHREC cluster 531)', () => {
  // `foe` is the active player and casts; `who` controls Powerbalance.
  const table = (who, library) => {
    const foe = foeOf(who);
    return { foe, s: board(who, { activePlayer: foe, priorityPlayer: foe, [who + 'Battlefield']: [card('Powerbalance', who)], [who + 'Library']: deck(who, library) }, 'main1') };
  };

  it("reads the optional reveal and the free cast of a card with the opponent's spell's mana value as one search", () => {
    const ab = trigger('Powerbalance');
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever an opponent casts a spell', [{ kind: 'findCastFree', find: 'revealTop', filter: 'sameManaValue', rest: 'top', optional: true }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['revealTop', true]);
  });

  it.each(ENGINE)("%s reveals its top card for an opponent's Grizzly Bears and casts its own, of the same mana value, first", who => {
    const { s, foe } = table(who, ['Grizzly Bears', 'Island']);
    const fired = cast(s, foe, 'Grizzly Bears');
    expect(fired.stack.map(i => i.card.name)).toEqual(['Grizzly Bears', 'Powerbalance Cast Trigger']);
    const answered = resolveScriptedItem(fired, fired.stack.at(-1), ctx).state;
    expect(answered.stack.map(i => [i.card.name, i.controller])).toEqual([['Grizzly Bears', foe], ['Grizzly Bears', who]]);
    const done = drain(answered);
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), names(done[who + 'Library']), done[who + 'Exile']])
      .toEqual([['Powerbalance', 'Grizzly Bears'], ['Grizzly Bears'], ['Island'], []]);
    expect(said(done, /\[Reveal\] "Powerbalance": \w+ reveals "Grizzly Bears" from the top of their library\./)).toBe(true);
    expect(fallback(done)).toBe(false);
    // Its own spell is no opponent's.
    expect(cast(s, who, 'Grizzly Bears').stack.map(i => i.card.name)).toEqual(['Grizzly Bears']);
  });

  it('a card of another mana value, or a land, is revealed and stays on top; X counts for the spell cast and is 0 for the card revealed', () => {
    for (const [top, why] of [['Hill Giant', /its mana value is 4, the spell's is 2; it stays on top/], ['Forest', /a land card is never cast; it stays on top/]]) {
      const { s, foe } = table('ai', [top, 'Island']);
      const done = drain(cast(s, foe, 'Grizzly Bears'));
      expect([top, names(done.aiLibrary), names(done.aiBattlefield), done.aiExile]).toEqual([top, [top, 'Island'], ['Powerbalance'], []]);
      expect(said(done, why)).toBe(true);
    }
    // An opponent's Blaze with X = 1 has mana value 2 on the stack.
    const x = table('ai', ['Grizzly Bears', 'Island']);
    expect(names(drain(cast(x.s, x.foe, 'Blaze', { card: { xValue: 1 }, targetCardId: 'ai3' })).aiBattlefield)).toEqual(['Powerbalance', 'Grizzly Bears']);
    // A revealed Blaze has mana value 1, and is cast with X = 0.
    const blaze = table('ai', ['Blaze', 'Island']);
    const done = drain(cast(blaze.s, blaze.foe, 'Llanowar Elves'));
    expect([names(done.aiGraveyard), names(done.aiLibrary), SEATS.map(seat => done[seat + 'Life'])]).toEqual([['Blaze'], ['Island'], [40, 40, 40, 40]]);
    expect(said(drain(cast(table('ai', []).s, 'ai2', 'Grizzly Bears')), /AI has no card to reveal — the library is empty/)).toBe(true);
  });

  it('the human is asked whether to reveal: declined, nothing is shown; revealed and matching, the card is cast or stays on top', () => {
    const { s } = table('player', ['Grizzly Bears', 'Island']);
    const asked = drain(cast(s, 'ai', 'Grizzly Bears'));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', sourceCardName: 'Powerbalance',
      choiceNote: 'You may reveal the top card of your library.', labels: ['Reveal the top card of your library', 'Decline'] });
    const no = drain(answerResolutionChoice(asked, 1, ctx));
    expect([names(no.playerLibrary), names(no.aiBattlefield), no.logHistory.some(l => /reveals/.test(l)), said(no, /\[May\] "Powerbalance": PLAYER declines to reveal/)])
      .toEqual([['Grizzly Bears', 'Island'], ['Grizzly Bears'], false, true]);
    const window = answerResolutionChoice(asked, 0, ctx);
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Powerbalance', backTo: { zone: 'top', seat: 'player' } });
    expect([offered(window), names(window.playerLibrary)]).toEqual([['Grizzly Bears'], ['Island']]);
    const took = resolveAutomaticCastChoice(window, ctx);
    expect(took.stack.map(i => [i.card.name, i.controller])).toEqual([['Grizzly Bears', 'ai'], ['Grizzly Bears', 'player']]);
    expect(took.stack.at(-1).castFrom).toBe('library');
    const kept = decline(window);
    expect([names(kept.playerLibrary), kept.playerLibrary[0].castPermission ?? null, kept.playerExile, names(kept.playerBattlefield)]).toEqual([['Grizzly Bears', 'Island'], null, [], ['Powerbalance']]);
    expect(said(kept, /PLAYER does not cast "Grizzly Bears"; it stays on top/)).toBe(true);
    // Revealed and not matching, there is no window.
    const other = drain(answerResolutionChoice(drain(cast(table('player', ['Hill Giant', 'Island']).s, 'ai', 'Grizzly Bears')), 0, ctx));
    expect([names(other.playerLibrary), other.pendingResolutionCast ?? null, said(other, /reveals "Hill Giant" from the top of their library — its mana value is 4/)]).toEqual([['Hill Giant', 'Island'], null, true]);
  });
});

describe("Mind's Dilation (EDHREC cluster 531)", () => {
  // `foe` is the active player and casts; `who` controls Mind's Dilation.
  const table = (who, library, over = {}) => {
    const foe = foeOf(who);
    return { foe, s: board(who, { activePlayer: foe, priorityPlayer: foe, [who + 'Battlefield']: [card("Mind's Dilation", who)], [foe + 'Library']: deck(foe, library), ...over }, 'main1') };
  };

  it("reads the caster's exile of their top card and the free cast of a nonland card as one search, off an opponent's first spell each turn", () => {
    const ab = trigger("Mind's Dilation");
    expect([ab.trigger, ab.castOrdinal, ab.effects]).toMatchObject(['Whenever an opponent casts their first spell each turn', 1, [{ kind: 'findCastFree', find: 'exileTop', whose: 'caster' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['exileTop', true]);
  });

  it.each(ENGINE)("%s casts the Craw Wurm an opponent exiles from their own library for their first spell, and hears nothing for their second", who => {
    const { s, foe } = table(who, ['Craw Wurm', 'Hill Giant', 'Island']);
    const done = drain(cast(s, foe, 'Grizzly Bears'));
    expect([names(done[who + 'Battlefield']), done[who + 'Battlefield'][1].owner, names(done[foe + 'Battlefield']), names(done[foe + 'Library']), done[foe + 'Exile'], done.stack])
      .toEqual([["Mind's Dilation", 'Craw Wurm'], foe, ['Grizzly Bears'], ['Hill Giant', 'Island'], [], []]);
    expect(said(done, new RegExp(`"Mind's Dilation": ${foe.toUpperCase()} exiles "Craw Wurm" from the top of their library`))).toBe(true);
    expect(fallback(done)).toBe(false);
    const second = cast(done, foe, 'Llanowar Elves');
    expect([second.stack.map(i => i.card.name), names(second[foe + 'Library'])]).toEqual([['Llanowar Elves'], ['Hill Giant', 'Island']]);
    // Its controller's own spell is no opponent's.
    expect(cast(s, who, 'Grizzly Bears').stack.map(i => i.card.name)).toEqual(['Grizzly Bears']);
  });

  it('a land is exiled and stays exiled; an empty library gives nothing', () => {
    const land = table('ai', ['Forest', 'Island']);
    const done = drain(cast(land.s, land.foe, 'Grizzly Bears'));
    expect([names(done.ai2Exile), names(done.ai2Library), names(done.aiBattlefield), done.ai2Exile[0].castPermission ?? null]).toEqual([['Forest'], ['Island'], ["Mind's Dilation"], null]);
    expect(said(done, /"Mind's Dilation": "Forest" is a land card and stays exiled/)).toBe(true);
    const empty = table('ai', []);
    expect(said(drain(cast(empty.s, empty.foe, 'Grizzly Bears')), /"Mind's Dilation": AI2 exiles nothing — the library is empty/)).toBe(true);
  });

  it("the human may cast the opponent's exiled card or leave it exiled", () => {
    const { s } = table('player', ['Lightning Bolt', 'Island']);
    const window = drain(cast(s, 'ai', 'Grizzly Bears'));
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: "Mind's Dilation", cleanup: 'remainExiled' });
    expect([offered(window), names(window.aiExile), names(window.aiLibrary)]).toEqual([['Lightning Bolt'], ['Lightning Bolt'], ['Island']]);
    const took = resolveAutomaticCastChoice(window, ctx);
    expect(took.stack.map(i => [i.card.name, i.controller])).toEqual([['Grizzly Bears', 'ai'], ['Lightning Bolt', 'player']]);
    // Exiled by its owner first: this one is a cast from exile.
    expect([took.stack.at(-1).castFrom, took.stack.at(-1).card.castFromExile]).toEqual(['exile', true]);
    const done = drain(took);
    // The Bolt is its owner's: it goes to their graveyard.
    expect([names(done.aiGraveyard).includes('Lightning Bolt'), names(done.playerGraveyard), done.aiExile]).toEqual([true, [], []]);
    const kept = decline(window);
    expect([names(kept.aiExile), kept.aiExile[0].castPermission ?? null, names(kept.aiBattlefield), kept.stack]).toEqual([['Lightning Bolt'], null, ['Grizzly Bears'], []]);
    expect(said(kept, /PLAYER does not cast "Lightning Bolt"; it stays exiled/)).toBe(true);
  });
});

describe('Jodah, the Unifier (EDHREC cluster 531)', () => {
  const LIBRARY = ['Forest', 'Grizzly Bears', 'Eiganjo Castle', 'Jedit Ojanen', 'Isamaru, Hound of Konda', 'Island', 'Shivan Dragon'];
  const table = (who, library = LIBRARY) => board(who, { [who + 'Battlefield']: [card('Jodah, the Unifier', who)], [who + 'Library']: deck(who, library) }, 'main1');

  it('reads the exile until a legendary nonland card of lesser mana value, the free cast and the random bottom as one search, off a legendary spell cast from the hand', () => {
    const ab = trigger('Jodah, the Unifier');
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever you cast a legendary spell from your hand', [{ kind: 'findCastFree', find: 'exileUntil', until: 'legendaryLesser' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['exileUntil', true]);
  });

  it.each(ENGINE)('%s casts Jasmine Boreal from its hand, exiles down to Isamaru — past a legendary land and a costlier legend — and casts it; the rest go to the bottom', who => {
    const fired = cast(table(who), who, 'Jasmine Boreal');
    expect(fired.stack.map(i => i.card.name)).toEqual(['Jasmine Boreal', 'Jodah, the Unifier Cast Trigger']);
    const done = drain(fired);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Library']).slice(0, 2), names(done[who + 'Library']).slice(2).sort(), done[who + 'Exile'], done.stack])
      .toEqual([['Jodah, the Unifier', 'Isamaru, Hound of Konda', 'Jasmine Boreal'], ['Island', 'Shivan Dragon'], ['Eiganjo Castle', 'Forest', 'Grizzly Bears', 'Jedit Ojanen'], [], []]);
    expect(said(done, /"Jodah, the Unifier": \w+ exiles "Forest", "Grizzly Bears", "Eiganjo Castle", "Jedit Ojanen", "Isamaru, Hound of Konda" from the top of their library/)).toBe(true);
    expect(done.logHistory.filter(l => /bottom/.test(l))).toEqual([`"Jodah, the Unifier": ${who.toUpperCase()} casts "Isamaru, Hound of Konda"; 4 cards go to the bottom in a random order.`]);
    expect(fallback(done)).toBe(false);
  });

  it('a nonlegendary spell, a legendary spell cast from exile and an opponent\'s legend do not trigger it; nor does the legend it casts for free', () => {
    expect(cast(table('ai'), 'ai', 'Hill Giant').stack.map(i => i.card.name)).toEqual(['Hill Giant']);
    expect(cast(table('ai'), 'ai', 'Jasmine Boreal', { castFrom: 'exile' }).stack.map(i => i.card.name)).toEqual(['Jasmine Boreal']);
    expect(cast(table('ai'), 'ai2', 'Jasmine Boreal').stack.map(i => i.card.name)).toEqual(['Jasmine Boreal']);
    const fired = cast(table('ai'), 'ai', 'Jasmine Boreal');
    const answered = resolveScriptedItem(fired, fired.stack.at(-1), ctx).state;
    expect(answered.stack.map(i => i.card.name)).toEqual(['Jasmine Boreal', 'Isamaru, Hound of Konda']);
  });

  it('the legendary gate is every cast trigger\'s: Reki, the History of Kamigawa draws for a legendary spell and not for a Hill Giant', () => {
    const reki = who => board(who, { [who + 'Battlefield']: [card('Reki, the History of Kamigawa', who)], [who + 'Library']: deck(who, ['Island', 'Forest']) }, 'main1');
    expect(cast(reki('ai'), 'ai', 'Hill Giant').stack.map(i => i.card.name)).toEqual(['Hill Giant']);
    const legend = cast(reki('ai'), 'ai', 'Jasmine Boreal', { castFrom: 'exile' });
    expect(legend.stack.map(i => i.card.name)).toEqual(['Jasmine Boreal', 'Reki, the History of Kamigawa Cast Trigger']);
    expect(names(drain(legend).aiHand)).toEqual(['Island']);
  });

  it('with no legendary nonland card of lesser mana value the whole library is exiled and goes to the bottom', () => {
    // Isamaru (1) cast: nothing costs less. Jasmine Boreal (5) cast over a library holding only Jedit Ojanen (7).
    for (const [spell, library] of [['Isamaru, Hound of Konda', ['Forest', 'Isamaru, Hound of Konda', 'Island']], ['Jasmine Boreal', ['Jedit Ojanen', 'Eiganjo Castle', 'Forest']]]) {
      const done = drain(cast(table('ai', library), 'ai', spell));
      expect([spell, names(done.aiLibrary).sort(), done.aiExile, names(done.aiBattlefield)]).toEqual([spell, [...library].sort(), [], ['Jodah, the Unifier', spell]]);
      expect(said(done, /"Jodah, the Unifier": no legendary nonland card with lesser mana value was exiled; 3 cards go to the bottom in a random order/)).toBe(true);
    }
  });

  it('the human may cast the legend found or not: either way every other exiled card goes to the bottom', () => {
    const window = drain(cast(table('player'), 'player', 'Jasmine Boreal'));
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Jodah, the Unifier', libraryOwner: 'player', maxManaValueExclusive: 5 });
    expect([offered(window), window.playerExile.length, names(window.playerLibrary)]).toEqual([['Isamaru, Hound of Konda'], 5, ['Island', 'Shivan Dragon']]);
    const cast1 = castIt(window);
    expect([names(cast1.playerBattlefield), cast1.playerLibrary.length, cast1.playerExile]).toEqual([['Jodah, the Unifier', 'Isamaru, Hound of Konda', 'Jasmine Boreal'], 6, []]);
    const kept = decline(window);
    expect([names(kept.playerBattlefield), names(kept.playerLibrary).slice(0, 2), kept.playerLibrary.length, kept.playerExile]).toEqual([['Jodah, the Unifier', 'Jasmine Boreal'], ['Island', 'Shivan Dragon'], 7, []]);
    expect(said(kept, /PLAYER does not cast "Isamaru, Hound of Konda"; 5 cards go to the bottom in a random order/)).toBe(true);
  });
});

describe('Silent-Blade Oni (EDHREC cluster 531)', () => {
  const HAND = ['Forest', 'Hill Giant', 'Craw Wurm', 'Lightning Bolt'];
  const table = (who, foe, hand = HAND) => {
    const oni = card('Silent-Blade Oni', who);
    return { oni, s: board(who, { [who + 'Battlefield']: [oni], [foe + 'Hand']: deck(foe, hand) }) };
  };

  it("reads the look at the damaged player's hand and the free cast of a spell from it as one search; ninjutsu still reads", () => {
    const abilities = compileAbilities(card('Silent-Blade Oni', 'ai')), ab = abilities.find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever this creature deals combat damage to a player', [{ kind: 'findCastFree', find: 'lookHand' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab), abilities.find(a => a.keyword === 'ninjutsu')?.confidence]).toEqual(['lookHand', true, 'exact']);
  });

  it.each(ENGINE)("%s looks at the hand of the player it hit and casts their Craw Wurm; the rest of that hand is back as it was, and unnamed", who => {
    const foe = foeOf(who), { s, oni } = table(who, foe);
    const done = connect(s, who, oni, foe, 6);
    expect([names(done[who + 'Battlefield']), done[who + 'Battlefield'][1].owner, names(done[foe + 'Hand']), done[foe + 'Exile'], done[who + 'Exile'], done.stack])
      .toEqual([['Silent-Blade Oni', 'Craw Wurm'], foe, ['Forest', 'Hill Giant', 'Lightning Bolt'], [], [], []]);
    expect(done[foe + 'Hand'].some(c => c.faceDown || c.hiddenBy || c.hideawayOf || c.castPermission)).toBe(false);
    expect(said(done, new RegExp(`\\[Look\\] "Silent-Blade Oni": ${who.toUpperCase()} looks at ${foe.toUpperCase()}'s hand\\.`))).toBe(true);
    // A hand looked at stays hidden from the table: only the spell cast is named.
    expect(done.logHistory.some(l => /Forest|Hill Giant|Lightning Bolt/.test(l))).toBe(false);
    expect(fallback(done)).toBe(false);
  });

  it('an engine seat that finds no spell it can cast casts none: lands, a Counterspell with nothing to counter, an empty hand, a player who has left', () => {
    for (const [hand, line] of [[['Forest', 'Island'], /AI casts no spell from AI2's hand/], [['Counterspell', 'Forest'], /AI casts no spell from AI2's hand/], [[], /AI looks at AI2's hand — it is empty/]]) {
      const { s, oni } = table('ai', 'ai2', hand);
      const done = connect(s, 'ai', oni, 'ai2', 6);
      expect([names(done.ai2Hand), done.ai2Exile, names(done.aiBattlefield), done.stack, said(done, line)]).toEqual([hand, [], ['Silent-Blade Oni'], [], true]);
      expect(done.logHistory.some(l => /Counterspell|Forest|Island/.test(l))).toBe(false);
    }
    const { s, oni } = table('ai', 'ai2');
    const fired = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'ai', subject: oni, payload: { damage: 6, defender: 'ai2' } }, ctx).state;
    const gone = drain(eliminated(fired, 'ai2'));
    expect([names(gone.ai2Hand), names(gone.aiBattlefield), said(gone, /the damaged player has left the game — no hand is looked at/)]).toEqual([HAND, ['Silent-Blade Oni'], true]);
  });

  it('the human is shown the whole hand, then offered its spells; they wait face down for the looker alone, and those not cast go back in place', () => {
    const { s, oni } = table('player', 'ai');
    const shown = connect(s, 'player', oni, 'ai', 6);
    expect(shown.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', audience: 'player', min: 0, max: 0, sourceCardName: 'Silent-Blade Oni',
      prompt: "AI's hand. You may cast a spell from among these cards without paying its mana cost." });
    expect([names(shown.pendingResolutionChoice.cards), names(shown.aiHand), shown.logHistory.some(l => /Forest|Hill Giant|Craw Wurm|Lightning Bolt/.test(l))]).toEqual([HAND, HAND, false]);
    const window = drain(answerResolutionChoice(shown, [], ctx));
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Silent-Blade Oni', backTo: { zone: 'hand', seat: 'ai' } });
    expect([offered(window), names(window.aiHand), window.aiExile.map(c => [c.faceDown, c.hiddenBy, c.castPermission.by])])
      .toEqual([['Craw Wurm', 'Hill Giant', 'Lightning Bolt'], ['Forest'], Array(3).fill([true, 'player', 'player'])]);
    // Cast from that player's hand: neither a cast from exile nor one from its caster's own hand.
    const spell = resolveAutomaticCastChoice(window, ctx).stack.at(-1);
    expect([spell.card.name, spell.castFrom, spell.card.castFromExile ?? null, spell.card.faceDown ?? null]).toEqual(['Craw Wurm', 'opponentHand', null, null]);
    const cast = castIt(window);
    expect([names(cast.playerBattlefield), cast.playerBattlefield[1].owner, names(cast.aiHand), cast.aiExile]).toEqual([['Silent-Blade Oni', 'Craw Wurm'], 'ai', ['Forest', 'Hill Giant', 'Lightning Bolt'], []]);
    const kept = decline(window);
    expect([names(kept.aiHand), kept.aiExile, kept.aiHand.some(c => c.faceDown || c.hiddenBy || c.hideawayOf || c.castPermission), kept.stack]).toEqual([HAND, [], false, []]);
    expect(said(kept, /"Silent-Blade Oni": PLAYER casts no spell from AI's hand/)).toBe(true);
    expect(kept.logHistory.some(l => /Forest|Hill Giant|Craw Wurm|Lightning Bolt/.test(l))).toBe(false);
  });
});

describe("Gríma, Saruman's Footman (EDHREC cluster 531)", () => {
  const LIBRARY = ['Forest', 'Grizzly Bears', 'Divination', 'Island'];
  const table = (who, foe, library = LIBRARY, over = {}) => {
    const grima = card("Gríma, Saruman's Footman", who);
    return { grima, s: board(who, { [who + 'Battlefield']: [grima], [foe + 'Library']: deck(foe, library), [who + 'Library']: deck(who, ['Swamp', 'Mountain', 'Plains']), ...over }) };
  };

  it("reads the damaged player's exile until an instant or sorcery card, the free cast and that player's random bottom as one search", () => {
    const ab = trigger("Gríma, Saruman's Footman");
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever Gríma deals combat damage to a player', [{ kind: 'findCastFree', find: 'exileUntil', until: 'instantSorcery', whose: 'damaged' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['exileUntil', true]);
  });

  it.each(ENGINE)("%s has the player it hit exile down to their Divination and casts it; the other cards go to the bottom of that player's library", who => {
    const foe = foeOf(who), { s, grima } = table(who, foe);
    const done = connect(s, who, grima, foe, 1);
    expect([names(done[who + 'Hand']), names(done[who + 'Library']), names(done[foe + 'Library'])[0], names(done[foe + 'Library']).slice(1).sort(), names(done[foe + 'Graveyard']), done[foe + 'Exile'], done.stack])
      .toEqual([['Swamp', 'Mountain'], ['Plains'], 'Island', ['Forest', 'Grizzly Bears'], ['Divination'], [], []]);
    expect(said(done, new RegExp(`"Gríma, Saruman's Footman": ${foe.toUpperCase()} exiles "Forest", "Grizzly Bears", "Divination" from the top of their library`))).toBe(true);
    expect(done.logHistory.filter(l => /bottom/.test(l))).toEqual([`"Gríma, Saruman's Footman": ${who.toUpperCase()} casts "Divination"; 2 cards go to the bottom in a random order.`]);
    expect(fallback(done)).toBe(false);
  });

  it('with no instant or sorcery the whole library is exiled and put back; a Counterspell with nothing to counter is not cast; a Lightning Bolt is aimed', () => {
    const none = table('ai', 'ai2', ['Forest', 'Grizzly Bears']);
    const all = connect(none.s, 'ai', none.grima, 'ai2', 1);
    expect([names(all.ai2Library).sort(), all.ai2Exile, said(all, /no instant or sorcery card was exiled; 2 cards go to the bottom in a random order/)]).toEqual([['Forest', 'Grizzly Bears'], [], true]);
    const counter = table('ai', 'ai2', ['Counterspell', 'Island']);
    const held = connect(counter.s, 'ai', counter.grima, 'ai2', 1);
    expect([names(held.ai2Library), held.ai2Exile, held.ai2Graveyard, said(held, /AI does not cast "Counterspell"; 1 card goes to the bottom in a random order/)]).toEqual([['Island', 'Counterspell'], [], [], true]);
    const bolt = table('ai', 'ai2', ['Lightning Bolt', 'Island']);
    const hit = connect(bolt.s, 'ai', bolt.grima, 'ai2', 1);
    expect([names(hit.ai2Graveyard), SEATS.map(seat => hit[seat + 'Life']).filter(l => l === 37).length, hit.aiLife]).toEqual([['Lightning Bolt'], 1, 40]);
    const left = table('ai', 'ai2');
    const fired = emitEvent(left.s, { type: 'combatDamageToPlayer', controller: 'ai', subject: left.grima, payload: { damage: 1, defender: 'ai2' } }, ctx).state;
    expect(said(drain(eliminated(fired, 'ai2')), /the damaged player has left the game — nothing is exiled/)).toBe(true);
  });

  it("the human may cast the sorcery found or not: either way the rest go to the bottom of the damaged player's library", () => {
    const { s, grima } = table('player', 'ai');
    const window = connect(s, 'player', grima, 'ai', 1);
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: "Gríma, Saruman's Footman", libraryOwner: 'ai' });
    expect([offered(window), names(window.aiExile), names(window.aiLibrary)]).toEqual([['Divination'], ['Forest', 'Grizzly Bears', 'Divination'], ['Island']]);
    const cast = castIt(window);
    expect([names(cast.playerHand), names(cast.aiGraveyard), names(cast.aiLibrary)[0], cast.aiLibrary.length, cast.aiExile]).toEqual([['Swamp', 'Mountain'], ['Divination'], 'Island', 3, []]);
    const kept = decline(window);
    expect([kept.playerHand, names(kept.aiLibrary)[0], names(kept.aiLibrary).slice(1).sort(), kept.aiExile, kept.stack]).toEqual([[], 'Island', ['Divination', 'Forest', 'Grizzly Bears'], [], []]);
    expect(said(kept, /PLAYER does not cast "Divination"; 3 cards go to the bottom in a random order/)).toBe(true);
  });
});

describe('Geode Golem (EDHREC cluster 531)', () => {
  const table = (who, { tax = 0, lands = 0, inZone = true, partner = false } = {}) => {
    const golem = card('Geode Golem', who), commander = card('Jasmine Boreal', who, { isCommander: true });
    return { golem, commander, foe: foeOf(who), s: board(who, { [who + 'Battlefield']: [golem, ...deck(who, Array(lands).fill('Forest'))],
      [who + 'CommandZone']: { commander, taxCount: tax, inZone,
        ...(partner ? { additional: [{ commander: card('Isamaru, Hound of Konda', who, { isCommander: true }), taxCount: 0, inZone: true }] } : {}) } }) };
  };
  const zone = (s, who) => [s[who + 'CommandZone'].inZone, s[who + 'CommandZone'].taxCount];
  const tapped = (s, who) => s[who + 'Battlefield'].filter(c => c.name === 'Forest').map(c => !!c.tapped);

  it('reads the free cast of its commander from the command zone as one search', () => {
    const abilities = compileAbilities(card('Geode Golem', 'ai')), ab = abilities.find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects]).toMatchObject(['Whenever this creature deals combat damage to a player', [{ kind: 'findCastFree', find: 'commander' }]]);
    expect([findCastShape(ab)?.find, decisionServedTrigger(ab)]).toEqual(['commander', true]);
  });

  it.each(ENGINE)('%s casts its commander from the command zone for nothing the first time, and for its tax alone the second', who => {
    const first = table(who);
    const done = connect(first.s, who, first.golem, first.foe, 5);
    expect([names(done[who + 'Battlefield']), zone(done, who), done.stack]).toEqual([['Geode Golem', 'Jasmine Boreal'], [false, 1], []]);
    expect(said(done, /"Geode Golem": \w+ casts their commander from the command zone/)).toBe(true);
    expect(fallback(done)).toBe(false);
    // Cast once before: {2} more, an additional cost a free cast still pays (CR 903.8).
    const again = table(who, { tax: 1, lands: 3 });
    const paid = connect(again.s, who, again.golem, again.foe, 5);
    expect([names(paid[who + 'Battlefield']).at(-1), zone(paid, who), tapped(paid, who).filter(Boolean).length]).toEqual(['Jasmine Boreal', [false, 2], 2]);
    expect(said(paid, /\[Mana\] \w+ taps "Forest", "Forest" to pay \{2\}/)).toBe(true);
  });

  it('a tax it cannot pay keeps the commander in the command zone; a commander on the battlefield is not there to cast', () => {
    const broke = table('ai', { tax: 1, lands: 1 });
    const stays = connect(broke.s, 'ai', broke.golem, 'ai2', 5);
    expect([names(stays.aiBattlefield), zone(stays, 'ai'), tapped(stays, 'ai'), said(stays, /"Geode Golem": AI does not cast their commander/)]).toEqual([['Geode Golem', 'Forest'], [true, 1], [false], true]);
    const out = table('ai', { inZone: false });
    const none = connect(out.s, 'ai', out.golem, 'ai2', 5);
    expect([names(none.aiBattlefield), none.stack, said(none, /AI has no commander in the command zone/)]).toEqual([['Geode Golem'], [], true]);
  });

  it('the human is offered each commander waiting in the command zone, and casts one — paying its tax — or none', () => {
    const { s, golem } = table('player', { tax: 1, lands: 2, partner: true });
    const window = connect(s, 'player', golem, 'ai', 5);
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Geode Golem', sourceZone: 'Command', cleanup: 'stay' });
    expect(names(resolutionCastCandidates(window))).toEqual(['Jasmine Boreal', 'Isamaru, Hound of Konda']);
    const cast = castIt(window);
    expect([names(cast.playerBattlefield).at(-1), zone(cast, 'player'), tapped(cast, 'player'), cast.playerCommandZone.additional[0].inZone]).toEqual(['Jasmine Boreal', [false, 2], [true, true], true]);
    const kept = decline(window);
    expect([names(kept.playerBattlefield), zone(kept, 'player'), tapped(kept, 'player'), kept.stack]).toEqual([['Geode Golem', 'Forest', 'Forest'], [true, 1], [false, false], []]);
    expect(said(kept, /"Geode Golem": PLAYER does not cast their commander/)).toBe(true);
  });
});

describe("an engine seat's free counterspell (EDHREC cluster 531)", () => {
  it("is cast at an opponent's spell and never at its own, nor with no spell on the stack", () => {
    // Powerbalance reveals Counterspell (2) for an opponent's Grizzly Bears (2): the Bears is countered.
    const theirs = board('ai', { activePlayer: 'ai2', priorityPlayer: 'ai2', aiBattlefield: [card('Powerbalance', 'ai')], aiLibrary: deck('ai', ['Counterspell', 'Island']) }, 'main1');
    const countered = drain(cast(theirs, 'ai2', 'Grizzly Bears'));
    expect([names(countered.ai2Graveyard), names(countered.ai2Battlefield), names(countered.aiGraveyard), names(countered.aiLibrary)]).toEqual([['Grizzly Bears'], [], ['Counterspell'], ['Island']]);
    // Sunbird's Invocation reveals Counterspell over its controller's own Hill Giant: not cast.
    const own = board('ai', { aiBattlefield: [card("Sunbird's Invocation", 'ai')], aiLibrary: deck('ai', ['Counterspell', 'Forest', 'Island', 'Swamp', 'Plains']) }, 'main1');
    const kept = drain(cast(own, 'ai', 'Hill Giant'));
    expect([names(kept.aiBattlefield), kept.aiGraveyard, kept.aiLibrary.length, said(kept, /AI casts none of them; 4 cards go to the bottom in a random order/)]).toEqual([["Sunbird's Invocation", 'Hill Giant'], [], 5, true]);
  });
});
