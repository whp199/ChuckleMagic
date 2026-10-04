import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-digs-349.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { enterBattlefield } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics } from '../statics';
import { toxicTotal } from '../toxic';
import { hasKeywordWithStatics } from '../../services/rules';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const names = cards => cards.map(c => c.name).sort();
const lib = (who, ...cardNames) => [...cardNames.map(n => card(n, who)), ...Array.from({ length: 6 }, () => card('Island', who))];
const enter = (s, who, c) => drain(enterBattlefield(s, c, who, { forceStackTriggers: true }));
const triggered = c => compileAbilities(c).find(a => a.kind === 'triggered' && !/enters/i.test(a.trigger || '')) || compileAbilities(c).find(a => a.kind === 'triggered');

describe('the reads (EDHREC cluster 349)', () => {
  it('reads each dig', () => {
    const karu = compileAbilities(card('Karumonix, the Rat King', 'ai')).find(a => a.kind === 'triggered');
    expect(karu.effects).toMatchObject([{ kind: 'libraryDig', amount: 5, slots: [{ filter: { subtypes: ['rat'] }, max: 'any', to: 'hand' }], rest: { to: 'bottom', order: 'random' } }]);
    const village = compileAbilities(card('Lupinflower Village', 'ai')).find(a => a.kind === 'activated');
    expect(village.effects[0].slots[0].filter.subtypes).toEqual(['bat', 'bird', 'mouse', 'rabbit']);
    expect(compileAbilities(card('Trail of Crumbs', 'ai')).find(a => /sacrifice a Food/.test(a.trigger || '')).effects)
      .toMatchObject([{ kind: 'payGate' }, { kind: 'ifYouDo', then: [{ kind: 'libraryDig', amount: 2 }] }]);
    expect(triggered(card('Winota, Joiner of Forces', 'ai')).effects[0].slots[0]).toMatchObject({ attacking: true, tapped: true, grant: ['indestructible'] });
    expect(compiledSpellEffects(card('Genesis Ultimatum', 'ai'))[0].effects[0]).toMatchObject({ kind: 'libraryDig', rest: { to: 'hand' } });
    expect(compileAbilities(card('Famished Worldsire', 'ai')).find(a => a.kind === 'triggered').effects[0]).toMatchObject({ amount: 'X', xFrom: { kind: 'selfPower' }, rest: { to: 'shuffle' } });
  });
});

describe('digs (EDHREC cluster 349)', () => {
  it.each(ENGINE)("%s: Karumonix takes every Rat it sees, and gives the other Rats toxic", who => {
    const karu = card('Karumonix, the Rat King', who);
    const s = enter(board(who, { [who + 'Library']: lib(who, 'Rat Colony', 'Hill Giant', 'Rat Colony', 'Island', 'Grizzly Bears') }), who, karu);
    expect(names(s[who + 'Hand'])).toEqual(['Rat Colony', 'Rat Colony']);
    expect(s[who + 'Library'].slice(-3).map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant', 'Island']);
    const colony = card('Rat Colony', who);
    const t = { ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], colony] };
    expect(toxicTotal(colony, computeStatics(t))).toBe(1);
    expect(toxicTotal(on(t, who, karu), computeStatics(t))).toBe(1);
  });

  it.each(ENGINE)("%s: Lupinflower Village finds a Bat, Bird, Mouse or Rabbit", who => {
    const village = card('Lupinflower Village', who);
    const ability = compileAbilities(village).find(a => a.kind === 'activated' && /Look at the top six/.test(a.raw || ''));
    const s = drain(act(board(who, { [who + 'Battlefield']: [village, card('Plains', who), card('Plains', who)], [who + 'Library']: lib(who, 'Grizzly Bears', 'Mirkwood Bats', 'Hill Giant') }),
      who, { type: 'ACTIVATE_ABILITY', cardId: village.instanceId, abilityId: ability.id }));
    expect(names(s[who + 'Hand'])).toEqual(['Mirkwood Bats']);
    expect(s[who + 'Graveyard'].map(c => c.name)).toEqual(['Lupinflower Village']);
  });

  it.each(ENGINE)("%s: Horn of the Mark digs when two creatures attack one player, not one", who => {
    const horn = card('Horn of the Mark', who), foe = foeOf(who);
    const base = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [horn], [who + 'Library']: lib(who, 'Hill Giant', 'Island') });
    const one = drain(emitEvent(base, { type: 'playerAttack', controller: who, payload: { defender: foe, attackerCount: 1 } }, { forceStackTriggers: true }).state);
    expect(one[who + 'Hand']).toHaveLength(0);
    const two = drain(emitEvent(base, { type: 'playerAttack', controller: who, payload: { defender: foe, attackerCount: 2 } }, { forceStackTriggers: true }).state);
    expect(names(two[who + 'Hand'])).toEqual(['Hill Giant']);
  });

  it.each(ENGINE)("%s: Winota puts a Human onto the battlefield attacking, indestructible this turn", who => {
    const winota = card('Winota, Joiner of Forces', who), elves = card('Llanowar Elves', who, { attacking: true, tapped: true }), foe = foeOf(who);
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [winota, elves], [who + 'Library']: lib(who, 'Grizzly Bears', 'Elite Vanguard') }),
      { type: 'attack', controller: who, subject: elves, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const vanguard = s[who + 'Battlefield'].find(c => c.name === 'Elite Vanguard');
    expect(vanguard).toMatchObject({ tapped: true, attacking: true, attackingPlayer: foe });
    expect(hasKeywordWithStatics(vanguard, 'indestructible', computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: Genesis Ultimatum puts the permanents onto the battlefield and the rest into its caster's hand", who => {
    const s = drain(pushSpellToStack(board(who, { [who + 'Library']: lib(who, 'Grizzly Bears', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Lightning Bolt') }),
      spellItem(card('Genesis Ultimatum', who), who)).state);
    expect(names(s[who + 'Battlefield'])).toEqual(['Forest', 'Grizzly Bears', 'Sol Ring']);
    expect(names(s[who + 'Hand'])).toEqual(['Lightning Bolt', 'Lightning Bolt']);
    expect(s[who + 'Exile'].map(c => c.name)).toEqual(['Genesis Ultimatum']);
  });

  it.each(ENGINE)("%s: Famished Worldsire looks at as many cards as its power and puts the lands onto the battlefield tapped", who => {
    // It enters with three +1/+1 counters (devour's, as a sacrificed land would give).
    const worldsire = card('Famished Worldsire', who);
    const s = drain(enterBattlefield(board(who, { [who + 'Library']: [card('Forest', who), card('Hill Giant', who), card('Swamp', who), card('Forest', who), ...lib(who)] }),
      worldsire, who, { forceStackTriggers: true }, { entryCounters: { '+1/+1': 3 } }));
    const lands = s[who + 'Battlefield'].filter(c => /Land/.test(c.typeLine));
    expect(names(lands)).toEqual(['Forest', 'Swamp']);
    expect(lands.every(c => c.tapped)).toBe(true);
    expect(s[who + 'Library'].some(c => c.name === 'Hill Giant')).toBe(true);
  });

  it.each(ENGINE)("%s: Trail of Crumbs pays {1} as a Food is sacrificed and finds a permanent card", who => {
    const trail = card('Trail of Crumbs', who);
    let s = enter(board(who, { [who + 'Battlefield']: [card('Forest', who), card('Forest', who), card('Forest', who)], [who + 'Library']: lib(who, 'Lightning Bolt', 'Hill Giant') }), who, trail);
    const food = s[who + 'Battlefield'].find(c => /Food/.test(c.name));
    expect(food).toBeTruthy();
    s = drain(emitEvent({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].filter(c => c.instanceId !== food.instanceId) },
      { type: 'sacrificed', controller: who, subject: food }, { forceStackTriggers: true }).state);
    expect(names(s[who + 'Hand'])).toEqual(['Hill Giant']);
  });
});

describe('the human decides (EDHREC cluster 349)', () => {
  it("chooses Karumonix's Rats, any number of them", () => {
    const s = human(board('player', { playerLibrary: lib('player', 'Rat Colony', 'Hill Giant', 'Rat Colony') }), 'player');
    const asked = enter(s, 'player', card('Karumonix, the Rat King', 'player'));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'libraryDig', min: 0 });
    const rats = asked.pendingResolutionChoice.selectableIds;
    expect(rats).toHaveLength(2);
    const done = answerResolutionChoice(asked, [rats[0]]);
    expect(names(done.playerHand)).toEqual(['Rat Colony']);
  });
});
