// EDHREC cluster 536 — prevention shields, redirection and regeneration: five
// sentences printed on 291 cards, each read once for every card that prints
// it (CR 615, 614.9, 701.15). "Prevent all (combat) damage that would be dealt
// to/by …" in its many subjects, as an effect for the turn, until its
// controller's next turn, or a static line; "Prevent the next N damage that
// would be dealt to any target this turn."; "Regenerate target/enchanted/
// equipped creature."; "Prevent the next N damage that would be dealt to
// target creature / you / this creature this turn."; and "The next N damage
// that would be dealt to X this turn is dealt to Y instead." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-shields-536.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, activatableAbilities, triggerTargetSpec, compiledSpellTargetSpec, modalTargetSpecs } from '../abilities';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { computeStatics } from '../statics';
import { hasReplacementEffect } from '../replacements';
import { preventAllShape } from '../shieldShape';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { zoneTargetCandidates, chooseZoneTriggerTarget } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sh_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const onField = (s, id) => SEATS.flatMap(x => s[x + 'Battlefield'] || []).find(c => c.instanceId === id);
const marked = (s, c) => Number(onField(s, c.instanceId)?.damageMarked || 0);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const said = (s, re) => s.logHistory.some(l => re.test(l));
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const valid = (s, who, a) => validateAiAction(viewFor(s, who), swapAction(a, who, 'ai'));
const foeOf = who => SEATS.find(s => s !== who);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const kinds = name => compileAbilities(card(name, 'player')).map(a => [a.kind, a.confidence, a.effects.map(e => e.kind)]);
const abilityOf = (c, kind) => activatableAbilities(c, computeStatics({})).find(a => a.effects?.some(e => e.kind === kind));
// `who` casts `name` from its hand with `mana` floating, at `target` when it has one.
const cast = (s, who, name, mana, target = null) => { const spell = card(name, who);
  return act({ ...s, priorityPlayer: who, [who + 'Hand']: [spell], [who + 'ManaPool']: pool(mana) }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target.instanceId ?? target } : {}) }); };
const burn = (s, foe, name, target) => cast({ ...s, activePlayer: foe, currentPhase: 'main1' }, foe, name, { R: 1 }, target);
const activate = (s, who, source, ability, target = null) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...(target ? { targetCardId: target.instanceId ?? target } : {}) });
// `attacker` (of `who`) attacks `foe` and is blocked by `blockers`: the combat damage step.
const fight = (s, who, foe, attacker, blockers = []) => drain(resolveCombatDamageStep({ ...s, activePlayer: who, currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
  [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === attacker.instanceId ? { ...c, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: blockers.map(b => b.instanceId) } : c),
  [foe + 'Battlefield']: s[foe + 'Battlefield'].map(c => blockers.some(b => b.instanceId === c.instanceId) ? { ...c, blocking: attacker.instanceId } : c) }));
// The turn passes until `seat` is the active player again (or first becomes it).
const untilTurnOf = (s, seat) => { let n = { ...s, currentPhase: 'end' }, left = false;
  for (let i = 0; i < 400 && !(left && n.activePlayer === seat); i++) { n = progressPhase(n); left = left || n.activePlayer !== s.activePlayer || s.activePlayer !== seat; }
  return n; };
// The table's own stack item for the human's spell or ability (Tabletop's cast and activation).
const humanSpell = (s, spell, target = null) => ({ ...s, stack: [{ instanceId: `stack_${spell.instanceId}`, controller: 'player', countered: false, card: spell, targetCardId: target?.instanceId ?? target ?? null }] });
const humanAbility = (s, source, ability, target = null) => ({ ...s, stack: [{ instanceId: `stack_${source.instanceId}`, controller: 'player', isAbility: true, countered: false,
  targetCardId: target?.instanceId ?? target ?? null, ...(target?.instanceId ? { targetEnteredAt: onField(s, target.instanceId)?.enteredAt ?? null } : {}),
  card: { name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${source.instanceId}_ability`, isAbility: true, originalCard: source, ability } }] });
const sorcery = text => ({ ...card('Shock', 'ai'), name: 'Probe', typeLine: 'Sorcery', rulesText: text });

describe('"Prevent all (combat) damage that would be dealt to/by …" (EDHREC cluster 536)', () => {
  it('reads the sentence whole: its recipients, its sources, and how long it lasts', () => {
    expect(kinds('Ethereal Haze')).toEqual([['spell', 'parsed', ['combatShield']]]);
    expect(compileAbilities(card('Ethereal Haze', 'ai'))[0].effects[0]).toMatchObject({ shield: { by: [{ c: { type: 'creature' } }] }, allDamage: true });
    expect(kinds('Fleeting Flight')).toEqual([['spell', 'parsed', ['counter', 'grantKeywordsIt', 'combatShield']]]);
    expect(compileAbilities(card('Fleeting Flight', 'ai'))[0].effects[2].shield).toEqual({ to: [{ ref: 'it' }] });
    expect(kinds('Kiora, the Crashing Wave')[0]).toEqual(['loyalty', 'parsed', ['combatShield']]);
    expect(compileAbilities(card('Kiora, the Crashing Wave', 'ai'))[0].effects[0]).toMatchObject({ shield: { both: [{ ref: 'target' }] }, allDamage: true, untilNextTurn: true, target: 'permanent an opponent controls' });
    // Loyal Unicorn's lieutenant trigger: "if you control your commander" holds for the whole of it (CR 603.4).
    const lieutenant = compileAbilities(card('Loyal Unicorn', 'ai'))[1];
    expect([lieutenant.interveningIf?.condition.kind, lieutenant.effects.map(e => e.kind)]).toEqual(['controlCommander', ['combatShield', 'massGrant']]);
    // The static lines are replacement effects, read with the card's own name and its ability word.
    for (const name of ['Diamond Weapon', 'Gideon Blackblade', 'Rescue Retriever', 'Temporal Isolation', 'Wall of Shadows']) expect([name, hasReplacementEffect(card(name, 'ai'))]).toEqual([name, true]);
    expect(preventAllShape('Prevent all damage that would be dealt to other attacking Soldiers you control.'))
      .toEqual({ to: [{ c: { type: 'creature', subtype: 'Soldier', combat: 'attacking' }, ctrl: 'you', other: true }], duration: 'static' });
    expect(preventAllShape('During your turn, prevent all damage that would be dealt to this creature.')).toEqual({ to: [{ ref: 'self' }], duration: 'static', during: true });
    expect(preventAllShape("Prevent all damage that would be dealt to this creature by creatures it's blocking.").by).toEqual([{ c: { type: 'creature', rel: 'blockedByIt' } }]);
  });

  it.each(ENGINE)('%s: Ethereal Haze stops a Craw Wurm in combat, not a Lightning Bolt; under Sunspine Lynx the Wurm deals its damage', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const s = table(foe, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [wurm] });
    const hazed = cast(s, who, 'Ethereal Haze', { W: 1 });
    expect([names(hazed[who + 'Graveyard']), hazed.combatPreventionEffects.length]).toEqual([['Ethereal Haze'], 1]);
    expect(said(hazed, /\[Prevention\] "Ethereal Haze": Prevent all damage that would be dealt by creatures this turn\./)).toBe(true);
    const fought = fight(hazed, foe, who, wurm);
    expect([fought[who + 'Life'], said(fought, /"Ethereal Haze": 6 damage becomes 0 \(all prevented\)/)]).toEqual([40, true]);
    const bolted = burn(fought, foe, 'Lightning Bolt', bears);
    expect(onField(bolted, bears.instanceId)).toBe(undefined);
    const lynxed = fight({ ...hazed, [foe + 'Battlefield']: [wurm, card('Sunspine Lynx', foe)] }, foe, who, wurm);
    expect(lynxed[who + 'Life']).toBe(34);
    expect(fallback(lynxed)).toBe(false);
  });

  it.each(ENGINE)('%s: Fleeting Flight — the counter, flying, and combat damage to that creature prevented; a Shock still lands', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [wurm] });
    const flown = cast(s, who, 'Fleeting Flight', { W: 1 }, bears);
    expect([onField(flown, bears.instanceId).counters['+1/+1'], (onField(flown, bears.instanceId).tempKeywordGrants || []).map(g => g.keyword)]).toEqual([1, ['flying']]);
    expect(flown.combatPreventionEffects.map(e => [e.shield, e.refs.it.id, !!e.allDamage])).toEqual([[{ to: [{ ref: 'it' }] }, bears.instanceId, false]]);
    const fought = fight(flown, who, foe, bears, [wurm]);
    expect([marked(fought, bears), marked(fought, wurm)]).toEqual([0, 3]);
    const shocked = burn(fought, foe, 'Shock', bears);
    expect(marked(shocked, bears)).toBe(2);
    expect(fallback(shocked)).toBe(false);
  });

  it.each(ENGINE)("%s: Kiora's +1 — aimed at an opponent's Craw Wurm, no damage to it or by it until its controller's next turn", who => {
    const foe = foeOf(who), kiora = card('Kiora, the Crashing Wave', who, { counters: { loyalty: 2 } }), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [kiora, bears], [foe + 'Battlefield']: [wurm, card('Llanowar Elves', foe)] });
    const plus = abilityOf(kiora, 'combatShield'), view = viewFor(s, who);
    expect(aiSingleTargetFor(view, 'ai', plus, view.aiBattlefield[0])).toEqual({ targetCardId: wurm.instanceId });
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: kiora.instanceId, abilityId: plus.id, targetCardId: bears.instanceId }).ok).toBe(false);
    const done = activate(s, who, kiora, plus, wurm);
    expect([onField(done, kiora.instanceId).counters.loyalty, done.combatPreventionEffects.map(e => [e.until, e.refs])]).toEqual([3, [[who, { target: { id: wurm.instanceId, enteredAt: wurm.enteredAt } }]]]);
    // The Wurm's own turn: it attacks and is blocked by the Bears — neither is dealt damage — and a Shock at it is prevented too.
    const theirs = untilTurnOf(done, foe);
    expect([theirs.activePlayer, theirs.combatPreventionEffects.length]).toEqual([foe, 1]);
    const fought = fight(theirs, foe, who, wurm, [bears]);
    expect([marked(fought, bears), marked(fought, wurm), fought[who + 'Life']]).toEqual([0, 0, 40]);
    const shocked = burn(fought, who, 'Shock', wurm);
    expect(marked(shocked, wurm)).toBe(0);
    // Its controller's next turn begins: the Wurm deals damage again.
    const mine = untilTurnOf(theirs, who);
    expect([mine.activePlayer, mine.combatPreventionEffects]).toEqual([who, undefined]);
    expect(fight(untilTurnOf(mine, foe), foe, who, wurm)[who + 'Life']).toBe(34);
    expect(fallback(fought)).toBe(false);
  });

  it.each(ENGINE)('%s: Loyal Unicorn — with its commander, combat damage to its creatures is prevented this turn; without it, nothing', who => {
    const foe = foeOf(who), unicorn = card('Loyal Unicorn', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const commander = card('Isamaru, Hound of Konda', who, { isCommander: true });
    const begin = field => drain(emitEvent(table(who, { currentPhase: 'beginCombat', [who + 'Battlefield']: field, [foe + 'Battlefield']: [wurm] }),
      { type: 'beginCombat', controller: who }, { forceStackTriggers: true }).state);
    const led = begin([unicorn, bears, commander]);
    expect([led.combatPreventionEffects.map(e => e.shield), said(led, /\[Prevention\] "Loyal Unicorn": prevent all combat damage that would be dealt to creatures you control this turn\./)])
      .toEqual([[{ to: [{ c: { type: 'creature' }, ctrl: 'you' }] }], true]);
    expect((onField(led, bears.instanceId).tempKeywordGrants || []).map(g => g.keyword)).toEqual(['vigilance']);
    const fought = fight(led, who, foe, bears, [wurm]);
    expect([marked(fought, bears), marked(fought, wurm)]).toEqual([0, 2]);
    // A Shock is not combat damage.
    expect(onField(burn(fought, foe, 'Shock', bears), bears.instanceId)).toBe(undefined);
    const alone = begin([unicorn, bears]);
    expect([alone.combatPreventionEffects || [], onField(fight(alone, who, foe, bears, [wurm]), bears.instanceId)]).toEqual([[], undefined]);
    expect(fallback(fought)).toBe(false);
  });

  it.each(ENGINE)('%s: the static lines — Diamond Weapon takes no combat damage, Gideon Blackblade none on his own turn, and Temporal Isolation silences its host', who => {
    const foe = foeOf(who), weapon = card('Diamond Weapon', who), gideon = card('Gideon Blackblade', who, { counters: { loyalty: 4 } });
    const wurm = card('Craw Wurm', foe), isolation = card('Temporal Isolation', who, { attachedTo: wurm.instanceId });
    const s = table(who, { [who + 'Battlefield']: [weapon, gideon], [foe + 'Battlefield']: [wurm] });
    const fought = fight(s, who, foe, weapon, [wurm]);
    expect([marked(fought, weapon), onField(fought, wurm.instanceId), said(fought, /"Diamond Weapon": 6 damage becomes 0 \(all prevented\)/)]).toEqual([0, undefined, true]);
    expect(marked(burn(s, foe, 'Lightning Bolt', weapon), weapon)).toBe(3);
    // Gideon: a Shock at him on his controller's turn is prevented; on another turn it takes 2 loyalty.
    const spared = cast(s, foe, 'Shock', { R: 1 }, gideon);
    expect([onField(spared, gideon.instanceId).counters.loyalty, said(spared, /"Gideon Blackblade": 2 damage becomes 0 \(all prevented\)/)]).toEqual([4, true]);
    expect(onField(burn(s, foe, 'Shock', gideon), gideon.instanceId).counters.loyalty).toBe(2);
    // Temporal Isolation: all damage its host would deal.
    const bears = card('Grizzly Bears', who);
    const isolated = fight({ ...s, [who + 'Battlefield']: [bears, isolation] }, foe, who, wurm, [bears]);
    expect([marked(isolated, bears), marked(isolated, wurm), said(isolated, /"Temporal Isolation": 6 damage becomes 0/)]).toEqual([0, 2, true]);
    expect(fallback(isolated)).toBe(false);
  });

  it('Rescue Retriever shields the other attacking Soldiers only; Wall of Shadows only from the creature it blocks', () => {
    const retriever = card('Rescue Retriever', 'ai'), soldier = card('Elite Vanguard', 'ai'), bears = card('Grizzly Bears', 'ai'), giant = card('Hill Giant', 'ai2');
    const s = table('ai', { aiBattlefield: [retriever, soldier, bears], ai2Battlefield: [giant] });
    expect([onField(fight(s, 'ai', 'ai2', soldier, [giant]), soldier.instanceId)?.damageMarked || 0, onField(fight(s, 'ai', 'ai2', bears, [giant]), bears.instanceId),
      onField(fight(s, 'ai', 'ai2', retriever, [giant]), retriever.instanceId)]).toEqual([0, undefined, undefined]);
    // Not attacking, the Soldier is not shielded.
    expect(onField(burn(s, 'ai2', 'Shock', soldier), soldier.instanceId)).toBe(undefined);
    const wall = card('Wall of Shadows', 'ai2'), wurm = card('Craw Wurm', 'ai');
    const walled = fight(table('ai', { aiBattlefield: [wurm], ai2Battlefield: [wall] }), 'ai', 'ai2', wurm, [wall]);
    expect([marked(walled, wall), marked(walled, wurm)]).toEqual([0, 0]);
    // A Shock is no creature it is blocking: the 0/1 Wall dies.
    expect(onField(burn(table('ai', { aiBattlefield: [wurm], ai2Battlefield: [wall] }), 'ai', 'Shock', wall), wall.instanceId)).toBe(undefined);
  });

  it("the human is offered every opponent's permanents for Kiora, any creature for Fleeting Flight, and the shield names the one chosen", () => {
    const kiora = card('Kiora, the Crashing Wave', 'player', { counters: { loyalty: 2 } }), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'ai'), elves = card('Llanowar Elves', 'ai2');
    const h = human(table('player', { playerBattlefield: [kiora, bears], aiBattlefield: [wurm], ai2Battlefield: [elves] }), 'player');
    const plus = abilityOf(kiora, 'combatShield');
    expect(names(legalTargetsForSpec(h, triggerTargetSpec(plus, kiora), kiora, 'player')).sort()).toEqual(['Craw Wurm', 'Llanowar Elves']);
    const done = drain(humanAbility(h, kiora, plus, elves));
    expect(done.combatPreventionEffects.map(e => [e.controller, e.until, e.refs.target.id])).toEqual([['player', 'player', elves.instanceId]]);
    const flight = card('Fleeting Flight', 'player');
    expect(names(legalTargetsForSpec(h, compiledSpellTargetSpec(flight), flight, 'player')).sort()).toEqual(['Craw Wurm', 'Grizzly Bears', 'Llanowar Elves']);
    const flown = drain(humanSpell(h, flight, bears));
    expect([onField(flown, bears.instanceId).counters['+1/+1'], flown.combatPreventionEffects.map(e => e.refs.it.id)]).toEqual([1, [bears.instanceId]]);
    // The target gone as it resolves: nothing happens (CR 608.2b).
    const gone = drain({ ...humanSpell(h, flight, bears), playerBattlefield: [kiora] });
    expect([gone.combatPreventionEffects || [], fallback(gone)]).toEqual([[], false]);
  });

  it('a subject outside the grammar stays unread; Azorius Ploy keeps its two-target line refused; Maze of Shadows untaps only a creature with shadow', () => {
    for (const text of ['Prevent all damage that would be dealt to target creature this turn by sources of the color of your choice.', 'Prevent all damage that would be dealt by instant and sorcery spells.',
      'Prevent all combat damage that would be dealt to you this combat.', 'Prevent all damage that would be dealt to this creature by Deserts.', 'Prevent all damage that would be dealt by target instant or sorcery spell this turn.',
      'Prevent all damage that would be dealt to a creature by another creature if they share a color.', 'Prevent all damage that would be dealt to target creature this turn during your turn.'])
      expect([text, preventAllShape(text)]).toEqual([text, null]);
    expect(compileAbilities(sorcery('Prevent all damage that would be dealt to you this turn by a source of your choice.'))[0].confidence).toBe('unparsed');
    expect(kinds('Azorius Ploy')).toEqual([['spell', 'unparsed', ['unparsed']], ['spell', 'parsed', ['combatShield']]]);
    const maze = card('Maze of Shadows', 'player'), bears = card('Grizzly Bears', 'ai', { attacking: true }), shade = card('Grizzly Bears', 'ai', { attacking: true, keywords: ['Shadow'], name: 'Shade' });
    const s = human(table('ai', { playerBattlefield: [maze], aiBattlefield: [bears, shade] }), 'player');
    expect(names(legalTargetsForSpec(s, triggerTargetSpec(abilityOf(maze, 'combatShield'), maze), maze, 'player'))).toEqual(['Shade']);
  });

  it('the practice seat keeps Ethereal Haze out of its own main phase', () => {
    const haze = card('Ethereal Haze', 'ai');
    const plan = generateDummyActions(table('ai', { aiHand: [haze], aiBattlefield: [card('Grizzly Bears', 'ai')], aiManaPool: pool({ W: 1 }) }));
    expect([plan.actions.some(a => a.type === 'CAST_SPELL'), /Holding Ethereal Haze for damage to prevent\./.test(plan.thoughtProcess)]).toEqual([false, true]);
  });
});

describe('"Prevent the next N damage that would be dealt to any target this turn." (EDHREC cluster 536)', () => {
  const shieldOf = c => abilityOf(c, 'combatShield');
  const shields = s => (s.combatPreventionEffects || []).map(e => [e.targetSeat || e.targetCardId, e.remaining]);
  const entered = (s, who, c) => emitEvent(s, { type: 'etb', controller: who, subject: c }, { forceStackTriggers: true }).state;

  it('reads a shield of N aimed through the any-target zone: as a spell, behind a cost, on an entry trigger, as a spell mode', () => {
    expect(kinds('Bandage')).toEqual([['spell', 'parsed', ['combatShield']], ['spell', 'parsed', ['draw']]]);
    expect(compileAbilities(card('Bandage', 'ai'))[0].effects[0]).toMatchObject({ anyTarget: true, next: 1, allDamage: true, scope: 'toObject' });
    expect(compiledSpellTargetSpec(card('Bandage', 'ai'))).toMatchObject({ zone: 'damageTargets', hint: 'any target', shieldTarget: true });
    expect(kinds('Barrenton Medic')[0]).toEqual(['activated', 'parsed', ['combatShield']]);
    expect(triggerTargetSpec(shieldOf(card('Barrenton Medic', 'ai')))).toMatchObject({ zone: 'damageTargets', shieldTarget: true });
    expect(kinds('Dawnfluke')[1]).toEqual(['triggered', 'parsed', ['combatShield']]);
    expect(modalTargetSpecs(card('Healing Salve', 'ai')).map(spec => [spec.zone, !!spec.shieldTarget])).toEqual([['players', false], ['damageTargets', true]]);
    // Healer's Headdress grants the same ability, quoted, to the creature it equips.
    const bears = card('Grizzly Bears', 'ai'), headdress = card("Healer's Headdress", 'ai', { attachedTo: bears.instanceId });
    expect(activatableAbilities(bears, computeStatics(table('ai', { aiBattlefield: [bears, headdress] }))).map(a => a.effects.map(e => [e.kind, e.next, !!e.anyTarget]))).toEqual([[['combatShield', 1, true]]]);
  });

  it.each(ENGINE)('%s: Bandage on its own face — a Shock deals 1, the shield is used up, and the card is drawn', who => {
    const foe = foeOf(who), next = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Library']: [next] });
    const bandaged = cast(s, who, 'Bandage', { W: 1 }, who);
    expect([shields(bandaged), names(bandaged[who + 'Hand']), names(bandaged[who + 'Graveyard'])]).toEqual([[[who, 1]], ['Grizzly Bears'], ['Bandage']]);
    expect(said(bandaged, /\[Prevention\] "Bandage": the next 1 damage that would be dealt to .+ this turn is prevented\./)).toBe(true);
    const shocked = burn(bandaged, foe, 'Shock', who);
    expect([shocked[who + 'Life'], shields(shocked), said(shocked, /"Bandage": 2 damage becomes 1 \(1 prevented\)/)]).toEqual([39, [], true]);
    expect(burn(shocked, foe, 'Shock', who)[who + 'Life']).toBe(37);
    // Without a target the cast is refused.
    const spell = card('Bandage', who);
    expect(valid({ ...s, [who + 'Hand']: [spell], [who + 'ManaPool']: pool({ W: 1 }) }, who, { type: 'CAST_SPELL', cardId: spell.instanceId }).ok).toBe(false);
    expect(fallback(shocked)).toBe(false);
  });

  it.each(ENGINE)("%s: Barrenton Medic — its policy shields its own face, or its Bears when a Shock is aimed at them; an opponent's creature is a legal target too", who => {
    const foe = foeOf(who), medic = card('Barrenton Medic', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe), shock = card('Shock', foe);
    const s = table(who, { [who + 'Battlefield']: [medic, bears], [foe + 'Battlefield']: [giant] });
    // (The policy is asked in the seat's own view, where it is `ai`.)
    const ability = shieldOf(medic), aim = st => { const view = viewFor(st, who), id = aiSingleTargetFor(view, 'ai', ability, view.aiBattlefield[0])?.targetCardId;
      return view.aiBattlefield.find(c => c.instanceId === id)?.name || id; };
    expect(aim(s)).toBe('ai');
    const threatened = { ...s, stack: [{ instanceId: 'stack_shock', controller: foe, countered: false, card: shock, targetCardId: bears.instanceId }] };
    expect(aim(threatened)).toBe('Grizzly Bears');
    // In response to the Shock: the Bears take 1 and live.
    const saved = activate(threatened, who, medic, ability, bears);
    expect([marked(saved, bears), onField(saved, medic.instanceId).tapped, shields(saved), saved.stack.length]).toEqual([1, true, [], 0]);
    const lent = activate(s, who, medic, ability, giant);
    expect(shields(lent)).toEqual([[giant.instanceId, 1]]);
    expect(marked(burn(lent, who, 'Shock', giant), giant)).toBe(1);
    expect(fallback(saved)).toBe(false);
  });

  it.each(ENGINE)("%s: Dawnfluke's entry trigger shields its own face by 3, and a Lightning Bolt deals nothing; Sunspine Lynx's damage is not prevented and uses none of it", who => {
    const foe = foeOf(who), fluke = card('Dawnfluke', who);
    const done = drain(entered(table(who, { [who + 'Battlefield']: [fluke] }), who, fluke));
    expect([shields(done), said(done, /\[Prevention\] "Dawnfluke": the next 3 damage that would be dealt to .+ this turn is prevented\./)]).toEqual([[[who, 3]], true]);
    const bolted = burn(done, foe, 'Lightning Bolt', who);
    expect([bolted[who + 'Life'], shields(bolted)]).toEqual([40, []]);
    const lynxed = burn({ ...done, [foe + 'Battlefield']: [card('Sunspine Lynx', foe)] }, foe, 'Lightning Bolt', who);
    expect([lynxed[who + 'Life'], shields(lynxed)]).toEqual([37, [[who, 3]]]);
    // Unused, the shield ends with the turn.
    expect(untilTurnOf(done, foe).combatPreventionEffects).toBe(undefined);
    expect(fallback(bolted)).toBe(false);
  });

  it('the human is asked through the any-target picker — players, creatures and planeswalkers — for the spell, the ability and the trigger', () => {
    const medic = card('Barrenton Medic', 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'ai'), kiora = card('Kiora, the Crashing Wave', 'ai2', { counters: { loyalty: 2 } });
    const h = human(table('player', { playerBattlefield: [medic, bears], aiBattlefield: [wurm], ai2Battlefield: [kiora] }), 'player');
    const bandage = card('Bandage', 'player'), offered = spec => names(zoneTargetCandidates(h, spec, 'player')).sort();
    const everything = ['AI', 'AI2', 'AI3', 'Barrenton Medic', 'Craw Wurm', 'Grizzly Bears', 'Kiora, the Crashing Wave', 'PLAYER'];
    expect(offered(compiledSpellTargetSpec(bandage))).toEqual(everything);
    expect(offered({ ...triggerTargetSpec(shieldOf(medic), medic), sourceCard: medic })).toEqual(everything);
    // The spell at an opponent's planeswalker; the ability at the human's own Bears.
    const lent = drain(humanSpell({ ...h, playerLibrary: [card('Shock', 'player')] }, bandage, kiora));
    expect([shields(lent), names(lent.playerHand)]).toEqual([[[kiora.instanceId, 1]], ['Shock']]);
    const guarded = drain({ ...humanAbility(h, medic, shieldOf(medic), bears), stack: humanAbility(h, medic, shieldOf(medic), bears).stack.map(i => ({ ...i, announcedDamageTarget: true })) });
    expect([shields(guarded), fallback(guarded)]).toEqual([[[bears.instanceId, 1]], false]);
    // Dawnfluke's trigger waits for its target, and takes the opponent the human names.
    const fluke = card('Dawnfluke', 'player'), waiting = entered({ ...h, playerBattlefield: [fluke] }, 'player', fluke);
    expect([waiting.pendingZoneTarget?.sourceCardName, waiting.stack.map(i => !!i.awaitingZoneTarget)]).toEqual(['Dawnfluke', [true]]);
    expect(shields(drain(chooseZoneTriggerTarget(waiting, 'ai2')))).toEqual([['ai2', 3]]);
    // Healing Salve's second mode, aimed at the Bears.
    const salve = card('Healing Salve', 'player');
    const soothed = drain({ ...h, stack: [{ instanceId: 'stack_salve', controller: 'player', countered: false, card: salve, chosenModes: [1], targetCardIds: [bears.instanceId],
      modeTargets: [{ mode: 1, targetId: bears.instanceId, targetEnteredAt: bears.enteredAt }] }] });
    expect([shields(soothed), fallback(soothed)]).toEqual([[[bears.instanceId, 3]], false]);
  });

  it.each(ENGINE)('%s: Healing Salve cast for its shield on its Bears — a Lightning Bolt leaves them unharmed; the practice seat aims a Bandage at itself', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), salve = card('Healing Salve', who);
    const s = table(who, { [who + 'Battlefield']: [bears], [who + 'Hand']: [salve], [who + 'ManaPool']: pool({ W: 1 }) });
    const soothed = act(s, who, { type: 'CAST_SPELL', cardId: salve.instanceId, chosenModes: [1], targetCardIds: [bears.instanceId] });
    expect(shields(soothed)).toEqual([[bears.instanceId, 3]]);
    expect([marked(burn(soothed, foe, 'Lightning Bolt', bears), bears), fallback(soothed)]).toEqual([0, false]);
    const bandage = card('Bandage', who), plan = generateDummyActions(viewFor({ ...s, [who + 'Hand']: [bandage], [who + 'Library']: [card('Shock', who)] }, who));
    expect(plan.actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ targetCardId: 'ai' });
  });

  it('a target gone as it resolves leaves no shield; a "you may" at any target, a rider and an ability\'s shield mode stay unread', () => {
    const medic = card('Barrenton Medic', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiBattlefield: [medic, bears] });
    const pending = applyAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: medic.instanceId, abilityId: abilityOf(medic, 'combatShield').id, targetCardId: bears.instanceId }).state;
    const gone = drain({ ...pending, aiBattlefield: pending.aiBattlefield.filter(c => c.instanceId !== bears.instanceId) });
    expect([gone.stack.length, gone.combatPreventionEffects || [], said(gone, /\[Fizzle\] "Barrenton Medic Ability" resolves with no legal targets/)]).toEqual([0, [], true]);
    // Sunfire Balm's cycling trigger ("you may prevent …") has no target to aim and emits nothing.
    const balm = compileAbilities(card('Sunfire Balm', 'ai'));
    expect([balm[2].effects[0].optional, triggerTargetSpec(balm[2])]).toEqual([true, null]);
    // Balm of Restoration's modal ability: the ability path cannot aim its shield mode at a player.
    expect(compileAbilities(card('Balm of Restoration', 'ai'))[0].confidence).toBe('unparsed');
    expect(compileAbilities(sorcery("Prevent the next 1 damage that would be dealt to any target this turn. If it's a green creature, prevent the next 2 damage instead."))[0].confidence).toBe('unparsed');
    expect(compileAbilities(sorcery('Prevent the next 3 damage that would be dealt to any target this turn by a source of your choice.'))[0].confidence).toBe('unparsed');
    expect(compileAbilities(sorcery('Prevent the next 2 damage that would be dealt to target player or planeswalker this turn.'))[0].confidence).toBe('unparsed');
  });
});

describe('"Regenerate target/enchanted/equipped creature." (EDHREC cluster 536)', () => {
  const regen = c => abilityOf(c, 'regenerateHost') || abilityOf(c, 'regenerateTarget');
  const golem = who => card('Grizzly Bears', who, { name: 'Phyrexian Golem Token', typeLine: 'Token Artifact Creature — Phyrexian Golem', isToken: true, power: '3', toughness: '3', colors: [] });
  const shieldsOn = (s, c) => onField(s, c.instanceId)?.regenerationShields || 0;
  const kill = (s, foe, name, target, mana = { B: 3 }) => cast({ ...s, activePlayer: foe, currentPhase: 'main1' }, foe, name, mana, target);

  it('reads the shield on the creature the source is attached to, and on a target the filter reads', () => {
    expect(kinds('Ring of Xathrid')[0]).toEqual(['activated', 'parsed', ['regenerateHost']]);
    expect(compileAbilities(card('Blessing of Leeches', 'ai')).filter(a => a.kind === 'activated').map(a => [a.costs.map(c => c.kind), a.effects.map(e => e.kind)])).toEqual([[['mana'], ['regenerateHost']]]);
    expect(compileAbilities(card('Carapace', 'ai')).filter(a => a.kind === 'activated').map(a => [a.costs.map(c => [c.kind, c.self]), a.effects.map(e => e.kind)])).toEqual([[[['sacrifice', true]], ['regenerateHost']]]);
    expect(compileAbilities(card('Vital Splicer', 'ai'))[1].effects).toMatchObject([{ kind: 'regenerateTarget', target: 'creature you control', subtypes: ['Golem'] }]);
    for (const [text, target] of [['Regenerate target green creature.', 'green creature'], ['Regenerate target artifact creature.', 'artifact creature'], ['Regenerate target permanent.', 'permanent'],
      ['Regenerate target creature with a +1/+1 counter on it.', 'creature with a +1/+1 counter on it'], ['Regenerate target creature with power 5 or greater.', 'creature with power 5 or greater']])
      expect(compileAbilities(sorcery(text))[0].effects).toMatchObject([{ kind: 'regenerateTarget', target }]);
  });

  it.each(ENGINE)('%s: Ring of Xathrid — {2} regenerates the equipped Bears: a Murder taps them instead, the shield is used up, and the next Murder kills', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), ring = card('Ring of Xathrid', who, { attachedTo: bears.instanceId });
    const s = table(who, { [who + 'Battlefield']: [bears, ring], [who + 'ManaPool']: pool({ C: 2 }) });
    const shielded = activate(s, who, ring, regen(ring));
    expect([shieldsOn(shielded, bears), shielded[who + 'ManaPool'].C, said(shielded, /"Grizzly Bears" gains a regeneration shield until end of turn\./)]).toEqual([1, 0, true]);
    const murdered = kill(shielded, foe, 'Murder', bears);
    expect([onField(murdered, bears.instanceId)?.tapped, shieldsOn(murdered, bears), said(murdered, /"Grizzly Bears" regenerates instead of being destroyed\./)]).toEqual([true, 0, true]);
    expect(onField(kill(murdered, foe, 'Murder', bears), bears.instanceId)).toBe(undefined);
    // Unattached, the Ring regenerates nothing.
    const loose = activate({ ...s, [who + 'Battlefield']: [bears, { ...ring, attachedTo: null }] }, who, ring, regen(ring));
    expect([shieldsOn(loose, bears), loose.stack.length]).toEqual([0, 0]);
    expect(fallback(murdered)).toBe(false);
  });

  it.each(ENGINE)('%s: Blessing of Leeches — {0}, and the blocked Bears regenerate from lethal combat damage: tapped, undamaged, out of combat', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), blessing = card('Blessing of Leeches', who, { attachedTo: bears.instanceId }), wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [bears, blessing], [foe + 'Battlefield']: [wurm] });
    const shielded = activate(s, who, blessing, regen(blessing));
    expect(shieldsOn(shielded, bears)).toBe(1);
    const fought = fight(shielded, who, foe, bears, [wurm]);
    const after = onField(fought, bears.instanceId);
    expect([!!after, after?.tapped, after?.damageMarked || 0, !!after?.attacking, shieldsOn(fought, bears), marked(fought, wurm)]).toEqual([true, true, 0, false, 0, 2]);
    // The shield, unused, ends with the turn.
    expect(shieldsOn(untilTurnOf(shielded, foe), bears)).toBe(0);
    expect(fallback(fought)).toBe(false);
  });

  it.each(ENGINE)('%s: Carapace — sacrificed, it regenerates the creature it was on; "can\'t be regenerated" and exile are not stopped', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), carapace = card('Carapace', who, { attachedTo: bears.instanceId });
    const s = table(who, { [who + 'Battlefield']: [bears, carapace] });
    const shielded = activate(s, who, carapace, regen(carapace));
    expect([shieldsOn(shielded, bears), names(shielded[who + 'Graveyard']), names(shielded[who + 'Battlefield'])]).toEqual([1, ['Carapace'], ['Grizzly Bears']]);
    expect(onField(kill(shielded, foe, 'Murder', bears), bears.instanceId)?.tapped).toBe(true);
    expect(onField(kill(shielded, foe, 'Wrath of God', null, { W: 4 }), bears.instanceId)).toBe(undefined);
    const exiled = kill(shielded, foe, 'Swords to Plowshares', bears, { W: 1 });
    expect([onField(exiled, bears.instanceId), names(exiled[who + 'Exile'])]).toEqual([undefined, ['Grizzly Bears']]);
    expect(fallback(exiled)).toBe(false);
  });

  it.each(ENGINE)("%s: Vital Splicer — {1} regenerates a Golem it controls: its policy takes the one a Murder is aimed at; another's Golem and its own Bears are no targets", who => {
    const foe = foeOf(who), splicer = card('Vital Splicer', who), first = golem(who), second = golem(who), bears = card('Grizzly Bears', who), theirs = golem(foe), murder = card('Murder', foe);
    const s = table(who, { [who + 'Battlefield']: [splicer, first, second, bears], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ C: 1 }) });
    const ability = regen(splicer), aimed = { ...s, stack: [{ instanceId: 'stack_murder', controller: foe, countered: false, card: murder, targetCardId: second.instanceId }] };
    const view = viewFor(aimed, who), pick = aiSingleTargetFor(view, 'ai', ability, view.aiBattlefield[0])?.targetCardId;
    expect(view.aiBattlefield.findIndex(c => c.instanceId === pick)).toBe(2);
    for (const wrong of [theirs, bears]) expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: splicer.instanceId, abilityId: ability.id, targetCardId: wrong.instanceId }).ok).toBe(false);
    // In response to the Murder: the second Golem regenerates.
    const saved = activate(aimed, who, splicer, ability, second);
    expect([onField(saved, second.instanceId)?.tapped, shieldsOn(saved, second), shieldsOn(saved, first), saved.stack.length]).toEqual([true, 0, 0, 0]);
    expect(fallback(saved)).toBe(false);
  });

  it("the human is offered only their own Golems for Vital Splicer; a rider or a two-colour filter stays unread, and Seedling Charm's Aura mode keeps the card refused", () => {
    const splicer = card('Vital Splicer', 'player'), mine = golem('player'), bears = card('Grizzly Bears', 'player'), theirs = golem('ai');
    const h = human(table('player', { playerBattlefield: [splicer, mine, bears], aiBattlefield: [theirs] }), 'player');
    expect(legalTargetsForSpec(h, triggerTargetSpec(regen(splicer), splicer), splicer, 'player').map(c => c.instanceId)).toEqual([mine.instanceId]);
    const done = drain(humanAbility(h, splicer, regen(splicer), mine));
    expect([shieldsOn(done, mine), fallback(done)]).toEqual([1, false]);
    expect(compileAbilities(sorcery('Regenerate target black or green creature.'))[0].confidence).toBe('unparsed');
    expect(compileAbilities(sorcery('Regenerate target creature. You gain control of that creature if it regenerates this way.'))[0].effects.map(e => e.kind)).toEqual(['regenerateTarget', 'unparsed']);
    const charm = compileAbilities(card('Seedling Charm', 'ai'))[0];
    expect([charm.confidence, charm.modes.map(m => m.effects.map(e => e.kind))]).toEqual(['unparsed', [['unparsed'], ['regenerateTarget'], ['targetGrant']]]);
  });
});

describe('"Prevent the next N damage that would be dealt to target creature / you / this creature this turn." (EDHREC cluster 536)', () => {
  const shieldOf = c => abilityOf(c, 'combatShield');
  const shields = s => (s.combatPreventionEffects || []).map(e => [e.targetSeat || e.targetCardId, e.remaining]);

  it('reads the shield of N on a target creature, on its controller, on its source and on the creature its Aura enchants', () => {
    expect(compileAbilities(card("Squee's Toy", 'ai'))[0]).toMatchObject({ kind: 'activated', confidence: 'parsed', effects: [{ kind: 'combatShield', target: 'creature', scope: 'toObject', next: 1 }] });
    expect(compileAbilities(card('Palliation Accord', 'ai'))[1]).toMatchObject({ costs: [{ kind: 'removeCounter', counterType: 'palliation' }], effects: [{ kind: 'combatShield', you: true, scope: 'toSeat', next: 1 }] });
    expect(compileAbilities(card('Ethereal Champion', 'ai')).find(a => a.kind === 'activated').effects).toMatchObject([{ kind: 'combatShield', self: true, scope: 'toObject', next: 1 }]);
    expect(compileAbilities(card('Fylgja', 'ai')).filter(a => a.kind === 'activated').map(a => a.effects[0])).toMatchObject([{ kind: 'combatShield', host: true, next: 1 }, {}]);
    expect(compileAbilities(sorcery('Prevent the next 5 damage that would be dealt to target artifact creature this turn.'))[0].effects).toMatchObject([{ target: 'artifact creature', next: 5 }]);
  });

  it.each(ENGINE)("%s: Squee's Toy — its policy shields its creature a Shock is aimed at, never an opponent's; the Bears take 1 and live", who => {
    const foe = foeOf(who), toy = card("Squee's Toy", who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), wurm = card('Craw Wurm', foe), shock = card('Shock', foe);
    const s = table(who, { [who + 'Battlefield']: [toy, bears, giant], [foe + 'Battlefield']: [wurm] });
    const aimed = { ...s, stack: [{ instanceId: 'stack_shock', controller: foe, countered: false, card: shock, targetCardId: bears.instanceId }] };
    const pick = st => { const view = viewFor(st, who), id = aiSingleTargetFor(view, 'ai', shieldOf(toy), view.aiBattlefield[0])?.targetCardId; return view.aiBattlefield.find(c => c.instanceId === id)?.name; };
    expect([pick(s), pick(aimed)]).toEqual(['Hill Giant', 'Grizzly Bears']);
    const saved = activate(aimed, who, toy, shieldOf(toy), bears);
    expect([marked(saved, bears), onField(saved, toy.instanceId).tapped, shields(saved)]).toEqual([1, true, []]);
    expect(said(saved, /"Squee's Toy": 2 damage becomes 1 \(1 prevented\)/)).toBe(true);
    expect(fallback(saved)).toBe(false);
  });

  it.each(ENGINE)('%s: Palliation Accord — two counters removed, two shields on its controller: a Lightning Bolt deals 1', who => {
    const foe = foeOf(who), accord = card('Palliation Accord', who, { counters: { palliation: 2 } });
    const s = table(who, { [who + 'Battlefield']: [accord] });
    const once = activate(s, who, accord, shieldOf(accord)), twice = activate(once, who, accord, shieldOf(accord));
    expect([onField(twice, accord.instanceId).counters.palliation || 0, shields(twice)]).toEqual([0, [[who, 1], [who, 1]]]);
    expect(valid(twice, who, { type: 'ACTIVATE_ABILITY', cardId: accord.instanceId, abilityId: shieldOf(accord).id }).ok).toBe(false);
    const bolted = burn(twice, foe, 'Lightning Bolt', who);
    expect([bolted[who + 'Life'], shields(bolted)]).toEqual([39, []]);
    // An opponent's face is not shielded by it.
    expect(burn(twice, who, 'Shock', foe)[foe + 'Life']).toBe(38);
    expect(fallback(bolted)).toBe(false);
  });

  it.each(ENGINE)('%s: Ethereal Champion pays 1 life for a shield on itself, and Fylgja spends a healing counter for one on the creature it enchants', who => {
    const foe = foeOf(who), champion = card('Ethereal Champion', who), bears = card('Grizzly Bears', who), fylgja = card('Fylgja', who, { attachedTo: bears.instanceId, counters: { healing: 4 } });
    const s = table(who, { [who + 'Battlefield']: [champion, bears, fylgja] });
    const guarded = activate(s, who, champion, shieldOf(champion));
    expect([guarded[who + 'Life'], shields(guarded)]).toEqual([39, [[champion.instanceId, 1]]]);
    expect(marked(burn(guarded, foe, 'Lightning Bolt', champion), champion)).toBe(2);
    const healed = activate(s, who, fylgja, shieldOf(fylgja));
    expect([onField(healed, fylgja.instanceId).counters.healing, shields(healed)]).toEqual([3, [[bears.instanceId, 1]]]);
    expect([marked(burn(healed, foe, 'Shock', bears), bears), fallback(healed)]).toEqual([1, false]);
  });

  it("the human is offered every creature for Squee's Toy and no player; the target gone, nothing is shielded; the odd recipients stay unread", () => {
    const toy = card("Squee's Toy", 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'ai');
    const h = human(table('player', { playerBattlefield: [toy, bears], aiBattlefield: [wurm] }), 'player');
    expect(names(legalTargetsForSpec(h, triggerTargetSpec(shieldOf(toy), toy), toy, 'player')).sort()).toEqual(['Craw Wurm', 'Grizzly Bears']);
    expect(shields(drain(humanAbility(h, toy, shieldOf(toy), wurm)))).toEqual([[wurm.instanceId, 1]]);
    const gone = drain({ ...humanAbility(h, toy, shieldOf(toy), wurm), aiBattlefield: [] });
    expect([gone.stack.length, gone.combatPreventionEffects || [], fallback(gone)]).toEqual([0, [], false]);
    for (const text of ['Prevent the next 1 damage that would be dealt to target Cleric or Wizard creature this turn.', 'Prevent the next 1 damage that would be dealt to target player, planeswalker, or Sliver creature this turn.',
      'Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn.', 'Prevent the next 1 damage that would be dealt to this creature by Torrent of Lava this turn.'])
      expect([text, compileAbilities(sorcery(text))[0].confidence]).toEqual([text, 'unparsed']);
  });
});

describe('"The next N damage that would be dealt to X this turn is dealt to Y instead." (EDHREC cluster 536)', () => {
  const redirect = c => abilityOf(c, 'redirectShield');
  const shields = s => (s.combatPreventionEffects || []).map(e => [e.targetCardId, e.remaining, e.redirect.seat || e.redirect.cardId]);

  it('reads a redirection shield: from the source, an Aura\'s host or a target, to a target, its controller, the source or any target', () => {
    expect(compileAbilities(card('Nomads en-Kor', 'ai'))[0]).toMatchObject({ kind: 'activated', confidence: 'parsed', effects: [{ kind: 'redirectShield', next: 1, from: 'self', to: 'target', target: 'creature you control' }] });
    expect(compileAbilities(card('Zhalfirin Crusader', 'ai')).find(a => a.kind === 'activated').effects).toMatchObject([{ kind: 'redirectShield', from: 'self', to: 'any', anyTarget: true }]);
    expect(compileAbilities(card("Vassal's Duty", 'ai'))[0].effects).toMatchObject([{ kind: 'redirectShield', from: 'target', to: 'you', target: 'legendary creature you control' }]);
    // Shaman en-Kor: the en-Kor ability is read; "a source of your choice" is not.
    expect(compileAbilities(card('Shaman en-Kor', 'ai')).map(a => [a.confidence, a.effects.map(e => e.kind)])).toEqual([['parsed', ['redirectShield']], ['partial', ['unparsed']]]);
    expect(triggerTargetSpec(redirect(card('Zhalfirin Crusader', 'ai')))).toMatchObject({ zone: 'damageTargets', hint: 'any target' });
  });

  it.each(ENGINE)('%s: Nomads en-Kor — {0} twice, and a Shock at them is dealt to their Hill Giant; with the Giant gone the shield does nothing', who => {
    const foe = foeOf(who), nomads = card('Nomads en-Kor', who), giant = card('Hill Giant', who), theirs = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [nomads, giant], [foe + 'Battlefield']: [theirs] });
    const ability = redirect(nomads);
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: nomads.instanceId, abilityId: ability.id, targetCardId: theirs.instanceId }).ok).toBe(false);
    const once = activate(s, who, nomads, ability, giant), twice = activate(once, who, nomads, ability, giant);
    expect(shields(twice)).toEqual([[nomads.instanceId, 1, giant.instanceId], [nomads.instanceId, 1, giant.instanceId]]);
    expect(said(twice, /\[Redirection\] "Nomads en-Kor": the next 1 damage that would be dealt to "Nomads en-Kor" this turn is dealt to "Hill Giant" instead\./)).toBe(true);
    const shocked = burn(twice, foe, 'Shock', nomads);
    expect([marked(shocked, nomads), marked(shocked, giant), shields(shocked), said(shocked, /"Nomads en-Kor": 1 of 2 damage is dealt to "Hill Giant" instead\./)]).toEqual([0, 2, [], true]);
    // One shield: the second point of the Shock kills the 1/1.
    const half = burn(once, foe, 'Shock', nomads);
    expect([onField(half, nomads.instanceId), marked(half, giant)]).toEqual([undefined, 1]);
    // The Giant gone (CR 614.9): the damage is dealt to the Nomads.
    const alone = burn({ ...twice, [who + 'Battlefield']: [nomads] }, foe, 'Shock', nomads);
    expect(onField(alone, nomads.instanceId)).toBe(undefined);
    expect(fallback(shocked)).toBe(false);
  });

  it.each(ENGINE)("%s: the Nomads block a Craw Wurm — 1 of its 6 is dealt to the Giant in combat; a redirection is no prevention under Sunspine Lynx", who => {
    const foe = foeOf(who), nomads = card('Nomads en-Kor', who), giant = card('Hill Giant', who), wurm = card('Craw Wurm', foe);
    const s = table(foe, { [who + 'Battlefield']: [nomads, giant], [foe + 'Battlefield']: [wurm] });
    const fought = fight(activate(s, who, nomads, redirect(nomads), giant), foe, who, wurm, [nomads]);
    expect([onField(fought, nomads.instanceId), marked(fought, giant), marked(fought, wurm), fought.combatPreventionEffects || []]).toEqual([undefined, 1, 1, []]);
    const lynxed = activate({ ...s, [foe + 'Battlefield']: [wurm, card('Sunspine Lynx', foe)] }, who, nomads, redirect(nomads), giant);
    expect(marked(burn(lynxed, foe, 'Shock', nomads), giant)).toBe(1);
    expect(fallback(fought)).toBe(false);
  });

  it.each(ENGINE)("%s: Zhalfirin Crusader sends 1 of a Shock to an opponent's face, and Vassal's Duty takes 1 meant for its Isamaru on itself", who => {
    const foe = foeOf(who), crusader = card('Zhalfirin Crusader', who), duty = card("Vassal's Duty", who), isamaru = card('Isamaru, Hound of Konda', who);
    const s = table(who, { [who + 'Battlefield']: [crusader, duty, isamaru], [who + 'ManaPool']: pool({ W: 1, C: 2 }) });
    const view = viewFor(s, who);
    expect(aiSingleTargetFor(view, 'ai', redirect(crusader), view.aiBattlefield[0])?.targetCardId).toBe('player');
    const sent = activate(s, who, crusader, redirect(crusader), foe);
    expect(shields(sent)).toEqual([[crusader.instanceId, 1, foe]]);
    const shocked = burn(sent, foe, 'Shock', crusader);
    expect([marked(shocked, crusader), shocked[foe + 'Life'], shields(shocked)]).toEqual([1, 39, []]);
    const sworn = activate(s, who, duty, redirect(duty), isamaru);
    expect(shields(sworn)).toEqual([[isamaru.instanceId, 1, who]]);
    const struck = burn(sworn, foe, 'Shock', isamaru);
    expect([marked(struck, isamaru), struck[who + 'Life'], said(struck, /"Vassal's Duty": 1 of 2 damage is dealt to .+ instead\./)]).toEqual([1, 39, true]);
    expect(valid(s, who, { type: 'ACTIVATE_ABILITY', cardId: duty.instanceId, abilityId: redirect(duty).id, targetCardId: crusader.instanceId }).ok).toBe(false);
    expect(fallback(struck)).toBe(false);
  });

  it("the human is offered their own creatures for the en-Kor and the any-target picker for the Crusader; two-target and chosen-source lines stay unread", () => {
    const nomads = card('Nomads en-Kor', 'player'), giant = card('Hill Giant', 'player'), crusader = card('Zhalfirin Crusader', 'player'), wurm = card('Craw Wurm', 'ai');
    const h = human(table('player', { playerBattlefield: [nomads, giant, crusader], aiBattlefield: [wurm] }), 'player');
    expect(names(legalTargetsForSpec(h, triggerTargetSpec(redirect(nomads), nomads), nomads, 'player')).sort()).toEqual(['Hill Giant', 'Nomads en-Kor', 'Zhalfirin Crusader']);
    expect(names(zoneTargetCandidates(h, { ...triggerTargetSpec(redirect(crusader), crusader), sourceCard: crusader }, 'player')).sort())
      .toEqual(['AI', 'AI2', 'AI3', 'Craw Wurm', 'Hill Giant', 'Nomads en-Kor', 'PLAYER', 'Zhalfirin Crusader']);
    expect(shields(drain(humanAbility(h, nomads, redirect(nomads), giant)))).toEqual([[nomads.instanceId, 1, giant.instanceId]]);
    const aimed = humanAbility(h, crusader, redirect(crusader), wurm);
    expect(shields(drain({ ...aimed, stack: aimed.stack.map(i => ({ ...i, announcedDamageTarget: true })) }))).toEqual([[crusader.instanceId, 1, wurm.instanceId]]);
    expect(kinds('Carom')).toEqual([['spell', 'unparsed', ['unparsed']], ['spell', 'parsed', ['draw']]]);
    for (const text of ['The next 3 damage that would be dealt to target creature you control this turn is dealt to another target creature instead.',
      'The next time a source of your choice would deal damage to target creature this turn, that damage is dealt to this creature instead.',
      'The next 1 damage that would be dealt to this creature this turn is dealt to its owner instead.'])
      expect([text, compileAbilities(sorcery(text))[0].confidence]).toEqual([text, 'unparsed']);
  });
});
