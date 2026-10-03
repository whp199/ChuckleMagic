import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-protection-types-271.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { canTarget, protectionFrom } from '../targeting';
import { asEntersChoice } from '../asEnters';
import { legalPlayerTargets } from '../playerProtection';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { blockPairError } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const lostBy = (s, seats) => seats.reduce((n, x) => n + (40 - s[x + 'Life']), 0);

describe('the reads (EDHREC cluster 271)', () => {
  it('reads protection from card types, printed and granted, and the next-cast instants', () => {
    expect(protectionFrom(card('Greensleeves, Maro-Sorcerer', 'ai'))).toEqual(expect.arrayContaining(['card type:planeswalker', 'creature type:Wizard']));
    expect(protectionFrom(card('Emrakul, the Promised End', 'ai'))).toContain('card type:instant');
    const bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai'), giant = card('Hill Giant', 'ai');
    const s = board('ai', { aiBattlefield: [bears, angel, giant,
      card('Sword of Wealth and Power', 'ai', { attachedTo: bears.instanceId, attachedToName: bears.name }),
      card('Spirit Mantle', 'ai', { attachedTo: angel.instanceId, attachedToName: angel.name }),
      card('Unquestioned Authority', 'ai', { attachedTo: giant.instanceId, attachedToName: giant.name })] });
    const statics = computeStatics(s);
    expect(protectionFrom(bears, statics)).toEqual(['card type:instant', 'card type:sorcery']);
    expect(protectionFrom(angel, statics)).toEqual(['card type:creature']);
    expect(protectionFrom(giant, statics)).toEqual(['card type:creature']);
    expect(asEntersChoice(card("Serra's Emissary", 'ai'))).toEqual({ kind: 'cardType', protects: true });
    expect(compiledSpellEffects(card('Galvanic Iteration', 'ai'))[0].effects).toMatchObject([{ kind: 'nextCastDelayed', effect: 'copy', mayRetarget: true }]);
    expect(compileAbilities(card('Twinferno', 'ai'))[0]).toMatchObject({ kind: 'modal', confidence: 'parsed', modes: [{ effects: [{ kind: 'nextCastDelayed' }] }, { effects: [{ kind: 'targetGrant' }] }] });
  });
});

describe('Sword of Wealth and Power: protection from instants and from sorceries (EDHREC cluster 271)', () => {
  it.each(ENGINE)('%s: the equipped creature is no target for Lightning Bolt or Flame Slash, and Pyroclasm deals it nothing', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), pyro = card('Prodigal Pyromancer', foe);
    const sword = card('Sword of Wealth and Power', who, { attachedTo: bears.instanceId, attachedToName: bears.name });
    const bolt = card('Lightning Bolt', foe), slash = card('Flame Slash', foe), clasm = card('Pyroclasm', foe);
    const s = board(foe, { [who + 'Battlefield']: [bears, sword], [foe + 'Battlefield']: [pyro], [foe + 'Hand']: [bolt, slash, clasm], [foe + 'ManaPool']: pool({ R: 3, C: 1 }) });
    const statics = computeStatics(s);
    expect(canTarget(bolt, foe, bears, who, statics)).toBe(false);
    expect(canTarget(slash, foe, bears, who, statics)).toBe(false);
    // A creature's ability is no instant: Prodigal Pyromancer may aim at it.
    expect(canTarget(pyro, foe, bears, who, statics)).toBe(true);
    const refused = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    expect(refused.stack.some(i => i.card.instanceId === bolt.instanceId && i.targetCardId === bears.instanceId)).toBe(false);
    const swept = drain(act(s, foe, { type: 'CAST_SPELL', cardId: clasm.instanceId }));
    expect(live(swept, bears.instanceId)?.damageMarked || 0).toBe(0);
    expect(live(swept, pyro.instanceId)).toBeFalsy();
  });
});

describe('protection from creatures (EDHREC cluster 271)', () => {
  it.each(ENGINE)('%s: Spirit Mantle — no creature blocks it, no creature ability aims at it, and a blocked attacker deals it nothing', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe), pyro = card('Prodigal Pyromancer', foe), bolt = card('Lightning Bolt', foe);
    const mantle = card('Spirit Mantle', who, { attachedTo: bears.instanceId, attachedToName: bears.name });
    const s = board(who, { [who + 'Battlefield']: [bears, mantle], [foe + 'Battlefield']: [giant, pyro] });
    const statics = computeStatics(s);
    expect(blockPairError({ ...bears, attacking: true }, giant, statics)).toMatch(/protection from creatures/);
    expect(canTarget(pyro, foe, bears, who, statics)).toBe(false);
    expect(canTarget(bolt, foe, bears, who, statics)).toBe(true);
    // It may still block: the Hill Giant's 3 damage is prevented, and the
    // Mantled 3/3 Bears kill it.
    const attacker = { ...giant, attacking: true, tapped: true, attackingPlayer: who, blockedBy: [bears.instanceId] };
    const blocked = { ...s, activePlayer: foe, priorityPlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true,
      [foe + 'Battlefield']: [attacker, pyro], [who + 'Battlefield']: [{ ...bears, blocking: giant.instanceId }, mantle] };
    const done = drain(resolveCombatDamageStep(finishBlockDeclarations(blocked)));
    expect(live(done, bears.instanceId)).toBeTruthy();
    expect(live(done, bears.instanceId).damageMarked || 0).toBe(0);
    expect(live(done, giant.instanceId)).toBeFalsy();
  });

  it('Greensleeves: a Wizard and a planeswalker cannot aim at it; Lightning Bolt can', () => {
    const sleeves = card('Greensleeves, Maro-Sorcerer', 'ai2'), pyro = card('Prodigal Pyromancer', 'ai'), chandra = card('Chandra, Torch of Defiance', 'ai'), bolt = card('Lightning Bolt', 'ai');
    const s = board('ai', { ai2Battlefield: [sleeves, card('Forest', 'ai2')], aiBattlefield: [pyro, chandra] });
    const statics = computeStatics(s);
    expect(canTarget(pyro, 'ai', sleeves, 'ai2', statics)).toBe(false);
    expect(canTarget(chandra, 'ai', sleeves, 'ai2', statics)).toBe(false);
    expect(canTarget(bolt, 'ai', sleeves, 'ai2', statics)).toBe(true);
  });
});

describe("Serra's Emissary (EDHREC cluster 271)", () => {
  it.each(ENGINE)('%s: names creature against a creature board; its controller and creatures then have protection from creatures', who => {
    const foe = foeOf(who), emissary = card("Serra's Emissary", who), bears = card('Grizzly Bears', who);
    const giant = card('Hill Giant', foe), pyro = card('Prodigal Pyromancer', foe), bolt = card('Lightning Bolt', foe);
    const s = board(who, { [who + 'Hand']: [emissary], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ W: 3, C: 4 }), [foe + 'Battlefield']: [giant, pyro] });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: emissary.instanceId }));
    expect(live(cast, emissary.instanceId)?.chosenType).toBe('Creature');
    const statics = computeStatics(cast);
    expect(protectionFrom(live(cast, bears.instanceId), statics)).toContain('card type:creature');
    expect(blockPairError({ ...live(cast, bears.instanceId), attacking: true }, giant, statics)).toMatch(/protection from creatures/);
    // The player half: no creature's ability aims at them; an instant still can.
    expect(legalPlayerTargets(cast, foe, pyro)).not.toContain(who);
    expect(legalPlayerTargets(cast, foe, bolt)).toContain(who);
    // Combat damage from a creature to them is prevented.
    const attacked = { ...cast, activePlayer: foe, priorityPlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true,
      [foe + 'Battlefield']: [{ ...giant, attacking: true, tapped: true, attackingPlayer: who, blockedBy: [] }, pyro] };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    expect(hit[who + 'Life']).toBe(40);
  });

  it('names what the opponents show, never its own deck; an instant-heavy graveyard names instant', () => {
    const emissary = card("Serra's Emissary", 'ai3');
    const s = board('ai3', { ai3Hand: [emissary], ai3ManaPool: pool({ W: 3, C: 4 }), ai3Battlefield: [card('Grizzly Bears', 'ai3'), card('Serra Angel', 'ai3')],
      aiGraveyard: [card('Lightning Bolt', 'ai'), card('Opt', 'ai'), card('Lightning Bolt', 'ai')], aiBattlefield: [card('Sol Ring', 'ai')] });
    const cast = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: emissary.instanceId }));
    expect(live(cast, emissary.instanceId)?.chosenType).toBe('Instant');
    expect(legalPlayerTargets(cast, 'ai', card('Lightning Bolt', 'ai'))).not.toContain('ai3');
  });
});

describe('Galvanic Iteration and Twinferno (EDHREC cluster 271)', () => {
  it.each(ENGINE)('%s: Galvanic Iteration resolves into the record, and the next Lightning Bolt is copied', who => {
    const foe = foeOf(who), galvanic = card('Galvanic Iteration', who), bolt = card('Lightning Bolt', who);
    const s = board(who, { [who + 'Hand']: [galvanic, bolt], [who + 'ManaPool']: pool({ U: 1, R: 2 }) });
    const resolved = drain(act(s, who, { type: 'CAST_SPELL', cardId: galvanic.instanceId }));
    expect(resolved.nextCastDelayed).toHaveLength(1);
    const cast = act({ ...resolved, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(cast.stack.filter(i => i.card.copyInstruction?.kind === 'nextCast')).toHaveLength(1);
    expect(lostBy(drain(cast), SEATS.filter(x => x !== who))).toBe(6);
  });

  it.each(ENGINE)('%s: Twinferno — the copy mode copies the next instant; the other mode grants double strike', who => {
    const foe = foeOf(who), inferno = card('Twinferno', who), bolt = card('Lightning Bolt', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [inferno, bolt], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 2, C: 1 }) });
    const copied = drain(act(s, who, { type: 'CAST_SPELL', cardId: inferno.instanceId, chosenModes: [0], targetCardIds: [] }));
    expect(copied.nextCastDelayed).toHaveLength(1);
    const cast = act({ ...copied, priorityPlayer: who, [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(lostBy(drain(cast), SEATS.filter(x => x !== who))).toBe(6);
    const struck = drain(act(s, who, { type: 'CAST_SPELL', cardId: inferno.instanceId, chosenModes: [1], targetCardIds: [bears.instanceId] }));
    expect(struck.nextCastDelayed || []).toHaveLength(0);
    expect(hasKeywordWithStatics(live(struck, bears.instanceId), 'double strike', computeStatics(struck))).toBe(true);
  });
});
