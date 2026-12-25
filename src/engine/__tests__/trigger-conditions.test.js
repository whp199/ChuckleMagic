// 0.102 — the conditions inside a trigger phrase are checked as the event
// happens (CR 603.2, 603.4): each card here fired, or stayed silent, whatever
// the table looked like. Every case is the printed card, played through the
// engine's own actions, with its condition true and then false.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/trigger-conditions.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { applyBlockPlan } from '../blockRequirements';
import { finishBlockDeclarations } from '../combatDeclarations';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name || c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_tc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const table = (over = {}) => ({ ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [`${seat}Library`, Array.from({ length: 8 }, () => card('Forest', seat))])), ...over });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state || r.state === n) break; n = r.state; } return n; };
// How often `c` triggered: an ability waits on the stack, or the table settled a simple one at once and logged it.
const times = (s, c) => { const name = c.name.split(' // ')[0];
  return s.stack.filter(i => i.card?.originalCard?.name.split(' // ')[0] === name).length + s.logHistory.filter(l => l.startsWith(`[Trigger] "${c.name}": `)).length; };
// The step `to` begins.
const step = (s, to, type = to, who = 'ai') => emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: to }, { type, controller: who }, ctx).state;
// The spell on top resolves; what it brought about stays where it is.
const drainOne = s => resolveScriptedItem(s, s.stack.at(-1), ctx).state || s;
const quiet = s => ({ ...s, stack: [], logHistory: [] });
const live = (s, c) => SEATS.flatMap(seat => s[`${seat}Battlefield`]).find(x => x.instanceId === c.instanceId);
const attack = (s, attackers, target = 'ai2', who = 'ai') => declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, [attackers].flat().map(c => (SEATS.includes(target) ? { cardId: c.instanceId, defender: target } : { cardId: c.instanceId, walkerId: target })), ctx).state;
// `attacker` of ai attacks ai2, who blocks with `blockers`.
const block = (s, attacker, blockers) => { const a = attack(s, attacker), before = a.stack.length;
  const done = finishBlockDeclarations({ ...applyBlockPlan({ ...a, currentPhase: 'declareBlockers' }, 'ai2', [blockers].flat().map(b => ({ blockerId: b.instanceId, attackerId: attacker.instanceId }))), blocksDeclared: true }, ctx);
  return { ...done, stack: done.stack.slice(before) }; };
const castBy = (s, who, c, extra = {}) => act({ ...s, activePlayer: who, priorityPlayer: who, [`${who}Hand`]: [...s[`${who}Hand`], c], [`${who}ManaPool`]: pool({ W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 }) }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra });

describe('attacks while …', () => {
  const alone = (name, extra = []) => { const c = card(name); const s = attack(table({ aiBattlefield: [c, ...extra] }), c); return [times(s, c), s, c]; };
  it.each(['Ruby, Daring Tracker', 'Wilderland Scrounger', 'Courageous Goblin', 'Ravening Warg', 'Nighthowl Pursuer'])('%s: you control a creature with power 4 or greater', name => {
    expect(alone(name)[0]).toBe(0);
    expect(alone(name, [card('Hill Giant')])[0]).toBe(0);
    expect(alone(name, [card('Craw Wurm')])[0]).toBe(1);
    // An opponent's giant is not yours; the attacker itself is, once it is that big.
    const c = card(name), big = card(name, 'ai', { counters: { '+1/+1': 3 } });
    expect(times(attack(table({ aiBattlefield: [c], ai2Battlefield: [card('Craw Wurm', 'ai2')] }), c), c)).toBe(0);
    expect(times(attack(table({ aiBattlefield: [big] }), big), big)).toBe(1);
  });
  it('Ruby pumps herself when it is true', () => {
    const power = extra => { const [, s, ruby] = alone('Ruby, Daring Tracker', extra), done = drain(s); return effectiveStats(done, live(done, ruby)); };
    expect([power([]), power([card('Craw Wurm')])]).toMatchObject([{ power: 1, toughness: 2 }, { power: 3, toughness: 4 }]);
  });
  it('Preacher of the Schism: the player with the most life, and you with the most life', () => {
    const go = lives => { const c = card('Preacher of the Schism'), s = drain(attack(table({ aiBattlefield: [c], ...lives }), c)); return [...(s.aiBattlefield.length > 1 ? ['token'] : []), ...(s.aiHand.length ? ['draw'] : [])]; };
    expect(go({ aiLife: 30 })).toEqual(['token']);
    expect(go({ aiLife: 45 })).toEqual(['draw']);
    expect(go({})).toEqual(['token', 'draw']);
    expect(go({ aiLife: 30, ai3Life: 50 })).toEqual([]);
  });
  it('Pugnacious Hammerskull: no other Dinosaur', () => {
    expect(alone('Pugnacious Hammerskull')[0]).toBe(1);
    expect(alone('Pugnacious Hammerskull', [card('Hill Giant')])[0]).toBe(1);
    expect(alone('Pugnacious Hammerskull', [card('War-Trained Slasher')])[0]).toBe(0);
  });
  it('Seasoned Warrenguard: a token', () => {
    expect(alone('Seasoned Warrenguard', [card('Goblin Piker')])[0]).toBe(0);
    expect(alone('Seasoned Warrenguard', [card('Goblin Piker', 'ai', { isToken: true })])[0]).toBe(1);
  });
  it('Brazen Blademaster: two or more artifacts', () => {
    expect(alone('Brazen Blademaster', [card('Mox Opal')])[0]).toBe(0);
    expect(alone('Brazen Blademaster', [card('Mox Opal'), card('Memnite')])[0]).toBe(1);
  });
  it('Burning Sun Cavalry: a Dinosaur, attacking or blocking', () => {
    expect(alone('Burning Sun Cavalry')[0]).toBe(0);
    expect(alone('Burning Sun Cavalry', [card('Pugnacious Hammerskull')])[0]).toBe(1);
    const blocks = extra => { const wurm = card('Craw Wurm'), c = card('Burning Sun Cavalry', 'ai2'); return times(block(table({ aiBattlefield: [wurm], ai2Battlefield: [c, ...extra] }), wurm, c), c); };
    expect([blocks([]), blocks([card('Pugnacious Hammerskull', 'ai2')])]).toEqual([0, 1]);
  });
  it('War-Trained Slasher: a battle, not a player', () => {
    const c = card('War-Trained Slasher'), siege = card('Forest', 'ai', { name: 'A Siege', typeLine: 'Battle — Siege', rulesText: '', counters: { defense: 4 }, protector: 'ai2' });
    const s = table({ aiBattlefield: [c, siege] });
    expect([times(attack(s, c), c), times(attack(s, c, siege.instanceId), c)]).toEqual([0, 1]);
  });
  it('Harbin: five or more Soldiers; Paired Tactician: another Warrior beside it', () => {
    const soldiers = n => Array.from({ length: n }, () => card('Stalwart Pathlighter'));
    const harbin = n => { const c = card('Harbin, Vanguard Aviator'), all = [c, ...soldiers(n)]; return times(attack(table({ aiBattlefield: all }), all), c); };
    expect([harbin(3), harbin(4)]).toEqual([0, 1]);
    const pair = name => { const c = card('Paired Tactician'), other = card(name); return times(attack(table({ aiBattlefield: [c, other] }), [c, other]), c); };
    expect([pair('Hill Giant'), pair('Goblin Piker')]).toEqual([0, 1]);
  });
  it('Aerial Surveyor: only if the defending player controls more lands', () => {
    const lands = (seat, n) => Array.from({ length: n }, () => card('Forest', seat));
    const go = (mine, theirs) => { const c = card('Aerial Surveyor', 'ai', { typeLine: 'Artifact Creature — Vehicle' }); return times(attack(table({ aiBattlefield: [c, ...lands('ai', mine)], ai2Battlefield: lands('ai2', theirs), ai3Battlefield: lands('ai3', 9) }), c), c); };
    expect([go(2, 2), go(2, 3)]).toEqual([0, 1]);
  });
});

describe('the card under another name (CR 201.5b)', () => {
  const [ruby, bears] = ['Ruby, Daring Tracker', 'Grizzly Bears'];
  const go = (c, extra) => times(attack(table({ aiBattlefield: [c, ...extra] }), c), c);
  it('a copy that kept its own name, and a component under another card, still mean themselves', () => {
    const copy = () => card(ruby, 'ai', { name: 'Mime', cloneOf: ruby }), pile = () => { const top = card(bears), under = card(ruby); return { ...top, rulesText: under.rulesText, keywords: under.keywords, mergedCards: [{ ...top }, under] }; };
    for (const c of [copy, pile]) expect([go(c(), []), go(c(), [card('Craw Wurm')])]).toEqual([0, 1]);
    // Another creature attacking is not the card.
    const [c, other] = [pile(), card('Craw Wurm')];
    expect(times(attack(table({ aiBattlefield: [c, other] }), other), c)).toBe(0);
  });
});

describe('blocks and becomes blocked by …', () => {
  it('Dwarven Soldier: one or more Orcs, on either side', () => {
    const becomes = name => { const c = card('Dwarven Soldier'), b = [name].flat().map(n => card(n, 'ai2')); return times(block(table({ aiBattlefield: [c], ai2Battlefield: b }), c, b), c); };
    const blocks = name => { const c = card('Dwarven Soldier', 'ai2'), a = card(name); return times(block(table({ aiBattlefield: [a], ai2Battlefield: [c] }), a, c), c); };
    expect([becomes('Hill Giant'), becomes('Orcish Artillery'), becomes(['Orcish Artillery', 'Brazen Blademaster'])]).toEqual([0, 1, 1]);
    expect([blocks('Hill Giant'), blocks('Orcish Artillery')]).toEqual([0, 1]);
  });
  it('Phyrexian Reaper: a green creature, and that creature', () => {
    const go = names => { const c = card('Phyrexian Reaper'), b = names.map(n => card(n, 'ai2')); return [block(table({ aiBattlefield: [c], ai2Battlefield: b }), c, b), c, b]; };
    expect(times(...go(['Hill Giant']))).toBe(0);
    const [s, c, [giant, bears]] = go(['Hill Giant', 'Grizzly Bears']);
    expect(times(s, c)).toBe(1);
    const done = drain(s);
    expect([!!live(done, giant), !!live(done, bears)]).toEqual([true, false]);
  });
  it('Frostweb Spider: a creature with flying; Perimeter Captain: a defender', () => {
    const spider = name => { const c = card('Frostweb Spider', 'ai2'), a = card(name); return times(block(table({ aiBattlefield: [a], ai2Battlefield: [c] }), a, c), c); };
    expect([spider('Hill Giant'), spider('Air Elemental')]).toEqual([0, 1]);
    const captain = who => { const c = card('Perimeter Captain', 'ai2'), a = card('Hill Giant'), b = who === 'itself' ? c : card(who, 'ai2'); return times(block(table({ aiBattlefield: [a], ai2Battlefield: [c, ...(b === c ? [] : [b])] }), a, b), c); };
    expect([captain('Hill Giant'), captain('itself')]).toEqual([0, 1]);
  });
});

describe('spells', () => {
  it('Fire Lord Azula copies a spell only while she is attacking', () => {
    const go = attacking => { const c = card('Fire Lord Azula', 'ai', attacking ? { attacking: true, attackingPlayer: 'ai2', tapped: true } : {}); return times(castBy(table({ aiBattlefield: [c], currentPhase: attacking ? 'declareAttackers' : 'main1' }), 'ai', card('Shock'), { targetIds: ['ai2'], targetCardId: 'ai2' }), c); };
    expect([go(false), go(true)]).toEqual([0, 1]);
  });
  it('Pyromancer Ascension: a name in your graveyard, and two quest counters', () => {
    const go = (counters, grave) => { const c = card('Pyromancer Ascension', 'ai', { counters: { quest: counters } }); return castBy(table({ aiBattlefield: [c], aiGraveyard: grave.map(n => card(n)) }), 'ai', card('Divination')).stack.filter(i => i.card.originalCard).map(i => /quest counter on this/.test(i.card.ability?.raw || '') ? 'counter' : 'copy'); };
    expect([go(1, []), go(2, []), go(1, ['Divination']), go(0, ['Shock'])]).toEqual([[], ['copy'], ['counter'], []]);
  });
  it('Ichneumon Druid: every instant after that player\'s first', () => {
    const c = card('Ichneumon Druid');
    const one = castBy(table({ aiBattlefield: [c] }), 'ai2', card('Fog', 'ai2'));
    const two = castBy(quiet(one), 'ai2', card('Fog', 'ai2'));
    // Another player's first is a first of its own, and a sorcery is no instant.
    const other = castBy(quiet(two), 'ai3', card('Fog', 'ai3')), sorcery = castBy(quiet(two), 'ai2', card('Divination', 'ai2'));
    expect([one, two, other, sorcery].map(s => times(s, c))).toEqual([0, 1, 0, 0]);
  });
  it('Nyota Uhura: a mana value equal to the chosen number', () => {
    const go = name => { const c = card('Nyota Uhura, Communications', 'ai', { chosenNumber: 3 }); return times(castBy(table({ aiBattlefield: [c] }), 'ai2', card(name, 'ai2')), c); };
    expect([go('Fog'), go('Divination'), go('Craw Wurm')]).toEqual([0, 1, 0]);
  });
});

describe('entering, leaving, sacrifice and counters', () => {
  const muts = (s, m, who = 'ai') => applyMutations(s, [m].flat(), who, ctx);
  it('Spot, Felis catus: itself or another nontoken legendary permanent you control', () => {
    const spot = card('Spot, Felis catus'), s = castBy(table(), 'ai', spot);
    expect(times(drainOne(s), spot)).toBe(1);
    const next = (name, extra = {}, who = 'ai') => { const c = card('Spot, Felis catus'); return times(drainOne(castBy(table({ aiBattlefield: [c] }), who, card(name, who, extra))), c); };
    expect([next('Hill Giant'), next('Mox Opal'), next('Zegana, Utopian Speaker'), next('Zegana, Utopian Speaker', {}, 'ai2')]).toEqual([0, 1, 1, 0]);
    const c = card('Spot, Felis catus'), token = muts(table({ aiBattlefield: [c] }), { type: 'CREATE_TOKEN', controller: 'ai', name: 'Marit Lage', typeLine: 'Token Legendary Creature — Avatar', power: 20, toughness: 20, amount: 1 });
    expect([token.aiBattlefield.length, times(token, c)]).toEqual([2, 0]);
  });
  it('Zegana: another creature with a +1/+1 counter', () => {
    const go = counters => { const c = card('Zegana, Utopian Speaker'); return times(drainOne(castBy(table({ aiBattlefield: [card('Hill Giant', 'ai', { counters })] }), 'ai', c)), c); };
    expect([go({}), go({ '+1/+1': 1 })]).toEqual([0, 1]);
  });
  it('Deep Gnome Terramancer: lands of an opponent that were not played', () => {
    const c = card('Deep Gnome Terramancer'), land = card('Mountain', 'ai2'), base = table({ aiBattlefield: [c], ai2Hand: [land] });
    const played = act({ ...base, activePlayer: 'ai2', priorityPlayer: 'ai2' }, 'ai2', { type: 'PLAY_LAND', cardId: land.instanceId });
    const put = muts(base, { type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield' }, 'ai2');
    expect([played, put].map(s => [s.ai2Battlefield.length, times(s, c)])).toEqual([[1, 0], [1, 1]]);
  });
  it('Camellia: one trigger for each batch of Foods, as a cost too; other sacrifices are none', () => {
    const food = () => card('Memnite', 'ai', { name: 'Food', typeLine: 'Token Artifact — Food', isToken: true, rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.' });
    const go = cards => { const c = card('Camellia, the Seedmiser'); return times(muts(table({ aiBattlefield: [c, ...cards] }), { type: 'SACRIFICE_ALL', filter: { side: 'ai', cardIds: cards.map(x => x.instanceId) } }), c); };
    expect([go([food()]), go([food(), food()]), go([card('Memnite')])]).toEqual([1, 1, 0]);
    const c = card('Camellia, the Seedmiser'), f = food();
    const eaten = act(table({ aiBattlefield: [c, f], aiManaPool: pool({ C: 2 }) }), 'ai', { type: 'ACTIVATE_ABILITY', cardId: f.instanceId, abilityIndex: 0 });
    expect([eaten.aiBattlefield.some(x => x.instanceId === f.instanceId), times(eaten, c)]).toEqual([false, 1]);
  });
  it('Nefarious Imp: one or more of your permanents leaving together is one trigger', () => {
    const go = (seat, n) => { const c = card('Nefarious Imp'), gone = Array.from({ length: n }, () => card('Grizzly Bears', seat)); return times(muts(table({ aiBattlefield: [c, ...(seat === 'ai' ? gone : [])], ai2Battlefield: seat === 'ai2' ? gone : [] }), { type: 'SACRIFICE_ALL', filter: { side: seat, cardIds: gone.map(x => x.instanceId) } }, seat), c); };
    expect([go('ai', 1), go('ai', 3), go('ai2', 2)]).toEqual([1, 1, 0]);
  });
  it('counters: whose hand puts them, which kind, and on what', () => {
    const put = (name, on, counterType, by = 'ai') => { const c = card(name), t = on === 'self' ? c : on; return times(muts(table({ aiBattlefield: [c, ...(t === c ? [] : [t])] }), { type: 'ADD_COUNTER', cardId: t.instanceId, counterType, amount: 1 }, by), c); };
    expect([put('Fathom Mage', 'self', '+1/+1'), put('Fathom Mage', card('Hill Giant'), '+1/+1'), put('Fathom Mage', 'self', 'charge')]).toEqual([1, 0, 0]);
    const saga = card('Forest', 'ai', { name: 'A Saga', typeLine: 'Enchantment — Saga', rulesText: '' });
    expect([put('Kate Stewart', saga, 'time'), put('Kate Stewart', saga, 'time', 'ai2'), put('Kate Stewart', saga, 'charge')]).toEqual([1, 0, 0]);
  });
  it('Genju of the Spires: the enchanted Mountain, not another', () => {
    const go = which => { const [m, o] = [card('Mountain'), card('Mountain')], c = card('Genju of the Spires', 'ai', { attachedTo: m.instanceId }); return times(muts(table({ aiBattlefield: [m, o, c] }), { type: 'MOVE_CARD', cardId: (which ? m : o).instanceId, to: 'graveyard' }), c); };
    expect([go(false), go(true)]).toEqual([0, 1]);
  });
});

describe('a card beside others in its own trigger', () => {
  const muts = (s, m) => applyMutations(s, [m], 'ai', ctx);
  it.each(['Eidolon of Blossoms', 'Ayara, First of Locthwain', 'Case of the Shattered Pact', 'Aang and Katara'])('%s sees its own entry', name => {
    const c = card(name), s = muts(table({ aiHand: [c] }), { type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' });
    expect(times(s, c)).toBe(1);
  });
  it('Omnath sees his own death; Emrakul, the World Anew her own departure', () => {
    const omnath = card('Omnath, Locus of Rage'), dead = muts(table({ aiBattlefield: [omnath] }), { type: 'MOVE_CARD', cardId: omnath.instanceId, to: 'graveyard' });
    expect(times(dead, omnath)).toBe(1);
    const emrakul = card('Emrakul, the World Anew'), bears = card('Grizzly Bears'), gone = drain(muts(table({ aiBattlefield: [emrakul, bears] }), { type: 'MOVE_CARD', cardId: emrakul.instanceId, to: 'exile' }));
    expect(gone.aiBattlefield.map(c => c.name)).toEqual([]);
  });
});

describe('life, discards and the turn', () => {
  const gain = (s, amount = 1) => applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount }], 'ai', ctx);
  it('Deathless Knight: the first life gain of a turn only, whatever the table did with it', () => {
    const c = card('Deathless Knight'), first = gain(table({ aiGraveyard: [c] }));
    expect(times(first, c)).toBe(1);
    // It was not there for the first gain: the second is still the second.
    const before = gain(table()), late = gain(quiet({ ...before, aiGraveyard: [c] }));
    expect(times(late, c)).toBe(0);
    expect(times(gain(quiet({ ...late, turnNumber: 6, lifeGainedThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 } })), c)).toBe(1);
  });
  it('Doctor Doom: one or more land cards; Rielle: the first discard of the turn', () => {
    const discard = (s, cards) => applyMutations({ ...s, aiHand: cards }, [{ type: 'DISCARD_SELECTED', subjects: [{ controller: 'ai', cardIds: cards.map(c => c.instanceId) }] }], 'ai', ctx);
    const doom = names => { const c = card('Doctor Doom, King of Latveria'); return times(discard(table({ aiBattlefield: [c] }), names.map(n => card(n))), c); };
    expect([doom(['Shock', 'Fog']), doom(['Shock', 'Forest']), doom(['Forest', 'Island'])]).toEqual([0, 1, 1]);
    const c = card('Rielle, the Everwise'), one = discard(table({ aiBattlefield: [c] }), [card('Shock'), card('Fog')]), two = discard(quiet(one), [card('Shock')]);
    expect([times(one, c), times(two, c)]).toEqual([1, 0]);
  });
  it('Hidden Stockpile: a permanent left the battlefield under your control this turn', () => {
    const revolt = gone => { const c = card('Hidden Stockpile'), b = card('Memnite', gone || 'ai'); const s = table({ aiBattlefield: [c, ...(gone === 'ai2' ? [] : [b])], ai2Battlefield: gone === 'ai2' ? [b] : [], currentPhase: 'main2' });
      return times(step(quiet(gone ? applyMutations(s, [{ type: 'MOVE_CARD', cardId: b.instanceId, to: 'hand' }], 'ai', ctx) : s), 'end', 'endStep'), c); };
    expect([revolt(null), revolt('ai2'), revolt('ai')]).toEqual([0, 0, 1]);
  });
  it.each(['Gigapede', 'Squee, Goblin Nabob'])('%s: from your graveyard (CR 113.6m)', name => {
    const go = zone => { const c = card(name); return times(step(table({ [`ai${zone}`]: [c] }), 'upkeep'), c); };
    expect([go('Exile'), go('Graveyard')]).toEqual([0, 1]);
  });
});

describe('a condition that says no leaves nothing on the stack', () => {
  // The bus fell back to the loose text patterns, and an ability the engine
  // reads went on the stack a second time with nothing to say.
  const die = (s, cards) => cards.reduce((n, c) => applyMutations(n, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], 'ai', ctx), s);
  it.each(['Morbid Opportunist', 'Battle-Scarred Survivalist'])('%s: the second death of a turn', name => {
    const c = card(name), dead = [card('Grizzly Bears'), card('Hill Giant')], s = die(table({ aiBattlefield: [c, ...dead] }), dead);
    expect([s.stack.length, times(s, c)]).toEqual([1, 1]);
    const next = card('Goblin Piker');
    expect(times(die({ ...quiet(s), turnNumber: 6, aiBattlefield: [...s.aiBattlefield, next] }, [next]), c)).toBe(1);
  });
  it('Rayblade Trooper: a nontoken creature with a +1/+1 counter', () => {
    const go = extra => { const c = card('Rayblade Trooper'), b = card('Grizzly Bears', 'ai', extra), s = die(table({ aiBattlefield: [c, b] }), [b]); return [s.stack.length, times(s, c)]; };
    expect([go({}), go({ counters: { '+1/+1': 1 }, isToken: true }), go({ counters: { '+1/+1': 1 } })]).toEqual([[0, 0], [0, 0], [1, 1]]);
  });
  it('Kothophed: a permanent another player owns, whoever controls it', () => {
    const go = (seat, owner) => { const c = card('Kothophed, Soul Hoarder'), b = card('Grizzly Bears', seat, { owner }), s = table({ aiBattlefield: [c, ...(seat === 'ai' ? [b] : [])], ai2Battlefield: seat === 'ai2' ? [b] : [] }); return die(s, [b]).stack.length; };
    expect([go('ai', 'ai'), go('ai', 'ai2'), go('ai2', 'ai2')]).toEqual([0, 1, 1]);
  });
  it('Zahur: a max speed ability below and at speed 4', () => {
    const go = level => { const c = card("Zahur, Glory's Past"), b = card('Grizzly Bears'), s = die({ ...table({ aiBattlefield: [c, b] }), speed: { ai: { level } } }, [b]); return s.stack.length; };
    expect([go(3), go(4)]).toEqual([0, 1]);
  });
  it("Red Mage's Rapier: only the creature it is attached to has the ability", () => {
    const go = held => { const b = card('Grizzly Bears'), c = card("Red Mage's Rapier", 'ai', { attachedTo: held ? b.instanceId : null }); return times(castBy(table({ aiBattlefield: [c, b] }), 'ai', card('Divination')), c); };
    expect([go(false), go(true)]).toEqual([0, 1]);
  });
  it('Valley Mightcaller: a phrase cut at its first comma still goes on the stack as unread, never as the whole card', () => {
    const c = card('Valley Mightcaller'), b = card('Grizzly Bears', 'ai'), s = applyMutations(table({ aiBattlefield: [c], aiHand: [b] }), [{ type: 'MOVE_CARD', cardId: b.instanceId, to: 'battlefield' }], 'ai', ctx);
    expect(s.stack.every(i => i.card.ability?.unreadTrigger)).toBe(true);
  });
  it('Pollywog Prodigy: a noncreature spell cheaper than its power', () => {
    const go = name => { const c = card('Pollywog Prodigy', 'ai', { counters: { '+1/+1': 1 } }); const s = castBy(table({ aiBattlefield: [c] }), 'ai2', card(name, 'ai2'), { targetIds: ['ai'], targetCardId: 'ai' }); return times(s, c); };
    expect([go('Fog'), go('Divination'), go('Memnite')]).toEqual([1, 0, 0]);
  });
});
