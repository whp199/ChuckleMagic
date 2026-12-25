// EDHREC cluster 555 — the dungeons (CR 309): venture into the dungeon (CR
// 701.49) and the lines that read a completed dungeon, and the initiative
// (CR 725) and the lines that read who has it. The four dungeons are data
// (engine/dungeons.js), each room's ability read by the compiler; a seat's
// dungeon, room and completed dungeons ride `state.dungeons`, the initiative
// `state.initiative`. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-dungeons-555.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, dungeonReads, dungeonRoomAbility } from '../abilities';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { emitEvent } from '../events';
import { matchEffect } from '../effects';
import { eliminateSeat } from '../elimination';
import { resolveCombatDamageStep } from '../combatDamage';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics, getManaProduction } from '../../services/rules';
import { runStateBasedActions } from '../sba';
import { toScenario, loadScenario } from '../../services/scenario';
import { DUNGEONS, VENTURE_DUNGEONS, UNDERCITY, dungeonMapText } from '../dungeons';
import { roomTriggerItem, engineDungeonPick } from '../venture';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_dg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const library = who => [card('Forest', who), card('Lightning Bolt', who), card('Divination', who), ...Array.from({ length: 10 }, () => card('Craw Wurm', who))];
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', library(s)])), ...over });
const foeOf = who => SEATS[(SEATS.indexOf(who) + 1) % 4];
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const enter = (s, who, c) => drain(applyMutations({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }], who, ctx));
const record = (s, who) => s.dungeons?.[who] || null;
const at = (s, who) => record(s, who) ? [record(s, who).dungeon, record(s, who).room, record(s, who).completed] : null;
const upkeep = (s, who) => drain(beginPhaseTriggers({ ...s, turnNumber: (s.turnNumber || 1) + 4, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep', phaseTriggersFiredFor: null }, ctx));
const venture = (s, who) => drain(applyMutations(s, [{ type: 'VENTURE', controller: who, into: 'dungeon', sourceName: 'Test' }], who, ctx));

describe('Venture into the dungeon, and the lines that read a completed dungeon (EDHREC cluster 555)', () => {
  it('reads every room of the four dungeons with the existing readers; venture and the conditions compile on the cards that print them', () => {
    expect(Object.keys(DUNGEONS).map(d => [d, dungeonReads(d)])).toEqual([...VENTURE_DUNGEONS, UNDERCITY].map(d => [d, true]));
    expect(dungeonRoomAbility('Lost Mine of Phandelver', 'Fungi Cavern').effects).toEqual([expect.objectContaining({ kind: 'targetPumpUntilNextTurn', power: -4, toughness: 0 })]);
    expect(dungeonRoomAbility('Tomb of Annihilation', 'Sandfall Cell').effects).toEqual([expect.objectContaining({ kind: 'punisher', who: 'eachPlayer', options: [{ sacrifice: 'creature, artifact, or land' }] })]);
    expect(dungeonRoomAbility('Tomb of Annihilation', 'Oubliette').effects).toEqual([expect.objectContaining({ kind: 'discardSacrificeEach', types: ['creature', 'artifact', 'land'] })]);
    expect(dungeonRoomAbility('Dungeon of the Mad Mage', "Mad Wizard's Lair").effects).toEqual([expect.objectContaining({ kind: 'drawRevealCastFree', amount: 3 })]);
    expect(dungeonMapText('Lost Mine of Phandelver').split('\n')[0]).toBe('Cave Entrance — Scry 1. (→ Goblin Lair or Mine Tunnels)');
    const [, nadaar, anthem] = compileAbilities(card('Nadaar, Selfless Paladin', 'ai'));
    expect([nadaar.kind, nadaar.effects]).toEqual(['triggered', [expect.objectContaining({ kind: 'venture' })]]);
    expect(anthem).toMatchObject({ kind: 'static' });
    expect(compileAbilities(card('Dungeon Map', 'ai'))[1]).toMatchObject({ kind: 'activated', timing: 'sorcery', effects: [{ kind: 'venture' }] });
    expect(compileAbilities(card('Acererak the Archlich', 'ai'))[0]).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'notCompletedDungeon', params: { name: 'Tomb of Annihilation' } },
      effects: [{ kind: 'returnNamedSelf' }, { kind: 'venture' }] });
    expect(compileAbilities(card('Varis, Silverymoon Ranger', 'ai'))[2]).toMatchObject({ trigger: 'Whenever you complete a dungeon', effects: [{ kind: 'token', subtype: 'Wolf' }] });
    expect(engineDungeonPick(VENTURE_DUNGEONS)).toBe('Lost Mine of Phandelver');
  });

  it.each(ENGINE)('%s: Nadaar enters and ventures — Lost Mine of Phandelver, Cave Entrance’s scry on the stack; Dungeon Map ventures on to the room worth more', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Dungeon Map', who), card('Island', who), card('Island', who), card('Island', who)] });
    const nadaar = card('Nadaar, Selfless Paladin', who);
    const entered = applyMutations({ ...s, [who + 'Hand']: [nadaar] }, [{ type: 'MOVE_CARD', cardId: nadaar.instanceId, to: 'battlefield' }], who, ctx);
    const ventured = resolveScriptedItem(entered, entered.stack.at(-1), ctx).state;
    expect([at(ventured, who), ventured.stack.map(i => i.card.name)]).toEqual([['Lost Mine of Phandelver', 'Cave Entrance', []], ['Lost Mine of Phandelver — Cave Entrance']]);
    const scried = drain(ventured);
    expect([scried.stack, lines(scried)]).toEqual([[], expect.stringMatching(/\[Dungeon\] \w+ ventures into Lost Mine of Phandelver: Cave Entrance\.[\s\S]*\[Scry\]/)]);
    const map = scried[who + 'Battlefield'].find(c => c.name === 'Dungeon Map');
    const second = drain(act(scried, who, { type: 'ACTIVATE_ABILITY', cardId: map.instanceId, abilityId: compileAbilities(map)[1].id }));
    expect(lines(second)).toMatch(/Dungeon Map[\s\S]*\[Dungeon\] \w+ ventures into Lost Mine of Phandelver: Cave Entrance → Goblin Lair\./);
    // Goblin Lair's 1/1 Goblin (worth 3) over Mine Tunnels' Treasure (2).
    expect([at(second, who)[1], names(second[who + 'Battlefield'].filter(c => c.isToken)), fallback(second)]).toEqual(['Goblin Lair', ['Goblin Token'], false]);
  });

  it('the human chooses the dungeon, then each fork; Undercity is never offered by "venture into the dungeon"', () => {
    const s = board('player', { seats: humanSeats });
    const asked = venture(s, 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', kind: 'options', resumeKey: 'venture', choiceLabel: 'Choose a dungeon' });
    expect(asked.pendingResolutionChoice.labels.map(l => l.split(' — ')[0])).toEqual(VENTURE_DUNGEONS);
    const tomb = drain(answerResolutionChoice(asked, 2, ctx));
    expect([at(tomb, 'player'), SEATS.map(seat => tomb[seat + 'Life'])]).toEqual([['Tomb of Annihilation', 'Trapped Entry', []], [39, 39, 39, 39]]);
    const fork = venture(tomb, 'player');
    expect(fork.pendingResolutionChoice).toMatchObject({ choiceLabel: 'Choose a room', labels: ['Veils of Fear — Each player loses 2 life unless they discard a card.', 'Oubliette — Discard a card and sacrifice a creature, an artifact, and a land.'] });
    const veils = answerResolutionChoice(fork, 0, ctx);
    expect([at(veils, 'player')[1], veils.stack.map(i => i.card.name)]).toEqual(['Veils of Fear', ['Tomb of Annihilation — Veils of Fear']]);
    expect(answerResolutionChoice(fork, 7, ctx)).toBe(fork);
  });

  it.each(ENGINE)('%s: the last room’s ability resolves and the dungeon is completed (CR 309.7); venturing while it waits completes it and starts a new one (CR 701.49c)', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Varis, Silverymoon Ranger', who)], [who + 'Graveyard']: [card('Dungeon Crawler', who)],
      dungeons: { [who]: { dungeon: 'Lost Mine of Phandelver', room: 'Dark Pool', entry: 1, completed: [] } } });
    const last = venture(s, who);
    expect([at(last, who), names(last[who + 'Hand']).length, names(last[who + 'Battlefield'].filter(c => c.isToken)), names(last[who + 'Hand'])])
      .toEqual([[null, null, ['Lost Mine of Phandelver']], 2, ['Wolf Token'], ['Forest', 'Dungeon Crawler']]);
    expect(lines(last)).toMatch(/Temple of Dumathoin[\s\S]*\[Dungeon\] \w+ completes Lost Mine of Phandelver\./);
    // The last room's ability still on the stack: the venture completes it and enters a new one.
    const waiting = applyMutations(s, [{ type: 'VENTURE', controller: who, into: 'dungeon' }], who, ctx);
    expect(at(waiting, who)).toEqual(['Lost Mine of Phandelver', 'Temple of Dumathoin', []]);
    const again = applyMutations(waiting, [{ type: 'VENTURE', controller: who, into: 'dungeon' }], who, ctx);
    expect([at(again, who), again.stack.map(i => i.card.name)]).toEqual([['Lost Mine of Phandelver', 'Cave Entrance', ['Lost Mine of Phandelver']],
      ['Lost Mine of Phandelver — Temple of Dumathoin', 'Lost Mine of Phandelver — Cave Entrance', 'Varis, Silverymoon Ranger Dungeon Trigger', 'Dungeon Crawler Dungeon Trigger']]);
    expect(at(drain(again), who)[2]).toEqual(['Lost Mine of Phandelver']);
  });

  it.each(ENGINE)('%s: a completed dungeon: Nadaar’s anthem, Cloister Gargoyle’s +3/+0 and flying; Acererak returns and ventures until Tomb of Annihilation is completed', who => {
    const bears = card('Grizzly Bears', who), gargoyle = card('Cloister Gargoyle', who), nadaar = card('Nadaar, Selfless Paladin', who);
    const s = board(who, { [who + 'Battlefield']: [nadaar, bears, gargoyle] });
    const stats = st => [effectiveStats(st, bears), effectiveStats(st, gargoyle), hasKeywordWithStatics(st[who + 'Battlefield'].find(c => c.name === 'Cloister Gargoyle'), 'flying', computeStatics(st))];
    expect(stats(s)).toEqual([{ power: 2, toughness: 2 }, { power: 0, toughness: 4 }, false]);
    const done = { ...s, dungeons: { [who]: { dungeon: null, room: null, entry: 1, completed: ['Lost Mine of Phandelver'] } } };
    expect(stats(done)).toEqual([{ power: 3, toughness: 3 }, { power: 4, toughness: 5 }, true]);
    expect(effectiveStats(done, nadaar)).toEqual({ power: 3, toughness: 3 });
    const acererak = card('Acererak the Archlich', who);
    const bounced = enter(s, who, acererak);
    expect([names(bounced[who + 'Hand']), at(bounced, who)]).toEqual([['Acererak the Archlich'], ['Lost Mine of Phandelver', 'Cave Entrance', []]]);
    const tombDone = { ...s, dungeons: { [who]: { dungeon: null, room: null, entry: 1, completed: ['Tomb of Annihilation'] } } };
    const stays = enter(tombDone, who, card('Acererak the Archlich', who));
    expect([names(stays[who + 'Battlefield']).includes('Acererak the Archlich'), at(stays, who)[0], stays.stack]).toEqual([true, null, []]);
  });

  it.each(ENGINE)('%s: every room of the three dungeons resolves for an engine seat, from the stack, with no fallback', who => {
    for (const dungeon of VENTURE_DUNGEONS) for (const { name } of DUNGEONS[dungeon]) {
      const s = board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who), card('Sol Ring', who), card('Forest', who)], [who + 'Hand']: [card('Island', who), card('Divination', who)],
        [foeOf(who) + 'Battlefield']: [card('Hill Giant', foeOf(who))] });
      const done = drain({ ...s, stack: [roomTriggerItem(who, dungeon, name)] });
      expect([dungeon, name, done.stack.length, !!done.pendingResolutionChoice, fallback(done)]).toEqual([dungeon, name, 0, false, false]);
    }
  });

  it.each(ENGINE)('%s: Precipitous Drop gives -2/-2, and -5/-5 instead once its controller has completed a dungeon', who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Precipitous Drop', who, { attachedTo: giant.instanceId })], [foe + 'Battlefield']: [giant] });
    const completed = seat => ({ ...s, dungeons: { [seat]: { dungeon: null, room: null, entry: 1, completed: ['Undercity'] } } });
    expect([effectiveStats(s, giant), effectiveStats(completed(foe), giant)]).toEqual([{ power: 1, toughness: 1 }, { power: 1, toughness: 1 }]);
    expect(effectiveStats(completed(who), giant)).toEqual({ power: -2, toughness: -2 });
    const swept = runStateBasedActions(completed(who));
    expect([names(swept[foe + 'Battlefield']), names(swept[foe + 'Graveyard'])]).toEqual([[], ['Hill Giant']]);
  });

  it.each(ENGINE)('%s: under an opponent’s Keen-Eared Sentry a player ventures into the dungeon once each turn; the Sentry’s controller and the initiative’s venture into Undercity are not limited', who => {
    const foe = foeOf(who);
    const s = board(who, { [foe + 'Battlefield']: [card('Keen-Eared Sentry', foe)] });
    const one = venture(s, who);
    const two = venture(one, who);
    expect([at(one, who)[1], at(two, who)[1], two.venturesThisTurn[who], lines(two)]).toEqual(['Cave Entrance', 'Cave Entrance', 1,
      expect.stringMatching(new RegExp(`"Test": ${who.toUpperCase()} can't venture into the dungeon more than once each turn \\("Keen-Eared Sentry"\\)\\.`))]);
    const undercity = drain(applyMutations(two, [{ type: 'VENTURE', controller: who, into: 'undercity' }], who, ctx));
    expect(at(undercity, who)[1]).toBe('Goblin Lair');
    expect(at(venture(venture(s, foe), foe), foe)[1]).toBe('Goblin Lair');
    expect(at(venture({ ...two, venturesThisTurn: undefined }, who), who)[1]).toBe('Goblin Lair');
  });

  it('the rooms that last: Fungi Cavern’s -4/-0 and Twisted Caverns’ attack ban hold until the venturer’s next turn; Runestone Caverns’ cards stay playable', () => {
    const giant = card('Hill Giant', 'ai3');
    const s = board('ai2', { ai3Battlefield: [giant] });
    const weak = drain({ ...s, stack: [roomTriggerItem('ai2', 'Lost Mine of Phandelver', 'Fungi Cavern')] });
    expect(effectiveStats(weak, giant)).toEqual({ power: -1, toughness: 3 });
    const banned = drain({ ...weak, stack: [roomTriggerItem('ai2', 'Dungeon of the Mad Mage', 'Twisted Caverns')] });
    expect(lines(banned)).toMatch(/"Hill Giant" can't attack until AI2's next turn/);
    const exiled = drain({ ...s, stack: [roomTriggerItem('ai2', 'Dungeon of the Mad Mage', 'Runestone Caverns')] });
    expect(exiled.ai2Exile.map(c => [c.name, c.castPermission?.expiresAfterTurn ?? null])).toEqual([['Forest', null], ['Lightning Bolt', null]]);
  });

  it('the human’s Oubliette: a creature of two asked, the lone artifact and land taken, then the discard; Mad Wizard’s Lair offers the cards drawn', () => {
    const bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player'), ring = card('Sol Ring', 'player'), forest = card('Forest', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: [bears, wurm, ring, forest], playerHand: [card('Island', 'player'), card('Divination', 'player')] });
    const asked = drain({ ...s, stack: [roomTriggerItem('player', 'Tomb of Annihilation', 'Oubliette')] });
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', kind: 'cards', resumeKey: 'sacrificeEach', prompt: 'Choose a creature to sacrifice.' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Grizzly Bears', 'Craw Wurm']);
    const done = answerResolutionChoice(asked, [bears.instanceId], ctx);
    expect([names(done.playerBattlefield), names(done.playerGraveyard), done.stack]).toEqual([['Craw Wurm'], ['Grizzly Bears', 'Sol Ring', 'Forest'], []]);
    expect(done.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
    const lair = drain({ ...s, stack: [roomTriggerItem('player', 'Dungeon of the Mad Mage', "Mad Wizard's Lair")] });
    expect([names(lair.playerHand).slice(-3), lair.pendingResolutionCast?.sourceZone, lair.pendingResolutionCast?.cardIds.length]).toEqual([['Forest', 'Lightning Bolt', 'Divination'], 'Hand', 2]);
    expect(lines(lair)).toMatch(/\[Reveal\] PLAYER reveals "Forest", "Lightning Bolt", "Divination" \("Dungeon of the Mad Mage"\)\./);
  });

  it('saves, captures and mirrors a seat’s dungeon and its completed dungeons', async () => {
    const s = board('ai2', { dungeons: { ai2: { dungeon: 'Undercity', room: 'Forge', entry: 2, completed: ['Tomb of Annihilation'] } }, initiative: 'ai2' });
    const view = viewFor(s, 'ai2');
    expect([view.dungeons.ai, view.initiative]).toEqual([s.dungeons.ai2, 'ai']);
    expect(fromView(view, 'ai2').dungeons).toEqual(s.dungeons);
    const spec = toScenario(s);
    expect([spec.dungeons, spec.initiative]).toEqual([s.dungeons, 'ai2']);
    const loaded = (await loadScenario(spec)).state;
    expect([loaded.dungeons, loaded.initiative]).toEqual([s.dungeons, 'ai2']);
  });
});

describe('You take the initiative, and the lines that read who has it (EDHREC cluster 555)', () => {
  it('compiles "you take the initiative" on the cards that print it, and "if you have the initiative"', () => {
    for (const name of ['White Plume Adventurer', 'Seasoned Dungeoneer', 'Feywild Caretaker'])
      expect(compileAbilities(card(name, 'ai')).find(a => a.trigger === 'When this creature enters').effects).toEqual([expect.objectContaining({ kind: 'takeInitiative' })]);
    expect(compileAbilities(card('Feywild Caretaker', 'ai'))[1]).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'hasInitiative' }, effects: [{ kind: 'token' }] });
  });

  it.each(ENGINE)('%s: White Plume Adventurer takes the initiative — Undercity’s Secret Entrance from the stack; at its upkeep the venture into the next room', who => {
    const s = board(who);
    const plume = card('White Plume Adventurer', who);
    const entered = applyMutations({ ...s, [who + 'Hand']: [plume] }, [{ type: 'MOVE_CARD', cardId: plume.instanceId, to: 'battlefield' }], who, ctx);
    const taken = resolveScriptedItem(entered, entered.stack.at(-1), ctx).state;
    expect([taken.initiative, taken.stack.map(i => [i.controller, i.card.name])]).toEqual([who, [[who, 'The Initiative — taken']]]);
    const entrance = drain(taken);
    expect([at(entrance, who), names(entrance[who + 'Hand']), fallback(entrance)]).toEqual([['Undercity', 'Secret Entrance', []], ['Forest'], false]);
    const next = upkeep(entrance, who);
    // Forge's two +1/+1 counters (its own creature) over Lost Well's scry.
    expect([at(next, who)[1], next[who + 'Battlefield'].find(c => c.name === 'White Plume Adventurer').counters['+1/+1']]).toEqual(['Forge', 2]);
    expect(upkeep(entrance, foeOf(who)).dungeons[who].room).toBe('Secret Entrance');
  });

  it.each(ENGINE)('%s: combat damage to the holder hands the initiative to the attacker, who ventures; one steal per damage step', who => {
    const foe = foeOf(who);
    const s = board(who, { initiative: foe, dungeons: { [foe]: { dungeon: 'Undercity', room: 'Secret Entrance', entry: 1, completed: [] } } });
    const bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const hit = c => ({ type: 'combatDamageToPlayer', controller: who, subject: c, payload: { defender: foe, damage: 2 } });
    const one = emitEvent(s, hit(bears)).state, two = emitEvent(one, hit(wurm)).state;
    expect(two.stack.map(i => [i.controller, i.card.name, i.card.rulesText])).toEqual([[foe, 'The Initiative — combat damage', `${who.toUpperCase()} takes the initiative.`]]);
    const stolen = drain(two);
    expect([stolen.initiative, at(stolen, who), at(stolen, foe)]).toEqual([who, ['Undercity', 'Secret Entrance', []], ['Undercity', 'Secret Entrance', []]]);
    expect(emitEvent(stolen, hit(bears)).state.stack).toEqual([]);
    // The combat damage step itself: two attackers connect, one steal.
    const attacking = { attacking: true, attackingPlayer: foe };
    const combat = { ...s, currentPhase: 'declareBlockers', [who + 'Battlefield']: [card('Grizzly Bears', who, attacking), card('Hill Giant', who, attacking)] };
    const damaged = resolveCombatDamageStep(combat);
    expect([damaged[foe + 'Life'], damaged.stack.map(i => [i.controller, i.card.initiativeAction])]).toEqual([35, [[foe, { kind: 'take', targetSeat: who }]]]);
    expect(drain(damaged).initiative).toBe(who);
  });

  it('a holder leaving the game hands the initiative to the active player (CR 725.4), who ventures; the human picks the fork', () => {
    const s = board('player', { seats: humanSeats, initiative: 'ai3', dungeons: { player: { dungeon: 'Undercity', room: 'Secret Entrance', entry: 1, completed: [] } } });
    const gone = eliminateSeat(s, 'ai3', 'concede');
    expect([gone.initiative, gone.stack.map(i => i.card.name)]).toEqual(['player', ['The Initiative — taken']]);
    const asked = drain(gone);
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', choiceLabel: 'Choose a room', labels: ['Forge — Put two +1/+1 counters on target creature.', 'Lost Well — Scry 2.'] });
    const well = drain(answerResolutionChoice(asked, 1, ctx));
    expect(at(well, 'player')[1]).toBe('Lost Well');
    const activeGone = eliminateSeat({ ...s, initiative: 'player', activePlayer: 'player' }, 'player', 'concede');
    expect(activeGone.initiative).toBe('ai');
  });

  it.each(ENGINE)('%s: White Plume Adventurer at each opponent’s upkeep untaps one of its creatures — every one once its controller has completed a dungeon', who => {
    const plume = card('White Plume Adventurer', who), wurm = card('Craw Wurm', who, { tapped: true }), bears = card('Grizzly Bears', who, { tapped: true });
    const s = board(who, { [who + 'Battlefield']: [plume, wurm, bears] });
    expect(compileAbilities(plume)[1]).toMatchObject({ effects: [{ kind: 'untapOwnCreature' }], conditionBranches: [{ condition: 'completedDungeon', instead: true, effects: [{ kind: 'untapAll' }] }] });
    const tapped = st => st[who + 'Battlefield'].filter(c => c.tapped).map(c => c.name);
    const one = upkeep(s, foeOf(who));
    expect([tapped(one), fallback(one)]).toEqual([['Grizzly Bears'], false]);
    expect(tapped(upkeep({ ...s, dungeons: { [who]: { dungeon: null, room: null, entry: 1, completed: ['Undercity'] } } }, foeOf(who)))).toEqual([]);
    expect(tapped(upkeep(s, who))).toEqual(['Craw Wurm', 'Grizzly Bears']);
  });

  it('the human chooses which of their tapped creatures White Plume Adventurer untaps', () => {
    const wurm = card('Craw Wurm', 'player', { tapped: true }), bears = card('Grizzly Bears', 'player', { tapped: true });
    const s = board('player', { seats: humanSeats, playerBattlefield: [card('White Plume Adventurer', 'player'), wurm, bears] });
    const asked = upkeep(s, 'ai');
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', kind: 'cards', resumeKey: 'untapChosen', prompt: '"White Plume Adventurer": choose a creature you control to untap.' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Craw Wurm', 'Grizzly Bears']);
    const done = drain(answerResolutionChoice(asked, [bears.instanceId], ctx));
    expect([done.playerBattlefield.filter(c => c.tapped).map(c => c.name), done.stack, done.pendingResolutionChoice]).toEqual([['Craw Wurm'], [], null]);
  });

  it.each(ENGINE)('%s: Sarevok’s Tome adds {C}{C} while its controller has the initiative; Undermountain Adventurer adds six {G} once a dungeon is completed, and pays for a Craw Wurm', who => {
    const tome = card("Sarevok's Tome", who), under = card('Undermountain Adventurer', who);
    const s = board(who, { [who + 'Battlefield']: [tome, under] });
    const made = st => [tome, under].map(c => getManaProduction(c, { battlefield: st[who + 'Battlefield'], staticsMap: computeStatics(st) }).options
      .map(o => Object.fromEntries(Object.entries(o.bundle).filter(([, n]) => n > 0))));
    const completed = { dungeons: { [who]: { dungeon: null, room: null, entry: 1, completed: ['Undercity'] } } };
    expect(made(s)).toEqual([[{ C: 1 }], [{ G: 2 }]]);
    expect(made({ ...s, initiative: who })).toEqual([[{ C: 2 }], [{ G: 2 }]]);
    expect(made({ ...s, initiative: foeOf(who), dungeons: { [foeOf(who)]: completed.dungeons[who] } })).toEqual([[{ C: 1 }], [{ G: 2 }]]);
    expect(made({ ...s, ...completed })).toEqual([[{ C: 1 }], [{ G: 6 }]]);
    const wurm = card('Craw Wurm', who);
    const cast = st => drain(act({ ...st, [who + 'Battlefield']: [under], [who + 'Hand']: [wurm] }, who, { type: 'CAST_SPELL', cardId: wurm.instanceId }));
    expect(names(cast({ ...s, ...completed })[who + 'Battlefield'])).toEqual(['Undermountain Adventurer', 'Craw Wurm']);
    expect(names(cast(s)[who + 'Battlefield'])).toEqual(['Undermountain Adventurer']);
  });

  it.each(ENGINE)('%s: From the Catacombs puts an opponent’s creature card onto the battlefield under its caster’s control with a corpse counter, then takes the initiative; the creature is exiled if it would leave', who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', foe), spell = card('From the Catacombs', who);
    const s = board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: Array.from({ length: 5 }, () => card('Swamp', who)), [foe + 'Graveyard']: [wurm] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: wurm.instanceId }));
    const back = done[who + 'Battlefield'].find(c => c.instanceId === wurm.instanceId);
    expect([back?.counters, back?.leavesToExile, done.initiative, at(done, who), names(done[who + 'Graveyard']), fallback(done)])
      .toEqual([{ corpse: 1 }, { sourceName: 'From the Catacombs' }, who, ['Undercity', 'Secret Entrance', []], ['From the Catacombs'], false]);
    const died = applyMutations(done, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }], who, ctx);
    expect([names(died[foe + 'Graveyard']), names(died[foe + 'Exile'])]).toEqual([[], ['Craw Wurm']]);
    const bounced = applyMutations(done, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'hand' }], who, ctx);
    expect([names(bounced[foe + 'Hand']), names(bounced[foe + 'Exile'])]).toEqual([[], ['Craw Wurm']]);
  });

  it('the human’s From the Catacombs offers the creature cards of every graveyard, the counter, the exile and the initiative riding the pick', () => {
    const wurm = card('Craw Wurm', 'ai'), spell = card('From the Catacombs', 'player');
    const s = board('player', { seats: humanSeats, aiGraveyard: [wurm] });
    const entry = matchEffect(spell);
    const out = entry.resolve({ state: s, item: { instanceId: 'x', controller: 'player', card: spell }, controller: 'player' });
    expect(out.requests[0]).toMatchObject({ type: 'graveyardPick', destination: 'battlefield', entryCounter: 'corpse', takesInitiative: true, leavesToExile: true,
      candidates: [expect.objectContaining({ instanceId: wurm.instanceId })] });
  });

  it.each(ENGINE)('%s: Explore the Underdark puts two basic lands onto the battlefield tapped, then takes the initiative; the human’s search carries it as an after-search effect', who => {
    const spell = card('Explore the Underdark', who);
    const s = board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: Array.from({ length: 5 }, () => card('Forest', who)) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId }));
    expect([done[who + 'Battlefield'].filter(c => c.tapped && /Basic Land/.test(c.typeLine)).length >= 2, done.initiative, at(done, who)[1], fallback(done)])
      .toEqual([true, who, 'Secret Entrance', false]);
    const item = { instanceId: 'x', controller: 'player', card: spell };
    const out = resolveScriptedItem({ ...board('player', { seats: humanSeats }), stack: [item] }, item);
    expect(out.requests[0]).toMatchObject({ type: 'search', afterSearchEffects: [{ kind: 'takeInitiative' }] });
  });

  it.each(ENGINE)('%s: Feywild Caretaker’s end step: a Faerie Dragon only while its controller has the initiative', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Feywild Caretaker', who)] });
    const end = st => drain(beginPhaseTriggers({ ...st, currentPhase: 'end', phaseTriggersFiredFor: null }, ctx));
    expect(names(end({ ...s, initiative: who })[who + 'Battlefield'].filter(c => c.isToken))).toEqual(['Faerie Dragon Token']);
    expect(names(end({ ...s, initiative: foeOf(who) })[who + 'Battlefield'].filter(c => c.isToken))).toEqual([]);
  });
});

