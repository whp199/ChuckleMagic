import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-copies-272.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent, pushSpellToStack } from '../events';
import { faceForCast, adventureFaceIndex } from '../castFaces';
import { compileIntervention } from '../../services/triggers';
import { hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const lostBy = (s, seats) => seats.reduce((n, x) => n + (40 - s[x + 'Life']), 0);
const abilityOf = (c, test) => compileAbilities(c).find(test);

describe('the reads (EDHREC cluster 272)', () => {
  it('reads the four copies', () => {
    expect(abilityOf(card('Rings of Brighthearth', 'ai'), a => a.kind === 'triggered')).toMatchObject({ trigger: 'Whenever you activate an ability', effects: [{ kind: 'activationCopy', cost: '{2}' }] });
    expect(compileIntervention(card('Wandering Archaic // Explore the Vastlands', 'ai'))).toMatchObject({ event: 'cast', intervention: { cost: { generic: 2 } } });
    const visions = card('Virtue of Knowledge // Vantress Visions', 'ai'), face = faceForCast(visions, adventureFaceIndex(visions));
    expect(compiledSpellEffects(face)[0].effects).toMatchObject([{ kind: 'targetedStackCopy', ownOnly: true, mayRetarget: true }]);
    expect(compiledSpellTargetSpec(face)).toMatchObject({ zone: 'stack', ownSideOnly: true });
    expect(abilityOf(card('Nalfeshnee', 'ai'), a => a.kind === 'triggered').effects).toEqual([expect.objectContaining({ kind: 'copySpell', subject: 'it', mayRetarget: true, permanentRider: true })]);
  });
});

describe('Rings of Brighthearth (EDHREC cluster 272)', () => {
  it.each(ENGINE)("%s: pays {2} to copy Prodigal Pyromancer's ping and Chandra's −3; never an equip", who => {
    const foe = foeOf(who), rings = card('Rings of Brighthearth', who), pyro = card('Prodigal Pyromancer', who);
    const s = board(who, { [who + 'Battlefield']: [rings, pyro], [who + 'ManaPool']: pool({ C: 2 }) });
    const ping = abilityOf(pyro, a => a.kind === 'activated');
    const activated = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: pyro.instanceId, abilityId: ping.id, targetCardId: foe });
    expect(activated.stack.filter(i => i.card.copyInstruction?.kind === 'activationCopy')).toHaveLength(1);
    const done = drain(activated);
    expect(lostBy(done, SEATS.filter(x => x !== who))).toBe(2);
    expect(done[who + 'ManaPool'].C).toBe(0);
    // A loyalty ability is an activated ability: Chandra's −3 twice.
    const chandra = card('Chandra, Torch of Defiance', who, { counters: { loyalty: 4 } }), giant = card('Hill Giant', foe), angel = card('Serra Angel', foe);
    const t = board(who, { [who + 'Battlefield']: [rings, chandra], [foe + 'Battlefield']: [giant, angel], [who + 'ManaPool']: pool({ C: 2 }) });
    const minus = abilityOf(chandra, a => a.kind === 'loyalty' && /−3|-3/.test(String(a.raw)));
    const burned = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: minus.id, targetCardId: giant.instanceId }));
    expect(live(burned, giant.instanceId)).toBeFalsy();
    expect(live(burned, angel.instanceId)).toBeFalsy();
    // An equip copied would change nothing: the engine seat keeps its mana.
    const sword = card('Short Sword', who), bears = card('Grizzly Bears', who);
    const u = board(who, { [who + 'Battlefield']: [rings, sword, bears], [who + 'ManaPool']: pool({ C: 3 }) });
    const equip = abilityOf(sword, a => a.kind === 'activated');
    const equipped = drain(act(u, who, { type: 'ACTIVATE_ABILITY', cardId: sword.instanceId, abilityId: equip.id, targetCardId: bears.instanceId }));
    expect(live(equipped, sword.instanceId)?.attachedTo).toBe(bears.instanceId);
    expect(equipped[who + 'ManaPool'].C).toBe(2);
  });

  it("an opponent's activation is not the Rings controller's to copy", () => {
    const rings = card('Rings of Brighthearth', 'ai'), pyro = card('Prodigal Pyromancer', 'ai2');
    const s = board('ai2', { aiBattlefield: [rings], ai2Battlefield: [pyro], aiManaPool: pool({ C: 2 }) });
    const ping = abilityOf(pyro, a => a.kind === 'activated');
    const activated = act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: pyro.instanceId, abilityId: ping.id, targetCardId: 'ai3' });
    expect(activated.stack.some(i => i.card.copyInstruction)).toBe(false);
  });
});

describe('Wandering Archaic (EDHREC cluster 272)', () => {
  it.each(ENGINE)("%s: an opponent's Lightning Bolt goes untaxed, and the Archaic's controller copies it at the opponent's side", who => {
    const foe = foeOf(who), archaic = card('Wandering Archaic // Explore the Vastlands', who), bolt = card('Lightning Bolt', foe), giant = card('Hill Giant', foe);
    const s = board(foe, { [who + 'Battlefield']: [archaic], [foe + 'Battlefield']: [giant], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) });
    const cast = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who });
    expect(cast.stack.filter(i => i.card.copyInstruction?.kind === 'mayCopy')).toHaveLength(1);
    const done = drain({ ...cast, priorityPlayer: who });
    expect(done[who + 'Life']).toBe(37);
    // The copy is aimed away from its controller: the caster's Hill Giant.
    expect(live(done, giant.instanceId)).toBeFalsy();
    // Paid: no copy.
    const paid = act({ ...s, [foe + 'ManaPool']: pool({ R: 1, C: 2 }) }, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who });
    expect(paid.stack.some(i => i.card.copyInstruction)).toBe(false);
    expect(paid[foe + 'ManaPool'].C).toBe(0);
  });

  it("its controller's own spells are not taxed; a human caster is asked, and the decline copies", () => {
    const archaic = card('Wandering Archaic // Explore the Vastlands', 'ai'), bolt = card('Lightning Bolt', 'ai'), bolt2 = card('Lightning Bolt', 'player');
    const s = board('ai', { aiBattlefield: [archaic], aiHand: [bolt], aiManaPool: pool({ R: 1 }) });
    const own = act(s, 'ai', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai2' });
    expect(own.stack.some(i => i.card.copyInstruction)).toBe(false);
    const h = human(board('player', { aiBattlefield: [archaic], playerHand: [] }), 'player');
    const pushed = pushSpellToStack(h, { instanceId: 'stack_bolt', controller: 'player', card: bolt2, targetCardId: 'ai' }).state;
    expect(pushed.pendingTaxRequests?.[0]).toMatchObject({ type: 'taxChoice', listenerController: 'ai', subjectId: bolt2.instanceId });
    const iv = compileIntervention(archaic).intervention;
    const declined = applyMutations(pushed, iv.onDecline({ controller: 'ai', subject: { instanceId: bolt2.instanceId } }), 'ai');
    expect(declined.stack.find(i => i.card.copyInstruction?.kind === 'mayCopy')?.controller).toBe('ai');
  });
});

describe('Vantress Visions (EDHREC cluster 272)', () => {
  it.each(ENGINE)("%s: copies its own Mulldrifter's entry trigger — four cards", who => {
    const visions = card('Virtue of Knowledge // Vantress Visions', who), drifter = card('Mulldrifter', who);
    const s = board(who, { [who + 'Hand']: [visions], [who + 'ManaPool']: pool({ U: 1, C: 1 }) });
    const entered = emitEvent({ ...s, [who + 'Battlefield']: [drifter] }, { type: 'etb', controller: who, subject: drifter }, { forceStackTriggers: true }).state;
    const trigger = entered.stack.find(i => i.card?.originalCard?.instanceId === drifter.instanceId);
    expect(trigger).toBeTruthy();
    const handBefore = entered[who + 'Hand'].length - 1;
    const cast = act({ ...entered, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: visions.instanceId, castFace: adventureFaceIndex(visions), targetCardId: trigger.instanceId });
    expect(cast.stack.some(i => i.card.name === 'Vantress Visions' && i.targetCardId === trigger.instanceId)).toBe(true);
    const done = drain(cast);
    expect(done[who + 'Hand'].length).toBe(handBefore + 4);
    // The Adventure goes on an adventure: exiled, castable as the enchantment.
    expect(done[who + 'Exile'].some(c => c.instanceId === visions.instanceId)).toBe(true);
  });
});

describe('Nalfeshnee and casting from exile (EDHREC cluster 272)', () => {
  it.each(ENGINE)('%s: a spell cast from exile is copied, a permanent copy with haste until the end step; from the hand, nothing', who => {
    const foe = foeOf(who), nalf = card('Nalfeshnee', who), stage = card('Light Up the Stage', who), bolt = card('Lightning Bolt', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [nalf], [who + 'Hand']: [stage], [who + 'Library']: [bolt, bears, ...Array.from({ length: 6 }, () => card('Island', who))], [who + 'ManaPool']: pool({ R: 2, C: 1 }) });
    const staged = drain(act(s, who, { type: 'CAST_SPELL', cardId: stage.instanceId }));
    expect(staged[who + 'Exile'].map(c => c.instanceId)).toEqual(expect.arrayContaining([bolt.instanceId, bears.instanceId]));
    // Light Up the Stage itself came from the hand: no copy of it.
    expect(staged.logHistory.some(l => /copies "Light Up the Stage"/.test(l))).toBe(false);
    const boltCast = act({ ...staged, priorityPlayer: who, [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    const burned = drain(boltCast);
    expect(lostBy(burned, SEATS.filter(x => x !== who))).toBe(6);
    const bearsCast = drain(act({ ...burned, priorityPlayer: who, [who + 'ManaPool']: pool({ G: 1, C: 1 }) }, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    const token = bearsCast[who + 'Battlefield'].find(c => c.isToken && c.name === 'Grizzly Bears');
    expect(token).toBeTruthy();
    expect(hasKeywordWithStatics(token, 'haste', computeStatics(bearsCast))).toBe(true);
    expect(token.atNextEndStep).toMatchObject({ action: 'sacrifice' });
    expect(live(bearsCast, bears.instanceId)).toBeTruthy();
  });
});
