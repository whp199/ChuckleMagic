import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hideaway-239.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, castableFromExile, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { publicExileCard } from '../concealedCard';
import { hiddenCardsOf } from '../hideaway';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_hd_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const board = (who, cards, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: cards, ...over });
const library = (who, names) => names.map(n => card(n, who));
const live = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
const lines = s => (s.logHistory || []).join('\n');
// The hideaway entry, resolved: play the land (or put the permanent) and drain its trigger.
const hideWith = (s, who, permanent) => {
  const entered = applyMutations({ ...s, [who + 'Hand']: [permanent] }, [{ type: 'MOVE_CARD', cardId: permanent.instanceId, to: 'battlefield' }], who, { forceStackTriggers: true });
  return drain(entered);
};
const activate = (s, who, source, index = -1) => {
  const ability = compileAbilities(source).filter(a => a.kind === 'activated').at(index);
  return drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id }));
};

describe('hideaway (EDHREC cluster 239)', () => {
  it('compiles every printed payoff', () => {
    const payoff = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'activated').at(-1).effects[0];
    expect(payoff('Windbrisk Heights')).toMatchObject({ kind: 'playHideaway', condition: { kind: 'attackedWithAtLeast', min: 3 } });
    expect(payoff('Shelldock Isle')).toMatchObject({ kind: 'playHideaway', condition: { kind: 'anyLibraryAtMost', max: 20 } });
    expect(payoff('Howltooth Hollow')).toMatchObject({ kind: 'playHideaway', condition: { kind: 'allHandsEmpty' } });
    expect(payoff("Clive's Hideaway")).toMatchObject({ kind: 'playHideaway', condition: { kind: 'legendaryCreaturesAtLeast', min: 4 } });
    const ursine = compileAbilities(card('Evercoat Ursine', 'ai'));
    expect(ursine.filter(a => a.keyword === 'hideaway').map(a => a.effects[0].amount)).toEqual([3, 3]);
    expect(ursine.find(a => a.interveningIf?.kind === 'hiddenCardsExist').effects).toEqual([expect.objectContaining({ kind: 'playHideaway', oneOf: true })]);
    expect(compileAbilities(card('Watcher for Tomorrow', 'ai')).find(a => a.kind === 'triggered' && !a.keyword).effects).toEqual([expect.objectContaining({ kind: 'hideawayToHand' })]);
    expect(compileAbilities(card("Smuggler's Buggy", 'ai')).find(a => a.kind === 'triggered' && !a.keyword).effects).toEqual([expect.objectContaining({ kind: 'castHidden', returnSource: true })]);
    expect(compileAbilities(card("Collector's Cage", 'ai')).find(a => a.kind === 'activated').effects[1].condition).toEqual({ kind: 'differentPowersAtLeast', min: 3 });
    expect(compileAbilities(card('Wiretapping', 'ai')).find(a => a.kind === 'triggered' && !a.keyword).effects[1].condition).toEqual({ kind: 'handAtLeast', min: 9 });
    for (const name of fixture.cards.filter(c => /^Hideaway/m.test(c.rulesText || '')).map(c => c.name))
      expect(compileAbilities(card(name, 'ai')).every(a => !(a.effects || []).some(e => e.kind === 'unparsed' && /hideaway|exiled/i.test(e.raw || ''))), name).toBe(true);
  });

  it.each(SEATS)('%s: the card is hidden face down, named to nobody but its hider', who => {
    const heights = card('Windbrisk Heights', who);
    const s = board(who, [], { [who + 'Library']: library(who, ['Grizzly Bears', 'Wrath of God', 'Forest', 'Divination', 'Island']) });
    const done = hideWith(s, who, heights);
    const hidden = hiddenCardsOf(done, heights.instanceId);
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toMatchObject({ faceDown: true, hiddenBy: who, hideawayOf: heights.instanceId });
    expect(done[who + 'Library']).toHaveLength(4);
    expect(lines(done)).not.toContain(hidden[0].name);
    expect(lines(done)).toMatch(/hides a card away face down/);
    expect(publicExileCard(hidden[0], other(who))).toMatchObject({ name: 'Face-down card', rulesText: '' });
    expect(publicExileCard(hidden[0], who)).toMatchObject({ name: hidden[0].name, hideawayPeek: true });
    expect(castableFromExile(hidden[0], done, who)).toBe(false);
  });

  it('Windbrisk Heights plays its card only after three attackers this turn; the play is free and face up', () => {
    const heights = card('Windbrisk Heights', 'ai2');
    const hidden = done => hiddenCardsOf(done, heights.instanceId)[0];
    const s = hideWith(board('ai2', [], { ai2Library: library('ai2', ['Wrath of God', 'Forest', 'Island', 'Swamp']) }), 'ai2', heights);
    const ready = { ...s, ai2Battlefield: s.ai2Battlefield.map(c => ({ ...c, tapped: false })), ai2ManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 } };
    const two = activate({ ...ready, attackedWithThisTurn: { ai2: 2 } }, 'ai2', live(ready, 'ai2', heights.instanceId));
    expect(castableFromExile(hidden(two), two, 'ai2')).toBe(false);
    expect(lines(two)).toMatch(/not true that you attacked with 3 or more creatures this turn/);
    const three = activate({ ...ready, attackedWithThisTurn: { ai2: 3 } }, 'ai2', live(ready, 'ai2', heights.instanceId));
    const wrath = hidden(three);
    expect(castableFromExile(wrath, three, 'ai2')).toBe(true);
    expect(castableFromExile(wrath, three, 'ai')).toBe(false);
    expect(lines(three)).toMatch(/may play the card "Windbrisk Heights" hid away/);
    expect(lines(three)).not.toMatch(/Wrath of God/);
    const victim = card('Grizzly Bears', 'ai3');
    const cast = drain(act({ ...three, ai3Battlefield: [victim] }, 'ai2', { type: 'CAST_SPELL', cardId: wrath.instanceId }));
    expect(cast.ai3Battlefield).toHaveLength(0);
    expect(cast.ai2Graveyard.map(c => c.name)).toContain('Wrath of God');
    expect(cast.ai2Graveyard.find(c => c.name === 'Wrath of God')).not.toHaveProperty('faceDown');
  });

  it('Shelldock Isle, Howltooth Hollow and Clive\'s Hideaway read their own conditions', () => {
    const run = (name, over, extra = []) => {
      const land = card(name, 'ai');
      const s = hideWith(board('ai', extra, { aiLibrary: library('ai', ['Divination', 'Forest', 'Island', 'Swamp']), ...over }), 'ai', land);
      const ready = { ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c, tapped: false })), aiManaPool: { W: 0, U: 1, B: 1, R: 0, G: 0, C: 2 } };
      const done = activate(ready, 'ai', live(ready, 'ai', land.instanceId));
      return castableFromExile(hiddenCardsOf(done, land.instanceId)[0], done, 'ai');
    };
    const thick = Array.from({ length: 25 }, () => card('Forest', 'ai3'));
    expect(run('Shelldock Isle', { ai2Library: thick, ai3Library: thick, playerLibrary: thick })).toBe(true);
    expect(run('Shelldock Isle', { aiLibrary: [...library('ai', ['Divination', 'Forest', 'Island', 'Swamp']), ...thick], ai2Library: thick, ai3Library: thick, playerLibrary: thick })).toBe(false);
    expect(run('Howltooth Hollow', {})).toBe(true);
    expect(run('Howltooth Hollow', { ai3Hand: [card('Forest', 'ai3')] })).toBe(false);
    const legends = ['Isamaru, Hound of Konda', 'Thalia, Guardian of Thraben', 'Kenrith, the Returned King', 'Ragavan, Nimble Pilferer'].map(n => card(n, 'ai'));
    expect(run("Clive's Hideaway", {}, legends)).toBe(true);
    expect(run("Clive's Hideaway", {}, legends.slice(1))).toBe(false);
  });

  it('Watcher for Tomorrow: its hidden card goes to its owner\'s hand when it leaves, unnamed', () => {
    const watcher = card('Watcher for Tomorrow', 'ai3');
    const s = hideWith(board('ai3', [], { ai3Library: library('ai3', ['Serra Angel', 'Forest', 'Island', 'Swamp']) }), 'ai3', watcher);
    expect(live(s, 'ai3', watcher.instanceId).tapped).toBe(true);
    const angel = hiddenCardsOf(s, watcher.instanceId)[0];
    const gone = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: watcher.instanceId, to: 'graveyard' }], 'ai3', { forceStackTriggers: true }));
    expect(gone.ai3Hand.map(c => c.instanceId)).toContain(angel.instanceId);
    expect(gone.ai3Hand.find(c => c.instanceId === angel.instanceId)).not.toHaveProperty('faceDown');
    expect(hiddenCardsOf(gone, watcher.instanceId)).toHaveLength(0);
    expect(lines(gone).split('\n').filter(l => /Serra Angel/.test(l))).toEqual([]);
  });

  it('Evercoat Ursine hides two cards and plays one of them on combat damage', () => {
    const ursine = card('Evercoat Ursine', 'ai');
    const s = hideWith(board('ai', [], { aiLibrary: library('ai', ['Divination', 'Forest', 'Island', 'Serra Angel', 'Swamp', 'Mountain', 'Plains']) }), 'ai', ursine);
    const hidden = hiddenCardsOf(s, ursine.instanceId);
    expect(hidden.map(c => c.name).sort()).toEqual(['Divination', 'Serra Angel']);
    const hit = drain(emitEvent({ ...s, currentPhase: 'combatDamage' }, { type: 'combatDamageToPlayer', controller: 'ai', subject: live(s, 'ai', ursine.instanceId), payload: { damage: 5, defender: 'ai2' } }, { forceStackTriggers: true }).state);
    const [first, second] = hiddenCardsOf(hit, ursine.instanceId);
    expect(castableFromExile(first, hit, 'ai') && castableFromExile(second, hit, 'ai')).toBe(true);
    const cast = act({ ...hit, currentPhase: 'main2', aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } }, 'ai', { type: 'CAST_SPELL', cardId: hidden.find(c => c.name === 'Divination').instanceId });
    const left = hiddenCardsOf(cast, ursine.instanceId);
    expect(left).toHaveLength(1);
    expect(castableFromExile(left[0], cast, 'ai')).toBe(false);
    const none = drain(emitEvent({ ...board('ai', [ursine]), currentPhase: 'combatDamage' }, { type: 'combatDamageToPlayer', controller: 'ai', subject: ursine, payload: { damage: 5, defender: 'ai2' } }, { forceStackTriggers: true }).state);
    expect(none.stack).toHaveLength(0);
  });

  it.each(['ai', 'ai3'])('%s: Smuggler\'s Buggy casts its hidden card on combat damage, then returns to hand; a hidden land stays', who => {
    const buggy = card("Smuggler's Buggy", who);
    const s = hideWith(board(who, [], { [who + 'Library']: library(who, ['Divination', 'Forest', 'Island', 'Swamp']) }), who, buggy);
    const hit = drain(emitEvent({ ...s, currentPhase: 'combatDamage' }, { type: 'combatDamageToPlayer', controller: who, subject: live(s, who, buggy.instanceId), payload: { damage: 4, defender: other(who) } }, { forceStackTriggers: true }).state);
    expect(hit[who + 'Hand'].map(c => c.name)).toContain("Smuggler's Buggy");
    expect(hit[who + 'Graveyard'].map(c => c.name)).toContain('Divination');
    expect(hiddenCardsOf(hit, buggy.instanceId)).toHaveLength(0);
    const landBuggy = card("Smuggler's Buggy", who);
    const t = hideWith(board(who, [], { [who + 'Library']: library(who, ['Forest', 'Island', 'Swamp', 'Mountain']) }), who, landBuggy);
    const miss = drain(emitEvent({ ...t, currentPhase: 'combatDamage' }, { type: 'combatDamageToPlayer', controller: who, subject: live(t, who, landBuggy.instanceId), payload: { damage: 4, defender: other(who) } }, { forceStackTriggers: true }).state);
    expect(live(miss, who, landBuggy.instanceId)).toBeTruthy();
    expect(hiddenCardsOf(miss, landBuggy.instanceId)).toHaveLength(1);
  });

  it('Rabble Rousing makes a Citizen per attacker, and plays its card at ten creatures', () => {
    const rabble = card('Rabble Rousing', 'ai2');
    const s = hideWith(board('ai2', [], { ai2Library: library('ai2', ['Serra Angel', 'Forest', 'Island', 'Swamp', 'Plains']) }), 'ai2', rabble);
    const bears = Array.from({ length: 3 }, () => card('Grizzly Bears', 'ai2'));
    const attack = (state, attackers) => drain(emitEvent(state, { type: 'attackDeclared', controller: 'ai2', subject: attackers[0],
      payload: { attacks: attackers.map(c => ({ cardId: c.instanceId, defender: 'ai3', subtypes: ['bear'], power: 2 })), attackerCount: attackers.length } }, { forceStackTriggers: true }).state);
    const few = attack({ ...s, ai2Battlefield: [...s.ai2Battlefield, ...bears] }, bears);
    expect(few.ai2Battlefield.filter(c => /Citizen/.test(c.name))).toHaveLength(3);
    expect(castableFromExile(hiddenCardsOf(few, rabble.instanceId)[0], few, 'ai2')).toBe(false);
    const many = Array.from({ length: 7 }, () => card('Grizzly Bears', 'ai2'));
    const crowd = attack({ ...s, ai2Battlefield: [...s.ai2Battlefield, ...bears, ...many] }, bears);
    expect(castableFromExile(hiddenCardsOf(crowd, rabble.instanceId)[0], crowd, 'ai2')).toBe(true);
  });

  it('Collector\'s Cage counts different powers; Wiretapping counts the hand', () => {
    const cage = card("Collector's Cage", 'ai');
    const s = hideWith(board('ai', [], { aiLibrary: library('ai', ['Divination', 'Forest', 'Island', 'Swamp', 'Plains']) }), 'ai', cage);
    const creatures = [card('Llanowar Elves', 'ai'), card('Grizzly Bears', 'ai'), card('Hill Giant', 'ai')];
    const ready = { ...s, aiBattlefield: [...s.aiBattlefield.map(c => ({ ...c, tapped: false })), ...creatures], aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } };
    const ability = compileAbilities(live(ready, 'ai', cage.instanceId)).find(a => a.kind === 'activated');
    const done = drain(act(ready, 'ai', { type: 'ACTIVATE_ABILITY', cardId: cage.instanceId, abilityId: ability.id, targetCardId: creatures[2].instanceId }));
    expect(castableFromExile(hiddenCardsOf(done, cage.instanceId)[0], done, 'ai')).toBe(true);
    const same = { ...ready, aiBattlefield: [...s.aiBattlefield.map(c => ({ ...c, tapped: false })), card('Grizzly Bears', 'ai'), card('Grizzly Bears', 'ai'), card('Hill Giant', 'ai')] };
    const flat = drain(act(same, 'ai', { type: 'ACTIVATE_ABILITY', cardId: cage.instanceId, abilityId: ability.id, targetCardId: same.aiBattlefield.at(-1).instanceId }));
    expect(castableFromExile(hiddenCardsOf(flat, cage.instanceId)[0], flat, 'ai')).toBe(false);

    const wire = card('Wiretapping', 'ai3');
    const trig = compileAbilities(wire).find(a => a.kind === 'triggered' && !a.keyword);
    const w = { ...board('ai3', [wire]), ai3Library: library('ai3', ['Forest', 'Island']),
      ai3Exile: [{ ...card('Divination', 'ai3'), hideawayOf: wire.instanceId, faceDown: true, hiddenBy: 'ai3' }] };
    const grant = hand => applyMutations({ ...w, ai3Hand: library('ai3', Array(hand).fill('Forest')) },
      toMutations(trig, { controller: 'ai3', sourceCard: wire, state: { ...w, ai3Hand: library('ai3', Array(hand).fill('Forest')) } }), 'ai3');
    expect(castableFromExile(grant(9).ai3Exile[0], grant(9), 'ai3')).toBe(true);
    expect(castableFromExile(grant(6).ai3Exile[0], grant(6), 'ai3')).toBe(false);
  });

  it('Wiretapping triggers on the first draw of its controller\'s draw step only', () => {
    const wire = card('Wiretapping', 'ai2');
    const base = { ...board('ai2', [wire]), currentPhase: 'draw', ai2Library: library('ai2', ['Forest', 'Island', 'Swamp', 'Plains']),
      ai2Exile: [{ ...card('Divination', 'ai2'), hideawayOf: wire.instanceId, faceDown: true, hiddenBy: 'ai2' }] };
    const drawn = (s, who = 'ai2') => drain(applyMutations(s, [{ type: 'DRAW_CARDS', controller: who, amount: 1 }], who, { forceStackTriggers: true }));
    const once = drawn({ ...base, ai2Hand: library('ai2', Array(7).fill('Forest')) });
    expect(once.ai2Hand).toHaveLength(9);
    expect(castableFromExile(once.ai2Exile[0], once, 'ai2')).toBe(true);
    const short = drawn({ ...base, ai2Hand: library('ai2', Array(3).fill('Forest')) });
    expect(short.ai2Hand).toHaveLength(5);
    expect(castableFromExile(short.ai2Exile[0], short, 'ai2')).toBe(false);
    expect(drawn({ ...base, currentPhase: 'main1' }).ai2Hand).toHaveLength(1);
    expect(drawn({ ...base, drawsThisTurn: { ai2: 1 } }).ai2Hand).toHaveLength(1);
  });

  it('the practice AI activates a hideaway land when it pays, and the mirror swaps the hider', () => {
    const bridge = card('Mosswort Bridge', 'ai');
    const s = hideWith(board('ai', [card('Craterhoof Behemoth', 'ai'), card('Serra Angel', 'ai'), card('Grizzly Bears', 'ai')], { aiLibrary: library('ai', ['Divination', 'Forest', 'Island', 'Swamp']) }), 'ai', bridge);
    const ready = { ...s, currentPhase: 'main2', aiBattlefield: [...s.aiBattlefield.map(c => ({ ...c, tapped: false })), card('Forest', 'ai')] };
    expect(generateDummyActions(ready).actions).toContainEqual(expect.objectContaining({ type: 'ACTIVATE_ABILITY', cardId: bridge.instanceId }));
    const hidden = hiddenCardsOf(s, bridge.instanceId)[0];
    const view = viewFor(s, 'ai2');
    expect(view.ai2Exile.find(c => c.instanceId === hidden.instanceId.replace(/^ai_/, 'ai2_')).hiddenBy).toBe('ai2');
  });
});
