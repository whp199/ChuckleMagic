import { describe, it, expect, vi, afterEach } from 'vitest';
import fixture from './fixtures/edhrec-coin-flips-287.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { ownsCoinModifier } from '../coins';
import * as gameEngine from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const abilities = name => compileAbilities(card(name, 'ai'));
const flipAbility = c => compileAbilities(c).find(a => ['activated', 'loyalty'].includes(a.kind) && a.effects?.[0]?.kind === 'coinFlip');
const activate = (s, who, c) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: flipAbility(c).id }));
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
// The coin, decided: each flip takes the next result; a run past the list loses.
const coins = (...results) => { let i = 0; return vi.spyOn(gameEngine, 'flipCoin').mockImplementation(() => (i < results.length ? results[i++] : false)); };
const coinLines = s => s.logHistory.filter(l => l.startsWith('[Coin]'));

afterEach(() => { vi.restoreAllMocks(); });

describe('the reads (EDHREC cluster 287)', () => {
  it('reads the flips, their branches and their payoffs', () => {
    const kinds = a => a.effects.map(e => e.kind === 'conditional' ? `${e.condition.kind}:${e.then.map(t => t.kind).join('+')}` : `${e.kind}${e.perFlipWon ? '*' : ''}`);
    expect(kinds(abilities('The Gold Saucer').filter(a => a.kind === 'activated')[0])).toEqual(['coinFlip', 'wonFlip:token']);
    expect(kinds(abilities('Krark, the Thumbless').find(a => a.kind === 'triggered'))).toEqual(['coinFlip', 'lostFlip:returnSubjectSpellToHand', 'wonFlip:copySpell+copyNewTargets']);
    expect(kinds(abilities('Crazed Firecat').find(a => a.kind === 'triggered'))).toEqual(['coinFlip', 'counter*']);
    expect(abilities('Crazed Firecat').find(a => a.kind === 'triggered').effects[0]).toMatchObject({ untilLose: true });
    expect(kinds(abilities('Mirror March').find(a => a.kind === 'triggered'))).toEqual(['coinFlip', 'tokenCopyOfSubject*', 'lastTokenKeywords', 'lastTokenAtNextEndStep']);
    expect(kinds(abilities('Okaun, Eye of Chaos').find(a => /coin flip/.test(a.trigger || '')))).toEqual(['doublePower']);
    expect(kinds(abilities('Molten Birth').find(a => a.kind === 'spell'))).toEqual(['token', 'coinFlip', 'wonFlip:returnNamedSelf']);
    expect(kinds(abilities('Mijae Djinn').find(a => a.kind === 'triggered'))).toEqual(['coinFlip', 'lostFlip:removeSelfFromCombat+tapSelf']);
    expect(abilities('Ral Zarek').filter(a => a.effects?.[0]?.kind === 'coinFlip')[0].effects).toMatchObject([{ kind: 'coinFlip', count: 5 }, { kind: 'extraTurn', perFlipWon: true, heads: true }]);
    expect(ownsCoinModifier(card("Krark's Thumb", 'ai'))).toBe(true);
  });
});

describe('flips and their payoffs (EDHREC cluster 287)', () => {
  it.each(ENGINE)("%s: The Gold Saucer's Treasure on a win, none on a loss; Chance Encounter and Tavern Scoundrel see the win", who => {
    const saucer = card('The Gold Saucer', who), scoundrel = card('Tavern Scoundrel', who), encounter = card('Chance Encounter', who);
    const s = board(who, { [who + 'Battlefield']: [saucer, scoundrel, encounter], [who + 'ManaPool']: pool({ C: 2 }) });
    coins(true);
    const won = activate(s, who, saucer);
    expect(coinLines(won).at(-1)).toMatch(/flips a coin for "The Gold Saucer": won\./);
    // The Saucer's Treasure, and two more from Tavern Scoundrel's trigger.
    expect(tokens(won, who, /Treasure/)).toHaveLength(3);
    expect(on(won, encounter.instanceId).counters?.luck).toBe(1);
    vi.restoreAllMocks();
    coins(false);
    const lost = activate(s, who, saucer);
    expect(coinLines(lost).at(-1)).toMatch(/: lost\./);
    expect(tokens(lost, who, /Treasure/)).toHaveLength(0);
    expect(on(lost, encounter.instanceId).counters?.luck || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Krark's Thumb keeps a won coin of two, and loses only when both are lost", who => {
    const saucer = card('The Gold Saucer', who), thumb = card("Krark's Thumb", who);
    const s = board(who, { [who + 'Battlefield']: [saucer, thumb], [who + 'ManaPool']: pool({ C: 2 }) });
    const spy = coins(false, true);
    const won = activate(s, who, saucer);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(tokens(won, who, /Treasure/)).toHaveLength(1);
    expect(coinLines(won).at(-1)).toMatch(/won \(Krark's Thumb: lost, won, one kept\)/);
    vi.restoreAllMocks();
    coins(false, false);
    const lost = activate(s, who, saucer);
    expect(tokens(lost, who, /Treasure/)).toHaveLength(0);
    expect(coinLines(lost).at(-1)).toMatch(/lost \(Krark's Thumb: lost, lost, one kept\)/);
  });

  it.each(ENGINE)('%s: Okaun doubles for each won flip; Zndrsplt draws for each; Crazed Firecat counts its wins', who => {
    const okaun = card('Okaun, Eye of Chaos', who);
    coins(true, true, false);
    const o = step(board(who, { [who + 'Battlefield']: [okaun] }), 'beginCombat', who);
    expect(coinLines(o).at(-1)).toMatch(/until losing one: won, won, lost — 2 won\./);
    expect(effectiveStats(o, on(o, okaun.instanceId))).toMatchObject({ power: 12, toughness: 12 });
    vi.restoreAllMocks();
    const zndrsplt = card('Zndrsplt, Eye of Wisdom', who);
    coins(true, true, true, false);
    const z0 = board(who, { [who + 'Battlefield']: [zndrsplt] });
    const z = step(z0, 'beginCombat', who);
    expect(z[who + 'Hand'].length - z0[who + 'Hand'].length).toBe(3);
    vi.restoreAllMocks();
    const firecat = card('Crazed Firecat', who);
    coins(true, true, false);
    const f = cast(board(who, { [who + 'Hand']: [firecat], [who + 'ManaPool']: pool({ R: 2, C: 5 }) }), who, firecat);
    expect(on(f, firecat.instanceId).counters['+1/+1']).toBe(2);
  });

  it.each(ENGINE)("%s: an opponent's Okaun doubles on this seat's win; nothing doubles on a loss", who => {
    const foe = foeOf(who), okaun = card('Okaun, Eye of Chaos', foe), saucer = card('The Gold Saucer', who);
    const s = board(who, { [who + 'Battlefield']: [saucer], [foe + 'Battlefield']: [okaun], [who + 'ManaPool']: pool({ C: 2 }) });
    coins(true);
    const won = activate(s, who, saucer);
    expect(effectiveStats(won, on(won, okaun.instanceId)).power).toBe(6);
    vi.restoreAllMocks();
    coins(false);
    const lost = activate(s, who, saucer);
    expect(effectiveStats(lost, on(lost, okaun.instanceId)).power).toBe(3);
  });

  it.each(ENGINE)("%s: Krark returns a lost Bolt to its owner's hand and copies a won one", who => {
    const foe = foeOf(who), krark = card('Krark, the Thumbless', who), bolt = card('Lightning Bolt', who);
    const s = board(who, { [who + 'Battlefield']: [krark], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) });
    coins(false);
    const lost = cast(s, who, bolt, { targetCardId: foe });
    expect(lost[foe + 'Life']).toBe(40);
    expect(lost[who + 'Hand'].map(c => c.instanceId)).toContain(bolt.instanceId);
    expect(lost.logHistory.some(l => /"Lightning Bolt" leaves the stack and returns to its owner's hand/.test(l))).toBe(true);
    vi.restoreAllMocks();
    coins(true);
    const won = cast(s, who, bolt, { targetCardId: foe });
    expect(won[foe + 'Life']).toBe(34);
    expect(won[who + 'Graveyard'].map(c => c.instanceId)).toContain(bolt.instanceId);
  });

  it.each(ENGINE)('%s: Mirror March copies the entering creature once per won flip, with haste, until the end step', who => {
    const march = card('Mirror March', who), bears = card('Grizzly Bears', who);
    coins(true, true, false);
    const s = cast(board(who, { [who + 'Battlefield']: [march], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 2 }) }), who, bears);
    const copies = s[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Grizzly Bears');
    expect(copies).toHaveLength(2);
    const st = computeStatics(s);
    expect(copies.every(c => hasKeywordWithStatics(c, 'haste', st))).toBe(true);
    const ended = step(s, 'end', who);
    expect(ended[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Grizzly Bears')).toHaveLength(0);
    expect(on(ended, bears.instanceId)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Stitch in Time, Sorcerer's Strongbox, Bottle of Suleiman and Molten Birth", who => {
    const stitch = card('Stitch in Time', who);
    coins(true);
    const t = cast(board(who, { [who + 'Hand']: [stitch], [who + 'ManaPool']: pool({ U: 1, R: 1, C: 1 }) }), who, stitch);
    expect(t.extraTurns).toHaveLength(1);
    vi.restoreAllMocks();
    const box = card("Sorcerer's Strongbox", who);
    coins(true);
    const b0 = board(who, { [who + 'Battlefield']: [box], [who + 'ManaPool']: pool({ C: 2 }) });
    const b = activate(b0, who, box);
    expect(on(b, box.instanceId)).toBeFalsy();
    expect(b[who + 'Hand'].length - b0[who + 'Hand'].length).toBe(3);
    vi.restoreAllMocks();
    const bottle = card('Bottle of Suleiman', who);
    coins(false);
    const lost = activate(board(who, { [who + 'Battlefield']: [bottle], [who + 'ManaPool']: pool({ C: 1 }) }), who, bottle);
    expect(lost[who + 'Life']).toBe(35);
    vi.restoreAllMocks();
    const bottle2 = card('Bottle of Suleiman', who);
    coins(true);
    const won = activate(board(who, { [who + 'Battlefield']: [bottle2], [who + 'ManaPool']: pool({ C: 1 }) }), who, bottle2);
    expect(tokens(won, who, /Djinn/)).toHaveLength(1);
    expect(won[who + 'Life']).toBe(40);
    vi.restoreAllMocks();
    const birth = card('Molten Birth', who);
    coins(true);
    const m = cast(board(who, { [who + 'Hand']: [birth], [who + 'ManaPool']: pool({ R: 2, C: 1 }) }), who, birth);
    expect(tokens(m, who, /Elemental/)).toHaveLength(2);
    expect(m[who + 'Hand'].map(c => c.instanceId)).toContain(birth.instanceId);
  });

  it.each(ENGINE)('%s: Mana Crypt, Scoria Wurm and Planar Chaos at upkeep; Planar Chaos counters a caster who loses', who => {
    const crypt = card('Mana Crypt', who), wurm = card('Scoria Wurm', who), chaos = card('Planar Chaos', who);
    coins(false, false, true);
    const u = step(board(who, { [who + 'Battlefield']: [crypt, wurm, chaos] }), 'upkeep', who);
    expect(coinLines(u)).toHaveLength(3);
    // Two losses and a win, in the order the triggers resolved: whichever two lost did their thing.
    const lostCrypt = u[who + 'Life'] === 37, lostWurm = !on(u, wurm.instanceId), lostChaos = !on(u, chaos.instanceId);
    expect([lostCrypt, lostWurm, lostChaos].filter(Boolean)).toHaveLength(2);
    if (lostWurm) expect(u[who + 'Hand'].map(c => c.instanceId)).toContain(wurm.instanceId);
    vi.restoreAllMocks();
    // Planar Chaos: the caster flips; an opponent who loses has the spell countered.
    const foe = foeOf(who), divination = card('Divination', foe);
    const c0 = { ...board(who, { [who + 'Battlefield']: [card('Planar Chaos', who)], [foe + 'Hand']: [divination], [foe + 'ManaPool']: pool({ U: 1, C: 2 }) }), priorityPlayer: foe };
    coins(false);
    const countered = cast(c0, foe, divination);
    expect(coinLines(countered).at(-1)).toMatch(new RegExp(`flips a coin for "Planar Chaos": lost`));
    expect(countered[foe + 'Graveyard'].map(c => c.instanceId)).toContain(divination.instanceId);
    expect(countered[foe + 'Hand']).toHaveLength(0);
    vi.restoreAllMocks();
    coins(true);
    const resolved = cast(c0, foe, divination);
    expect(resolved[foe + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Frenetic Efreet phases out or is sacrificed; Mijae Djinn leaves combat on a loss', who => {
    const efreet = card('Frenetic Efreet', who);
    coins(true);
    const out = activate(board(who, { [who + 'Battlefield']: [efreet] }), who, efreet);
    expect(on(out, efreet.instanceId)).toBeFalsy();
    expect(out[who + 'PhasedOut'].find(c => c.instanceId === efreet.instanceId)?.phasedOut).toBe(true);
    vi.restoreAllMocks();
    coins(false);
    const gone = activate(board(who, { [who + 'Battlefield']: [efreet] }), who, efreet);
    expect(on(gone, efreet.instanceId)).toBeFalsy();
    expect(gone[who + 'Graveyard'].map(c => c.instanceId)).toContain(efreet.instanceId);
    vi.restoreAllMocks();
    const foe = foeOf(who), djinn = card('Mijae Djinn', who);
    coins(false);
    const a = drain(act({ ...board(who, { [who + 'Battlefield']: [djinn] }), currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: djinn.instanceId, target: foe }] }));
    expect(on(a, djinn.instanceId)).toMatchObject({ attacking: false, tapped: true });
  });

  it.each(ENGINE)('%s: Ral Zarek flips five coins for extra turns; heads are nobody\'s win', who => {
    const ral = card('Ral Zarek', who, { counters: { loyalty: 7 } }), okaun = card('Okaun, Eye of Chaos', foeOf(who));
    coins(true, false, true, true, false);
    const s = activate(board(who, { [who + 'Battlefield']: [ral], [foeOf(who) + 'Battlefield']: [okaun] }), who, ral);
    expect(coinLines(s).at(-1)).toMatch(/flips 5 coins for "Ral Zarek": heads, tails, heads, heads, tails — 3 heads\./);
    expect(s.extraTurns).toHaveLength(3);
    expect(effectiveStats(s, on(s, okaun.instanceId)).power).toBe(3);
  });
});
