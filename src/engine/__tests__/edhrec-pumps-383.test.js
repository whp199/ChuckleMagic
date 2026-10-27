// EDHREC cluster 383 — pumps until end of turn: a signed self pump by name
// (Charix, the Raging Isle), attacking creatures by their own count (Jazal
// Goldmane), every creature of a type (Bladewing the Risen), doubled power
// (Devilish Valet), a pump that waits on a Mouse (Might of the Meek), a target
// with a counter on it (Hidden Hideout) and a pump by the artifacts a cost
// tapped (Secluded Starforge). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-pumps-383.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const stats = (s, c) => effectiveStats(s, live(s, c));
const abilityOf = (s, c, kind) => activatableAbilities(c, computeStatics(s)).find(a => a.effects?.[0]?.kind === kind);

describe('pumps until end of turn (EDHREC cluster 383)', () => {
  it.each(ENGINE)('%s: Charix gets +X/-X for its controller\'s Islands', who => {
    const charix = card('Charix, the Raging Isle', who);
    const s = board(who, { [who + 'Battlefield']: [charix, card('Island', who), card('Island', who), card('Island', who)], [who + 'ManaPool']: pool({ C: 3 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: charix.instanceId, abilityId: abilityOf(s, charix, 'selfPump').id });
    expect(stats(done, charix)).toMatchObject({ power: 3, toughness: 14 });
  });

  it.each(ENGINE)("%s: Jazal Goldmane pumps each attacking creature by the number attacking", who => {
    const jazal = card('Jazal Goldmane', who), a = card('Grizzly Bears', who, { attacking: true }), b = card('Hill Giant', who, { attacking: true }), home = card('Grizzly Bears', who);
    const s = board(who, { currentPhase: 'declareBlockers', blocksDeclared: true, [who + 'Battlefield']: [jazal, a, b, home], [who + 'ManaPool']: pool({ W: 2, C: 3 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: jazal.instanceId, abilityId: abilityOf(s, jazal, 'massPump').id });
    expect(stats(done, a)).toMatchObject({ power: 4, toughness: 4 });
    expect(stats(done, b)).toMatchObject({ power: 5, toughness: 5 });
    expect(stats(done, home)).toMatchObject({ power: 2, toughness: 2 });
  });

  it.each(ENGINE)("%s: Bladewing the Risen pumps every Dragon, an opponent's too, and no Giant", who => {
    const [foe] = foesOf(who);
    const bladewing = card('Bladewing the Risen', who), theirs = card('Shivan Dragon', foe), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [bladewing, giant], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ B: 1, R: 1 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: bladewing.instanceId, abilityId: abilityOf(s, bladewing, 'massPump').id });
    expect(stats(done, bladewing)).toMatchObject({ power: 5, toughness: 5 });
    expect(stats(done, theirs)).toMatchObject({ power: 6, toughness: 6 });
    expect(stats(done, giant)).toMatchObject({ power: 3, toughness: 3 });
  });

  it.each(ENGINE)("%s: Devilish Valet doubles its power each time another creature enters under its controller's control", who => {
    const valet = card('Devilish Valet', who);
    let s = board(who, { [who + 'Battlefield']: [valet] });
    const enter = (st) => drain(applyMutations(st, [{ type: 'CREATE_TOKEN', controller: who, amount: 1, name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, color: 'white' }], who, { forceStackTriggers: true }));
    s = enter(s);
    expect(stats(s, valet).power).toBe(2);
    s = enter(s);
    expect(stats(s, valet).power).toBe(4);
  });

  it.each(ENGINE)('%s: Might of the Meek gives trample, and +1/+0 only while its caster controls a Mouse', who => {
    const without = () => { const bears = card('Grizzly Bears', who); const s = board(who, { [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 1 }), [who + 'Library']: [card('Island', who)] }); return { s, bears }; };
    const plain = without();
    const done = cast(plain.s, who, card('Might of the Meek', who), { targetCardId: plain.bears.instanceId });
    expect(stats(done, plain.bears)).toMatchObject({ power: 2, toughness: 2 });
    expect(hasKeywordWithStatics(live(done, plain.bears), 'trample', computeStatics(done))).toBe(true);
    const mouse = without();
    const withMouse = cast({ ...mouse.s, [who + 'Battlefield']: [...mouse.s[who + 'Battlefield'], card('Heartfire Hero', who)] }, who, card('Might of the Meek', who), { targetCardId: mouse.bears.instanceId });
    expect(stats(withMouse, mouse.bears)).toMatchObject({ power: 3, toughness: 2 });
  });

  it.each(ENGINE)("%s: valiant — Heartfire Hero counts only its controller's spells aimed at it, and only the first each turn", who => {
    const [foe] = foesOf(who);
    const hero = card('Heartfire Hero', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [hero, bears], [who + 'ManaPool']: pool({ R: 2 }), [who + 'Library']: [card('Island', who), card('Island', who)],
      [foe + 'ManaPool']: pool({ R: 1 }), [foe + 'Library']: [card('Island', foe)] });
    const counters = (st, c) => Number(live(st, c)?.counters?.['+1/+1'] || 0);
    // Another creature targeted: nothing for the Hero, nothing for the target.
    const other = cast(s, who, card('Might of the Meek', who), { targetCardId: bears.instanceId });
    expect([counters(other, hero), counters(other, bears)]).toEqual([0, 0]);
    // The Hero targeted twice in one turn: one counter.
    const once = cast(s, who, card('Might of the Meek', who), { targetCardId: hero.instanceId });
    expect(counters(once, hero)).toBe(1);
    expect(counters(cast(once, who, card('Might of the Meek', who), { targetCardId: hero.instanceId }), hero)).toBe(1);
    // An opponent's spell aimed at it: nothing.
    const theirs = cast({ ...s, activePlayer: foe, priorityPlayer: foe }, foe, card('Might of the Meek', foe), { targetCardId: hero.instanceId });
    expect(counters(theirs, hero)).toBe(0);
  });

  it.each(ENGINE)('%s: Hidden Hideout gives lifelink to a creature of its controller with a counter on it, never to one without', who => {
    const hideout = card('Hidden Hideout', who), marked = card('Grizzly Bears', who, { counters: { shield: 1 } }), bare = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [hideout, marked, bare], [who + 'ManaPool']: pool({ C: 2 }) });
    const ability = abilityOf(s, hideout, 'targetGrant');
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: hideout.instanceId, abilityId: ability.id, targetCardId: bare.instanceId })).toBe(false);
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: hideout.instanceId, abilityId: ability.id, targetCardId: marked.instanceId });
    expect(hasKeywordWithStatics(live(done, marked), 'lifelink', computeStatics(done))).toBe(true);
  });

  it.each(ENGINE)('%s: Secluded Starforge pumps by the number of artifacts its cost tapped', who => {
    const forge = card('Secluded Starforge', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [forge, bears, card('Sol Ring', who), card('Ornithopter', who)], [who + 'ManaPool']: pool({ C: 2 }) });
    const ability = abilityOf(s, forge, 'pumpX');
    expect(ability.timing).toBe('sorcery');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: forge.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    expect(stats(done, bears).power).toBe(4);
  });
});
