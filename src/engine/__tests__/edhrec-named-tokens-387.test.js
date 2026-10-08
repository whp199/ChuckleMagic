// EDHREC cluster 387 — named and chosen tokens: the Mutagen token (Michelangelo,
// Weirdness to 11; The Ooze), the Mutavault token (Mutable Explorer), the
// Everywhere land (Overlord of the Hauntwoods), a choice of Blood, Clue or Food
// (Transmutation Font), ten Humans when cast from a graveyard (Increasing
// Devotion), a Bear for each player with an artifact or enchantment (Fade from
// History) and a copy for every other player (Fractured Identity). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-named-tokens-387.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_nt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const plus = c => Number(normalizeCounters(c || {})['+1/+1'] || 0);
const tokensOf = (s, seat, re) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const enter = (s, who, c) => drain(emitEvent(s, { type: 'etb', controller: who, subject: c }, { forceStackTriggers: true }).state);
const abilityOf = (s, c, kind) => activatableAbilities(c, computeStatics(s)).find(a => a.effects?.[0]?.kind === kind);

describe('named and chosen tokens (EDHREC cluster 387)', () => {
  it.each(ENGINE)("%s: Michelangelo makes a Mutagen token, whose counter it grows by one", who => {
    const mikey = card('Michelangelo, Weirdness to 11', who), bears = card('Grizzly Bears', who);
    const s = enter(board(who, { [who + 'Battlefield']: [mikey, bears] }), who, mikey);
    const [mutagen] = tokensOf(s, who, /Mutagen/);
    expect(mutagen.typeLine).toBe('Token Artifact — Mutagen');
    const ready = { ...s, [who + 'ManaPool']: pool({ C: 1 }) };
    const done = act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: mutagen.instanceId, abilityId: abilityOf(ready, mutagen, 'counter').id, targetCardId: bears.instanceId });
    expect(live(done, mutagen)).toBeUndefined();
    expect(plus(live(done, bears))).toBe(2);
  });

  it.each(ENGINE)('%s: The Ooze makes a Mutagen token for each +1/+1 counter on a creature that leaves, and one as it exiles a graveyard card', who => {
    const [foe] = foesOf(who);
    const ooze = card('The Ooze', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2 } }), dead = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [ooze, bears], [foe + 'Graveyard']: [dead] });
    const gone = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(tokensOf(gone, who, /Mutagen/)).toHaveLength(2);
    const done = act(gone, who, { type: 'ACTIVATE_ABILITY', cardId: ooze.instanceId, abilityId: abilityOf(gone, ooze, 'exileTarget').id, targetCardId: dead.instanceId });
    expect(done[foe + 'Exile'].some(c => c.instanceId === dead.instanceId)).toBe(true);
    expect(tokensOf(done, who, /Mutagen/)).toHaveLength(3);
  });

  it.each(ENGINE)('%s: Mutable Explorer makes a tapped Mutavault token that animates as a 2/2', who => {
    const explorer = card('Mutable Explorer', who);
    const s = enter(board(who, { [who + 'Battlefield']: [explorer] }), who, explorer);
    const [vault] = tokensOf(s, who, /Mutavault/);
    expect(vault).toMatchObject({ name: 'Mutavault', typeLine: 'Token Land', tapped: true });
    const ready = { ...s, [who + 'ManaPool']: pool({ C: 1 }) };
    const done = act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: vault.instanceId, abilityId: abilityOf(ready, vault, 'animateSelf').id });
    expect(effectiveTypeLine(live(done, vault), computeStatics(done))).toMatch(/\bCreature\b/);
    expect(effectiveStats(done, live(done, vault))).toMatchObject({ power: 2, toughness: 2 });
  });

  it.each(ENGINE)('%s: Overlord of the Hauntwoods makes a tapped Everywhere land of every basic land type', who => {
    const overlord = card('Overlord of the Hauntwoods', who);
    const s = enter(board(who, { [who + 'Battlefield']: [overlord] }), who, overlord);
    const [everywhere] = tokensOf(s, who, /Everywhere/);
    expect(everywhere).toMatchObject({ name: 'Everywhere', tapped: true });
    for (const type of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) expect(everywhere.typeLine).toContain(type);
  });

  it.each(ENGINE)('%s: Transmutation Font creates its controller\'s choice of a Blood, Clue or Food token', who => {
    const font = card('Transmutation Font', who);
    const s = board(who, { [who + 'Battlefield']: [font] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: font.instanceId, abilityId: abilityOf(s, font, 'chooseOne').id });
    expect(tokensOf(done, who, /Blood|Clue|Food/)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Increasing Devotion makes five Humans from hand and ten by flashback', who => {
    const s = board(who, { [who + 'ManaPool']: pool({ W: 2, C: 7 }) });
    const fromHand = cast(s, who, card('Increasing Devotion', who));
    expect(tokensOf(fromHand, who, /Human/)).toHaveLength(5);
    const devotion = card('Increasing Devotion', who);
    const flashback = act({ ...s, [who + 'Graveyard']: [devotion] }, who, { type: 'CAST_SPELL', cardId: devotion.instanceId, graveyardMode: 'printed-flashback' });
    expect(tokensOf(flashback, who, /Human/)).toHaveLength(10);
  });

  it.each(ENGINE)('%s: Fade from History gives a Bear to each player with an artifact or enchantment, then destroys them all', who => {
    const [foe, other] = foesOf(who);
    const ring = card('Sol Ring', who), bears = card('Grizzly Bears', other), pacifism = card('Pacifism', foe, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [ring], [foe + 'Battlefield']: [pacifism], [other + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ G: 2, C: 2 }) });
    const done = cast(s, who, card('Fade from History', who));
    expect([who, foe, other].map(seat => tokensOf(done, seat, /Bear/).length)).toEqual([1, 1, 0]);
    expect(live(done, ring)).toBeUndefined();
    expect(live(done, pacifism)).toBeUndefined();
  });

  it.each(ENGINE)('%s: Fractured Identity exiles a permanent and every other player gets a copy of it', who => {
    const [foe, ...rest] = foesOf(who);
    const giant = card('Hill Giant', foe);
    const s = board(who, { [foe + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ W: 1, U: 1, C: 3 }) });
    const done = cast(s, who, card('Fractured Identity', who), { targetCardId: giant.instanceId });
    expect(done[foe + 'Exile'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect([who, ...rest].map(seat => tokensOf(done, seat, /Giant/).length)).toEqual([1, 1, 1]);
    expect(tokensOf(done, foe, /Giant/)).toHaveLength(0);
  });
});
