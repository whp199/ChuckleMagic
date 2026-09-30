import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-dieexile-228.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { stripUntilEndOfTurn } from '../temporary';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_de_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const treasure = owner => ({ instanceId: `${owner}_treasure_${++seq}`, owner, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true,
  rulesText: '{T}, Sacrifice this token: Add one mana of any color.', keywords: [], enteredAt: 1 });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const scopes = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []).filter(e => e.kind === 'dieExile').map(e => e.scope);
const at = (s, id) => ['Battlefield', 'Graveyard', 'Exile'].find(z => SEATS.some(seat => (s[seat + z] || []).some(c => c.instanceId === id)));

describe('exile it instead if it would die this turn', () => {
  it('reads the four scopes and folds nothing it cannot serve', () => {
    expect(scopes('Lava Coil')).toEqual(['target']);
    expect(scopes('Scorching Dragonfire')).toEqual(['target']);
    expect(scopes('Anger of the Gods')).toEqual(['damaged']);
    expect(scopes('Torch the Tower')).toEqual(['damaged']);
    expect(scopes('Malicious Malfunction')).toEqual(['all']);
    expect(scopes('Malicious Eclipse')).toEqual(['opponents']);
    ['Lava Coil', 'Anger of the Gods', 'Bleed Dry', 'Torch the Tower', "Red Sun's Zenith"].forEach(n => expect(compiledSpellEffects(card(n, 'ai')).length).toBeGreaterThan(0));
  });

  it.each(SEATS)('%s: Lava Coil exiles the Grizzly Bears it kills', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const coil = card('Lava Coil', who);
    const bears = card('Grizzly Bears', other(who));
    s[who + 'Hand'] = [coil]; s[other(who) + 'Battlefield'] = [bears]; s[who + 'ManaPool'] = pool({ R: 1, C: 1 });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: coil.instanceId, targetCardId: bears.instanceId }));
    expect(at(done, bears.instanceId)).toBe('Exile');
    expect(done[other(who) + 'Exile'].find(c => c.instanceId === bears.instanceId).exileIfDies).toBeUndefined();
  });

  it('a survivor stays marked for the turn: a later Lightning Bolt exiles it; the mark wears off in cleanup', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const coil = card('Lava Coil', 'ai');
    const bolt = card('Lightning Bolt', 'ai');
    const big = card('Grizzly Bears', 'ai3', { counters: { '+1/+1': 3 } });
    s.aiHand = [coil, bolt]; s.ai3Battlefield = [big]; s.aiManaPool = pool({ R: 3 });
    const hit = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: coil.instanceId, targetCardId: big.instanceId }));
    const marked = hit.ai3Battlefield.find(c => c.instanceId === big.instanceId);
    expect(marked.exileIfDies).toBe(true);
    expect(stripUntilEndOfTurn(marked).exileIfDies).toBeUndefined();
    const done = drain(act(hit, 'ai', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: big.instanceId }));
    expect(at(done, big.instanceId)).toBe('Exile');
  });

  it.each(SEATS)('%s: Anger of the Gods exiles every creature it kills and marks the survivor', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const anger = card('Anger of the Gods', who);
    const mine = card('Llanowar Elves', who);
    const theirs = card('Grizzly Bears', other(who));
    const big = card('Grizzly Bears', other(who), { counters: { '+1/+1': 2 } });
    s[who + 'Hand'] = [anger]; s[who + 'Battlefield'] = [mine]; s[other(who) + 'Battlefield'] = [theirs, big];
    s[who + 'ManaPool'] = pool({ R: 2, C: 1 });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: anger.instanceId }));
    expect(at(done, mine.instanceId)).toBe('Exile');
    expect(at(done, theirs.instanceId)).toBe('Exile');
    expect(done[other(who) + 'Battlefield'].find(c => c.instanceId === big.instanceId).exileIfDies).toBe(true);
  });

  it('Bleed Dry\'s -13/-13 death is an exile', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const bleed = card('Bleed Dry', 'ai2');
    const bears = card('Grizzly Bears', 'ai');
    s.ai2Hand = [bleed]; s.aiBattlefield = [bears]; s.ai2ManaPool = pool({ B: 2, C: 2 });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: bleed.instanceId, targetCardId: bears.instanceId }));
    expect(at(done, bears.instanceId)).toBe('Exile');
  });

  it('Malicious Malfunction exiles every dying creature this turn; Malicious Eclipse only the opponents\'', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const malf = card('Malicious Malfunction', 'ai');
    const mine = card('Grizzly Bears', 'ai');
    const theirs = card('Grizzly Bears', 'ai2');
    s.aiHand = [malf]; s.aiBattlefield = [mine]; s.ai2Battlefield = [theirs]; s.aiManaPool = pool({ B: 2, C: 1 });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: malf.instanceId }));
    expect(at(done, mine.instanceId)).toBe('Exile');
    expect(at(done, theirs.instanceId)).toBe('Exile');

    const e = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const eclipse = card('Malicious Eclipse', 'ai3');
    const own = card('Grizzly Bears', 'ai3');
    const opp = card('Grizzly Bears', 'player');
    e.ai3Hand = [eclipse]; e.ai3Battlefield = [own]; e.playerBattlefield = [opp]; e.ai3ManaPool = pool({ B: 2, C: 1 });
    const after = drain(act(e, 'ai3', { type: 'CAST_SPELL', cardId: eclipse.instanceId }));
    expect(at(after, own.instanceId)).toBe('Graveyard');
    expect(at(after, opp.instanceId)).toBe('Exile');
  });

  it('Torch the Tower\'s own paragraph: its 2 damage exiles a 2/2; bargained, its 3 exile a planeswalker', () => {
    const s = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const torch = card('Torch the Tower', 'player');
    const bears = card('Grizzly Bears', 'ai');
    s.playerHand = [torch]; s.aiBattlefield = [bears]; s.playerManaPool = pool({ R: 1 });
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: torch.instanceId, targetCardId: bears.instanceId }));
    expect(at(done, bears.instanceId)).toBe('Exile');

    const w = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const torch2 = card('Torch the Tower', 'player');
    const jace = card('Jace, the Mind Sculptor', 'ai2', { counters: { loyalty: 3 } });
    const t = treasure('player');
    w.playerHand = [torch2]; w.playerBattlefield = [t]; w.ai2Battlefield = [jace]; w.playerManaPool = pool({ R: 1 });
    const hit = drain(act(w, 'player', { type: 'CAST_SPELL', cardId: torch2.instanceId, targetCardId: jace.instanceId,
      additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(at(hit, jace.instanceId)).toBe('Exile');
  });

  it("Red Sun's Zenith: X damage exiles the creature it kills and the Zenith shuffles in", () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const zenith = card("Red Sun's Zenith", 'ai');
    const bears = card('Grizzly Bears', 'ai3');
    s.aiHand = [zenith]; s.ai3Battlefield = [bears]; s.aiManaPool = pool({ R: 1, C: 2 }); s.aiLibrary = [card('Mountain', 'ai')];
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: zenith.instanceId, targetCardId: bears.instanceId, xValue: 2 }));
    expect(at(done, bears.instanceId)).toBe('Exile');
    expect(done.aiLibrary.some(c => c.instanceId === zenith.instanceId)).toBe(true);
  });
});

describe('exile instead of dying — a modal mode', () => {
  it('Agate Assault\'s damage mode exiles the creature it kills', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const assault = card('Agate Assault', 'ai2');
    const bears = card('Grizzly Bears', 'ai3');
    s.ai2Hand = [assault]; s.ai3Battlefield = [bears]; s.ai2ManaPool = pool({ R: 1, C: 2 });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: assault.instanceId, chosenModes: [0], targetCardIds: [bears.instanceId] }));
    expect(at(done, bears.instanceId)).toBe('Exile');
  });
});
