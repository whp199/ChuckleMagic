import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-xspells-321.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, fixedSpellTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { spellCantBeCountered } from '../uncounterable';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_xs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const thirdOf = who => SEATS.filter(s => s !== who)[1];
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
// "Prevent all damage that would be dealt to you." on a permanent of the player it shields.
const shield = owner => card('Isamaru, Hound of Konda', owner, { name: 'Shield Probe', typeLine: 'Enchantment', rulesText: 'Prevent all damage that would be dealt to you.',
  power: null, toughness: null, keywords: [] });

describe('the reads (EDHREC cluster 321)', () => {
  it("reads each X spell, and Banefire's shield only from X=5", () => {
    const banefire = card('Banefire', 'ai');
    expect(compiledSpellEffects(banefire).flatMap(a => a.effects)).toMatchObject([{ kind: 'damage', amount: 'X', target: 'any target' }]);
    expect(compileAbilities(banefire).some(a => a.kind === 'property')).toBe(true);
    const item = x => ({ instanceId: 'stack_banefire', controller: 'ai', card: { ...banefire, xValue: x } });
    expect(spellCantBeCountered(board('ai'), item(5))).toMatchObject({ reason: 'printed' });
    expect(spellCantBeCountered(board('ai'), item(4))).toBeNull();
    expect(fixedSpellTargetSpec(card("Jaya's Immolating Inferno", 'ai'), board('ai'), 'ai')).toMatchObject({ action: 'damage', anyTarget: true, min: 0, max: 3, per: 1 });
    expect(compiledSpellEffects(card('Hell to Pay', 'ai'))[0].effects[0]).toMatchObject({ kind: 'damage', amount: 'X', target: 'target creature', excessTokens: { subtype: 'Treasure', tapped: true } });
    expect(compiledSpellEffects(card('Damnable Pact', 'ai'))[0].effects[0]).toMatchObject({ kind: 'targetPlayerDrawLose', draw: 'X', lose: 'X' });
    expect(compiledSpellEffects(card('Stinging Study', 'ai'))[0].effects).toMatchObject([{ kind: 'draw', xFrom: { kind: 'commanderMv' } }, { kind: 'life', sign: -1, xFrom: { kind: 'commanderMv' } }]);
    expect(compileAbilities(card('Champion of Dusk', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'draw', xFrom: { kind: 'count', filter: 'vampires' } }, { kind: 'life', sign: -1 }]);
    expect(compiledSpellEffects(card('Dread Summons', 'ai'))[0].effects[0]).toMatchObject({ kind: 'millEachTokens', token: { subtype: 'Zombie', power: 2, toughness: 2, tapped: true } });
  });
});

describe('X spells (EDHREC cluster 321)', () => {
  it.each(ENGINE)("%s: Banefire for 5 can't be prevented or countered; for 4 it is prevented, and can be countered", who => {
    const foe = foeOf(who);
    const cast = x => { const fire = card('Banefire', who), s0 = board(who, { [foe + 'Battlefield']: [shield(foe)], [who + 'Hand']: [fire], [who + 'ManaPool']: pool({ R: 1, C: x }) });
      return { s0, fire, cast: act(s0, who, { type: 'CAST_SPELL', cardId: fire.instanceId, targetCardId: foe, xValue: x }) }; };
    const counter = s => applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: s.stack.at(-1).instanceId, sourceName: 'Counterspell' }], foe, {});
    const five = cast(5);
    expect(five.cast.stack).toHaveLength(1);
    expect(drain(counter(five.cast))[foe + 'Life']).toBe(five.s0[foe + 'Life'] - 5);
    const four = cast(4);
    expect(four.cast.stack).toHaveLength(1);
    expect(drain(four.cast)[foe + 'Life']).toBe(four.s0[foe + 'Life']);
    const gone = counter(four.cast);
    expect(gone.stack).toHaveLength(0);
    expect(gone[who + 'Graveyard'].some(c => c.instanceId === four.fire.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Jaya's Immolating Inferno deals X to each of up to three targets", who => {
    const foe = foeOf(who), third = thirdOf(who), jaya = card("Jaya's Immolating Inferno", who), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', third);
    const s0 = board(who, { [who + 'Battlefield']: [card('Isamaru, Hound of Konda', who)], [foe + 'Battlefield']: [giant], [third + 'Battlefield']: [bears],
      [who + 'Hand']: [jaya], [who + 'ManaPool']: pool({ R: 2, C: 3 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: jaya.instanceId, xValue: 3, targetCardIds: [giant.instanceId, bears.instanceId, foe] }));
    expect(on(s, foe, giant)).toBeUndefined();
    expect(on(s, third, bears)).toBeUndefined();
    expect(s[foe + 'Life']).toBe(s0[foe + 'Life'] - 3);
  });

  it.each(ENGINE)("%s: Hell to Pay makes a tapped Treasure for each point of excess damage", who => {
    const foe = foeOf(who), hell = card('Hell to Pay', who), bears = card('Grizzly Bears', foe);
    const s = drain(act(board(who, { [foe + 'Battlefield']: [bears], [who + 'Hand']: [hell], [who + 'ManaPool']: pool({ R: 1, C: 5 }) }), who,
      { type: 'CAST_SPELL', cardId: hell.instanceId, targetCardId: bears.instanceId, xValue: 5 }));
    expect(on(s, foe, bears)).toBeUndefined();
    const treasures = s[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name));
    expect(treasures).toHaveLength(3);
    expect(treasures.every(c => c.tapped)).toBe(true);
  });

  it.each(ENGINE)("%s: Damnable Pact makes its target draw X and lose X", who => {
    const foe = foeOf(who), pact = card('Damnable Pact', who);
    const s0 = board(who, { [who + 'Hand']: [pact], [who + 'ManaPool']: pool({ B: 2, C: 3 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: pact.instanceId, targetCardId: foe, xValue: 3 }));
    expect(s[foe + 'Hand']).toHaveLength(s0[foe + 'Hand'].length + 3);
    expect(s[foe + 'Life']).toBe(s0[foe + 'Life'] - 3);
  });

  it.each(ENGINE)("%s: Stinging Study counts its owner's greatest commander, in the zone or on the battlefield", who => {
    const study = card('Stinging Study', who), nighthawk = card('Vampire Nighthawk', who);
    const s0 = board(who, { [who + 'CommandZone']: { commander: nighthawk, taxCount: 0, inZone: true }, [who + 'Hand']: [study], [who + 'ManaPool']: pool({ B: 1, C: 4 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: study.instanceId }));
    expect(s[who + 'Hand']).toHaveLength(3);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] - 3);
    const s2 = card('Stinging Study', who), dragon = card('Shivan Dragon', who, { isCommander: true });
    const t0 = board(who, { [who + 'CommandZone']: { commander: card('Vampire Nighthawk', who), taxCount: 0, inZone: true }, [who + 'Battlefield']: [dragon],
      [who + 'Hand']: [s2], [who + 'ManaPool']: pool({ B: 1, C: 4 }) });
    const t = drain(act(t0, who, { type: 'CAST_SPELL', cardId: s2.instanceId }));
    expect(t[who + 'Life']).toBe(t0[who + 'Life'] - 6);
  });

  it.each(ENGINE)("%s: Champion of Dusk draws and loses one for each Vampire, itself included", who => {
    const champion = card('Champion of Dusk', who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Vampire Nighthawk', who), card('Vampire Nighthawk', who)], [who + 'Hand']: [champion], [who + 'ManaPool']: pool({ B: 2, C: 3 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: champion.instanceId }));
    expect(on(s, who, champion)).toBeTruthy();
    expect(s[who + 'Hand']).toHaveLength(3);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] - 3);
  });

  it.each(ENGINE)("%s: Dread Summons mills X from each player and makes a tapped Zombie per creature card", who => {
    const foe = foeOf(who), summons = card('Dread Summons', who);
    const s0 = board(who, { [who + 'Hand']: [summons], [who + 'ManaPool']: pool({ B: 2, C: 2 }),
      [who + 'Library']: [card('Grizzly Bears', who), card('Island', who), card('Island', who)],
      [foe + 'Library']: [card('Hill Giant', foe), card('Shivan Dragon', foe), card('Island', foe)] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: summons.instanceId, xValue: 2 }));
    for (const seat of SEATS) expect(s[seat + 'Library']).toHaveLength(s0[seat + 'Library'].length - 2);
    const zombies = s[who + 'Battlefield'].filter(c => c.isToken && /Zombie/.test(c.name));
    expect(zombies).toHaveLength(3);
    expect(zombies.every(c => c.tapped)).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 321)', () => {
  it("aims Damnable Pact at themselves as they cast it, and draws and loses X", () => {
    const pact = card('Damnable Pact', 'player');
    const s0 = human(board('player', { playerHand: [pact], playerManaPool: pool({ B: 2, C: 2 }) }), 'player');
    const s = drain(act(s0, 'player', { type: 'CAST_SPELL', cardId: pact.instanceId, targetCardId: 'player', xValue: 2 }));
    expect(s.playerHand).toHaveLength(2);
    expect(s.playerLife).toBe(s0.playerLife - 2);
  });
});
