// EDHREC cluster 544 — battles, the Sieges (CR 310). A battle is a permanent
// that enters with defense counters under a protector its controller names;
// any other player may attack it and its protector may block for it; damage
// removes its counters, and a Siege whose last counter is removed is exiled
// and cast transformed by its controller without paying its mana cost. One
// describe for the battle rules on the most-played Sieges, then the fronts'
// enters triggers and the back faces, each on the real card. Real Scryfall text.
import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-sieges-544.json';
import { fourSeatState, twoSeatState, SEATS, human, eliminated } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { asEntersChoice } from '../asEnters';
import { attackOptionsFor, declareAttackers, toggleProposedAttacker, attackersAimedAt } from '../attackers';
import { isBattle, isSiege, printedDefense, protectorOf, protectorChoice, attackableBattles, withStartingDefense, hasKnownDefense } from '../battles';
import { beginChosenBlocks } from '../blockChoices';
import { castFaceOf } from '../castFaces';
import { resolveCombatDamageStep } from '../combatDamage';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, completeAsEntersChoice, isPermanentCard } from '../mutations';
import { loyaltyOf } from '../planeswalkers';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { runStateBasedActions } from '../sba';
import { effectiveTypeLine } from '../replacements';
import { computeStatics, effectiveStats } from '../statics';
import { transformFace } from '../transform';
import { zoneTargetCandidates } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { hasKeyword } from '../../services/rules';
import { buildCompleteCard } from '../../services/deckImport';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';
import { loadScenario, toScenario } from '../../services/scenario';

// A scenario names its cards; the loader asks for them here.
vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name || c.name.split(' // ')[0] === name) }));

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_sg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
// A Siege on the battlefield as it entered: its printed defense, under `protector`.
const siege = (name, owner, protector, extra = {}) => { const c = card(name, owner); return { ...c, counters: { defense: printedDefense(c) }, protector, ...extra }; };
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const waiting = s => s.pendingResolutionChoice || s.pendingResolutionCast || s.pendingAsEntersChoice || s.pendingCardPick;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !waiting(n); i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const plan = (s, who) => fromView({ actions: generateDummyActions(viewFor(s, who)).actions }, who).actions;
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
// The same cast with its triggers announced as they are put on the stack, so an engine seat's trigger names its target.
const castAimed = (s, who, c) => { let n = fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId }, who, 'ai')).state, who);
  for (let i = 0; i < 40 && n.stack.length && !waiting(n) && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const after = (who, n = 1) => SEATS[(SEATS.indexOf(who) + n) % SEATS.length];
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
// `who` attacks `target` (a battle or planeswalker id, or a seat) with `attackers` in their declare-attackers step.
const attack = (s, who, target, attackers) => declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who,
  attackers.map(c => (SEATS.includes(target) ? { cardId: c.instanceId, defender: target } : { cardId: c.instanceId, walkerId: target })), ctx);
// Combat damage with every block declared, then whatever it put on the stack.
const fight = s => drain(resolveCombatDamageStep({ ...s, currentPhase: 'combatDamage', blocksDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) }));
const front = c => String(c.name).split(' // ')[0];
const etb = c => compileAbilities(c).find(a => a.kind === 'triggered' && /^When this Siege enters$/.test(a.trigger));

describe('Battles — the Sieges: defense, the protector, attacks and defeat (EDHREC cluster 544)', () => {
  it('a Siege is a battle, a permanent with a printed defense, and its protector is the choice it makes as it enters', () => {
    const zendikar = card('Invasion of Zendikar', 'ai'), ikoria = card('Invasion of Ikoria', 'ai'), bears = card('Grizzly Bears', 'ai');
    expect([isBattle(zendikar), isSiege(zendikar), isPermanentCard(zendikar), printedDefense(zendikar), printedDefense(ikoria)]).toEqual([true, true, true, 3, 6]);
    expect([isBattle(bears), printedDefense(bears), asEntersChoice(bears)]).toEqual([false, 0, null]);
    expect(asEntersChoice(zendikar)).toEqual({ kind: 'player', protector: true, heading: 'choose an opponent to protect it' });
    // Every Siege of the fixture carries the defense Scryfall prints on its front face.
    expect(fixture.cards.filter(isSiege).map(c => [front(c), c.defense, c.cardFaces[0].defense])).toEqual([
      ['Invasion of Ikoria', '6', '6'], ['Invasion of Zendikar', '3', '3'], ['Invasion of Segovia', '4', '4'], ['Invasion of Fiora', '4', '4'], ['Invasion of Theros', '4', '4'],
      ['Invasion of Amonkhet', '4', '4'], ['Invasion of Tolvada', '5', '5'], ['Invasion of New Capenna', '4', '4'], ['Invasion of New Phyrexia', '6', '6'], ['Invasion of Dominaria', '5', '5'],
      ['Invasion of Kamigawa', '4', '4'], ['Invasion of Kylem', '5', '5'], ['Invasion of Belenon', '5', '5']]);
    // A defense the board states — none included — is kept; an unknown one is never read as none.
    expect(withStartingDefense(zendikar).counters).toEqual({ defense: 3 });
    expect(withStartingDefense({ ...zendikar, counters: { defense: 0 } }).counters).toEqual({ defense: 0 });
    expect([hasKnownDefense({ ...zendikar, defense: undefined, cardFaces: undefined }), hasKnownDefense(zendikar)]).toEqual([false, true]);
  });

  it('the printed defense is kept from Scryfall\'s card to the deck: the front face\'s, on the card and on its face', async () => {
    const { extractCardProperties } = await vi.importActual('../../services/scryfall');
    const raw = { name: 'Invasion of Zendikar // Awakened Skyclave', layout: 'transform', cmc: 4, type_line: 'Battle — Siege // Creature — Elemental', card_faces: [
      { name: 'Invasion of Zendikar', type_line: 'Battle — Siege', mana_cost: '{3}{G}', oracle_text: 'When this Siege enters, search your library.', defense: '3' },
      { name: 'Awakened Skyclave', type_line: 'Creature — Elemental', mana_cost: '', oracle_text: 'Vigilance, haste', power: '4', toughness: '4' }] };
    const kept = extractCardProperties(raw);
    expect([kept.defense, kept.cardFaces.map(f => f.defense), kept.typeLine]).toEqual(['3', ['3', undefined], 'Battle — Siege']);
    expect(buildCompleteCard(kept.name, kept)).toMatchObject({ defense: '3', typeLine: 'Battle — Siege', layout: 'transform' });
    expect(printedDefense(buildCompleteCard(kept.name, kept))).toBe(3);
    // A card that is no battle carries no defense at all.
    expect('defense' in extractCardProperties({ name: 'Grizzly Bears', type_line: 'Creature — Bear', oracle_text: '', power: '2', toughness: '2' })).toBe(false);
  });

  it.each(ENGINE)('%s casts Invasion of Zendikar: it enters with three defense counters under the opponent least able to block, and its enters trigger finds two basic lands', who => {
    const zendikar = card('Invasion of Zendikar', who), [a, b, c] = [1, 2, 3].map(n => after(who, n));
    // `a` holds two creatures, `b` one small one, `c` one large one: `b` is least able to block.
    const s = table(who, { [who + 'Hand']: [zendikar], [who + 'ManaPool']: pool({ G: 4 }),
      [a + 'Battlefield']: [card('Grizzly Bears', a), card('Grizzly Bears', a)], [b + 'Battlefield']: [card('Grizzly Bears', b)], [c + 'Battlefield']: [card('Craw Wurm', c)] });
    expect(protectorChoice(s, who)).toBe(b);
    const done = cast(s, who, zendikar);
    const battle = live(done, zendikar.instanceId);
    expect([battle.typeLine, battle.counters, protectorOf(battle), battle.defeated, done.stack.length, fallback(done)]).toEqual(['Battle — Siege', { defense: 3 }, b, undefined, 0, false]);
    expect(logged(done, new RegExp(`^\\[Battle\\] "Invasion of Zendikar // Awakened Skyclave" enters with 3 defense — ${b.toUpperCase()} protects it\\.$`))).toBe(true);
    expect(done[who + 'Battlefield'].filter(x => x.name === 'Forest').map(x => x.tapped)).toEqual([true, true]);
    expect(done[who + 'Library']).toHaveLength(4);
  });

  it('the human is asked which opponent protects it before it enters; only an opponent may be named', () => {
    const zendikar = card('Invasion of Zendikar', 'player');
    const s = human(table('player', { playerHand: [zendikar], playerManaPool: pool({ G: 4 }) }), 'player');
    const asked = cast(s, 'player', zendikar);
    expect(asked.pendingAsEntersChoice).toMatchObject({ kind: 'player', protector: true, heading: 'choose an opponent to protect it', controller: 'player', chosen: null, playerOptions: ['ai', 'ai2', 'ai3'], cardName: 'Invasion of Zendikar // Awakened Skyclave' });
    expect([asked.playerBattlefield.length, asked.stack.length]).toEqual([0, 0]);
    // Its controller is never its protector.
    expect(completeAsEntersChoice(asked, 'player', ctx)).toBe(asked);
    const done = drain(completeAsEntersChoice(asked, 'ai2', ctx));
    const battle = live(done, zendikar.instanceId);
    expect([battle.counters, battle.protector, done.pendingAsEntersChoice ?? null, fallback(done)]).toEqual([{ defense: 3 }, 'ai2', null, false]);
    expect(logged(done, /^\[As enters\] "Invasion of Zendikar \/\/ Awakened Skyclave": AI2\.$/)).toBe(true);
    // Its enters trigger then asks the human for the two basic lands, as any search does.
    expect(done.pendingResolutionChoice || done.pendingCardPick || done.pendingLibrarySearch || done.stack.length).toBeTruthy();
  });

  it('with one opponent there is nothing to ask: the human\'s Siege enters under that opponent', () => {
    const dominaria = card('Invasion of Dominaria', 'player');
    const s = { ...twoSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), playerHand: [dominaria], playerManaPool: pool({ W: 3 }), playerLibrary: [card('Forest', 'player')] };
    const done = cast(s, 'player', dominaria);
    expect([live(done, dominaria.instanceId).protector, live(done, dominaria.instanceId).counters, done.pendingAsEntersChoice ?? null, done.playerLife, done.playerHand.length]).toEqual(['ai', { defense: 5 }, null, 44, 1]);
  });

  it('any player but its protector may attack it — its controller too — and the protector is the defending player', () => {
    const zendikar = siege('Invasion of Zendikar', 'ai', 'ai2'), wurm = card('Craw Wurm', 'ai'), bears = card('Grizzly Bears', 'ai3'), guard = card('Hill Giant', 'ai2');
    const s = table('ai', { aiBattlefield: [zendikar, wurm], ai3Battlefield: [bears], ai2Battlefield: [guard] });
    const option = { defender: 'ai2', walkerId: zendikar.instanceId, battle: true, tax: 0, score: 0 };
    expect(attackOptionsFor(s, 'ai', wurm)).toContainEqual(option);
    expect(attackOptionsFor(s, 'ai3', bears)).toContainEqual(option);
    expect(attackOptionsFor(s, 'ai2', guard).filter(o => o.walkerId)).toEqual([]);
    expect(names(attackableBattles(s, 'ai2').map(b => b.card))).toEqual([]);
    // The protector's own attack on it is refused, by the declaration and by the validator.
    const refused = attack({ ...s, activePlayer: 'ai2' }, 'ai2', zendikar.instanceId, [guard]);
    expect(refused.refused.map(r => r.reason)).toEqual(['"Hill Giant" can\'t attack "Invasion of Zendikar // Awakened Skyclave" — its protector can never attack it.']);
    expect(validate({ ...s, activePlayer: 'ai2', currentPhase: 'declareAttackers' }, 'ai2', { type: 'DECLARE_ATTACK', cardId: guard.instanceId, target: zendikar.instanceId })).toMatchObject({ ok: false });
    // Its controller's attack: aimed at the battle, defended by its protector.
    expect(validate({ ...s, currentPhase: 'declareAttackers' }, 'ai', { type: 'DECLARE_ATTACK', cardId: wurm.instanceId, target: zendikar.instanceId })).toMatchObject({ ok: true, action: { defender: 'ai2', walkerId: zendikar.instanceId } });
    const declared = attack(s, 'ai', zendikar.instanceId, [wurm]);
    expect(declared.refused).toEqual([]);
    expect(live(declared.state, wurm.instanceId)).toMatchObject({ attacking: true, attackingPlayer: 'ai2', attackingWalkerId: zendikar.instanceId, attackedPlayersThisTurn: [] });
    expect(names(attackersAimedAt(declared.state, 'ai2'))).toEqual(['Craw Wurm']);
    expect(logged(declared.state, /^Combat: AI declares attackers: "Craw Wurm" → attacking "Invasion of Zendikar \/\/ Awakened Skyclave" \(AI2\)\.$/)).toBe(true);
    // A third player's too.
    const third = attack({ ...s, activePlayer: 'ai3' }, 'ai3', zendikar.instanceId, [bears]);
    expect(live(third.state, bears.instanceId)).toMatchObject({ attacking: true, attackingPlayer: 'ai2', attackingWalkerId: zendikar.instanceId });
  });

  it.each(ENGINE)('%s: combat damage removes that many defense counters; the last one raises the defeat, the Siege is exiled and its controller casts Awakened Skyclave for nothing', who => {
    const protector = after(who), zendikar = siege('Invasion of Zendikar', who, protector), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [zendikar, bears, wurm] });
    // Two damage leaves one counter, and nothing triggers.
    const chipped = fight(attack(s, who, zendikar.instanceId, [bears]).state);
    expect([live(chipped, zendikar.instanceId).counters, live(chipped, zendikar.instanceId).defeated, chipped.stack.length, chipped[protector + 'Life']]).toEqual([{ defense: 1 }, undefined, 0, 40]);
    expect(logged(chipped, /^Combat: "Invasion of Zendikar \/\/ Awakened Skyclave" loses 2 defense \(1 remaining\)\.$/)).toBe(true);
    // Six damage removes all three: the trigger waits on the stack with the Siege still on the battlefield.
    const struck = resolveCombatDamageStep({ ...attack(s, who, zendikar.instanceId, [wurm]).state, currentPhase: 'combatDamage', blocksDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) });
    expect(struck.stack.map(i => [i.card.name, i.controller, i.card.siegeDefeat])).toEqual([['Invasion of Zendikar Defeated', who, { cardId: zendikar.instanceId, enteredAt: zendikar.enteredAt }]]);
    expect([live(struck, zendikar.instanceId).counters, live(struck, zendikar.instanceId).defeated]).toEqual([{ defense: 0 }, true]);
    expect(runStateBasedActions(struck)[who + 'Battlefield'].some(c => c.instanceId === zendikar.instanceId)).toBe(true);
    const done = drain(struck);
    const skyclave = live(done, zendikar.instanceId);
    expect([skyclave.name, skyclave.typeLine, skyclave.transformFaceIndex, skyclave.summoningSickness, skyclave.wasCast, skyclave.castFromZone, skyclave.protector, skyclave.defeated, skyclave.counters]).toEqual(
      ['Awakened Skyclave', 'Creature — Elemental', 1, true, true, 'exile', undefined, undefined, {}]);
    expect([effectiveStats(done, skyclave), done[who + 'Exile'], done.stack.length, done.pendingResolutionCast ?? null, done[protector + 'Life'], fallback(done)]).toEqual([{ power: 4, toughness: 4 }, [], 0, null, 40, false]);
    expect(logged(done, /^\[Battle\] "Invasion of Zendikar \/\/ Awakened Skyclave" is defeated — its last defense counter is removed\.$/)).toBe(true);
    expect(logged(done, /^\[Stack Resolve\] "Awakened Skyclave" resolves and enters the Battlefield\.$/)).toBe(true);
  });

  it('the protector may block for it: a blocked attacker deals the battle no damage, and an engine protector blocks as it would for a planeswalker', () => {
    const zendikar = siege('Invasion of Zendikar', 'ai', 'ai2'), bears = card('Grizzly Bears', 'ai'), wurm = card('Craw Wurm', 'ai2');
    const s = table('ai', { aiBattlefield: [zendikar, bears], ai2Battlefield: [wurm] });
    const declared = { ...attack(s, 'ai', zendikar.instanceId, [bears]).state, currentPhase: 'declareBlockers' };
    const blocked = beginChosenBlocks(declared, 'ai2', ctx);
    expect([live(blocked, wurm.instanceId).blocking, live(blocked, bears.instanceId).blockedBy]).toEqual([bears.instanceId, [wurm.instanceId]]);
    const done = fight(blocked);
    expect([live(done, zendikar.instanceId).counters, live(done, bears.instanceId) ?? null, names(done.aiGraveyard), done.ai2Life]).toEqual([{ defense: 3 }, null, ['Grizzly Bears'], 40]);
    // The players who do not protect it are not attacked and get no block.
    expect([names(attackersAimedAt(declared, 'ai3')), names(attackersAimedAt(declared, 'player'))]).toEqual([[], []]);
  });

  it('the human attacks their own Siege: the mark names it, its defeat opens the cast window on its back face, and the card not cast stays in exile', () => {
    const dominaria = siege('Invasion of Dominaria', 'player', 'ai3'), wurm = card('Craw Wurm', 'player');
    const s = human(table('player', { playerBattlefield: [dominaria, wurm] }), 'player');
    const marked = toggleProposedAttacker({ ...s, currentPhase: 'declareAttackers' }, 'player', wurm.instanceId, { walkerId: dominaria.instanceId });
    expect(live(marked, wurm.instanceId)).toMatchObject({ proposedAttack: true, proposedWalkerId: dominaria.instanceId, proposedDefender: 'ai3' });
    expect(logged(marked, /^Combat: PLAYER marks "Craw Wurm" to attack "Invasion of Dominaria \/\/ Serra Faithkeeper"\.$/)).toBe(true);
    // The Wurm's six removes all five counters; the defeat resolves up to its question.
    const struck = fight(attack(s, 'player', dominaria.instanceId, [wurm]).state);
    expect(struck.pendingResolutionCast).toMatchObject({ controller: 'player', cardIds: [dominaria.instanceId], siegeDefeat: true, sourceCardName: 'Invasion of Dominaria // Serra Faithkeeper' });
    expect(logged(struck, /^Combat: "Invasion of Dominaria \/\/ Serra Faithkeeper" loses 5 defense \(0 remaining\)\.$/)).toBe(true);
    const exiled = struck.playerExile.find(c => c.instanceId === dominaria.instanceId);
    expect([exiled.name, exiled.typeLine, exiled.castPermission, live(struck, dominaria.instanceId) ?? null]).toEqual(['Invasion of Dominaria // Serra Faithkeeper', 'Battle — Siege',
      { by: 'player', free: true, resolutionOnly: struck.stack.at(-1).instanceId, sourceName: 'Invasion of Dominaria // Serra Faithkeeper', transformed: true }, null]);
    // The spell is the back face, its mana value the front's (CR 712.8e).
    expect(castFaceOf(exiled, 'exile')).toMatchObject({ name: 'Serra Faithkeeper', typeLine: 'Creature — Angel', manaCost: '', cmc: 3, transformFaceIndex: 1, castTransformed: true });
    const done = cast(struck, 'player', exiled);
    const angel = live(done, dominaria.instanceId);
    expect([angel.name, angel.transformFaceIndex, angel.rulesText, angel.protector, angel.defeated, angel.castTransformed, done.playerExile, done.pendingResolutionCast ?? null, done.stack.length, done.playerManaPool, fallback(done)]).toEqual(
      ['Serra Faithkeeper', 1, 'Flying, vigilance', undefined, undefined, undefined, [], null, 0, pool({}), false]);
    // Declined: the card stays exiled, with no permission left on it.
    const declined = finishResolutionCast(struck, null, ctx);
    expect([names(declined.playerExile), declined.playerExile[0].castPermission, declined.playerExile[0].typeLine, declined.pendingResolutionCast, declined.stack.length]).toEqual(
      [['Invasion of Dominaria // Serra Faithkeeper'], undefined, 'Battle — Siege', null, 0]);
  });
  it('noncombat damage removes its counters too: "any target" names a battle, a creature-or-planeswalker target does not, and an engine seat\'s Bolt still goes at a player', () => {
    const dominaria = siege('Invasion of Dominaria', 'player', 'ai3'), bolt = card('Lightning Bolt', 'player'), shock = card('Shock', 'player');
    const s = human(table('player', { playerBattlefield: [dominaria], playerHand: [bolt, shock], playerManaPool: pool({ R: 2 }), aiBattlefield: [card('Grizzly Bears', 'ai')] }), 'player');
    const anyTarget = zoneTargetCandidates(s, { zone: 'damageTargets', hint: 'any target', sourceCard: bolt }, 'player');
    expect(names(anyTarget)).toEqual(['PLAYER', 'AI', 'AI2', 'AI3', 'Invasion of Dominaria // Serra Faithkeeper', 'Grizzly Bears']);
    expect(names(zoneTargetCandidates(s, { zone: 'damageTargets', permanentsOnly: true, sourceCard: bolt }, 'player'))).toEqual(['Grizzly Bears']);
    const three = cast(s, 'player', bolt, { targetCardId: dominaria.instanceId });
    expect([live(three, dominaria.instanceId).counters, three.stack.length, fallback(three)]).toEqual([{ defense: 2 }, 0, false]);
    expect(logged(three, /^"Lightning Bolt" deals 3 damage to "Invasion of Dominaria \/\/ Serra Faithkeeper" — it loses 3 defense \(2 remaining\)\.$/)).toBe(true);
    // Shock's two take the last two: defeated, and the window opens.
    const two = cast(three, 'player', shock, { targetCardId: dominaria.instanceId });
    expect([two.pendingResolutionCast?.cardIds, names(two.playerExile), fallback(two)]).toEqual([[dominaria.instanceId], ['Invasion of Dominaria // Serra Faithkeeper'], false]);
    // An engine seat aims its own Bolt at a face, never at a Siege.
    const mine = siege('Invasion of Dominaria', 'ai', 'ai2'), theirs = siege('Invasion of Belenon', 'ai3', 'ai'), aiBolt = card('Lightning Bolt', 'ai');
    const t = table('ai', { aiBattlefield: [mine], ai3Battlefield: [theirs], aiHand: [aiBolt], aiManaPool: pool({ R: 1 }) });
    const aimed = plan(t, 'ai').find(a => a.type === 'CAST_SPELL');
    expect([aimed.cardId, SEATS.includes(aimed.targetCardId)]).toEqual([aiBolt.instanceId, true]);
  });

  it('the last counter removed by anything raises the defeat; a Siege with its defeat countered, or a token copy of one, is not cast', () => {
    const zendikar = siege('Invasion of Zendikar', 'ai2', 'ai3');
    const s = table('ai2', { ai2Battlefield: [zendikar] });
    const emptied = applyMutations(s, [{ type: 'REMOVE_COUNTER', cardId: zendikar.instanceId, counterType: 'defense', amount: 'all' }], 'ai2', ctx);
    expect(emptied.stack.map(i => [i.card.name, i.controller])).toEqual([['Invasion of Zendikar Defeated', 'ai2']]);
    expect(live(emptied, zendikar.instanceId).defeated).toBe(true);
    // One counter removed of three is no defeat.
    const one = applyMutations(s, [{ type: 'REMOVE_COUNTER', cardId: zendikar.instanceId, counterType: 'defense', amount: 1 }], 'ai2', ctx);
    expect([live(one, zendikar.instanceId).counters, one.stack.length]).toEqual([{ defense: 2 }, 0]);
    // The trigger countered: with no trigger left to wait for, the state-based action puts it into its owner's graveyard (CR 310.7).
    const countered = runStateBasedActions({ ...emptied, stack: [] });
    expect([live(countered, zendikar.instanceId) ?? null, names(countered.ai2Graveyard), countered.stack.length]).toEqual([null, ['Invasion of Zendikar // Awakened Skyclave'], 0]);
    expect(logged(countered, /^\[SBA\] "Invasion of Zendikar \/\/ Awakened Skyclave" has no defense counters and is put into the graveyard\.$/)).toBe(true);
    // The Siege bounced in response is a new object: nothing is exiled, nothing is cast.
    const gone = drain({ ...emptied, ai2Battlefield: [], ai2Hand: [zendikar] });
    expect([gone.stack.length, names(gone.ai2Hand), gone.ai2Exile, gone.pendingResolutionCast ?? null]).toEqual([0, ['Invasion of Zendikar // Awakened Skyclave'], [], null]);
    expect(logged(gone, /^\[Battle\] "Invasion of Zendikar \/\/ Awakened Skyclave" is no longer on the battlefield — it is not exiled\.$/)).toBe(true);
    // A token copy is exiled and ceases to exist.
    const token = { ...zendikar, instanceId: 'ai2_token_siege', isToken: true };
    const copy = drain(applyMutations(table('ai2', { ai2Battlefield: [token] }), [{ type: 'DAMAGE_CREATURE', cardId: token.instanceId, amount: 3, sourceName: 'Test' }], 'ai2', ctx));
    expect([copy.ai2Battlefield, copy.ai2Exile, copy.stack.length, copy.pendingResolutionCast ?? null, fallback(copy)]).toEqual([[], [], 0, null, false]);
  });

  it('a protector who leaves the game is replaced, and the creatures attacking the battle go on attacking it', () => {
    const zendikar = siege('Invasion of Zendikar', 'ai', 'ai2'), bears = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiBattlefield: [zendikar, bears], playerBattlefield: [card('Craw Wurm', 'player')] });
    const attacking = attack(s, 'ai', zendikar.instanceId, [bears]).state;
    const left = runStateBasedActions(eliminated(attacking, 'ai2'));
    // ai3 has no creature, the player has a Wurm: ai3 is least able to block.
    expect([live(left, zendikar.instanceId).protector, live(left, bears.instanceId).attackingPlayer, live(left, bears.instanceId).attackingWalkerId]).toEqual(['ai3', 'ai3', zendikar.instanceId]);
    expect(logged(left, /^\[Battle\] "Invasion of Zendikar \/\/ Awakened Skyclave": AI3 now protects it\.$/)).toBe(true);
    const done = fight(left);
    expect(live(done, zendikar.instanceId).counters).toEqual({ defense: 1 });
  });

  it('defense, the protector and the defeat are seen from every chair and kept by a scenario capture, an attack on the battle included', async () => {
    const zendikar = siege('Invasion of Zendikar', 'ai2', 'ai3', { counters: { defense: 0 }, defeated: true }), dominaria = siege('Invasion of Dominaria', 'player', 'ai2'), wurm = card('Craw Wurm', 'player');
    const s = attack(table('player', { ai2Battlefield: [zendikar], playerBattlefield: [dominaria, wurm] }), 'player', dominaria.instanceId, [wurm]).state;
    expect(viewFor(s, 'ai2').aiBattlefield[0]).toMatchObject({ protector: 'ai3', defeated: true, counters: { defense: 0 } });
    expect(viewFor(s, 'ai3').ai2Battlefield[0].protector).toBe('ai');
    expect(viewFor(s, 'ai2').playerBattlefield[0].protector).toBe('ai');
    for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s);
    const saved = toScenario(s);
    expect(saved.ai2.battlefield[0]).toMatchObject({ name: 'Invasion of Zendikar // Awakened Skyclave', counters: { defense: 0 }, protector: 'ai3', defeated: true });
    expect(saved.player.battlefield.map(c => [c.name, c.counters, c.protector, c.attacking, c.attackingWalkerRef])).toEqual([
      ['Invasion of Dominaria // Serra Faithkeeper', { defense: 5 }, 'ai2', undefined, undefined],
      ['Craw Wurm', {}, undefined, 'ai2', { seat: 'player', index: 0, name: 'Invasion of Dominaria // Serra Faithkeeper' }]]);
    const loaded = (await loadScenario(JSON.parse(JSON.stringify(saved)))).state;
    const [battle, attacker] = loaded.playerBattlefield;
    expect([battle.counters, battle.protector, attacker.attacking, attacker.attackingPlayer, attacker.attackingWalkerId === battle.instanceId]).toEqual([{ defense: 5 }, 'ai2', true, 'ai2', true]);
    expect(loaded.ai2Battlefield[0]).toMatchObject({ counters: { defense: 0 }, protector: 'ai3', defeated: true });
    // A game saved with the defeat trigger on the stack reloads with it, and the trigger still finds its Siege.
    const dying = siege('Invasion of Dominaria', 'ai', 'ai2', { counters: { defense: 1 } }), bears = card('Grizzly Bears', 'ai');
    const struck = resolveCombatDamageStep({ ...attack(table('ai', { aiBattlefield: [dying, bears] }), 'ai', dying.instanceId, [bears]).state, currentPhase: 'combatDamage', blocksDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) });
    expect(canRestorePendingRequests(struck)).toBe(true);
    const resumed = await loadScenario(JSON.parse(JSON.stringify(toScenario(struck, { mode: 'capture' }))));
    expect([resumed.warnings, resumed.state.stack.map(i => i.card.siegeDefeat), resumed.state.aiBattlefield[0].defeated, resumed.state.aiBattlefield[0].counters]).toEqual(
      [[], [{ cardId: dying.instanceId, enteredAt: dying.enteredAt }], true, { defense: 0 }]);
    expect(names(drain(resumed.state).aiBattlefield)).toEqual(['Grizzly Bears', 'Serra Faithkeeper']);
    // A scenario that states neither gets the printed defense and the policy's protector.
    const bare = (await loadScenario({ ...JSON.parse(JSON.stringify(saved)), ai2: { ...saved.ai2, battlefield: ['Invasion of Belenon // Belenon War Anthem'] } })).state;
    expect([bare.ai2Battlefield[0].counters, SEATS.filter(x => x !== 'ai2').includes(bare.ai2Battlefield[0].protector)]).toEqual([{ defense: 5 }, true]);
  });

  it.each(ENGINE)('%s holds back against bigger boards but sends just enough at its own Siege to defeat it; it leaves another seat\'s Siege alone', who => {
    const protector = after(who), zendikar = siege('Invasion of Zendikar', who, protector), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    const walls = Object.fromEntries(SEATS.filter(x => x !== who).map(x => [x + 'Battlefield', [card('Craw Wurm', x), card('Craw Wurm', x), card('Craw Wurm', x)]]));
    const s = table(who, { ...walls, [who + 'Battlefield']: [zendikar, wurm, bears], currentPhase: 'declareAttackers', turnNumber: 3 });
    // The Wurm's six covers three defense: the Bears stay home.
    expect(plan(s, who).filter(a => a.type === 'DECLARE_ATTACK')).toEqual([{ type: 'DECLARE_ATTACK', cardId: wurm.instanceId, target: zendikar.instanceId }]);
    // Two Bears make four of Ikoria's six: defeated next turn, so both go.
    const ikoria = siege('Invasion of Ikoria', who, protector), other = card('Grizzly Bears', who);
    const slow = { ...s, [who + 'Battlefield']: [ikoria, bears, other] };
    expect(plan(slow, who).filter(a => a.type === 'DECLARE_ATTACK').map(a => a.target)).toEqual([ikoria.instanceId, ikoria.instanceId]);
    // One Bears is two of six: neither this turn nor the next.
    expect(plan({ ...s, [who + 'Battlefield']: [ikoria, bears] }, who).filter(a => a.type === 'DECLARE_ATTACK')).toEqual([]);
    // Another seat's Siege, which this seat does not protect, is never its target: its defeat is its controller's gain.
    const theirs = siege('Invasion of Zendikar', after(who, 2), protector);
    const foreign = { ...s, [who + 'Battlefield']: [wurm, bears], [after(who, 2) + 'Battlefield']: [theirs, ...walls[after(who, 2) + 'Battlefield']] };
    expect(plan(foreign, who).filter(a => a.type === 'DECLARE_ATTACK')).toEqual([]);
    // The declaration it planned is legal and lands on the battle.
    const declared = act(s, who, plan(s, who)[0]);
    expect(live(declared, wurm.instanceId)).toMatchObject({ attacking: true, attackingPlayer: protector, attackingWalkerId: zendikar.instanceId });
  });
});

describe('The Invasions\' enters triggers (EDHREC cluster 544)', () => {
  it('"When this Siege enters" is the card\'s own entry: each front compiles to the effect it prints', () => {
    expect(etb(card('Invasion of Segovia', 'ai')).effects).toMatchObject([{ kind: 'token', amount: 2, subtype: 'Kraken', power: 1, toughness: 1, keywords: 'trample' }]);
    expect(etb(card('Invasion of Theros', 'ai')).effects).toMatchObject([{ kind: 'search', filter: { subtypes: ['aura', 'god', 'demigod'] }, destination: 'hand', reveal: true, amount: 1 }]);
    expect(etb(card('Invasion of Tolvada', 'ai')).effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'nonbattle permanent', destination: 'battlefield' }]);
    expect(etb(card('Invasion of Amonkhet', 'ai')).effects).toMatchObject([{ kind: 'millPlayers', scope: 'all', amount: 3 }, { kind: 'discard', amount: 1, who: 'opponent', scope: 'each' }, { kind: 'draw', amount: 1, who: 'you' }]);
    expect(etb(card('Invasion of Kamigawa', 'ai')).effects).toMatchObject([{ kind: 'tapTarget', target: 'artifact or creature an opponent controls' }, { kind: 'counter', counterType: 'stun', amount: 1, target: 'it' }]);
    expect(etb(card('Invasion of New Capenna', 'ai')).effects).toMatchObject([{ kind: 'sacrificeGate', optional: true, filter: 'artifact or creature', another: false, reflexive: true,
      then: [{ kind: 'exileTarget', target: 'artifact or creature an opponent controls' }] }]);
    expect(etb(card('Invasion of New Phyrexia', 'ai')).effects).toMatchObject([{ kind: 'token', amount: 'X', subtype: 'Knight', power: 2, toughness: 2, keywords: 'vigilance', xFrom: { kind: 'entryX' } }]);
    const fiora = compileAbilities(card('Invasion of Fiora', 'ai')).find(a => a.trigger === 'When this Siege enters');
    expect([fiora.choose, fiora.confidence, fiora.modes.map(m => m.effects)]).toEqual(['any', 'parsed', [
      [expect.objectContaining({ kind: 'wipe', filter: 'creature', side: 'both', legendary: true })], [expect.objectContaining({ kind: 'wipe', filter: 'creature', side: 'both', nonlegendary: true })]]]);
    // Invasion of Ikoria's search of a library and/or a graveyard for X is not read, and stays unread.
    expect(etb(card('Invasion of Ikoria', 'ai')).effects.some(e => e.kind === 'unparsed')).toBe(true);
  });

  it.each(ENGINE)('%s casts Invasion of Segovia: two 1/1 blue Krakens with trample beside a Siege of four defense', who => {
    const segovia = card('Invasion of Segovia', who);
    const done = cast(table(who, { [who + 'Hand']: [segovia], [who + 'ManaPool']: pool({ U: 3 }) }), who, segovia);
    const krakens = done[who + 'Battlefield'].filter(c => c.isToken);
    expect(names(done[who + 'Battlefield'])).toEqual(['Invasion of Segovia // Caetus, Sea Tyrant of Segovia', 'Kraken Token', 'Kraken Token']);
    expect(krakens.map(c => [c.typeLine, effectiveStats(done, c), c.color, hasKeyword(c, 'trample')])).toEqual(Array(2).fill(['Token Creature — Kraken', { power: 1, toughness: 1 }, 'blue', true]));
    expect(live(done, segovia.instanceId).counters).toEqual({ defense: 4 });
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
  });

  it.each(ENGINE)('%s casts Invasion of Fiora and chooses both: every creature is destroyed; each mode alone reads "legendary" off the type line', who => {
    const fiora = card('Invasion of Fiora', who), foe = after(who);
    const isamaru = card('Isamaru, Hound of Konda', foe), bears = card('Grizzly Bears', foe), mine = card('Craw Wurm', who);
    const s = table(who, { [who + 'Hand']: [fiora], [who + 'ManaPool']: pool({ B: 6 }), [foe + 'Battlefield']: [isamaru, bears], [who + 'Battlefield']: [mine] });
    const done = castAimed(s, who, fiora);
    expect([names(done[who + 'Battlefield']), done[foe + 'Battlefield'], names(done[foe + 'Graveyard']).sort(), names(done[who + 'Graveyard']), live(done, fiora.instanceId).counters, done.stack.length, fallback(done)]).toEqual(
      [['Invasion of Fiora // Marchesa, Resolute Monarch'], [], ['Grizzly Bears', 'Isamaru, Hound of Konda'], ['Craw Wurm'], { defense: 4 }, 0, false]);
    expect(logged(done, /^\[Modal\] "Invasion of Fiora \/\/ Marchesa, Resolute Monarch": Destroy all legendary creatures\. · Destroy all nonlegendary creatures\.$/)).toBe(true);
    // The wipe matcher reads the supertype off the type line, not as a creature type.
    const legends = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all', legendary: true } }], who, ctx);
    expect([names(legends[foe + 'Battlefield']), names(legends[who + 'Battlefield'])]).toEqual([['Grizzly Bears'], ['Craw Wurm']]);
    const others = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all', nonlegendary: true } }], who, ctx);
    expect([names(others[foe + 'Battlefield']), names(others[who + 'Battlefield'])]).toEqual([['Isamaru, Hound of Konda'], []]);
  });

  it('the human is asked for one or both of Invasion of Fiora\'s modes; the legendary mode alone leaves the others', () => {
    const fiora = card('Invasion of Fiora', 'player'), isamaru = card('Isamaru, Hound of Konda', 'ai'), bears = card('Grizzly Bears', 'ai'), wurm = card('Craw Wurm', 'player');
    const s = human({ ...twoSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), playerHand: [fiora], playerManaPool: pool({ B: 6 }), aiBattlefield: [isamaru, bears], playerBattlefield: [wurm] }, 'player');
    const onStack = act(s, 'player', { type: 'CAST_SPELL', cardId: fiora.instanceId });
    const entered = resolveScriptedItem(onStack, onStack.stack.at(-1)).state;
    expect([live(entered, fiora.instanceId).protector, entered.stack.map(i => i.card.name)]).toEqual(['ai', ['Invasion of Fiora // Marchesa, Resolute Monarch ETB Trigger']]);
    const asked = resolveScriptedItem(entered, entered.stack.at(-1));
    expect(asked.requests).toEqual([expect.objectContaining({ type: 'modal', forAbility: true, min: 1, max: 2, modes: ['Destroy all legendary creatures.', 'Destroy all nonlegendary creatures.'] })]);
    const done = resolveScriptedItem(entered, { ...entered.stack.at(-1), chosenModes: [0] }).state;
    expect([names(done.aiBattlefield), names(done.playerBattlefield), names(done.aiGraveyard), fallback(done)]).toEqual(
      [['Grizzly Bears'], ['Craw Wurm', 'Invasion of Fiora // Marchesa, Resolute Monarch'], ['Isamaru, Hound of Konda'], false]);
  });

  it.each(ENGINE)('%s casts Invasion of Theros and takes an Aura from its library; Invasion of Tolvada returns a permanent card, never a battle', who => {
    const theros = card('Invasion of Theros', who), rancor = card('Rancor', who);
    const s = table(who, { [who + 'Hand']: [theros], [who + 'ManaPool']: pool({ W: 3 }), [who + 'Library']: [card('Forest', who), rancor, card('Grizzly Bears', who)] });
    const found = cast(s, who, theros);
    expect([names(found[who + 'Hand']), found[who + 'Library'].length, live(found, theros.instanceId).counters, fallback(found)]).toEqual([['Rancor'], 2, { defense: 4 }, false]);
    const tolvada = card('Invasion of Tolvada', who), wurm = card('Craw Wurm', who), old = card('Invasion of Belenon', who);
    const t = table(who, { [who + 'Hand']: [tolvada], [who + 'ManaPool']: pool({ W: 3, B: 2 }), [who + 'Graveyard']: [old, wurm] });
    const back = castAimed(t, who, tolvada);
    expect([names(back[who + 'Battlefield']), names(back[who + 'Graveyard']), back.stack.length, fallback(back)]).toEqual(
      [['Invasion of Tolvada // The Broken Sky', 'Craw Wurm'], ['Invasion of Belenon // Belenon War Anthem'], 0, false]);
    // With only a battle card in the graveyard there is no target, and the trigger does nothing.
    const none = castAimed({ ...t, [who + 'Graveyard']: [old] }, who, tolvada);
    expect([names(none[who + 'Battlefield']), names(none[who + 'Graveyard']), none.stack.length, fallback(none)]).toEqual([['Invasion of Tolvada // The Broken Sky'], ['Invasion of Belenon // Belenon War Anthem'], 0, false]);
  });

  it.each(ENGINE)('%s casts Invasion of Amonkhet: every player mills three, each opponent discards a card, and its controller draws', who => {
    const amonkhet = card('Invasion of Amonkhet', who);
    const hands = Object.fromEntries(SEATS.filter(x => x !== who).map(x => [x + 'Hand', [card('Grizzly Bears', x)]]));
    const done = cast(table(who, { ...hands, [who + 'Hand']: [amonkhet], [who + 'ManaPool']: pool({ U: 2, B: 1 }) }), who, amonkhet);
    expect(SEATS.map(x => [done[x + 'Library'].length, done[x + 'Graveyard'].length, done[x + 'Hand'].length])).toEqual(
      SEATS.map(x => (x === who ? [2, 3, 1] : [3, 4, 0])));
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
  });

  it.each(ENGINE)('%s casts Invasion of Kamigawa: an opponent\'s creature is tapped and gets a stun counter, which its next untap removes instead of untapping it', who => {
    const kamigawa = card('Invasion of Kamigawa', who), foe = after(who), wurm = card('Craw Wurm', foe), mine = card('Hill Giant', who);
    const s = table(who, { [who + 'Hand']: [kamigawa], [who + 'ManaPool']: pool({ U: 4 }), [foe + 'Battlefield']: [wurm], [who + 'Battlefield']: [mine] });
    const done = castAimed(s, who, kamigawa);
    expect([live(done, wurm.instanceId).tapped, live(done, wurm.instanceId).counters, live(done, mine.instanceId).tapped, done.stack.length, fallback(done)]).toEqual([true, { stun: 1 }, false, 0, false]);
    // Its controller's next untap step removes the counter and leaves it tapped.
    let n = { ...done, currentPhase: 'end' };
    for (let i = 0; i < 60 && !(n.activePlayer === foe && n.currentPhase === 'upkeep'); i++) n = progressPhase(n);
    expect([n.activePlayer, live(n, wurm.instanceId).tapped, live(n, wurm.instanceId).counters]).toEqual([foe, true, {}]);
    expect(logged(n, /^\[Stun\] "Craw Wurm" removes one stun counter instead of untapping\.$/)).toBe(true);
  });

  it.each(ENGINE)('%s casts Invasion of New Capenna: it sacrifices an artifact or creature, and when it does an opponent\'s artifact or creature is exiled', who => {
    const capenna = card('Invasion of New Capenna', who), foe = after(who), ring = card('Sol Ring', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Hand']: [capenna], [who + 'ManaPool']: pool({ W: 1, B: 1 }), [who + 'Battlefield']: [ring, bears, card('Forest', who)], [foe + 'Battlefield']: [wurm] });
    const done = castAimed(s, who, capenna);
    expect([names(done[who + 'Battlefield']).sort(), names(done[who + 'Graveyard']), done[foe + 'Battlefield'], names(done[foe + 'Exile']), done.stack.length, fallback(done)]).toEqual(
      [['Forest', 'Grizzly Bears', 'Invasion of New Capenna // Holy Frazzle-Cannon'], ['Sol Ring'], [], ['Craw Wurm'], 0, false]);
    // With nothing to sacrifice, nothing is exiled.
    const none = castAimed({ ...s, [who + 'Battlefield']: [card('Forest', who)] }, who, capenna);
    expect([names(none[foe + 'Battlefield']), none[foe + 'Exile'], none.stack.length, fallback(none)]).toEqual([['Craw Wurm'], [], 0, false]);
  });

  it('the human is offered their artifacts and creatures for Invasion of New Capenna, a land never, and may sacrifice none', () => {
    const capenna = card('Invasion of New Capenna', 'player'), ring = card('Sol Ring', 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'ai');
    const s = human({ ...twoSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), playerHand: [capenna], playerManaPool: pool({ W: 1, B: 1 }), playerBattlefield: [ring, bears, card('Forest', 'player')], aiBattlefield: [wurm] }, 'player');
    const asked = castAimed(s, 'player', capenna);
    expect([asked.pendingResolutionChoice.kind, names(asked.pendingResolutionChoice.cards), asked.pendingResolutionChoice.min, asked.pendingResolutionChoice.max, names(asked.aiBattlefield)]).toEqual(
      ['cards', ['Sol Ring', 'Grizzly Bears'], 0, 1, ['Craw Wurm']]);
  });

  it.each(ENGINE)('%s casts Invasion of New Phyrexia with X of 2: two 2/2 Knights with vigilance; put onto the battlefield, it makes none', who => {
    const phyrexia = card('Invasion of New Phyrexia', who);
    const s = table(who, { [who + 'Hand']: [phyrexia], [who + 'ManaPool']: pool({ W: 1, U: 1, C: 2 }) });
    const done = cast(s, who, phyrexia, { xValue: 2 });
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Invasion of New Phyrexia // Teferi Akosa of Zhalfir', 'Knight Token', 'Knight Token']);
    expect(live(done, phyrexia.instanceId).counters).toEqual({ defense: 6 });
    const knight = done[who + 'Battlefield'][1];
    expect([knight.typeLine, knight.colors, hasKeyword(knight, 'vigilance'), effectiveStats(done, knight), done.stack.length, fallback(done)]).toEqual(
      ['Token Creature — Knight', ['W', 'U'], true, { power: 2, toughness: 2 }, 0, false]);
    const put = drain(applyMutations({ ...s, [who + 'Hand']: [], [who + 'Graveyard']: [phyrexia] }, [{ type: 'MOVE_CARD', cardId: phyrexia.instanceId, to: 'battlefield' }], who, ctx));
    expect([names(put[who + 'Battlefield']), put[who + 'Battlefield'][0].counters, put.stack.length]).toEqual([['Invasion of New Phyrexia // Teferi Akosa of Zhalfir'], { defense: 6 }, 0]);
  });
});

describe('The back faces, cast transformed (EDHREC cluster 544)', () => {
  // `who`'s Siege with one defense counter left, defeated by its own Grizzly Bears.
  const defeat = (who, name, over = {}) => {
    const battle = siege(name, who, after(who), { counters: { defense: 1 } }), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [battle, bears], ...over });
    return { battle, bears, done: fight(attack(s, who, battle.instanceId, [bears]).state) };
  };

  it.each(ENGINE)('%s: a sorcery back face resolves and the card goes to its owner\'s graveyard as the Siege — Valor\'s Reach Tag Team makes two 3/2 Warriors', who => {
    const { battle, done } = defeat(who, 'Invasion of Kylem');
    const warriors = done[who + 'Battlefield'].filter(c => c.name === 'Warrior Token');
    expect(warriors.map(c => [c.typeLine, effectiveStats(done, c), c.rulesText])).toEqual(Array(2).fill(
      ['Token Creature — Warrior', { power: 3, toughness: 2 }, 'Whenever this token and at least one other creature token attack, put a +1/+1 counter on this token.']));
    const filed = done[who + 'Graveyard'].find(c => c.instanceId === battle.instanceId);
    expect([filed.name, filed.typeLine, filed.transformFaceIndex, filed.castTransformed, done[who + 'Exile'], done.stack.length, fallback(done)]).toEqual(
      ['Invasion of Kylem // Valor\'s Reach Tag Team', 'Battle — Siege', undefined, undefined, [], 0, false]);
    expect(logged(done, /^\[Battle\] "Invasion of Kylem \/\/ Valor's Reach Tag Team" is exiled — /)).toBe(true);
  });

  it.each(ENGINE)('%s: a planeswalker back face enters with its loyalty — Teferi Akosa of Zhalfir with four; an enchantment\'s static applies — Belenon War Anthem', who => {
    const teferi = defeat(who, 'Invasion of New Phyrexia');
    const walker = live(teferi.done, teferi.battle.instanceId);
    expect([walker.name, walker.typeLine, loyaltyOf(walker), walker.counters, walker.transformFaceIndex, fallback(teferi.done)]).toEqual(
      ['Teferi Akosa of Zhalfir', 'Legendary Planeswalker — Teferi', 4, { loyalty: 4 }, 1, false]);
    const anthem = defeat(who, 'Invasion of Belenon');
    const enchantment = live(anthem.done, anthem.battle.instanceId);
    expect([enchantment.name, enchantment.typeLine, effectiveStats(anthem.done, live(anthem.done, anthem.bears.instanceId)), fallback(anthem.done)]).toEqual(
      ['Belenon War Anthem', 'Enchantment', { power: 3, toughness: 3 }, false]);
  });

  it.each(ENGINE)('%s: Awakened Skyclave is a land in addition to a creature; leaving the battlefield it is the whole card again, cast from a hand as the Siege', who => {
    const { battle, done } = defeat(who, 'Invasion of Zendikar');
    const skyclave = live(done, battle.instanceId);
    expect([skyclave.name, skyclave.keywords.map(k => k.toLowerCase()).filter(k => ['vigilance', 'haste'].includes(k))]).toEqual(['Awakened Skyclave', ['vigilance', 'haste']]);
    // "As long as this creature is on the battlefield, it's a land in addition to its other types." — itself only, and it taps for mana.
    const statics = computeStatics(done);
    expect([effectiveTypeLine(skyclave, statics), effectiveTypeLine(done[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears'), statics)]).toEqual(['Creature Land — Elemental', 'Creature — Bear']);
    expect(compileAbilities(skyclave).some(x => x.kind === 'mana')).toBe(true);
    const died = applyMutations(done, [{ type: 'MOVE_CARD', cardId: battle.instanceId, to: 'graveyard' }], who, ctx);
    const card0 = died[who + 'Graveyard'].find(c => c.instanceId === battle.instanceId);
    expect([card0.name, card0.typeLine, card0.transformFaceIndex]).toEqual(['Invasion of Zendikar // Awakened Skyclave', 'Battle — Siege', undefined]);
    // In a hand it is the Siege, cast as the Siege.
    const again = castFaceOf({ ...card0, castPermission: undefined }, 'hand');
    expect([again.name, again.typeLine]).toEqual(['Invasion of Zendikar // Awakened Skyclave', 'Battle — Siege']);
  });
  it.each(ENGINE)('%s: Rooftop Saboteurs draws for combat damage to a player or to a battle, once each, and not for a creature that blocks it', who => {
    const [a, b] = [after(who), after(who, 2)];
    const board = () => { const saboteurs = { ...transformFace(card('Invasion of Kamigawa', who), 1), transformCount: 1 }, battle = siege('Invasion of Dominaria', b, a);
      return { saboteurs, battle, s: table(who, { [who + 'Battlefield']: [saboteurs], [b + 'Battlefield']: [battle] }) }; };
    expect(compileAbilities(board().saboteurs).find(x => x.kind === 'triggered')).toMatchObject({ trigger: 'Whenever this creature deals combat damage to a player or battle', effects: [{ kind: 'draw', amount: 1 }] });
    const atBattle = board(), hitBattle = fight(attack(atBattle.s, who, atBattle.battle.instanceId, [atBattle.saboteurs]).state);
    expect([hitBattle[who + 'Hand'].length, live(hitBattle, atBattle.battle.instanceId).counters, hitBattle[a + 'Life']]).toEqual([1, { defense: 3 }, 40]);
    const atPlayer = board(), hitPlayer = fight(attack(atPlayer.s, who, a, [atPlayer.saboteurs]).state);
    expect([hitPlayer[who + 'Hand'].length, hitPlayer[a + 'Life']]).toEqual([1, 38]);
    // Blocked by a Serra Angel, it deals its damage to a creature: no card.
    const blockedBoard = board(), angel = card('Serra Angel', a);
    const declared = attack({ ...blockedBoard.s, [a + 'Battlefield']: [angel] }, who, blockedBoard.battle.instanceId, [blockedBoard.saboteurs]).state;
    const blocked = fight({ ...declared, [who + 'Battlefield']: declared[who + 'Battlefield'].map(c => ({ ...c, blockedBy: [angel.instanceId] })), [a + 'Battlefield']: [{ ...angel, blocking: blockedBoard.saboteurs.instanceId }] });
    expect([blocked[who + 'Hand'].length, live(blocked, blockedBoard.battle.instanceId).counters]).toEqual([0, { defense: 5 }]);
  });
});
