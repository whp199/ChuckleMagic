import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-damage-364.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resolveCombatDamageStep } from '../combatDamage';
import { collectReplacements, hasReplacementEffect } from '../replacements';
import { clearCleanupEffects } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dmg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const field = (s, who) => s[who + 'Battlefield'];
const live = (s, who, c) => field(s, who).find(x => x.instanceId === c.instanceId);
const lost = (s, seat) => 40 - s[seat + 'Life'];
// A noncombat Lightning Bolt from `from` at a player (`seat`) or a creature (`target`).
const boltPlayer = (s, from, seat) => drain(applyMutations(s, [{ type: 'CHANGE_LIFE', target: seat, amount: -3, isDamage: true, sourceCard: card('Lightning Bolt', from), sourceSide: from }], from));
const boltCreature = (s, from, target) => drain(applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: target.instanceId, amount: 3, sourceCard: card('Lightning Bolt', from), sourceSide: from, sourceName: 'Lightning Bolt' }], from));
// `foe` attacks `who` with `attackers`, unblocked.
const swing = (foe, who, attackers, whoField) => drain(resolveCombatDamageStep(board(foe, { currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(s => [s, true])),
  [foe + 'Battlefield']: attackers.map(a => ({ ...a, attacking: true, attackingPlayer: who, tapped: true, blockedBy: [] })), [who + 'Battlefield']: whoField })));

describe('the reads (EDHREC cluster 364)', () => {
  it('reads each line as a replacement, and a redirection only while the Aura or Equipment is on a creature', () => {
    for (const name of ['Pariah', "Pariah's Shield", 'With Great Power . . .', 'Ancient Adamantoise', 'Fiendish Duo', 'Temple Altisaur', 'Anti-Venom, Horrifying Healer', 'Angel of Suffering'])
      expect(hasReplacementEffect(card(name, 'ai')), name).toBe(true);
    const bears = card('Grizzly Bears', 'ai');
    const attached = collectReplacements(board('ai', { aiBattlefield: [bears, card('Pariah', 'ai', { attachedTo: bears.instanceId })] }));
    expect(attached).toContainEqual(expect.objectContaining({ mode: 'redirect', scope: 'playerOnly', reward: expect.objectContaining({ cardId: bears.instanceId }) }));
    expect(collectReplacements(board('ai', { aiBattlefield: [card('Pariah', 'ai')] })).some(r => r.mode === 'redirect')).toBe(false);
  });
});

describe('damage dealt to a creature instead (EDHREC cluster 364)', () => {
  it.each(ENGINE)("%s: Pariah sends a Lightning Bolt at its controller to its creature, and an attacker's damage too", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who);
    const s = boltPlayer(board(who, { [who + 'Battlefield']: [bears, card('Pariah', who, { attachedTo: bears.instanceId })] }), foe, who);
    expect(lost(s, who)).toBe(0);
    expect(live(s, who, bears)).toBeUndefined();
    expect(s[who + 'Graveyard'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    const myr = card('Darksteel Myr', who);
    const hit = swing(foe, who, [card('Hill Giant', foe)], [myr, card('Pariah', who, { attachedTo: myr.instanceId })]);
    expect(lost(hit, who)).toBe(0);
    expect(live(hit, who, myr).damageMarked).toBe(3);
    const plain = swing(foe, who, [card('Hill Giant', foe)], [card('Darksteel Myr', who)]);
    expect(lost(plain, who)).toBe(3);
  });

  it.each(ENGINE)("%s: the redirected attacker keeps its lifelink and deathtouch; commander damage isn't dealt", who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', who);
    const hit = swing(foe, who, [card('Vampire Nighthawk', foe, { isCommander: true })], [wurm, card("Pariah's Shield", who, { attachedTo: wurm.instanceId })]);
    expect(lost(hit, who)).toBe(0);
    expect(hit[foe + 'Life']).toBe(42);
    expect(live(hit, who, wurm)).toBeUndefined();
    expect(Object.values(hit.commanderDamage?.[who] || {}).reduce((n, v) => n + (Number(v) || 0), 0)).toBe(0);
  });

  it.each(ENGINE)('%s: With Great Power . . . on its controller\'s creature takes the Bolt; Ancient Adamantoise takes damage to its controller and their other permanents, and keeps it through cleanup', who => {
    const foe = foeOf(who), giant = card('Hill Giant', who);
    const s = boltPlayer(board(who, { [who + 'Battlefield']: [giant, card('With Great Power . . .', who, { attachedTo: giant.instanceId })] }), foe, who);
    expect(lost(s, who)).toBe(0);
    expect(live(s, who, giant).damageMarked).toBe(3);
    const tortoise = card('Ancient Adamantoise', who), bears = card('Grizzly Bears', who);
    const t = board(who, { [who + 'Battlefield']: [tortoise, bears] });
    const atMe = boltPlayer(t, foe, who);
    expect(lost(atMe, who)).toBe(0);
    expect(live(atMe, who, tortoise).damageMarked).toBe(3);
    const atBears = boltCreature(atMe, foe, bears);
    expect(live(atBears, who, bears).damageMarked || 0).toBe(0);
    expect(live(atBears, who, tortoise).damageMarked).toBe(6);
    const atItself = boltCreature(t, foe, tortoise);
    expect(live(atItself, who, tortoise).damageMarked).toBe(3);
    const swept = clearCleanupEffects({ ...atBears, currentPhase: 'end' });
    expect(live(swept, who, tortoise).damageMarked).toBe(6);
    const wurm = card('Craw Wurm', who);
    const plain = boltCreature(board(who, { [who + 'Battlefield']: [wurm] }), foe, wurm);
    expect(live(plain, who, wurm).damageMarked).toBe(3);
    expect(live(clearCleanupEffects({ ...plain, currentPhase: 'end' }), who, wurm).damageMarked || 0).toBe(0);
  });
});

describe('damage prevented, doubled and capped (EDHREC cluster 364)', () => {
  it.each(ENGINE)("%s: Fiendish Duo doubles damage to an opponent but not to an opponent's creature", who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Fiendish Duo', who)], [foe + 'Battlefield']: [wurm] });
    expect(lost(boltPlayer(s, who, foe), foe)).toBe(6);
    expect(lost(boltPlayer(s, foe, who), who)).toBe(3);
    expect(live(boltCreature(s, who, wurm), foe, wurm).damageMarked).toBe(3);
  });

  it.each(ENGINE)('%s: Temple Altisaur lets 1 damage through to another Dinosaur, not to itself', who => {
    const foe = foeOf(who), dreadmaw = card('Colossal Dreadmaw', who), temple = card('Temple Altisaur', who);
    const s = board(who, { [who + 'Battlefield']: [temple, dreadmaw] });
    expect(live(boltCreature(s, foe, dreadmaw), who, dreadmaw).damageMarked).toBe(1);
    expect(live(boltCreature(s, foe, temple), who, temple).damageMarked).toBe(3);
  });

  it.each(ENGINE)('%s: Anti-Venom turns damage into +1/+1 counters; Angel of Suffering mills twice the damage', who => {
    const foe = foeOf(who), venom = card('Anti-Venom, Horrifying Healer', who);
    const s = boltCreature(board(who, { [who + 'Battlefield']: [venom] }), foe, venom);
    expect(live(s, who, venom)).toMatchObject({ counters: { '+1/+1': 3 } });
    expect(live(s, who, venom).damageMarked || 0).toBe(0);
    const library = Array.from({ length: 10 }, () => card('Island', who));
    const t = boltPlayer(board(who, { [who + 'Battlefield']: [card('Angel of Suffering', who)], [who + 'Library']: library }), foe, who);
    expect(lost(t, who)).toBe(0);
    expect(t[who + 'Library']).toHaveLength(4);
    expect(t[who + 'Graveyard']).toHaveLength(6);
  });
});
