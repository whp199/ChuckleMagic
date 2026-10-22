// EDHREC cluster 511 — Soul's Fire: "Target creature you control deals
// damage equal to its power to any target." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-soulsfire-511.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compiledSpellEffects, fightSpellShape, sequencedSpellTargetSpecs } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiFightSpellTargets, sequencedSpellSelection } from '../fight';
import { legalSequencedTargets } from '../sequencedTargets';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, ids) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, targetCardIds: ids, targetCardId: ids[0] }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
// The engine seat's pick, made on its view, read back in the table's seats.
const policy = (s, who, fire) => swapAction({ targetCardIds: aiFightSpellTargets(viewFor(s, who), 'ai', fire) }, who, 'ai').targetCardIds;
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, mine, theirs = []) => {
  const foe = SEATS.find(s => s !== who), fire = card("Soul's Fire", who);
  const own = mine.map(n => card(n, who)), opp = theirs.map(n => card(n, foe));
  return { foe, fire, own, opp, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: own, [who + 'Hand']: [fire], [who + 'ManaPool']: pool({ R: 1, C: 2 }), [foe + 'Battlefield']: opp } };
};
const onField = (s, id) => SEATS.flatMap(x => s[x + 'Battlefield'] || []).find(c => c.instanceId === id);

describe("Soul's Fire (EDHREC cluster 511)", () => {
  it('reads the bite with any target as its second target', () => {
    const fire = card("Soul's Fire", 'ai');
    expect(fightSpellShape(compiledSpellEffects(fire))).toMatchObject({ kind: 'fightPump', oneSided: true, targets: ['creature you control', 'any target'] });
    expect(sequencedSpellTargetSpecs(fire).map(s => s.zone)).toEqual(['battlefield', 'damageTargets']);
  });

  it.each(ENGINE)('%s: Craw Wurm kills the Hill Giant it can, and with nothing to kill deals 6 to the first opponent', who => {
    const { s, fire, own: [wurm], opp: [giant], foe } = table(who, ['Craw Wurm'], ['Hill Giant']);
    const pick = policy(s, who, fire);
    expect(pick).toEqual([wurm.instanceId, giant.instanceId]);
    const killed = drain(cast(s, who, fire, pick));
    expect([onField(killed, giant.instanceId), killed[foe + 'Graveyard'].map(c => c.name), killed[who + 'Graveyard'].map(c => c.name)]).toEqual([undefined, ['Hill Giant'], ["Soul's Fire"]]);
    const bare = table(who, ['Craw Wurm']);
    const face = policy(bare.s, who, bare.fire);
    expect(face).toEqual([bare.own[0].instanceId, 'player']);
    const done = drain(cast(bare.s, who, bare.fire, face));
    expect(SEATS.map(x => done[x + 'Life'])).toEqual(SEATS.map(x => x === 'player' ? 34 : 40));
  });

  it("the human is offered every face, creature and planeswalker the spell may target, and Jace takes Craw Wurm's 6", () => {
    const { s, fire, own: [wurm], opp: [jace, bears] } = table('player', ['Craw Wurm'], ['Jace, the Mind Sculptor', 'Grizzly Bears']);
    jace.counters = { loyalty: 9 };
    const specs = sequencedSpellTargetSpecs(fire);
    expect(legalSequencedTargets(s, specs[0], fire, 'player').map(t => t.card.name)).toEqual(['Craw Wurm']);
    expect(legalSequencedTargets(s, specs[1], fire, 'player').map(t => t.card.name)).toEqual(['PLAYER', 'AI', 'AI2', 'AI3', 'Craw Wurm', 'Jace, the Mind Sculptor', 'Grizzly Bears']);
    const done = drain(cast(human(s, 'player'), 'player', fire, [wurm.instanceId, jace.instanceId]));
    expect([onField(done, jace.instanceId).counters.loyalty, onField(done, bears.instanceId).damageMarked || 0]).toEqual([3, 0]);
    expect(done.logHistory.some(l => /"Craw Wurm" deals 6 damage to "Jace, the Mind Sculptor"/.test(l))).toBe(true);
  });

  it("the creature is the source: Vampire Nighthawk's deathtouch and lifelink, Glistener Elf's infect", () => {
    const { s, fire, own: [hawk], opp: [wurm] } = table('ai', ['Vampire Nighthawk'], ['Craw Wurm']);
    const bit = drain(cast(s, 'ai', fire, [hawk.instanceId, wurm.instanceId]));
    expect([onField(bit, wurm.instanceId), bit.aiLife]).toEqual([undefined, 42]);
    const elf = table('ai', ['Glistener Elf']);
    const poisoned = drain(cast(elf.s, 'ai', elf.fire, [elf.own[0].instanceId, 'ai3']));
    expect([poisoned.ai3Life, playerCountersOf(poisoned, 'ai3').poison]).toEqual([40, 1]);
  });

  it('power is read as it resolves; a creature gone first deals nothing (CR 608.2b)', () => {
    const { s, fire, own: [giant] } = table('ai', ['Hill Giant']);
    const onStack = cast(s, 'ai', fire, [giant.instanceId, 'ai2']);
    const grown = { ...onStack, aiBattlefield: onStack.aiBattlefield.map(c => c.instanceId === giant.instanceId ? { ...c, counters: { '+1/+1': 2 } } : c) };
    expect(drain(grown).ai2Life).toBe(35);
    const gone = drain({ ...onStack, aiBattlefield: [] });
    expect([gone.ai2Life, gone.aiGraveyard.map(c => c.name)]).toEqual([40, ["Soul's Fire"]]);
    expect(gone.logHistory.some(l => /its creature is no longer a legal target — no damage/.test(l))).toBe(true);
  });

  it("refuses an opponent's creature as the first target; one creature may be both targets (CR 601.2c)", () => {
    const { s, fire, own: [giant], opp: [bears] } = table('ai', ['Hill Giant'], ['Grizzly Bears']);
    expect(sequencedSpellSelection(s, fire, 'ai', [bears.instanceId, 'player'])).toBe(false);
    expect(sequencedSpellSelection(s, fire, 'ai', [giant.instanceId])).toBe(false);
    const self = drain(cast(s, 'ai', fire, [giant.instanceId, giant.instanceId]));
    expect(self.aiGraveyard.map(c => c.name).sort()).toEqual(['Hill Giant', "Soul's Fire"]);
  });
});
