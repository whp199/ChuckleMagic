import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-token-copies-300.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { turnOrdinal } from '../phases';
import { effectiveStats, computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, type, power, toughness, extra = {}) => ({ name, typeLine: `Token Creature — ${type}`, power: String(power), toughness: String(toughness),
  rulesText: '', manaCost: '', cmc: 0, isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const copiesOf = (s, who, name) => s[who + 'Battlefield'].filter(c => c.isToken && c.name === name);
const hasty = c => /\bhaste\b/i.test(JSON.stringify(c));
const endStep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'end', phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 300)', () => {
  const effectsOf = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.kind) || re.test(a.raw || '') || re.test(a.trigger || '')).effects;
  it('reads each copy for the turn', () => {
    expect(effectsOf('Flameshadow Conjuring', /enters/)).toMatchObject([{ kind: 'payGate', manaCost: '{R}' },
      { kind: 'ifYouDo', then: [{ kind: 'tokenCopyOfSubject' }, { kind: 'lastTokenKeywords', keywords: ['haste'] }, { kind: 'lastTokenAtNextEndStep', action: 'exile' }] }]);
    expect(effectsOf('Devastating Onslaught', /spell/)).toMatchObject([{ kind: 'tokenCopyOfTarget', amount: 'X', xFrom: { kind: 'spellX' }, target: 'artifact or creature you control' },
      { kind: 'lastTokenKeywords', untilEndOfTurn: true }, { kind: 'lastTokenAtNextEndStep', action: 'sacrifice', plural: true }]);
    expect(effectsOf('Rionya, Fire Dancer', /combat/)).toMatchObject([{ kind: 'tokenCopyOfTarget', amount: 'X', target: 'another creature you control',
      xFrom: { kind: 'plus', n: 1, of: { kind: 'instantSorceryCastThisTurn' } } }, { kind: 'lastTokenKeywords', keywords: ['haste'] }, { kind: 'lastTokenAtNextEndStep', action: 'exile', plural: true }]);
    expect(effectsOf('Twinflame', /any number/)).toMatchObject([{ kind: 'fixedTargets', action: 'copyTokens', min: 0, ownSideOnly: true, copies: 1, exceptKeywords: ['haste'], atNextEndStep: 'exile' }]);
    expect(effectsOf('Redoubled Stormsinger', /attacks/)).toMatchObject([{ kind: 'tokenCopyEachToken', creatureOnly: true, enteredThisTurn: true, tappedAttacking: true },
      { kind: 'lastTokenAtNextEndStep', action: 'sacrifice', plural: true }]);
    expect(effectsOf('Mimic Vat', /dies/)).toMatchObject([{ kind: 'imprintDyingCard', optional: true }]);
    expect(effectsOf('Mimic Vat', /activated/)).toMatchObject([{ kind: 'tokenCopyOfLinkedExile' }, { kind: 'lastTokenKeywords', keywords: ['haste'] }, { kind: 'lastTokenAtNextEndStep', action: 'exile' }]);
  });
});

describe('token copies for the turn (EDHREC cluster 300)', () => {
  it.each(ENGINE)("%s: Flameshadow Conjuring pays {R} as a Hill Giant enters: a hasty copy, exiled at the end step", who => {
    const conjuring = card('Flameshadow Conjuring', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [conjuring], [who + 'Hand']: [giant], [who + 'ManaPool']: pool({ R: 1 }) });
    const s = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    const [copy] = copiesOf(s, who, 'Hill Giant');
    expect(copy).toBeTruthy();
    expect(hasty(copy)).toBe(true);
    expect(s[who + 'ManaPool'].R).toBe(0);
    expect(copiesOf(endStep(s), who, 'Hill Giant')).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Devastating Onslaught for X=2 makes two hasty copies of the Hill Giant, sacrificed at the end step", who => {
    const onslaught = card('Devastating Onslaught', who), giant = card('Hill Giant', who);
    const s = drain(act(board(who, { [who + 'Hand']: [onslaught], [who + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ R: 1, C: 4 }) }), who,
      { type: 'CAST_SPELL', cardId: onslaught.instanceId, xValue: 2, targetCardId: giant.instanceId }));
    const copies = copiesOf(s, who, 'Hill Giant');
    expect(copies).toHaveLength(2);
    expect(copies.every(hasty)).toBe(true);
    const e = endStep(s);
    expect(copiesOf(e, who, 'Hill Giant')).toHaveLength(0);
    expect(e[who + 'Battlefield'].some(c => c.instanceId === giant.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Rionya makes one plus two copies at the beginning of combat after two instants, exiled at the end step", who => {
    const rionya = card('Rionya, Fire Dancer', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [rionya, giant], spellsCastThisTurn: { [who]: { all: 2, noncreature: 2, instantSorcery: 2 } } });
    const s = drain(beginPhaseTriggers({ ...s0, currentPhase: 'beginCombat', phaseTriggersFiredFor: null }));
    const copies = copiesOf(s, who, 'Hill Giant');
    expect(copies).toHaveLength(3);
    expect(copies.every(hasty)).toBe(true);
    expect(copiesOf(s, who, 'Rionya, Fire Dancer')).toHaveLength(0);
    expect(copiesOf(endStep(s), who, 'Hill Giant')).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Twinflame on two creatures costs {2}{R} more and copies each with haste until the end step", who => {
    const twinflame = card('Twinflame', who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', who);
    const s = drain(act(board(who, { [who + 'Hand']: [twinflame], [who + 'Battlefield']: [giant, bears], [who + 'ManaPool']: pool({ R: 2, C: 3 }) }), who,
      { type: 'CAST_SPELL', cardId: twinflame.instanceId, targetCardIds: [giant.instanceId, bears.instanceId] }));
    expect(copiesOf(s, who, 'Hill Giant')).toHaveLength(1);
    expect(copiesOf(s, who, 'Grizzly Bears')).toHaveLength(1);
    expect(hasty(copiesOf(s, who, 'Grizzly Bears')[0])).toBe(true);
    expect(s[who + 'ManaPool']).toMatchObject({ R: 0, C: 0 });
    const e = endStep(s);
    expect(copiesOf(e, who, 'Hill Giant')).toHaveLength(0);
    expect(copiesOf(e, who, 'Grizzly Bears')).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Redoubled Stormsinger copies the creature token that entered this turn, tapped and attacking, sacrificed at the end step", who => {
    const foe = foeOf(who), singer = card('Redoubled Stormsinger', who, { attacking: true, attackingPlayer: foe, tapped: true });
    const s0 = board(who, { currentPhase: 'declareAttackers' });
    const fresh = token(who, 'Goblin Token', 'Goblin', 1, 1, { enteredTurn: turnOrdinal(s0) }), old = token(who, 'Elf Token', 'Elf', 1, 1);
    const s1 = { ...s0, [who + 'Battlefield']: [singer, fresh, old] };
    const s = drain(emitEvent(s1, { type: 'attack', controller: who, subject: singer, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const [copy] = copiesOf(s, who, 'Goblin Token').filter(c => c.instanceId !== fresh.instanceId);
    expect(copy).toMatchObject({ tapped: true, attacking: true });
    expect(copiesOf(s, who, 'Elf Token')).toHaveLength(1);
    const e = endStep(s);
    expect(copiesOf(e, who, 'Goblin Token')).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Nightmare Shepherd exiles the dying Hill Giant for a 1/1 Nightmare copy; Preston copies a creature that wasn't cast", who => {
    const shepherd = card('Nightmare Shepherd', who), giant = card('Hill Giant', who);
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [shepherd, giant] }), [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    const [nightmare] = copiesOf(s, who, 'Hill Giant');
    expect(nightmare).toBeTruthy();
    expect(effectiveStats(s, nightmare)).toMatchObject({ power: 1, toughness: 1 });
    expect(effectiveTypeLine(nightmare, computeStatics(s))).toMatch(/Giant.*Nightmare|Nightmare.*Giant/);
    expect(s[who + 'Exile'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    const preston = card('Preston, the Vanisher', who), bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who, { wasCast: true });
    const p = drain(applyMutations(board(who, { [who + 'Battlefield']: [preston], [who + 'Graveyard']: [bears] }), [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    const [illusion] = copiesOf(p, who, 'Grizzly Bears');
    expect(illusion).toBeTruthy();
    expect(effectiveStats(p, illusion)).toMatchObject({ power: 0, toughness: 1 });
    expect(effectiveTypeLine(illusion, computeStatics(p))).toMatch(/Illusion/);
    const cast = drain(act(board(who, { [who + 'Battlefield']: [preston], [who + 'Hand']: [elves], [who + 'ManaPool']: pool({ G: 1 }) }), who, { type: 'CAST_SPELL', cardId: elves.instanceId }));
    expect(cast[who + 'Battlefield'].some(c => c.name === 'Llanowar Elves' && !c.isToken)).toBe(true);
    expect(copiesOf(cast, who, 'Llanowar Elves')).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Mimic Vat exiles a dying Hill Giant, makes a hasty copy of it, and trades it for the next creature", who => {
    const foe = foeOf(who), vat = card('Mimic Vat', who), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe);
    const s0 = board(who, { [who + 'Battlefield']: [vat], [foe + 'Battlefield']: [giant, bears], [who + 'ManaPool']: pool({ C: 3 }) });
    const s1 = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    expect(s1[foe + 'Exile'].find(c => c.name === 'Hill Giant')?.exiledBy?.id).toBe(vat.instanceId);
    const vatCopy = compileAbilities(vat).find(a => a.kind === 'activated');
    const s2 = drain(act(s1, who, { type: 'ACTIVATE_ABILITY', cardId: vat.instanceId, abilityId: vatCopy.id }));
    const [copy] = copiesOf(s2, who, 'Hill Giant');
    expect(copy).toBeTruthy();
    expect(hasty(copy)).toBe(true);
    expect(copiesOf(endStep(s2), who, 'Hill Giant')).toHaveLength(0);
    const s3 = drain(applyMutations(s2, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    // The Grizzly Bears (mana value 2) is not worth the Hill Giant (4): declined.
    expect(s3[foe + 'Exile'].map(c => c.name)).toEqual(['Hill Giant']);
    expect(s3[foe + 'Graveyard'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    // A Serra Angel (5) is: the Giant goes to its owner's graveyard.
    const angel = card('Serra Angel', foe);
    const s4 = drain(applyMutations({ ...s3, [foe + 'Battlefield']: [...s3[foe + 'Battlefield'], angel] }, [{ type: 'MOVE_CARD', cardId: angel.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    expect(s4[foe + 'Exile'].map(c => c.name)).toEqual(['Serra Angel']);
    expect(s4[foe + 'Graveyard'].some(c => c.name === 'Hill Giant')).toBe(true);
  });
});
