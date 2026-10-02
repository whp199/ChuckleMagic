import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mana-and-top-permissions-262.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { canCastFromTop } from '../libraryCasting';
import { canPlayLandsFromTop } from '../../services/triggers';
import { solveManaPayment, parseManaCost } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('spending mana as though it were any color (EDHREC cluster 262)', () => {
  it('reads the standing permissions as statics', () => {
    expect(compileAbilities(card('Chromatic Orrery', 'ai'))[0]).toMatchObject({ kind: 'static' });
    expect(compileAbilities(card('Mycosynth Lattice', 'ai')).at(-1)).toMatchObject({ kind: 'static' });
  });

  it.each(ENGINE)('%s: Chromatic Orrery lets colorless mana cast Lightning Bolt; without it the cast is refused', who => {
    const bolt = card('Lightning Bolt', who), orrery = card('Chromatic Orrery', who), bears = card('Grizzly Bears', foeOf(who));
    const s = board(who, { [who + 'Hand']: [bolt], [who + 'Battlefield']: [{ ...orrery, tapped: true }], [who + 'ManaPool']: pool({ C: 1 }), [foeOf(who) + 'Battlefield']: [bears] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId }));
    expect(done[foeOf(who) + 'Graveyard'].map(c => c.instanceId)).toContain(bears.instanceId);
    const without = act({ ...s, [who + 'Battlefield']: [] }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    expect(without[who + 'Hand'].map(c => c.instanceId)).toContain(bolt.instanceId);
  });

  it('Mycosynth Lattice on an opponent\'s board lets every player spend mana as any color; Orrery only its controller', () => {
    const lattice = card('Mycosynth Lattice', 'ai2'), orrery = card('Chromatic Orrery', 'ai2');
    const red = parseManaCost('{R}'), colorless = pool({ C: 1 });
    expect(solveManaPayment(red, colorless, [], 0, { battlefield: [], opponentBattlefields: [[lattice]] }).ok).toBe(true);
    expect(solveManaPayment(red, colorless, [], 0, { battlefield: [], opponentBattlefields: [[orrery]] }).ok).toBe(false);
    expect(solveManaPayment(red, colorless, [], 0, { battlefield: [orrery] }).ok).toBe(true);
    expect(solveManaPayment(parseManaCost('{C}'), pool({ R: 1 }), [], 0, { battlefield: [orrery] }).ok).toBe(false);
  });
});

describe('casting from the top of the library (EDHREC cluster 262)', () => {
  it('Crystal Skull lets historic spells and lands come from the top, and nothing else', () => {
    const skull = card('Crystal Skull, Isu Spyglass', 'ai'), isamaru = card('Isamaru, Hound of Konda', 'ai'), bears = card('Grizzly Bears', 'ai');
    const citadel = card('Darksteel Citadel', 'ai'), forest = card('Forest', 'ai');
    const s = board('ai', { aiBattlefield: [skull], aiLibrary: [isamaru, bears] });
    expect(canCastFromTop(s, isamaru, 'ai')).toBe(true);
    expect(canCastFromTop({ ...s, aiLibrary: [bears] }, bears, 'ai')).toBe(false);
    expect(canPlayLandsFromTop([skull], citadel)).toBe(true);
    expect(canPlayLandsFromTop([skull], forest)).toBe(false);
    const done = drain(act({ ...s, aiManaPool: pool({ W: 1 }) }, 'ai', { type: 'CAST_SPELL', cardId: isamaru.instanceId }));
    expect(live(done, isamaru.instanceId)).toBeTruthy();
  });

  it.each(ENGINE)('%s: Augur of Autumn casts creatures from the top only with three different powers among its creatures', who => {
    const augur = card('Augur of Autumn', who), bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who), giant = card('Hill Giant', who), angel = card('Serra Angel', who);
    const s = board(who, { [who + 'Battlefield']: [augur, bears], [who + 'Library']: [angel, ...board(who)[who + 'Library']] });
    expect(canCastFromTop(s, angel, who)).toBe(false);
    const coven = { ...s, [who + 'Battlefield']: [augur, bears, elves, giant] };
    expect(canCastFromTop(coven, angel, who)).toBe(true);
    const done = drain(act({ ...coven, [who + 'ManaPool']: pool({ W: 2, C: 3 }) }, who, { type: 'CAST_SPELL', cardId: angel.instanceId }));
    expect(live(done, angel.instanceId)).toBeTruthy();
    expect(canPlayLandsFromTop([augur], card('Forest', who))).toBe(true);
  });
});
