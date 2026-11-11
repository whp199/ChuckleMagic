import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-copies-332.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, cloneShapeOf } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, applyCloneOnto } from '../mutations';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const enter = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
// EDHREC cluster 537 — a kick is the cast's (CR 702.33d): a kicked permanent
// enters by resolving as the spell that was kicked, never by a put.
const resolveCast = (s, who, c) => ({ ...s, [who + 'Hand']: s[who + 'Hand'].filter(x => x.instanceId !== c.instanceId),
  stack: [...s.stack, { instanceId: `stack_${c.instanceId}`, card: c, controller: who, targetCardId: null, countered: false }] });

describe('the reads (EDHREC cluster 332)', () => {
  it('reads each copy', () => {
    const relic = compileAbilities(card('Skyclave Relic', 'ai')).find(a => a.kind === 'triggered');
    expect(relic).toMatchObject({ interveningIf: { kind: 'subjectKicked' }, effects: [{ kind: 'tokenCopyOfSelf', amount: 2, tapped: true }] });
    expect(compileAbilities(card('Nullpriest of Oblivion', 'ai')).find(a => a.kind === 'triggered')).toMatchObject({ interveningIf: { kind: 'subjectKicked' }, effects: [{ kind: 'reanimate' }] });
    const sarkhan = compileAbilities(card('Sarkhan, Soul Aflame', 'ai')).find(a => a.kind === 'triggered');
    expect(sarkhan.effects).toMatchObject([{ kind: 'becomeCopyOfSubject', legendary: true, untilEndOfTurn: true, optional: true }]);
    expect(cloneShapeOf(card("Machine God's Effigy", 'ai'))).toMatchObject({ artifactOnly: true, addedAbilities: ['{T}: Add {U}.'] });
    expect(cloneShapeOf(card('Flesh Duplicate', 'ai'))).toMatchObject({ vanishingIfAbsent: 3 });
    expect(cloneShapeOf(card("Estrid's Invocation", 'ai'))).toMatchObject({ filter: 'enchantment', scope: 'own' });
  });
});

describe('copies (EDHREC cluster 332)', () => {
  it.each(ENGINE)('%s: a kicked Skyclave Relic makes two tapped copies of itself, an unkicked one none', who => {
    const relic = card('Skyclave Relic', who, { isKicked: true });
    const s = drain(resolveCast(board(who, { [who + 'Hand']: [relic] }), who, relic));
    const copies = s[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Skyclave Relic');
    expect(copies).toHaveLength(2);
    expect(copies.every(c => c.tapped)).toBe(true);
    const plain = card('Skyclave Relic', who);
    const t = drain(enter(board(who, { [who + 'Hand']: [plain] }), who, plain));
    expect(t[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: a kicked Nullpriest of Oblivion returns a creature card, an unkicked one nothing', who => {
    const kicked = card('Nullpriest of Oblivion', who, { isKicked: true }), giant = card('Hill Giant', who);
    const s = drain(resolveCast(board(who, { [who + 'Hand']: [kicked], [who + 'Graveyard']: [giant] }), who, kicked));
    // Put onto the battlefield with the same stamp, it was not kicked: nothing returns.
    const put = card('Nullpriest of Oblivion', who, { isKicked: true }), wurm = card('Hill Giant', who);
    expect(on(drain(enter(board(who, { [who + 'Hand']: [put], [who + 'Graveyard']: [wurm] }), who, put)), who, wurm)).toBeUndefined();
    expect(on(s, who, giant)).toBeTruthy();
    const plain = card('Nullpriest of Oblivion', who), bears = card('Grizzly Bears', who);
    const t = drain(enter(board(who, { [who + 'Hand']: [plain], [who + 'Graveyard']: [bears] }), who, plain));
    expect(on(t, who, bears)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Sarkhan, Soul Aflame becomes a legendary copy of the Dragon that entered, keeping its name", who => {
    const sarkhan = card('Sarkhan, Soul Aflame', who), dragon = card('Shivan Dragon', who);
    const s = drain(enter(board(who, { [who + 'Battlefield']: [sarkhan], [who + 'Hand']: [dragon] }), who, dragon));
    const me = on(s, who, sarkhan);
    expect(me.name).toBe('Sarkhan, Soul Aflame');
    expect(effectiveTypeLine(me, computeStatics(s))).toMatch(/^Legendary Creature — Dragon/);
    expect(Number(me.power)).toBe(5);
    expect(hasKeywordWithStatics(me, 'flying', computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: Machine God's Effigy copies a creature as an artifact that taps for {U}", who => {
    const giant = card('Hill Giant', foeOf(who)), effigy = card("Machine God's Effigy", who);
    const copy = applyCloneOnto(effigy, giant, cloneShapeOf(effigy));
    expect(copy.name).toBe('Hill Giant');
    expect(copy.typeLine).toBe('Artifact');
    expect(copy.rulesText).toMatch(/\{T\}: Add \{U\}\./);
  });

  it.each(ENGINE)('%s: Flesh Duplicate gains vanishing 3 and its time counters when the copied creature has none', who => {
    const giant = card('Hill Giant', foeOf(who)), duplicate = card('Flesh Duplicate', who);
    const copy = applyCloneOnto(duplicate, giant, cloneShapeOf(duplicate));
    expect(copy.name).toBe('Hill Giant');
    expect(copy.rulesText).toMatch(/Vanishing 3/);
    expect(copy.counters.time).toBe(3);
  });

  it.each(ENGINE)("%s: Estrid's Invocation's copy keeps its upkeep flicker", who => {
    const arena = card('Phyrexian Arena', who), invocation = card("Estrid's Invocation", who);
    const copy = applyCloneOnto(invocation, arena, cloneShapeOf(invocation));
    expect(copy.name).toBe('Phyrexian Arena');
    const upkeep = compileAbilities(copy).filter(a => a.kind === 'triggered' && /upkeep/i.test(a.trigger || ''));
    expect(upkeep.some(a => a.effects.some(e => e.kind === 'exileReturnSelf' && e.optional))).toBe(true);
  });
});

const foeOf = who => SEATS.find(s => s !== who);

describe('the human decides (EDHREC cluster 332)', () => {
  it("chooses whether Sarkhan becomes the copy", () => {
    const sarkhan = card('Sarkhan, Soul Aflame', 'player'), dragon = card('Shivan Dragon', 'player');
    const entered = enter(human(board('player', { playerBattlefield: [sarkhan], playerHand: [dragon] }), 'player'), 'player', dragon);
    const r = resolveScriptedItem(entered, entered.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'mayGate' });
  });
});
