import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attach-and-will-263.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield } from '../mutations';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_aw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('attachments (EDHREC cluster 263)', () => {
  it('reads the two-target attach and Silver Shroud Costume\'s entry with its grant', () => {
    expect(compileAbilities(card('Brass Squire', 'ai'))[0].effects[0]).toMatchObject({ kind: 'attachToTarget', targets: ['Equipment you control', 'creature you control'] });
    expect(compileAbilities(card('Codsworth, Handy Helper', 'ai')).at(-1).effects[0]).toMatchObject({ kind: 'attachToTarget', targets: ['Aura or Equipment you control', 'creature you control'] });
    expect(compileAbilities(card('Silver Shroud Costume', 'ai')).find(a => a.kind === 'triggered').effects[0]).toMatchObject({ kind: 'attachEntryEquipment', grant: ['shroud'] });
  });

  it.each(ENGINE)('%s: Brass Squire attaches its controller\'s Bonesplitter to its creature, and refuses an opponent\'s', who => {
    const squire = card('Brass Squire', who), splitter = card('Bonesplitter', who), bears = card('Grizzly Bears', who), foeBears = card('Grizzly Bears', foeOf(who));
    const s = board(who, { [who + 'Battlefield']: [squire, splitter, bears], [foeOf(who) + 'Battlefield']: [foeBears] });
    const ability = compileAbilities(squire)[0];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: squire.instanceId, abilityId: ability.id, targetCardIds: [splitter.instanceId, bears.instanceId] }));
    expect(live(done, splitter.instanceId).attachedTo).toBe(bears.instanceId);
    const refused = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: squire.instanceId, abilityId: ability.id, targetCardIds: [splitter.instanceId, foeBears.instanceId] });
    expect(live(drain(refused), splitter.instanceId).attachedTo).toBeFalsy();
  });

  it('Codsworth moves Rancor from one creature to another', () => {
    const codsworth = card('Codsworth, Handy Helper', 'ai2'), bears = card('Grizzly Bears', 'ai2'), giant = card('Hill Giant', 'ai2');
    const rancor = card('Rancor', 'ai2', { attachedTo: bears.instanceId, attachedToName: bears.name });
    const s = board('ai2', { ai2Battlefield: [codsworth, bears, giant, rancor] });
    const ability = compileAbilities(codsworth).at(-1);
    const done = drain(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: codsworth.instanceId, abilityId: ability.id, targetCardIds: [rancor.instanceId, giant.instanceId] }));
    expect(live(done, rancor.instanceId).attachedTo).toBe(giant.instanceId);
    expect(live(done, codsworth.instanceId).tapped).toBe(true);
  });

  it('Silver Shroud Costume attaches itself as it enters and its creature gains shroud until end of turn', () => {
    const costume = card('Silver Shroud Costume', 'ai3'), bears = card('Grizzly Bears', 'ai3');
    const s = board('ai3', { ai3Battlefield: [bears] });
    const entered = enterBattlefield(s, costume, 'ai3', { forceStackTriggers: true });
    const trigger = entered.stack.at(-1);
    expect(trigger).toBeTruthy();
    const done = drain({ ...entered, stack: [{ ...trigger, targetCardId: bears.instanceId, targetEnteredAt: bears.enteredAt }] });
    expect(live(done, costume.instanceId).attachedTo).toBe(bears.instanceId);
    expect(hasKeywordWithStatics(live(done, bears.instanceId), 'shroud', computeStatics(done))).toBe(true);
  });
});

describe("Yawgmoth's Will (EDHREC cluster 263)", () => {
  it.each(ENGINE)('%s: lands and spells come from the graveyard this turn, and every card that would go back there is exiled', who => {
    const will = card("Yawgmoth's Will", who), bolt = card('Lightning Bolt', who), swamp = card('Swamp', who), foeBears = card('Grizzly Bears', foeOf(who));
    const s = board(who, { [who + 'Hand']: [will], [who + 'Graveyard']: [bolt, swamp], [who + 'ManaPool']: pool({ B: 3, R: 1 }), [foeOf(who) + 'Battlefield']: [foeBears] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: will.instanceId }));
    expect(done[who + 'Exile'].map(c => c.name)).toContain("Yawgmoth's Will");
    const option = graveyardCastOptions(bolt, done, who).find(o => o.permission);
    expect(option).toBeTruthy();
    const bolted = drain(act(done, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, graveyardMode: option.id, targetCardId: foeBears.instanceId }));
    expect(bolted[foeOf(who) + 'Graveyard'].map(c => c.instanceId)).toContain(foeBears.instanceId);
    expect(bolted[who + 'Exile'].map(c => c.name)).toContain('Lightning Bolt');
    expect(bolted[who + 'Graveyard'].map(c => c.name)).not.toContain('Lightning Bolt');
    const landed = act(bolted, who, { type: 'PLAY_LAND', cardId: swamp.instanceId });
    expect(live(landed, swamp.instanceId)).toBeTruthy();
    // The next turn, nothing remains of either.
    const later = { ...bolted, turnNumber: (bolted.turnNumber || 1) + 1 };
    expect(graveyardCastOptions(swamp, later, who).some(o => o.permission)).toBe(false);
  });
});
