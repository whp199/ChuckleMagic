// EDHREC cluster 396 — spell copies: a copy made red (Fork), a copy of the
// caster's own spell made twice when cast from a graveyard (Increasing
// Vengeance), a turn on which every instant and sorcery is copied by its
// caster (Bonus Round), and a tapped creature that copies its controller's
// first instant each turn and grows for each instant copied (Kalamax, the
// Stormsire). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spell-copies-396.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { cardColors } from '../colors';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const spell = (c, controller, extra = {}) => ({ instanceId: `stack_${c.instanceId}`, controller, card: c, ...extra });
const copiesOf = (s, name) => s.stack.filter(i => i.isCopy && i.card?.name === name);
const lostBy = (s, seats) => seats.reduce((n, f) => n + 40 - s[f + 'Life'], 0);

describe('spell copies (EDHREC cluster 396)', () => {
  it.each(ENGINE)('%s: Fork copies an instant or sorcery spell, and the copy is red', who => {
    const [foe] = foesOf(who);
    const opt = spell(card('Opt', foe), foe);
    const fork = card('Fork', who);
    let s = board(who, { stack: [opt], [who + 'Hand']: [fork], [who + 'ManaPool']: pool({ R: 2 }) });
    s = act(s, who, { type: 'CAST_SPELL', cardId: fork.instanceId, targetCardId: opt.instanceId });
    s = resolveTop(s);
    const [copy] = copiesOf(s, 'Opt');
    expect(copy?.controller).toBe(who);
    expect([...cardColors(copy.card)]).toEqual(['red']);
    expect([...cardColors(s.stack.find(i => i.instanceId === opt.instanceId).card)]).toEqual(['blue']);
  });

  it.each(ENGINE)("%s: Increasing Vengeance copies its caster's spell once from the hand and twice from the graveyard", who => {
    const [foe] = foesOf(who);
    const ownBolt = () => spell(card('Lightning Bolt', who), who, { targetCardId: foe });
    const iv = card('Increasing Vengeance', who), bolt = ownBolt();
    let s = act(board(who, { stack: [bolt], [who + 'Hand']: [iv], [who + 'ManaPool']: pool({ R: 2 }) }), who, { type: 'CAST_SPELL', cardId: iv.instanceId, targetCardId: bolt.instanceId });
    expect(copiesOf(resolveTop(s), 'Lightning Bolt')).toHaveLength(1);
    const buried = card('Increasing Vengeance', who), bolt2 = ownBolt();
    s = act(board(who, { stack: [bolt2], [who + 'Graveyard']: [buried], [who + 'ManaPool']: pool({ R: 2, C: 3 }) }), who,
      { type: 'CAST_SPELL', cardId: buried.instanceId, graveyardMode: 'printed-flashback', targetCardId: bolt2.instanceId });
    expect(s.stack.find(i => i.card?.name === 'Increasing Vengeance')?.castFrom).toBe('graveyard');
    expect(copiesOf(resolveTop(s), 'Lightning Bolt')).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Bonus Round makes each player copy the instants and sorceries they cast this turn', who => {
    const [foe] = foesOf(who);
    const round = card('Bonus Round', who);
    const s = drain(act(board(who, { [who + 'Hand']: [round], [who + 'ManaPool']: pool({ R: 2, C: 1 }) }), who, { type: 'CAST_SPELL', cardId: round.instanceId }));
    expect(s.turnSpellCopies).toHaveLength(1);
    const shock = card('Shock', who);
    const cast = act({ ...s, [who + 'Hand']: [shock], [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: foe });
    expect(cast.stack.some(i => i.card?.copyInstruction?.kind === 'nextCast' && i.controller === who)).toBe(true);
    expect(lostBy(drain(cast), foesOf(who))).toBe(4);
  });

  it.each(ENGINE)("%s: Kalamax, tapped, copies its controller's first instant each turn and grows for the copy", who => {
    const [foe] = foesOf(who);
    const kalamax = card('Kalamax, the Stormsire', who, { tapped: true });
    const shock = card('Shock', who);
    const s = board(who, { [who + 'Battlefield']: [kalamax], [who + 'Hand']: [shock], [who + 'ManaPool']: pool({ R: 1 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: foe }));
    expect(lostBy(done, foesOf(who))).toBe(4);
    expect(normalizeCounters(done[who + 'Battlefield'].find(c => c.instanceId === kalamax.instanceId))['+1/+1']).toBe(1);
    const idle = drain(act({ ...s, [who + 'Battlefield']: [{ ...kalamax, tapped: false }] }, who, { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: foe }));
    expect(lostBy(idle, foesOf(who))).toBe(2);
  });
});
