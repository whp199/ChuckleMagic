import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-soulbond-223.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { answerResolutionChoice } from '../resolutionChoices';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sb_${++seq}`, owner, summoningSickness: false, enteredAt: ++seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const byName = (s, who, name) => s[who + 'Battlefield'].find(c => c.name === name);

describe('soulbond', () => {
  it('compiles two triggers and the pair grant', () => {
    const w = card('Wingcrafter', 'ai');
    const trigs = compileAbilities(w).filter(a => a.keyword === 'soulbond');
    expect(trigs.map(a => [a.trigger, a.effects[0].mode])).toEqual([['When this creature enters', 'self'], ['Whenever another creature you control enters', 'other']]);
  });

  it.each(SEATS)('%s: Wolfir Silverheart enters and pairs with the biggest creature; both get +4/+4', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const wolfir = card('Wolfir Silverheart', who);
    const bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who);
    s[who + 'Hand'] = [wolfir]; s[who + 'Battlefield'] = [elves, bears];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 2, C: 3 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: wolfir.instanceId }));
    const w = byName(done, who, 'Wolfir Silverheart');
    expect(w.pairedWith?.id).toBe(bears.instanceId);
    expect(byName(done, who, 'Grizzly Bears').pairedWith?.id).toBe(w.instanceId);
    expect(effectiveStats(done, w)).toMatchObject({ power: 8, toughness: 8 });
    expect(effectiveStats(done, byName(done, who, 'Grizzly Bears'))).toMatchObject({ power: 6, toughness: 6 });
    expect(effectiveStats(done, byName(done, who, 'Llanowar Elves'))).toMatchObject({ power: 1, toughness: 1 });
  });

  it('another creature entering pairs with an unpaired soulbond creature; the pair breaks when one leaves, is stolen or blinks', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const wing = card('Wingcrafter', 'ai2');
    const bears = card('Grizzly Bears', 'ai2');
    s.ai2Battlefield = [wing]; s.ai2Hand = [bears]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 };
    let n = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(byName(n, 'ai2', 'Wingcrafter').pairedWith?.id).toBe(bears.instanceId);
    const st = computeStatics(n);
    expect(hasKeywordWithStatics(byName(n, 'ai2', 'Grizzly Bears'), 'flying', st)).toBe(true);
    expect(hasKeywordWithStatics(byName(n, 'ai2', 'Wingcrafter'), 'flying', st)).toBe(true);
    const stolen = applyMutations(n, [{ type: 'GAIN_CONTROL', cardId: bears.instanceId, controller: 'ai3', duration: 'endOfTurn' }], 'ai3');
    expect(byName(stolen, 'ai2', 'Wingcrafter').pairedWith).toBeUndefined();
    const blinked = applyMutations(n, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    const settled = drain(blinked);
    expect(byName(settled, 'ai2', 'Grizzly Bears').pairedWith?.id).toBe(wing.instanceId);
    const dead = applyMutations(n, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai2');
    expect(byName(dead, 'ai2', 'Wingcrafter').pairedWith).toBeUndefined();
    expect(hasKeywordWithStatics(byName(dead, 'ai2', 'Wingcrafter'), 'flying', computeStatics(dead))).toBe(false);
  });

  it('a human seat chooses the partner or declines; the open choice survives capture', async () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const paladin = card('Silverblade Paladin', 'player');
    const bears = card('Grizzly Bears', 'player'), elves = card('Llanowar Elves', 'player');
    s.playerHand = [paladin]; s.playerBattlefield = [bears, elves];
    s.playerManaPool = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 };
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: paladin.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'soulbond', min: 0, max: 1 });
    expect(asked.pendingResolutionChoice.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(asked, { mode: 'capture' }))));
    expect(restored.state.pendingResolutionChoice?.resumeKey).toBe('soulbond');
    const chose = answerResolutionChoice(asked, [elves.instanceId]);
    expect(byName(chose, 'player', 'Llanowar Elves').pairedWith?.id).toBe(paladin.instanceId);
    expect(hasKeywordWithStatics(byName(chose, 'player', 'Llanowar Elves'), 'double strike', computeStatics(chose))).toBe(true);
    const declined = answerResolutionChoice(asked, []);
    expect(byName(declined, 'player', 'Silverblade Paladin').pairedWith).toBeUndefined();
  });

  it('Deadeye Navigator gives both creatures its flicker; a flickered partner comes back unpaired and may pair again', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const nav = card('Deadeye Navigator', 'ai3');
    const bears = card('Grizzly Bears', 'ai3');
    s.ai3Battlefield = [bears]; s.ai3Hand = [nav]; s.ai3ManaPool = { W: 0, U: 2, B: 0, R: 0, G: 0, C: 4 };
    let n = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: nav.instanceId }));
    const bearsNow = byName(n, 'ai3', 'Grizzly Bears');
    const flicker = activatableAbilities(bearsNow, computeStatics(n)).find(a => a.activationGrant);
    expect(flicker).toBeTruthy();
    n = { ...n, ai3ManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 1 } };
    n = drain(act(n, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: bears.instanceId, abilityId: flicker.id }));
    const back = byName(n, 'ai3', 'Grizzly Bears');
    expect(back.enteredAt).not.toBe(bearsNow.enteredAt);
    expect(back.pairedWith?.id).toBe(nav.instanceId);
  });
});

describe('soulbond capture', () => {
  it('an open pairing choice may be captured', async () => {
    const { canRestorePendingRequests } = await import('../../services/captureEligibility');
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const paladin = card('Silverblade Paladin', 'player');
    s.playerHand = [paladin]; s.playerBattlefield = [card('Grizzly Bears', 'player')];
    s.playerManaPool = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 };
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: paladin.instanceId }));
    expect(asked.pendingResolutionChoice?.resumeKey).toBe('soulbond');
    expect(canRestorePendingRequests(asked)).toBe(true);
  });
});
