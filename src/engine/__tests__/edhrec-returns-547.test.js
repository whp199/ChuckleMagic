// EDHREC cluster 547 — permanents that exile themselves and return
// transformed. Each leaves the battlefield and comes back with its other face
// up: a new object (CR 400.7), not a transform in place, so a planeswalker
// enters with its printed loyalty and nothing the creature wore comes along.
// A card that is not double-faced stays in exile (CR 701.28). One describe
// per group and notable card, each on the real card. Real Scryfall text.
import { describe, it, expect, vi, afterEach } from 'vitest';
import fixture from './fixtures/edhrec-returns-547.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers, shedForFloatedColor } from '../mutations';
import { keywordsForFace } from '../printedFaceKeywords';
import { resumeRequest } from '../requests';
import { resolveScriptedItem } from '../resolution';
import { transformFace } from '../transform';
import { announceZoneTargets, chooseZoneTriggerTarget } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import * as gameEngine from '../../services/gameEngine';
import { progressPhase } from '../../services/gameEngine';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_rt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
// The card with its back face up, as a permanent that returned transformed (a planeswalker with its printed loyalty).
const back = (name, owner, extra = {}) => { const face = transformFace(card(name, owner), 1);
  return { ...face, transformCount: 0, ...(face.loyalty != null ? { counters: { loyalty: Number(face.loyalty) } } : {}), ...extra }; };
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const step = s => resolveScriptedItem(s, s.stack.at(-1), ctx);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingDiscardRequest; i++) { const r = step(n); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const cast = (s, who, c, extra = {}) => act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const after = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(c => c.instanceId === id);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
// A step of `who`'s turn, reached from the step the state is in, with its triggers raised.
const toStep = (s, phase) => { let n = s; for (let i = 0; i < 14 && n.currentPhase !== phase; i++) n = progressPhase(n); expect(n.currentPhase).toBe(phase); return beginPhaseTriggers(n, ctx); };
const stackOf = s => s.stack.map(i => [i.card.name, i.controller]);
const trigger = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const attack = (s, who, foe, attackers) => { const d = declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, attackers.map(c => ({ cardId: c.instanceId, defender: foe })), ctx); expect(d.refused).toEqual([]); return d.state; };
const turns = e => e.kind === 'exileReturnSelf' || (e.then || []).some(x => x.kind === 'exileReturnSelf');
// The activated ability of `c` that exiles it and returns it, and its activation.
const turning = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(turns));
const turn = c => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: turning(c).id });
// The permanent named `name` on `who`'s battlefield as [type line, counters, face up, a new object?], against the object it was.
const face = (s, who, name, old) => { const c = s[who + 'Battlefield'].find(x => x.name === name);
  return c ? [c.typeLine, c.counters, c.transformFaceIndex, !(c.instanceId === old.instanceId && c.enteredAt === old.enteredAt)] : null; };
// `foe` casts a kill spell at `target` with priority, and it resolves; the triggers it raised wait on the stack.
const kill = (s, foe, target, spell = 'Murder') => { const c = card(spell, foe);
  const armed = { ...s, [foe + 'Hand']: [...s[foe + 'Hand'], c], [foe + 'ManaPool']: pool({ B: 3, R: 1 }), priorityPlayer: foe };
  return step(cast(armed, foe, c, { targetCardId: target.instanceId })).state; };
// The coin, decided: each flip takes the next result.
const coins = (...results) => { let i = 0; return vi.spyOn(gameEngine, 'flipCoin').mockImplementation(() => (i < results.length ? results[i++] : false)); };
afterEach(() => { vi.restoreAllMocks(); });

const SORIN = 'Sorin of House Markov', BOLAS = 'Nicol Bolas, the Ravager', AJANI = 'Ajani, Nacatl Pariah', LILIANA = 'Liliana, Heretical Healer', GRIST = 'Grist, Voracious Larva';
const JACE = "Jace, Vryn's Prodigy", NISSA = 'Nissa, Vastwood Seer', TAMIYO = 'Tamiyo, Inquisitive Student', GALLEON = "Conqueror's Galleon";
const PAKPATIQ = 'Ojer Pakpatiq, Deepest Epoch', TEMPLE = 'Temple of Cyclical Time', RAL = 'Ral, Monsoon Mage';

describe('exile, then return him or her transformed — the creatures that become planeswalkers (EDHREC cluster 547)', () => {
  it('reads the printed pronoun, and "this Equipment", as the card itself; the trigger or the cost around the move is its own', () => {
    const move = { kind: 'exileReturnSelf', transformed: true, control: 'owner' };
    expect(trigger(card(SORIN, 'ai'), /postcombat/)).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'lifeGained', params: { min: 3 } }, effects: [{ ...move, subjectName: 'Sorin' }] });
    expect(turning(card(BOLAS, 'ai'))).toMatchObject({ timing: 'sorcery', effects: [{ ...move, subjectName: 'Nicol Bolas' }], confidence: 'parsed' });
    expect(turning(card('Huatli, Poet of Unity', 'ai'))).toMatchObject({ timing: 'sorcery', effects: [{ ...move, subjectName: 'Huatli' }] });
    expect(turning(card('Crystal Fragments', 'ai'))).toMatchObject({ timing: 'sorcery', effects: [{ ...move, subjectName: 'this Equipment' }] });
    expect(trigger(card(AJANI, 'ai'), /die$/).effects).toEqual([expect.objectContaining({ ...move, subjectName: 'Ajani', optional: true })]);
    expect(trigger(card(LILIANA, 'ai'), /dies$/).effects).toEqual([expect.objectContaining({ ...move, subjectName: 'Liliana, Heretical Healer', ifReturned: [expect.objectContaining({ kind: 'token', subtype: 'Zombie', power: 2, toughness: 2 })] })]);
    expect(trigger(card(TAMIYO, 'ai'), /third card/)).toMatchObject({ trigger: 'When you draw your third card in a turn', drawOrdinal: 3, effects: [move] });
    // Nissa's condition is the trigger's own "if" and the effect's; Jace's is read after his discard.
    expect(trigger(card(NISSA, 'ai'), /land you control/)).toMatchObject({ interveningIf: { kind: 'boardCondition', condition: { filter: 'land', min: 7 } }, effects: [{ kind: 'conditional', then: [move] }] });
    expect(turning(card(JACE, 'ai')).effects.map(e => e.kind)).toEqual(['draw', 'discard', 'conditional']);
    expect(trigger(card(GRIST, 'ai'), /enters/)).toMatchObject({ interveningIf: { kind: 'subjectFromYourGraveyard' }, effects: [{ kind: 'payGate', manaCost: '{G}' }, { kind: 'ifYouDo', then: [move] }] });
    expect(decisionServedTrigger(trigger(card(GRIST, 'ai'), /enters/))).toBe(true);
    // Another card's name is not this card: the sentence stays unread.
    const stranger = { ...card('Grizzly Bears', 'ai'), rulesText: "{2}: Exile Sorin, then return him to the battlefield transformed under his owner's control." };
    expect(compileAbilities(stranger)[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
    const loot = { ...card('Grizzly Bears', 'ai'), rulesText: "{T}: Draw a card, then discard a card. If there are five or more cards in your graveyard, exile Jace, then return him to the battlefield transformed under his owner's control." };
    expect(compileAbilities(loot)[0].effects.at(-1)).toMatchObject({ kind: 'unparsed' });
  });

  it.each(ENGINE)('%s: Sorin of House Markov — three life gained this turn: at the postcombat main phase he is exiled and returns as Sorin, Ravenous Neonate, a new object with loyalty 3; two life and nothing triggers', who => {
    const sorin = card(SORIN, who, { counters: { '+1/+1': 2 }, damageMarked: 1 });
    const s = table(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [sorin] });
    const gained = n => ({ ...s, lifeGainedThisTurn: { ...s.lifeGainedThisTurn, [who]: n } });
    expect(toStep(gained(2), 'main2').stack).toEqual([]);
    const main2 = toStep(gained(3), 'main2');
    expect(stackOf(main2)).toEqual([['Sorin of House Markov // Sorin, Ravenous Neonate Main Phase Trigger', who]]);
    const done = drain(main2);
    expect(face(done, who, 'Sorin, Ravenous Neonate', sorin)).toEqual(['Legendary Planeswalker — Sorin', { loyalty: 3 }, 1, true]);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Exile']), done.stack.length, fallback(done)]).toEqual([['Sorin, Ravenous Neonate'], [], 0, false]);
    // The life was lost again before the trigger resolved: the "if" fails and he stays.
    const lost = drain({ ...main2, lifeGainedThisTurn: { ...main2.lifeGainedThisTurn, [who]: 0 } });
    expect([names(lost[who + 'Battlefield']), lost.stack.length]).toEqual([['Sorin of House Markov // Sorin, Ravenous Neonate'], 0]);
  });

  it.each(ENGINE)('%s: Nicol Bolas, the Ravager — {4}{U}{B}{R} as a sorcery: exiled, he returns as Nicol Bolas, the Arisen with loyalty 7 and none of his counters', who => {
    const bolas = card(BOLAS, who, { counters: { '+1/+1': 1 } });
    const s = table(who, { [who + 'Battlefield']: [bolas, ...lands(who, 'Island', 3), ...lands(who, 'Swamp', 2), ...lands(who, 'Mountain', 2)] });
    expect(validate({ ...s, activePlayer: after(who) }, who, turn(bolas)).ok).toBe(false);
    expect(validate(s, who, turn(bolas)).ok).toBe(true);
    const done = drain(act(s, who, turn(bolas)));
    expect(face(done, who, 'Nicol Bolas, the Arisen', bolas)).toEqual(['Legendary Planeswalker — Bolas', { loyalty: 7 }, 1, true]);
    expect([done[who + 'Battlefield'].filter(c => c.tapped).length, names(done[who + 'Exile']), done.stack.length, fallback(done)]).toEqual([7, [], 0, false]);
    expect(logged(done, /^"Nicol Bolas, the Arisen" enters the Battlefield under /)).toBe(true);
  });

  it.each(ENGINE)('%s: Ajani, Nacatl Pariah — another Cat of theirs dies and the seat takes the offer: Ajani, Nacatl Avenger with loyalty 3; a Grizzly Bears dying, or an opponent\'s Cat, offers nothing', who => {
    const ajani = card(AJANI, who), lions = card('Savannah Lions', who), bears = card('Grizzly Bears', who), foe = after(who), theirs = card('Savannah Lions', foe);
    const s = table(who, { [who + 'Battlefield']: [ajani, lions, bears], [foe + 'Battlefield']: [theirs] });
    expect(kill(s, foe, bears).stack).toEqual([]);
    expect(kill(s, after(foe), theirs).stack).toEqual([]);
    const died = kill(s, foe, lions);
    expect(stackOf(died)).toEqual([['Ajani, Nacatl Pariah // Ajani, Nacatl Avenger Death Trigger', who]]);
    const done = drain(died);
    expect(face(done, who, 'Ajani, Nacatl Avenger', ajani)).toEqual(['Legendary Planeswalker — Ajani', { loyalty: 3 }, 1, true]);
    expect([logged(done, /^\[May\] "Ajani, Nacatl Pariah \/\/ Ajani, Nacatl Avenger": .+ takes it/), done.stack.length, fallback(done)]).toEqual([true, 0, false]);
  });

  it.each(ENGINE)('%s: Liliana, Heretical Healer — another nontoken creature of theirs dies: she returns as Liliana, Defiant Necromancer, and a 2/2 black Zombie with her; a token dying is nothing; gone before it resolves, no Zombie', who => {
    const liliana = card(LILIANA, who), bears = card('Grizzly Bears', who), token = card('Grizzly Bears', who, { isToken: true }), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [liliana, bears, token] });
    expect(kill(s, foe, token).stack).toEqual([]);
    const died = kill(s, foe, bears);
    expect(stackOf(died)).toEqual([['Liliana, Heretical Healer // Liliana, Defiant Necromancer Death Trigger', who]]);
    const done = drain(died), zombie = done[who + 'Battlefield'].find(c => c.name === 'Zombie Token');
    expect(face(done, who, 'Liliana, Defiant Necromancer', liliana)).toEqual(['Legendary Planeswalker — Liliana', { loyalty: 3 }, 1, true]);
    expect([zombie.isToken, zombie.power, zombie.toughness, zombie.typeLine, done.stack.length, fallback(done)]).toEqual([true, 2, 2, 'Token Creature — Zombie', 0, false]);
    // Returned to her owner's hand in response: nothing is exiled, and "if you do" makes no Zombie.
    const gone = drain(applyMutations(died, [{ type: 'MOVE_CARD', cardId: liliana.instanceId, to: 'hand' }], foe, ctx));
    expect([names(gone[who + 'Battlefield']), names(gone[who + 'Hand']), names(gone[who + 'Exile'])]).toEqual([['Grizzly Bears'], ['Liliana, Heretical Healer // Liliana, Defiant Necromancer'], []]);
  });

  it.each(ENGINE)('%s: Grist, Voracious Larva — a Grizzly Bears returns from their graveyard: the seat pays {G} and Grist returns as Grist, the Plague Swarm; one cast from the hand, or from another player\'s graveyard, asks nothing', who => {
    const grist = card(GRIST, who), bears = card('Grizzly Bears', who), zombify = card('Zombify', who), second = card('Grizzly Bears', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [grist, ...lands(who, 'Swamp', 4), ...lands(who, 'Forest', 3)], [who + 'Hand']: [zombify, second], [who + 'Graveyard']: [bears] });
    const fromHand = drain(cast(s, who, second));
    expect([names(fromHand[who + 'Battlefield']).includes('Grizzly Bears'), fromHand.stack.length, logged(fromHand, /Grist/)]).toEqual([true, 0, false]);
    const returned = step(cast(s, who, zombify, { targetCardId: bears.instanceId })).state;
    expect(stackOf(returned)).toEqual([['Grist, Voracious Larva // Grist, the Plague Swarm ETB Trigger', who]]);
    const done = drain(returned);
    expect(face(done, who, 'Grist, the Plague Swarm', grist)).toEqual(['Legendary Planeswalker — Grist', { loyalty: 3 }, 1, true]);
    expect([done[who + 'Battlefield'].filter(c => c.tapped).length, logged(done, /^\[Pay-gate\] "Grist, Voracious Larva \/\/ Grist, the Plague Swarm": .+ pays \(pay \{G\}\)\.$/), fallback(done)]).toEqual([5, true, false]);
    // From an opponent's graveyard it did not enter from YOUR graveyard.
    const stolen = card('Grizzly Bears', foe);
    const other = applyMutations({ ...s, [foe + 'Graveyard']: [stolen] }, [{ type: 'MOVE_CARD', cardId: stolen.instanceId, to: 'battlefield', controller: who }], who, ctx);
    expect([names(other[who + 'Battlefield']).includes('Grizzly Bears'), other.stack.length]).toEqual([true, 0]);
  });

  it.each(ENGINE)('%s: Grist herself returned from the graveyard triggers it; a creature its controller cast from their graveyard does too; with no {G} to pay she stays a Larva', who => {
    const grist = card(GRIST, who), zombify = card('Zombify', who);
    const s = table(who, { [who + 'Battlefield']: [...lands(who, 'Swamp', 4), ...lands(who, 'Forest', 1)], [who + 'Hand']: [zombify], [who + 'Graveyard']: [grist] });
    const done = drain(cast(s, who, zombify, { targetCardId: grist.instanceId }));
    expect([names(done[who + 'Battlefield']).includes('Grist, the Plague Swarm'), done.stack.length, fallback(done)]).toEqual([true, 0, false]);
    // No green mana left: the payment is declined and nothing is exiled.
    const broke = drain(cast({ ...s, [who + 'Battlefield']: lands(who, 'Swamp', 4) }, who, zombify, { targetCardId: grist.instanceId }));
    expect([names(broke[who + 'Battlefield']).includes('Grist, Voracious Larva // Grist, the Plague Swarm'), names(broke[who + 'Exile']), broke.stack.length]).toEqual([true, [], 0]);
    // The entry event of a creature that was cast from its controller's graveyard.
    const larva = card(GRIST, who), escaped = card('Grizzly Bears', who, { wasCast: true, castFromZone: 'graveyard' }), plain = card('Grizzly Bears', who, { wasCast: true, castFromZone: 'hand' });
    const board = table(who, { [who + 'Battlefield']: [larva, escaped, plain] });
    const entered = c => emitEvent(board, { type: 'etb', controller: who, subject: c, payload: { from: { zone: 'Stack', seat: null } } }, ctx).state;
    expect([stackOf(entered(escaped)), stackOf(entered(plain))]).toEqual([[['Grist, Voracious Larva // Grist, the Plague Swarm ETB Trigger', who]], []]);
  });

  it.each(ENGINE)("%s: Jace, Vryn's Prodigy — the card he discards is the fifth in the graveyard: he returns as Jace, Telepath Unbound; with three there he only loots", who => {
    const jace = card(JACE, who), yard = n => Array.from({ length: n }, () => card('Opt', who));
    const s = n => table(who, { [who + 'Battlefield']: [jace], [who + 'Hand']: [card('Shock', who)], [who + 'Graveyard']: yard(n) });
    const few = drain(act(s(3), who, turn(jace)));
    expect([names(few[who + 'Battlefield']), few[who + 'Graveyard'].length, few[who + 'Hand'].length, live(few, jace.instanceId).tapped]).toEqual([["Jace, Vryn's Prodigy // Jace, Telepath Unbound"], 4, 1, true]);
    expect(logged(few, /condition not met \(5\+ cards in your graveyard\)/)).toBe(true);
    const done = drain(act(s(4), who, turn(jace)));
    expect(face(done, who, 'Jace, Telepath Unbound', jace)).toEqual(['Legendary Planeswalker — Jace', { loyalty: 5 }, 1, true]);
    expect([done[who + 'Graveyard'].length, done.stack.length, fallback(done)]).toEqual([5, 0, false]);
  });

  it.each(ENGINE)('%s: Nissa, Vastwood Seer — the seventh land turns her into Nissa, Sage Animist; a sixth land stacks nothing', who => {
    const nissa = card(NISSA, who), forest = card('Forest', who);
    const s = n => table(who, { [who + 'Battlefield']: [nissa, ...lands(who, 'Forest', n)], [who + 'Hand']: [forest] });
    const six = act(s(5), who, { type: 'PLAY_LAND', cardId: forest.instanceId });
    expect([six[who + 'Battlefield'].length, six.stack.length]).toEqual([7, 0]);
    const seventh = act(s(6), who, { type: 'PLAY_LAND', cardId: forest.instanceId });
    expect(stackOf(seventh)).toEqual([['Nissa, Vastwood Seer // Nissa, Sage Animist Landfall Trigger', who]]);
    const done = drain(seventh);
    expect(face(done, who, 'Nissa, Sage Animist', nissa)).toEqual(['Legendary Planeswalker — Nissa', { loyalty: 3 }, 1, true]);
    // A land destroyed in response: six lands as it resolves, and she stays.
    const fewer = drain({ ...seventh, [who + 'Battlefield']: seventh[who + 'Battlefield'].slice(0, -1) });
    expect([names(fewer[who + 'Battlefield'])[0], fewer.stack.length]).toEqual(['Nissa, Vastwood Seer // Nissa, Sage Animist', 0]);
  });

  it.each(ENGINE)('%s: Tamiyo, Inquisitive Student — the third card they draw in a turn turns her into Tamiyo, Seasoned Scholar; the second does not, nor an opponent\'s third', who => {
    const tamiyo = card(TAMIYO, who), divination = card('Divination', who), foe = after(who);
    const s = drew => ({ ...table(who, { [who + 'Battlefield']: [tamiyo, ...lands(who, 'Island', 3)], [who + 'Hand']: [divination] }), drawsThisTurn: { [who]: drew } });
    // No draw yet this turn: Divination's two are the first and second.
    const two = drain(cast(s(0), who, divination));
    expect([names(two[who + 'Battlefield'])[0], two[who + 'Hand'].length]).toEqual(['Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar', 2]);
    const done = drain(cast(s(1), who, divination));
    expect(face(done, who, 'Tamiyo, Seasoned Scholar', tamiyo)).toEqual(['Legendary Planeswalker — Tamiyo', { loyalty: 2 }, 1, true]);
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
    const theirs = applyMutations({ ...s(0), drawsThisTurn: { [foe]: 2 } }, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }], foe, ctx);
    expect([theirs.stack.length, names(theirs[who + 'Battlefield'])[0]]).toEqual([0, 'Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar']);
  });

  it.each(ENGINE)('%s: Huatli, Poet of Unity and Crystal Fragments return as Sagas with their first lore counter — chapter I on the stack; the Equipment comes off its creature', who => {
    const huatli = card('Huatli, Poet of Unity', who), fragments = card('Crystal Fragments', who), bears = card('Grizzly Bears', who);
    const worn = { ...fragments, attachedTo: bears.instanceId };
    const s = table(who, { [who + 'Battlefield']: [huatli, worn, bears, ...lands(who, 'Plains', 7)] });
    const roar = step(act(s, who, turn(huatli))).state;
    expect(face(roar, who, 'Roar of the Fifth People', huatli)).toEqual(['Enchantment — Saga', { lore: 1 }, 1, true]);
    expect(stackOf(roar)).toEqual([['Roar of the Fifth People Chapter', who]]);
    expect(names(drain(roar)[who + 'Battlefield']).filter(n => n === 'Dinosaur Token').length).toBe(2);
    const summon = step(act(s, who, turn(fragments))).state, alexander = summon[who + 'Battlefield'].find(c => c.name === 'Summon: Alexander');
    expect([alexander.typeLine, alexander.counters, alexander.attachedTo ?? null, stackOf(summon), fallback(summon)]).toEqual(['Enchantment Creature — Saga Construct', { lore: 1 }, null, [['Summon: Alexander Chapter', who]], false]);
  });

  it.each(ENGINE)("%s: Conqueror's Galleon attacks — at end of combat it is exiled and returns as Conqueror's Foothold, a land under its controller's control", who => {
    const galleon = card(GALLEON, who, { typeLine: 'Artifact Creature — Vehicle', crewed: true }), foe = after(who);
    expect(trigger(card(GALLEON, who), /attacks/).effects).toEqual([expect.objectContaining({ kind: 'exileReturnSelfEndCombat', transformed: true, control: 'you' })]);
    const attacked = drain(attack(table(who, { [who + 'Battlefield']: [galleon] }), who, foe, [galleon]));
    expect(attacked.delayedDepartures).toEqual([expect.objectContaining({ controller: who, cardId: galleon.instanceId, action: 'exileReturnTransformed', at: 'endCombat', underYourControl: true })]);
    const end = toStep({ ...attacked, currentPhase: 'combatDamage' }, 'endCombat');
    expect(stackOf(end)).toEqual([["Conqueror's Galleon // Conqueror's Foothold End of Combat Return", who]]);
    const done = drain(end);
    expect(face(done, who, "Conqueror's Foothold", galleon)).toEqual(['Land', {}, 1, true]);
    expect([done.delayedDepartures, done.stack.length, fallback(done)]).toEqual([[], 0, false]);
    // Blinked before end of combat, it is a new object: the delayed trigger finds nothing to exile.
    const blinked = drain({ ...end, [who + 'Battlefield']: [{ ...galleon, enteredAt: 9999 }] });
    expect(names(blinked[who + 'Battlefield'])).toEqual(["Conqueror's Galleon // Conqueror's Foothold"]);
  });

  it.each(ENGINE)('%s: Kytheon, Hero of Akros — he and two other creatures attacked: at end of combat he returns as Gideon, Battle-Forged with loyalty 3; with one other attacker, or left at home, nothing triggers', who => {
    const kytheon = card('Kytheon, Hero of Akros', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), foe = after(who);
    expect(trigger(kytheon, /end of combat/)).toMatchObject({ trigger: 'At end of combat', interveningIf: { kind: 'attackedThisCombatWith', others: 2 }, effects: [{ kind: 'exileReturnSelf', subjectName: 'Kytheon', transformed: true }] });
    const s = table(who, { [who + 'Battlefield']: [kytheon, bears, giant] });
    const end = attackers => toStep({ ...attack(s, who, foe, attackers), currentPhase: 'combatDamage' }, 'endCombat');
    expect(end([kytheon, bears]).stack).toEqual([]);
    expect(end([bears, giant]).stack).toEqual([]);
    const three = end([kytheon, bears, giant]);
    expect([three.attackedThisCombat.refs.map(r => r.cardId), stackOf(three)]).toEqual([[kytheon, bears, giant].map(c => c.instanceId), [['Kytheon, Hero of Akros // Gideon, Battle-Forged End of Combat Trigger', who]]]);
    const done = drain(three);
    expect(face(done, who, 'Gideon, Battle-Forged', kytheon)).toEqual(['Legendary Planeswalker — Gideon', { loyalty: 3 }, 1, true]);
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
    // The list is this combat's: in an additional combat nobody has attacked yet, and the turn's end clears it.
    expect(toStep({ ...three, stack: [], phaseTriggersFiredFor: null, currentPhase: 'combatDamage', combatOrdinal: 2 }, 'endCombat').stack).toEqual([]);
    let next = { ...done, currentPhase: 'end' };
    for (let i = 0; i < 6 && next.activePlayer === who; i++) next = progressPhase(next);
    expect([next.activePlayer, next.attackedThisCombat]).toEqual([foe, undefined]);
  });

  it('a card with no back face is exiled and stays there (CR 701.28), and nothing follows "if you do"', () => {
    const plain = { ...card(LILIANA, 'ai'), layout: 'normal', cardFaces: undefined }, bears = card('Grizzly Bears', 'ai');
    const died = kill(table('ai', { aiBattlefield: [plain, bears] }), 'ai2', bears);
    const done = drain(died);
    expect([names(done.aiBattlefield), names(done.aiExile), logged(done, /cannot enter transformed/), done.stack.length]).toEqual([[], ['Liliana, Heretical Healer // Liliana, Defiant Necromancer'], true, 0]);
  });

  it('the human: Sorin and Nissa turn without a question; Ajani\'s "you may" and Grist\'s {G} are asked', () => {
    const ajani = card(AJANI, 'player'), lions = card('Savannah Lions', 'player');
    const cats = kill(human(table('player', { playerBattlefield: [ajani, lions] }), 'player'), 'ai', lions);
    const offer = step(cats);
    expect(offer.requests?.[0]).toMatchObject({ type: 'mayGate', sourceCardName: 'Ajani, Nacatl Pariah // Ajani, Nacatl Avenger', mayEffects: [{ kind: 'exileReturnSelf', transformed: true }] });
    const grist = card(GRIST, 'player'), bears = card('Grizzly Bears', 'player');
    const board = human(table('player', { playerBattlefield: [grist, card('Forest', 'player')], playerGraveyard: [bears] }), 'player');
    const entered = applyMutations(board, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }], 'player', ctx);
    expect(stackOf(entered)).toEqual([['Grist, Voracious Larva // Grist, the Plague Swarm ETB Trigger', 'player']]);
    expect(step(entered).requests?.[0]).toMatchObject({ type: 'payGate', manaCost: '{G}' });
    const sorin = card(SORIN, 'player');
    const s = human(table('player', { currentPhase: 'combatDamage', playerBattlefield: [sorin] }), 'player');
    const done = drain(toStep({ ...s, lifeGainedThisTurn: { ...s.lifeGainedThisTurn, player: 4 } }, 'main2'));
    expect([names(done.playerBattlefield), done.pendingResolutionChoice ?? null, fallback(done)]).toEqual([['Sorin, Ravenous Neonate'], null, false]);
  });

  it("the human's Jace: the condition waits for the card they choose to discard, and counts it", () => {
    const jace = card(JACE, 'player'), shock = card('Shock', 'player'), opt = card('Opt', 'player');
    const s = human(table('player', { playerBattlefield: [jace], playerHand: [shock], playerLibrary: [opt], playerGraveyard: Array.from({ length: 4 }, () => card('Opt', 'player')) }), 'player');
    const asked = drain(act(s, 'player', turn(jace)));
    expect(asked.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, thenMutations: [{ type: 'CONDITIONAL', condition: { kind: 'graveyardCount', min: 5 }, then: [{ type: 'EXILE_RETURN_SELF', transformed: true }] }] });
    expect([names(asked.playerBattlefield), asked.playerHand.length, asked.playerGraveyard.length]).toEqual([["Jace, Vryn's Prodigy // Jace, Telepath Unbound"], 2, 4]);
    // The table's discard handler puts the chosen card in the graveyard, then applies what was parked.
    const discarded = { ...asked, pendingDiscardRequest: null, playerHand: asked.playerHand.filter(c => c !== asked.playerHand[0]), playerGraveyard: [...asked.playerGraveyard, asked.playerHand[0]] };
    const done = applyMutations(discarded, asked.pendingDiscardRequest.thenMutations, 'player', ctx);
    expect([names(done.playerBattlefield), done.playerBattlefield[0].counters]).toEqual([['Jace, Telepath Unbound'], { loyalty: 5 }]);
  });
});

describe('Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time (EDHREC cluster 547)', () => {
  const transforming = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'transformSelf'));

  it('reads the death trigger with its three time counters, the rebound it gives, and the Temple\'s mana with its rider', () => {
    const ojer = card(PAKPATIQ, 'ai'), temple = back(PAKPATIQ, 'ai', { counters: { time: 3 } });
    expect(trigger(ojer, /dies$/).effects).toEqual([expect.objectContaining({ kind: 'returnDepartedSelf', tapped: true, transformed: true, entryCounters: { time: 3 } })]);
    expect(trigger(ojer, /cast/)).toMatchObject({ trigger: 'Whenever you cast an instant spell from your hand', effects: [{ kind: 'subjectGainsRebound' }] });
    expect(compileAbilities(temple).map(a => [a.kind, a.effects.map(e => e.kind)])).toEqual([['mana', ['mana', 'removeOwnCounter']], ['activated', ['transformSelf']]]);
    expect(transforming(temple)).toMatchObject({ timing: 'sorcery', activationCondition: { kind: 'sourceCountersAtMost', counterType: 'time', max: 0 } });
    const options = getManaProduction(temple, { battlefield: [temple] }).options;
    expect(options).toEqual([expect.objectContaining({ bundle: expect.objectContaining({ U: 1 }), cost: 0, shed: 'time' })]);
    expect([shedForFloatedColor(options, 'U'), shedForFloatedColor(getManaProduction(card('Island', 'ai'), {}).options, 'U')]).toEqual(['time', null]);
  });

  it.each(ENGINE)('%s: Ojer Pakpatiq dies — it returns tapped as Temple of Cyclical Time with three time counters; exiled from the graveyard in response, it does not', who => {
    const ojer = card(PAKPATIQ, who), foe = after(who);
    const died = kill(table(who, { [who + 'Battlefield']: [ojer] }), foe, ojer);
    expect(stackOf(died)).toEqual([['Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time Death Trigger', who]]);
    const done = drain(died), temple = done[who + 'Battlefield'][0];
    expect([temple.name, temple.typeLine, temple.counters, temple.tapped, temple.transformFaceIndex, names(done[who + 'Graveyard']), fallback(done)]).toEqual([TEMPLE, 'Land', { time: 3 }, true, 1, [], false]);
    const exiled = drain(applyMutations(died, [{ type: 'MOVE_CARD', cardId: ojer.instanceId, to: 'exile' }], foe, ctx));
    expect([names(exiled[who + 'Battlefield']), names(exiled[who + 'Exile'])]).toEqual([[], ['Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time']]);
  });

  it.each(ENGINE)('%s: the Temple taps for {U} and a time counter comes off — paying for a spell, and floated; with none left it still taps, and then {2}{U}, {T} turns it back into Ojer Pakpatiq', who => {
    const temple = back(PAKPATIQ, who, { counters: { time: 2 } }), opt = card('Opt', who);
    const s = table(who, { [who + 'Battlefield']: [temple], [who + 'Hand']: [opt] });
    const paid = cast(s, who, opt);
    expect([live(paid, temple.instanceId).counters, live(paid, temple.instanceId).tapped, stackOf(paid)]).toEqual([{ time: 1 }, true, [['Opt', who]]]);
    const floated = act(s, who, { type: 'TAP_CARD', cardId: temple.instanceId, addMana: 'U' });
    expect([live(floated, temple.instanceId).counters, live(floated, temple.instanceId).tapped, floated[who + 'ManaPool'].U]).toEqual([{ time: 1 }, true, 1]);
    // The floated mana then pays without another counter coming off.
    const spent = cast(floated, who, opt);
    expect([live(spent, temple.instanceId).counters, spent[who + 'ManaPool'].U, stackOf(spent)]).toEqual([{ time: 1 }, 0, [['Opt', who]]]);
    const empty = cast({ ...s, [who + 'Battlefield']: [{ ...temple, counters: {} }] }, who, opt);
    expect([live(empty, temple.instanceId).counters, stackOf(empty)]).toEqual([{}, [['Opt', who]]]);
    // The transform: refused while a counter is left, and outside its controller's main phase.
    const islands = lands(who, 'Island', 3), ready = { ...temple, counters: {} };
    const board = t => table(who, { [who + 'Battlefield']: [t, ...islands] });
    const flip = t => ({ type: 'ACTIVATE_ABILITY', cardId: t.instanceId, abilityId: transforming(t).id });
    expect(validateCosts(transforming(temple), temple, board(temple), who)).toMatchObject({ ok: false, reason: 'Activate only if it has no time counters on it (it has 2).' });
    expect(validate({ ...board(ready), activePlayer: after(who) }, who, flip(ready)).ok).toBe(false);
    const done = drain(act(board(ready), who, flip(ready))), ojer = live(done, temple.instanceId);
    expect([ojer.name, ojer.typeLine, ojer.transformFaceIndex, ojer.enteredAt === temple.enteredAt, ojer.tapped, fallback(done)]).toEqual(
      ['Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time', 'Legendary Creature — God', 0, true, true, false]);
  });

  it.each(ENGINE)('%s: an instant cast from their hand gains rebound — exiled as it resolves, to be cast at their next upkeep; a sorcery, or an opponent\'s instant, gains nothing', who => {
    const ojer = card(PAKPATIQ, who), opt = card('Opt', who), divination = card('Divination', who), foe = after(who), theirs = card('Opt', foe);
    const s = table(who, { [who + 'Battlefield']: [ojer, ...lands(who, 'Island', 3)], [who + 'Hand']: [opt, divination], [foe + 'Hand']: [theirs], [foe + 'ManaPool']: pool({ U: 1 }) });
    const stacked = cast(s, who, opt);
    expect(stackOf(stacked)).toEqual([['Opt', who], ['Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time Cast Trigger', who]]);
    const granted = step(stacked).state;
    expect([granted.stack[0].card.grantedReboundCast === granted.stack[0].instanceId, logged(granted, /^"Opt" gains rebound \("Ojer Pakpatiq, Deepest Epoch \/\/ Temple of Cyclical Time"\)\.$/)]).toEqual([true, true]);
    const done = drain(granted);
    expect([names(done[who + 'Exile']), names(done[who + 'Graveyard']), done.delayedRebound, done[who + 'Exile'][0].grantedReboundCast, fallback(done)]).toEqual(
      [['Opt'], [], [expect.objectContaining({ controller: who, cardId: opt.instanceId })], undefined, false]);
    const sorcery = drain(cast(s, who, divination));
    expect([names(sorcery[who + 'Exile']), names(sorcery[who + 'Graveyard']), sorcery.delayedRebound ?? []]).toEqual([[], ['Divination'], []]);
    const other = drain(cast({ ...s, priorityPlayer: foe }, foe, theirs));
    expect([names(other[foe + 'Exile']), names(other[foe + 'Graveyard'])]).toEqual([[], ['Opt']]);
    // The spell countered out from under the trigger: nothing gains rebound.
    const gone = step({ ...stacked, stack: stacked.stack.slice(1) }).state;
    expect([gone.stack.length, logged(gone, /no longer on the stack/)]).toEqual([0, true]);
  });
});

describe('dies, and returns transformed (EDHREC cluster 547)', () => {
  it('reads Harvest Hand\'s return under "your control", Skin Invasion\'s as the Aura alone, and Loyal Cathar\'s as its own at the next end step', () => {
    expect(trigger(card('Harvest Hand', 'ai'), /dies$/).effects).toEqual([expect.objectContaining({ kind: 'returnDepartedSelf', transformed: true, underYourControl: true })]);
    expect(trigger(card('Skin Invasion', 'ai'), /dies$/).effects).toEqual([expect.objectContaining({ kind: 'returnHostThenSelfTransformed', auraOnly: true })]);
    expect(trigger(card('Loyal Cathar', 'ai'), /dies$/).effects).toEqual([expect.objectContaining({ kind: 'returnSubjectNextEndStep', own: true, transformed: true, underYourControl: true })]);
    expect(trigger(card('Biolume Egg', 'ai'), /sacrifice/)).toMatchObject({ trigger: 'When you sacrifice this creature', effects: [{ kind: 'returnSubjectNextEndStep', own: true, transformed: true }] });
    // The delayed return is the card's own: on a trigger about another creature it stays unread.
    const watcher = { ...card('Grizzly Bears', 'ai'), rulesText: 'Whenever another creature dies, return it to the battlefield transformed under your control at the beginning of the next end step.' };
    expect(compileAbilities(watcher)[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it.each(ENGINE)('%s: Harvest Hand dies — it returns at once as Scrounged Scythe, an Equipment, under the control of the player who controlled it, not its owner', who => {
    const foe = after(who), hand = card('Harvest Hand', foe);
    const done = drain(kill(table(who, { [who + 'Battlefield']: [hand] }), foe, hand));
    const scythe = done[who + 'Battlefield'][0];
    expect([scythe.name, scythe.typeLine, scythe.owner, scythe.transformFaceIndex, names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']).includes('Harvest Hand // Scrounged Scythe'), fallback(done)]).toEqual(
      ['Scrounged Scythe', 'Artifact — Equipment', foe, 1, [], false, false]);
  });

  it.each(ENGINE)('%s: Skin Invasion — the creature it enchants dies and the Aura returns from the graveyard as Skin Shedder, a 3/4 creature enchanting nothing; an Aura gone from the graveyard does not', who => {
    const bears = card('Grizzly Bears', who), aura = card('Skin Invasion', who, { attachedTo: bears.instanceId, attachedAt: 2 }), foe = after(who);
    const died = kill(table(who, { [who + 'Battlefield']: [bears, aura] }), foe, bears, 'Lightning Bolt');
    expect(stackOf(died)).toEqual([['Skin Invasion // Skin Shedder Death Trigger', who]]);
    const done = drain(died), shedder = done[who + 'Battlefield'][0];
    expect([shedder.name, shedder.typeLine, shedder.power, shedder.toughness, shedder.attachedTo ?? null, names(done[who + 'Graveyard']), fallback(done)]).toEqual(
      ['Skin Shedder', 'Creature — Insect Horror', '3', '4', null, ['Grizzly Bears'], false]);
    const lost = drain(applyMutations(died, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'exile' }], foe, ctx));
    expect([names(lost[who + 'Battlefield']), names(lost[who + 'Exile'])]).toEqual([[], ['Skin Invasion // Skin Shedder']]);
  });

  it.each(ENGINE)('%s: Loyal Cathar dies — at the beginning of the next end step it returns as Unhallowed Cathar; gone from the graveyard by then, it does not', who => {
    const cathar = card('Loyal Cathar', who), foe = after(who);
    const died = drain(kill(table(who, { currentPhase: 'main2', [who + 'Battlefield']: [cathar] }), foe, cathar));
    expect([names(died[who + 'Battlefield']), names(died[who + 'Graveyard']), died.delayedDepartures]).toEqual(
      [[], ['Loyal Cathar // Unhallowed Cathar'], [expect.objectContaining({ controller: who, cardId: cathar.instanceId, action: 'returnFromGraveyard', transformed: true, underYourControl: true })]]);
    const end = toStep(died, 'end');
    expect(stackOf(end)).toEqual([['Loyal Cathar // Unhallowed Cathar Delayed Return', who]]);
    const done = drain(end), zombie = done[who + 'Battlefield'][0];
    expect([zombie.name, zombie.typeLine, zombie.transformFaceIndex, names(done[who + 'Graveyard']), fallback(done)]).toEqual(['Unhallowed Cathar', 'Creature — Zombie Soldier', 1, [], false]);
    const exiled = drain(toStep(applyMutations(died, [{ type: 'MOVE_CARD', cardId: cathar.instanceId, to: 'exile' }], foe, ctx), 'end'));
    expect([names(exiled[who + 'Battlefield']), names(exiled[who + 'Exile'])]).toEqual([[], ['Loyal Cathar // Unhallowed Cathar']]);
  });

  it.each(ENGINE)("%s: Biolume Egg sacrificed to Ashnod's Altar — at the beginning of the next end step it returns as Biolume Serpent under its owner's control", who => {
    const egg = card('Biolume Egg', who), altar = card("Ashnod's Altar", who);
    const s = table(who, { currentPhase: 'main2', [who + 'Battlefield']: [egg, altar] });
    const outlet = compileAbilities(altar).find(a => a.costs.some(c => c.kind === 'sacrifice'));
    const sacrificed = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: altar.instanceId, abilityId: outlet.id, sacrificeIds: [egg.instanceId] }));
    expect([names(sacrificed[who + 'Graveyard']), sacrificed[who + 'ManaPool'].C, sacrificed.delayedDepartures]).toEqual(
      [['Biolume Egg // Biolume Serpent'], 2, [expect.objectContaining({ cardId: egg.instanceId, action: 'returnFromGraveyard', transformed: true })]]);
    const done = drain(toStep(sacrificed, 'end')), serpent = done[who + 'Battlefield'].find(c => c.name === 'Biolume Serpent');
    expect([serpent.typeLine, serpent.transformFaceIndex, serpent.owner, names(done[who + 'Graveyard']), fallback(done)]).toEqual(['Creature — Serpent', 1, who, [], false]);
    // Destroyed, it was not sacrificed: nothing is scheduled.
    const killed = drain(kill(s, after(who), egg));
    expect([names(killed[who + 'Graveyard']), killed.delayedDepartures ?? []]).toEqual([['Biolume Egg // Biolume Serpent'], []]);
  });

  it('the human\'s Ojer Pakpatiq, Harvest Hand and Loyal Cathar return the same way, with no question', () => {
    const ojer = card(PAKPATIQ, 'player'), hand = card('Harvest Hand', 'player');
    const s = human(table('player', { playerBattlefield: [ojer, hand] }), 'player');
    const done = drain(kill(drain(kill(s, 'ai', ojer)), 'ai', hand));
    expect([names(done.playerBattlefield).sort(), done.playerBattlefield.find(c => c.name === TEMPLE).counters, done.pendingResolutionChoice ?? null, fallback(done)]).toEqual(
      [['Scrounged Scythe', TEMPLE], { time: 3 }, null, false]);
  });
});

describe('returns transformed, attached to a target (EDHREC cluster 547)', () => {
  const WITCH = 'Accursed Witch', CURSE = 'Infectious Curse', GRACE = 'Radiant Grace', RESTRAINTS = 'Radiant Restraints', STRANGLER = 'Vengeful Strangler', GRASP = 'Strangling Grasp';
  const attachedOf = (st, who, name) => { const c = st[who + 'Battlefield'].find(x => x.name === name); return c ? [c.typeLine, c.attachedTo ?? null, c.attachedToPlayer ?? null, c.transformFaceIndex] : null; };

  it('reads each return with its target: an opponent for the Curses, an opponent\'s creature or planeswalker for Strangling Grasp', () => {
    expect(trigger(card(WITCH, 'ai'), /dies$/)).toMatchObject({ trigger: 'When this creature dies', effects: [{ kind: 'returnSelfTransformedAttached', player: true, target: 'target opponent' }] });
    expect(trigger(card(GRACE, 'ai'), /dies$/)).toMatchObject({ trigger: 'When enchanted creature dies', effects: [{ kind: 'returnSelfTransformedAttached', player: true }] });
    expect(trigger(card(STRANGLER, 'ai'), /dies$/).effects).toEqual([expect.objectContaining({ kind: 'returnSelfTransformedAttached', target: 'target creature or planeswalker an opponent controls' })]);
    // "It" on a trigger about another creature's death is that creature, not this card: unread.
    const watcher = { ...card('Grizzly Bears', 'ai'), rulesText: 'Whenever another creature dies, return it to the battlefield transformed under your control attached to target opponent.' };
    expect(compileAbilities(watcher)[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it.each(ENGINE)('%s: Accursed Witch dies — the seat names an opponent as the trigger goes on the stack, and she returns as Infectious Curse attached to that player; at their upkeep they lose 1 life and the seat gains 1', who => {
    const witch = card(WITCH, who), foe = after(who);
    const died = announceZoneTargets(kill(table(who, { [who + 'Battlefield']: [witch] }), foe, witch));
    const cursed = died.stack[0].targetCardId;
    expect([stackOf(died), SEATS.includes(cursed) && cursed !== who, died.stack[0].zoneTargetAnnounced]).toEqual([[['Accursed Witch // Infectious Curse Death Trigger', who]], true, true]);
    const done = drain(died);
    expect([attachedOf(done, who, CURSE), names(done[who + 'Graveyard']), done.stack.length, fallback(done)]).toEqual([['Enchantment — Aura Curse', null, cursed, 1], [], 0, false]);
    const upkeep = drain(toStep({ ...done, activePlayer: cursed, priorityPlayer: cursed, currentPhase: 'untap' }, 'upkeep'));
    expect([upkeep[cursed + 'Life'], upkeep[who + 'Life']]).toEqual([39, 41]);
    // Exiled from the graveyard in response, she does not return.
    const gone = drain(applyMutations(died, [{ type: 'MOVE_CARD', cardId: witch.instanceId, to: 'exile' }], foe, ctx));
    expect([names(gone[who + 'Battlefield']), names(gone[who + 'Exile'])]).toEqual([[], ['Accursed Witch // Infectious Curse']]);
  });

  it.each(ENGINE)('%s: Radiant Grace — its creature dies and the Aura returns as Radiant Restraints attached to an opponent; Vengeful Strangler dies and returns as Strangling Grasp on an opponent\'s creature', who => {
    const bears = card('Grizzly Bears', who), grace = card(GRACE, who, { attachedTo: bears.instanceId, attachedAt: 2 }), foe = after(who);
    const died = announceZoneTargets(kill(table(who, { [who + 'Battlefield']: [bears, grace] }), foe, bears, 'Lightning Bolt'));
    const cursed = died.stack[0].targetCardId;
    const done = drain(died);
    expect([attachedOf(done, who, RESTRAINTS), SEATS.includes(cursed) && cursed !== who, names(done[who + 'Graveyard']), fallback(done)]).toEqual([['Enchantment — Aura Curse', null, cursed, 1], true, ['Grizzly Bears'], false]);
    const strangler = card(STRANGLER, who), wurm = card('Craw Wurm', foe), mine = card('Grizzly Bears', who);
    const choked = announceZoneTargets(kill(table(who, { [who + 'Battlefield']: [strangler, mine], [foe + 'Battlefield']: [wurm] }), foe, strangler));
    expect(choked.stack[0].targetCardId).toBe(wurm.instanceId);
    const grasped = drain(choked);
    expect([attachedOf(grasped, who, GRASP), names(grasped[who + 'Graveyard']), fallback(grasped)]).toEqual([['Enchantment — Aura', wurm.instanceId, null, 1], [], false]);
    // The creature it aimed at is gone as the trigger resolves: the target is illegal and the card stays in the graveyard.
    const fled = drain(applyMutations(choked, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'hand' }], foe, ctx));
    expect([names(fled[who + 'Battlefield']), names(fled[who + 'Graveyard'])]).toEqual([['Grizzly Bears'], ['Vengeful Strangler // Strangling Grasp']]);
    // With no creature or planeswalker to aim at, the trigger is removed and nothing returns.
    const none = announceZoneTargets(kill(table(who, { [who + 'Battlefield']: [strangler] }), foe, strangler));
    expect([none.stack, names(none[who + 'Graveyard'])]).toEqual([[], ['Vengeful Strangler // Strangling Grasp']]);
  });

  it('the human is asked for the opponent as the trigger goes on the stack: themselves is no answer, and the Curse lands on the player they name', () => {
    const witch = card(WITCH, 'player');
    const asked = announceZoneTargets(kill(human(table('player', { playerBattlefield: [witch] }), 'player'), 'ai', witch));
    expect([asked.pendingZoneTarget, asked.stack[0].awaitingZoneTarget, asked.stack[0].targetCardId ?? null]).toEqual(
      [expect.objectContaining({ controller: 'player', sourceCardName: 'Accursed Witch // Infectious Curse' }), true, null]);
    expect(chooseZoneTriggerTarget(asked, 'player')).toBe(asked);
    const named = chooseZoneTriggerTarget(asked, 'ai2');
    expect([named.stack[0].targetCardId, named.pendingZoneTarget ?? null]).toEqual(['ai2', null]);
    const done = drain(named);
    expect([attachedOf(done, 'player', CURSE), fallback(done)]).toEqual([['Enchantment — Aura Curse', null, 'ai2', 1], false]);
  });
});

describe('Golden Guardian // Gold-Forge Garrison (EDHREC cluster 547)', () => {
  const GUARDIAN = 'Golden Guardian', GARRISON = 'Gold-Forge Garrison';
  const fighting = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'fight'));
  const fight = (c, target) => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: fighting(c).id, targetCardId: target.instanceId });

  it('reads the fight and the delayed trigger it creates for the turn as one ability; the land\'s mana and its Golem', () => {
    const guardian = card(GUARDIAN, 'ai');
    expect(fighting(guardian)).toMatchObject({ effects: [{ kind: 'fight', target: 'another creature you control', diesReturnTransformed: true }], confidence: 'parsed' });
    expect(compileAbilities(back(GUARDIAN, 'ai')).map(a => [a.kind, a.effects.map(e => e.kind)])).toEqual([['mana', ['mana']], ['activated', ['token']]]);
  });

  it.each(ENGINE)('%s: the Guardian fights their Craw Wurm and dies — it returns as Gold-Forge Garrison, a land, under the control of the player who activated it', who => {
    const guardian = card(GUARDIAN, who), wurm = card('Craw Wurm', who), theirs = card('Craw Wurm', after(who));
    const s = table(who, { [who + 'Battlefield']: [guardian, wurm, ...lands(who, 'Forest', 2)], [after(who) + 'Battlefield']: [theirs] });
    // "Another target creature you control": an opponent's creature is no target.
    expect(validate(s, who, fight(guardian, theirs)).ok).toBe(false);
    const fought = step(act(s, who, fight(guardian, wurm))).state;
    expect([names(fought[who + 'Graveyard']).sort(), stackOf(fought)]).toEqual([['Craw Wurm', 'Golden Guardian // Gold-Forge Garrison'], [['Golden Guardian // Gold-Forge Garrison Delayed Return', who]]]);
    const done = drain(fought), garrison = done[who + 'Battlefield'].find(c => c.name === GARRISON);
    expect([garrison.typeLine, garrison.transformFaceIndex, garrison.diesReturnsTransformed, names(done[who + 'Graveyard']), done.stack.length, fallback(done)]).toEqual(['Land', 1, undefined, ['Craw Wurm'], 0, false]);
    expect(logged(done, /^\[Return\] "Golden Guardian \/\/ Gold-Forge Garrison" returns to the battlefield transformed under /)).toBe(true);
  });

  it.each(ENGINE)('%s: it survives the fight and is destroyed later the same turn — it still returns; destroyed the next turn, or exiled from the graveyard in response, it does not', who => {
    const guardian = card(GUARDIAN, who), bears = card('Grizzly Bears', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [guardian, bears, ...lands(who, 'Forest', 2)] });
    const fought = drain(act(s, who, fight(guardian, bears)));
    expect([names(fought[who + 'Battlefield']).filter(n => n !== 'Forest'), live(fought, guardian.instanceId).damageMarked, !!live(fought, guardian.instanceId).diesReturnsTransformed]).toEqual([['Golden Guardian // Gold-Forge Garrison'], 2, true]);
    const killed = kill(fought, foe, guardian);
    expect(stackOf(killed)).toEqual([['Golden Guardian // Gold-Forge Garrison Delayed Return', who]]);
    expect(names(drain(killed)[who + 'Battlefield']).includes(GARRISON)).toBe(true);
    const exiled = drain(applyMutations(killed, [{ type: 'MOVE_CARD', cardId: guardian.instanceId, to: 'exile' }], foe, ctx));
    expect([names(exiled[who + 'Battlefield']).includes(GARRISON), names(exiled[who + 'Exile'])]).toEqual([false, ['Golden Guardian // Gold-Forge Garrison']]);
    // "This turn": the watch is the turn's.
    const later = kill({ ...fought, turnNumber: fought.turnNumber + 1 }, foe, guardian);
    expect([later.stack, names(later[who + 'Graveyard']).includes('Golden Guardian // Gold-Forge Garrison')]).toEqual([[], true]);
  });

  it('the human aims the fight at their own creature the same way, with no other question', () => {
    const guardian = card(GUARDIAN, 'player'), wurm = card('Craw Wurm', 'player');
    const s = human(table('player', { playerBattlefield: [guardian, wurm, ...lands('player', 'Forest', 2)] }), 'player');
    const done = drain(act(s, 'player', fight(guardian, wurm)));
    expect([names(done.playerBattlefield).filter(n => n !== 'Forest'), done.pendingResolutionChoice ?? null, fallback(done)]).toEqual([[GARRISON], null, false]);
  });
});

describe('Ral, Monsoon Mage // Ral, Leyline Prodigy (EDHREC cluster 547)', () => {
  it('reads the flip, the lost flip\'s damage and the won flip\'s offered exile-and-return', () => {
    expect(trigger(card(RAL, 'ai'), /cast/)).toMatchObject({ trigger: 'Whenever you cast an instant or sorcery spell during your turn', effects: [{ kind: 'coinFlip' },
      { kind: 'conditional', live: true, condition: { kind: 'lostFlip' }, then: [{ kind: 'damage', amount: 1, target: 'you' }] },
      { kind: 'conditional', live: true, condition: { kind: 'wonFlip' }, then: [{ kind: 'exileReturnSelf', subjectName: 'Ral', transformed: true, control: 'owner', offer: true }] }] });
  });

  it.each(ENGINE)('%s: the flip is lost — Ral deals 1 damage to them; won — the seat exiles him and he returns as Ral, Leyline Prodigy with one more loyalty for each instant and sorcery it cast this turn', who => {
    const ral = card(RAL, who), opt = card('Opt', who), second = card('Opt', who);
    const s = table(who, { [who + 'Battlefield']: [ral, ...lands(who, 'Island', 2)], [who + 'Hand']: [opt, second] });
    coins(false, true);
    const first = cast(s, who, opt);
    expect(stackOf(first)).toEqual([['Opt', who], ['Ral, Monsoon Mage // Ral, Leyline Prodigy Cast Trigger', who]]);
    const lost = drain(first);
    expect([lost[who + 'Life'], names(lost[who + 'Battlefield'])[0], logged(lost, /flips a coin for "Ral, Monsoon Mage \/\/ Ral, Leyline Prodigy": lost\.$/)]).toEqual([39, 'Ral, Monsoon Mage // Ral, Leyline Prodigy', true]);
    // The second instant of the turn wins the flip: 2 printed loyalty, and 2 more.
    const done = step(cast(lost, who, second)).state;
    expect(face(done, who, 'Ral, Leyline Prodigy', ral)).toEqual(['Legendary Planeswalker — Ral', { loyalty: 4 }, 1, true]);
    expect([done[who + 'Life'], stackOf(done), fallback(done)]).toEqual([39, [['Opt', who]], false]);
  });

  it.each(ENGINE)('%s: a spell cast in another player\'s turn flips nothing', who => {
    const ral = card(RAL, who), opt = card('Opt', who);
    const s = table(after(who), { [who + 'Battlefield']: [ral, ...lands(who, 'Island', 1)], [who + 'Hand']: [opt], priorityPlayer: who });
    expect(stackOf(cast(s, who, opt))).toEqual([['Opt', who]]);
  });

  it('the human who wins the flip is asked, and may leave Ral as he is', () => {
    const ral = card(RAL, 'player'), opt = card('Opt', 'player');
    const s = human(table('player', { playerBattlefield: [ral, card('Island', 'player')], playerHand: [opt] }), 'player');
    coins(true);
    const asked = step(cast(s, 'player', opt)).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ controller: 'player', resumeKey: 'acceptOffer', sourceCardName: 'Ral, Monsoon Mage // Ral, Leyline Prodigy',
      choiceNote: '"Ral, Monsoon Mage": you may exile it, then return it to the battlefield transformed into "Ral, Leyline Prodigy".', labels: ['Return as Ral, Leyline Prodigy', 'Leave it'] });
    expect(names(asked.playerBattlefield)).toEqual(['Ral, Monsoon Mage // Ral, Leyline Prodigy', 'Island']);
    const yes = resumeRequest(asked, asked.pendingResolutionChoice, 0).state;
    expect([names(yes.playerBattlefield), yes.playerBattlefield.find(c => /Ral/.test(c.name)).counters, yes.pendingResolutionChoice ?? null]).toEqual([['Island', 'Ral, Leyline Prodigy'], { loyalty: 3 }, null]);
    const no = resumeRequest(asked, asked.pendingResolutionChoice, 1).state;
    expect([names(no.playerBattlefield), logged(no, /stays on the battlefield\.$/), no.pendingResolutionChoice ?? null]).toEqual([['Ral, Monsoon Mage // Ral, Leyline Prodigy', 'Island'], true, null]);
  });
});

describe('Esper Origins // Summon: Esper Maduin (EDHREC cluster 547)', () => {
  it.each(ENGINE)('%s: cast with flashback it surveils, gains 2 life, is exiled and put onto the battlefield as Summon: Esper Maduin with a finality counter and its first lore counter; cast from the hand it goes to the graveyard', who => {
    const origins = card('Esper Origins', who);
    expect(compileAbilities(origins).map(a => [a.kind, a.effects.map(e => e.kind)])).toEqual([['spell', ['surveil', 'life', 'graveyardCastTurnover']], ['activated', ['flashback']]]);
    const forests = lands(who, 'Forest', 4);
    const hand = drain(cast(table(who, { [who + 'Battlefield']: forests, [who + 'Hand']: [origins] }), who, origins));
    expect([hand[who + 'Life'], names(hand[who + 'Graveyard']).includes('Esper Origins // Summon: Esper Maduin'), names(hand[who + 'Exile']), hand[who + 'Battlefield'].length]).toEqual([42, true, [], 4]);
    const flashed = step(cast(table(who, { [who + 'Battlefield']: forests, [who + 'Graveyard']: [origins] }), who, origins, { graveyardMode: 'printed-flashback' })).state;
    const summon = flashed[who + 'Battlefield'].find(c => c.name === 'Summon: Esper Maduin');
    expect([summon.typeLine, summon.counters, summon.transformFaceIndex, summon.owner, flashed[who + 'Life'], names(flashed[who + 'Exile']), stackOf(flashed), fallback(flashed)]).toEqual(
      ['Enchantment Creature — Saga Elemental', { finality: 1, lore: 1 }, 1, who, 42, [], [['Summon: Esper Maduin Chapter', who]], false]);
  });
});

describe('the back faces (EDHREC cluster 547)', () => {
  it.each(ENGINE)('%s: Summon: Esper Maduin chapter I — the top card is revealed: a permanent card goes to its controller\'s hand, an instant stays on top', who => {
    const one = compileAbilities(back('Esper Origins', who)).find(a => a.stage?.kind === 'chapter' && a.stage.n === 1);
    expect(one.effects).toEqual([expect.objectContaining({ kind: 'revealTop' }), expect.objectContaining({ kind: 'routeLandBattlefield', match: 'permanent', matchTo: 'hand', sole: true })]);
    // The Saga enters the way Esper Origins puts it there: its first lore counter raises chapter I.
    const board = top => { const origins = card('Esper Origins', who);
      return applyMutations(table(who, { [who + 'Exile']: [origins], [who + 'Library']: [top, card('Forest', who)] }), [{ type: 'MOVE_CARD', cardId: origins.instanceId, to: 'battlefield', transformed: true, entryCounters: { finality: 1 } }], who, ctx); };
    const bears = card('Grizzly Bears', who), opt = card('Opt', who);
    const permanent = drain(board(bears));
    expect([names(permanent[who + 'Hand']), names(permanent[who + 'Library']), logged(permanent, /reveals "Grizzly Bears" from the top of the library\.$/), fallback(permanent)]).toEqual([['Grizzly Bears'], ['Forest'], true, false]);
    const instant = drain(board(opt));
    expect([names(instant[who + 'Hand']), names(instant[who + 'Library']), logged(instant, /^"Opt" stays on top of the library\.$/), instant.stack.length]).toEqual([[], ['Opt', 'Forest'], true, 0]);
  });

  it.each(ENGINE)('%s: Sorin, Ravenous Neonate −1 — damage equal to the life its controller gained this turn, to any target; he has no lifelink of his own', who => {
    const sorin = back(SORIN, who), foe = after(who);
    const minus = compileAbilities(sorin).find(a => a.kind === 'loyalty' && a.costs[0].amount === -1);
    expect(minus.effects).toEqual([expect.objectContaining({ kind: 'damage', amount: 'X', target: 'any target', xFrom: { kind: 'lifeGainedThisTurn', of: 'you' } })]);
    const s = table(who, { [who + 'Battlefield']: [sorin] });
    const done = drain(act({ ...s, lifeGainedThisTurn: { ...s.lifeGainedThisTurn, [who]: 5 } }, who, { type: 'ACTIVATE_ABILITY', cardId: sorin.instanceId, abilityId: minus.id, targetCardId: foe }));
    expect([done[foe + 'Life'], done[who + 'Life'], live(done, sorin.instanceId).counters, fallback(done)]).toEqual([35, 40, { loyalty: 2 }, false]);
    expect(sorin.keywords).toEqual(['Extort', 'Transform', 'Food']);
  });

  it.each(ENGINE)('%s: Nicol Bolas, the Arisen −12 — every card of the target player\'s library but the bottom one is exiled', who => {
    const bolas = back(BOLAS, who, { counters: { loyalty: 12 } }), foe = after(who);
    const twelve = compileAbilities(bolas).find(a => a.kind === 'loyalty' && a.costs[0].amount === -12);
    expect(twelve.effects).toEqual([expect.objectContaining({ kind: 'exileLibraryAllButBottom' })]);
    const bottom = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [bolas], [foe + 'Library']: [...lands(foe, 'Forest', 5), bottom] });
    expect(validate(s, who, { type: 'ACTIVATE_ABILITY', cardId: bolas.instanceId, abilityId: twelve.id, targetCardId: foe }).ok).toBe(true);
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: bolas.instanceId, abilityId: twelve.id, targetCardId: foe }));
    expect([names(done[foe + 'Library']), names(done[foe + 'Exile']), done[who + 'Library'].length, fallback(done)]).toEqual([['Craw Wurm'], Array(5).fill('Forest'), 6, false]);
    expect(logged(done, /exiles all but the bottom card of their library \(5 cards\)\.$/)).toBe(true);
  });

  it.each(ENGINE)('%s: Liliana, Defiant Necromancer −8 — the emblem returns each creature that dies to the battlefield under its controller\'s control at the beginning of the next end step', who => {
    const liliana = back(LILIANA, who, { counters: { loyalty: 8 } }), foe = after(who), wurm = card('Craw Wurm', foe);
    const eight = compileAbilities(liliana).find(a => a.kind === 'loyalty' && a.costs[0].amount === -8);
    expect(eight.effects).toEqual([expect.objectContaining({ kind: 'quotedEmblem', text: 'Whenever a creature dies, return it to the battlefield under your control at the beginning of the next end step.' })]);
    const s = table(who, { currentPhase: 'main1', [who + 'Battlefield']: [liliana], [foe + 'Battlefield']: [wurm] });
    const emblem = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: liliana.instanceId, abilityId: eight.id }));
    expect((emblem.emblems || []).map(e => [e.controller, e.kind])).toEqual([[who, 'quoted']]);
    const died = kill(emblem, after(foe), wurm);
    expect([names(died[foe + 'Graveyard']).includes('Craw Wurm'), died.stack.map(i => i.controller)]).toEqual([true, [who]]);
    const scheduled = drain(died);
    expect(scheduled.delayedDepartures).toEqual([expect.objectContaining({ controller: who, cardId: wurm.instanceId, action: 'returnFromGraveyard', underYourControl: true })]);
    const done = drain(toStep({ ...scheduled, currentPhase: 'main2' }, 'end'));
    expect([names(done[who + 'Battlefield']).includes('Craw Wurm'), names(done[foe + 'Graveyard']).includes('Craw Wurm'), done[who + 'Battlefield'].find(c => c.name === 'Craw Wurm').owner, fallback(done)]).toEqual([true, false, foe, false]);
  });

  it('"return it … at the beginning of the next end step" is the creature that died: on any other trigger it stays unread', () => {
    const other = { ...card('Grizzly Bears', 'ai'), rulesText: 'Whenever a creature enters, return it to the battlefield under your control at the beginning of the next end step.' };
    expect(compileAbilities(other)[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it('a face that only names a keyword\'s counter does not have the keyword its other face prints', () => {
    const raw = { keywords: ['Lifelink', 'Deathtouch', 'Flying'], card_faces: [{ oracle_text: 'Lifelink\nDeathtouch' }, { oracle_text: 'Flying\n−6: Put a lifelink counter on it. Put two deathtouch counters on the token.' }] };
    expect([keywordsForFace(raw, 0), keywordsForFace(raw, 1)]).toEqual([['Lifelink', 'Deathtouch'], ['Flying']]);
    // A face that prints the keyword and its counter keeps it.
    const both = { keywords: ['Lifelink'], card_faces: [{ oracle_text: 'Lifelink' }, { oracle_text: 'Lifelink\nPut a lifelink counter on target creature.' }] };
    expect(keywordsForFace(both, 1)).toEqual(['Lifelink']);
  });
});

describe('what still refuses (EDHREC cluster 547)', () => {
  it('Chandra, Fire of Kaladesh keeps her turning line unread; Welcome to . . . destroys all Walls and turns', () => {
    const unread = a => a.effects.some(e => e.kind === 'unparsed');
    expect(unread(compileAbilities(card('Chandra, Fire of Kaladesh', 'ai')).find(a => a.kind === 'activated'))).toBe(true);
    expect(compileAbilities(card('Welcome to . . .', 'ai')).find(a => a.stage?.n === 3).effects[0]).toMatchObject({ kind: 'wipe', subtypes: ['wall'] });
  });
});
