import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-loyaltyx-229.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { aiLoyaltyX } from '../loyaltyX';
import { compileGameStatePrompt } from '../../services/gemini';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lx_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const walker = (name, owner, loyalty) => card(name, owner, { counters: { loyalty } });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const minusX = c => compileAbilities(c).find(a => a.kind === 'loyalty' && a.costs[0]?.x);
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const at = (s, id) => ['Battlefield', 'Graveyard', 'Exile'].find(z => SEATS.some(seat => (s[seat + z] || []).some(c => c.instanceId === id)));
const loyalty = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id)?.counters?.loyalty;

describe('X loyalty abilities', () => {
  it('compiles "−X:" as a loyalty ability whose X is the activation\'s', () => {
    const ugin = walker('Ugin, the Spirit Dragon', 'ai', 7);
    expect(minusX(ugin)).toMatchObject({ kind: 'loyalty', costs: [{ kind: 'loyalty', x: -1 }], timing: 'sorcery',
      effects: [{ kind: 'wipe', exile: true, colored: true, mvMax: 'X', xFrom: { kind: 'activationX' } }] });
    expect(minusX(walker('Jace, the Perfected Mind', 'ai', 5)).effects[0]).toMatchObject({ kind: 'millPlayer', per: 3, xFrom: { kind: 'activationX' } });
  });

  it.each(SEATS)('%s: Chandra, Awakened Inferno −2 kills the Bears, exiles them, and leaves Chandra at 4', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const chandra = walker('Chandra, Awakened Inferno', who, 6);
    const bears = card('Grizzly Bears', other(who));
    s[who + 'Battlefield'] = [chandra]; s[other(who) + 'Battlefield'] = [bears];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: minusX(chandra).id, targetCardId: bears.instanceId, xValue: 2 }));
    expect(loyalty(done, who, chandra.instanceId)).toBe(4);
    expect(at(done, bears.instanceId)).toBe('Exile');
  });

  it.each(SEATS)('%s: Ugin −3 exiles every colored permanent of mana value 3 or less; Sol Ring and the land stay', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const ugin = walker('Ugin, the Spirit Dragon', who, 7);
    const mine = card('Llanowar Elves', who);
    const ring = card('Sol Ring', other(who));
    const bears = card('Grizzly Bears', other(who));
    const angel = card('Serra Angel', other(who));
    const land = card('Forest', other(who));
    s[who + 'Battlefield'] = [ugin, mine]; s[other(who) + 'Battlefield'] = [ring, bears, angel, land];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: ugin.instanceId, abilityId: minusX(ugin).id, xValue: 3 }));
    expect(at(done, mine.instanceId)).toBe('Exile');
    expect(at(done, bears.instanceId)).toBe('Exile');
    expect(at(done, ring.instanceId)).toBe('Battlefield');
    expect(at(done, angel.instanceId)).toBe('Battlefield');
    expect(at(done, land.instanceId)).toBe('Battlefield');
    expect(loyalty(done, who, ugin.instanceId)).toBe(4);
  });

  it('the X cannot exceed the loyalty; a model seat is refused, and the X rides the stack', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const jace = walker('Jace, the Perfected Mind', 'ai', 3);
    s.aiBattlefield = [jace]; s.ai2Library = Array.from({ length: 12 }, () => card('Island', 'ai2'));
    const ability = minusX(jace);
    expect(validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: jace.instanceId, abilityId: ability.id, targetCardId: 'ai2', xValue: 4 }).ok).toBe(false);
    const done = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: jace.instanceId, abilityId: ability.id, targetCardId: 'ai2', xValue: 2 }));
    expect(done.ai2Graveyard).toHaveLength(6);
    expect(loyalty(done, 'ai', jace.instanceId)).toBe(1);
  });

  it('Kasmina −X makes an X/X Fractal; Sorin −X drains; Chandra, Flamecaller −X burns every creature', () => {
    const k = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const kasmina = walker('Kasmina, Enigma Sage', 'ai3', 5);
    k.ai3Battlefield = [kasmina];
    const made = drain(act(k, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: kasmina.instanceId, abilityId: minusX(kasmina).id, xValue: 3 }));
    expect(made.ai3Battlefield.find(c => c.isToken)?.counters?.['+1/+1']).toBe(3);

    const g = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const sorin = walker('Sorin, Grim Nemesis', 'player', 6);
    const bears = card('Grizzly Bears', 'ai');
    g.playerBattlefield = [sorin]; g.aiBattlefield = [bears];
    const life = g.playerLife;
    const drained = drain(act(g, 'player', { type: 'ACTIVATE_ABILITY', cardId: sorin.instanceId, abilityId: minusX(sorin).id, targetCardId: bears.instanceId, xValue: 2 }));
    expect(at(drained, bears.instanceId)).toBe('Graveyard');
    expect(drained.playerLife).toBe(life + 2);

    const f = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const flame = walker('Chandra, Flamecaller', 'ai2', 4);
    const elves = card('Llanowar Elves', 'ai');
    const b2 = card('Grizzly Bears', 'ai3');
    f.ai2Battlefield = [flame]; f.aiBattlefield = [elves]; f.ai3Battlefield = [b2];
    const burnt = drain(act(f, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: flame.instanceId, abilityId: minusX(flame).id, xValue: 2 }));
    expect(at(burnt, elves.instanceId)).toBe('Graveyard');
    expect(at(burnt, b2.instanceId)).toBe('Graveyard');
  });

  it('the practice AI names lethal X for a damage −X and holds an Ugin that would exile more of its own', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const chandra = walker('Chandra Nalaar', 'ai', 6);
    const bears = card('Grizzly Bears', 'ai2');
    s.aiBattlefield = [chandra]; s.ai2Battlefield = [bears];
    expect(aiLoyaltyX(s, chandra, minusX(chandra), {})).toEqual({ xValue: 2, targetCardId: bears.instanceId });
    const u = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const ugin = walker('Ugin, the Spirit Dragon', 'ai', 7);
    u.aiBattlefield = [ugin, card('Llanowar Elves', 'ai'), card('Grizzly Bears', 'ai')]; u.ai2Battlefield = [card('Llanowar Elves', 'ai2')];
    expect(aiLoyaltyX(u, ugin, minusX(ugin), {})).toBeNull();
    u.ai2Battlefield = [card('Serra Angel', 'ai2'), card('Serra Angel', 'ai2'), card('Pacifism', 'ai2')];
    u.aiBattlefield = [ugin];
    expect(aiLoyaltyX(u, ugin, minusX(ugin), {})).toEqual({ xValue: 5 });
    const plan = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === chandra.instanceId);
    expect(plan).toMatchObject({ xValue: 2, targetCardId: bears.instanceId });
  });

  it.each(SEATS)('%s: Nahiri, Storm of Stone −2 kills a tapped creature; Chandra, Chill of Compliance −2 stuns one', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const nahiri = walker('Nahiri, Storm of Stone', who, 6);
    const tapped = card('Grizzly Bears', other(who), { tapped: true });
    s[who + 'Battlefield'] = [nahiri]; s[other(who) + 'Battlefield'] = [tapped];
    const hit = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: nahiri.instanceId, abilityId: minusX(nahiri).id, targetCardId: tapped.instanceId, xValue: 2 }));
    expect(at(hit, tapped.instanceId)).toBe('Graveyard');
    expect(loyalty(hit, who, nahiri.instanceId)).toBe(4);

    const c = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const chill = walker('Chandra, Chill of Compliance', who, 6);
    const bears = card('Grizzly Bears', other(who));
    c[who + 'Battlefield'] = [chill]; c[other(who) + 'Battlefield'] = [bears];
    const stunned = drain(act(c, who, { type: 'ACTIVATE_ABILITY', cardId: chill.instanceId, abilityId: minusX(chill).id, targetCardId: bears.instanceId, xValue: 2 }));
    expect(stunned[other(who) + 'Battlefield'].find(x => x.instanceId === bears.instanceId)).toMatchObject({ tapped: true, counters: { stun: 2 } });
    expect(loyalty(stunned, who, chill.instanceId)).toBe(4);
  });

  it('tells a model seat to name the X, up to the loyalty', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    s.aiBattlefield = [walker('Chandra Nalaar', 'ai', 6)]; s.ai2Battlefield = [card('Grizzly Bears', 'ai2')];
    const rows = compileGameStatePrompt(s, 'jace').split('-- YOUR ACTIVATABLE ABILITIES')[1].split('-- YOUR')[0];
    expect(rows).toMatch(/Cost: −X → Chandra Nalaar deals X damage to target creature\..*pass xValue, a whole number from 0 to 6/);
  });
});

describe('X loyalty abilities — searches', () => {
  it.each(SEATS)('%s: Tezzeret the Seeker −2 puts an artifact with mana value 2 or less onto the battlefield', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const tez = walker('Tezzeret the Seeker', who, 4);
    const stone = card('Mind Stone', who), solemn = card('Solemn Simulacrum', who);
    s[who + 'Battlefield'] = [tez]; s[who + 'Library'] = [solemn, stone, card('Island', who)];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tez.instanceId, abilityId: minusX(tez).id, xValue: 2 }));
    expect(at(done, stone.instanceId)).toBe('Battlefield');
    expect(done[who + 'Library'].some(c => c.instanceId === solemn.instanceId)).toBe(true);
    expect(loyalty(done, who, tez.instanceId)).toBe(2);
  });
});
