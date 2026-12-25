// EDHREC cluster 142 — quoted granted abilities, first part: a token created
// "with" a quoted ability carries it as its own printed line; the temporary
// "When this creature dies, return it …" grant and its riders; and the
// triggers an Aura or Equipment grants its creature, delivered for the host.
// Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grants-142.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, parseTokenSpec, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { emitEvent } from '../events';
import { getManaProduction } from '../../services/rules';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { ownsStaticGrant } from '../statics';
import { hostQuotesServed } from '../abilities';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side) => Array.from({ length: n }, () => card(name, side));
const ctx = { forceStackTriggers: true, tokensData: [] };
const mutate = (s, m, seat = s.activePlayer) => applyMutations(s, m, seat, ctx);
const settle = s => {
  for (let i = 0; s.stack.length && i < 20; i++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
    expect(r.handled).toBe(true);
    expect(r.requests).toBeUndefined();
    s = r.state;
  }
  expect(s.stack).toEqual([]);
  return s;
};
const spellEffects = c => compileAbilities(c).filter(a => a.kind === 'spell' || a.kind === 'triggered' || a.kind === 'loyalty');
const tokensOf = (s, seat) => (s[`${seat}Battlefield`] || []).filter(t => t.isToken);
const combat = over => fourSeatState({ activePlayer: 'ai2', currentPhase: 'declareBlockers', blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });
const attacker = (name, side, target, extra = {}) => card(name, side, { tapped: true, attacking: true, attackingPlayer: target, ...extra });

describe('142: a token created with a quoted ability', () => {
  it('reads the quote as the token\'s own line, beside its keywords, and refuses a quote it cannot serve', () => {
    const pest = parseTokenSpec('Create a 1/1 black and green Pest creature token with "When this token dies, you gain 1 life."');
    expect(pest).toMatchObject({ kind: 'token', subtype: 'Pest', rulesText: 'When this token dies, you gain 1 life.' });
    const flier = parseTokenSpec('Create a 2/2 blue Bird creature token with flying and "Whenever this token attacks, create a Treasure token."');
    expect(flier.rulesText).toBe('Flying\nWhenever this token attacks, create a Treasure token.');
    expect(parseTokenSpec('Create a 0/1 white Spirit creature token with "Prevent all damage that would be dealt to this creature."')).toBe(null);
    expect(parseTokenSpec('Create a 1/1 Pest creature token with "Whenever this token florbles, snarf."')).toBe(null);
  });
  it('Beledros Witherbloom\'s Pest gains its controller 1 life when it dies', () => {
    const upkeep = compileAbilities(card('Beledros Witherbloom')).find(a => a.kind === 'triggered');
    const s = fourSeatState({ ai2Battlefield: [card('Beledros Witherbloom', 'ai2')] });
    const made = mutate(s, toMutations(upkeep, { controller: 'ai2', state: s, sourceCard: s.ai2Battlefield[0] }), 'ai2');
    const [pest] = tokensOf(made, 'ai2');
    expect(pest.rulesText).toMatch(/When this token dies, you gain 1 life\./);
    const bolt = card('Lightning Bolt', 'player');
    const done = settle(mutate(made, [{ type: 'DAMAGE_CREATURE', cardId: pest.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player'));
    expect(tokensOf(done, 'ai2')).toHaveLength(0);
    expect(done.ai2Life).toBe(41);
  });
  it('the Pest\'s death is not the Witch\'s: only the token\'s own trigger fires', () => {
    const witch = card('Sedgemoor Witch', 'ai2');
    const pest = { ...card('Grizzly Bears', 'ai2'), name: 'Pest Token', isToken: true, typeLine: 'Token Creature — Pest', rulesText: 'When this token dies, you gain 1 life.' };
    const s = fourSeatState({ ai2Battlefield: [witch, pest] });
    const bolt = card('Lightning Bolt', 'player');
    const hit = mutate(s, [{ type: 'DAMAGE_CREATURE', cardId: pest.instanceId, amount: 3, sourceCard: bolt, sourceName: bolt.name, sourceSide: 'player' }], 'player');
    expect(hit.stack.filter(i => /Sedgemoor/.test(i.card?.name || ''))).toEqual([]);
    expect(settle(hit).ai2Life).toBe(41);
  });
  it('the Wizard token pings each opponent when its controller casts a noncreature spell (Mage Siege)', () => {
    const siege = fixture.cards.find(c => c.name.startsWith('Lindblum'));
    const face = { ...card(siege.name, 'ai2'), ...siege.cardFaces[1], cardFaces: undefined };
    const [create] = spellEffects(face);
    const s = fourSeatState({});
    const made = mutate(s, toMutations(create, { controller: 'ai2', state: s, sourceCard: face }), 'ai2');
    expect(tokensOf(made, 'ai2')).toHaveLength(1);
    const opt = card('Opt', 'ai2');
    const done = settle(emitEvent(made, { type: 'cast', controller: 'ai2', subject: opt, payload: { castOrdinal: 1 } }, ctx).state);
    expect([done.playerLife, done.aiLife, done.ai3Life, done.ai2Life]).toEqual([39, 39, 39, 40]);
  });
  it('Freyalise\'s Elf Druid taps for {G}, and Fable\'s Goblin Shaman makes a Treasure when it attacks', () => {
    const freyalise = card("Freyalise, Llanowar's Fury", 'ai2');
    const plus = compileAbilities(freyalise).find(a => a.kind === 'loyalty');
    const s = fourSeatState({ ai2Battlefield: [freyalise] });
    const made = mutate(s, toMutations(plus, { controller: 'ai2', state: s, sourceCard: freyalise }), 'ai2');
    const [druid] = tokensOf(made, 'ai2');
    expect(getManaProduction(druid, { staticsMap: computeStatics(made) })).toBeTruthy();
    const fable = fixture.cards.find(c => c.name.startsWith('Fable'));
    const chapterOne = compileAbilities(card(fable.name, 'ai2')).find(a => a.kind === 'triggered');
    const withGoblin = mutate(fourSeatState({}), toMutations(chapterOne, { controller: 'ai2', state: fourSeatState({}) }), 'ai2');
    const [goblin] = tokensOf(withGoblin, 'ai2');
    const attacking = { ...withGoblin, ai2Battlefield: withGoblin.ai2Battlefield.map(c => ({ ...c, attacking: true, attackingPlayer: 'ai3', summoningSickness: false })) };
    const done = settle(emitEvent(attacking, { type: 'attack', controller: 'ai2', subject: attacking.ai2Battlefield[0], payload: { defender: 'ai3' } }, ctx).state);
    expect(tokensOf(done, 'ai2').filter(t => /Treasure/.test(t.typeLine || '')).length).toBe(1);
    expect(goblin.rulesText).toMatch(/Whenever this token attacks, create a Treasure token\./);
  });
});

describe('142: the temporary death-return grant', () => {
  const cast = (s, spellName, target, seat = 'ai2') => {
    const spell = card(spellName, seat);
    const [ability] = spellEffects(spell);
    return mutate(s, toMutations(ability, { controller: seat, state: s, sourceCard: spell, targetId: target.instanceId }), seat);
  };
  const kill = (s, target) => settle(mutate(s, [{ type: 'MOVE_CARD', cardId: target.instanceId, to: 'graveyard', destroy: true }], 'player'));
  it('Undying Malice returns the creature tapped with a +1/+1 counter', () => {
    const giant = card('Hill Giant', 'ai2');
    const done = kill(cast(fourSeatState({ ai2Battlefield: [giant] }), 'Undying Malice', giant), giant);
    const back = done.ai2Battlefield.find(c => c.name === 'Hill Giant');
    expect(back?.tapped).toBe(true);
    expect(back.counters['+1/+1']).toBe(1);
  });
  it('Supernatural Stamina pumps +2/+0 and returns it; Fake Your Own Death also makes a Treasure', () => {
    const bears = card('Grizzly Bears', 'ai2');
    const pumped = cast(fourSeatState({ ai2Battlefield: [bears] }), 'Supernatural Stamina', bears);
    expect(pumped.ai2Battlefield[0].tempPower).toBe(2);
    expect(kill(pumped, bears).ai2Battlefield.some(c => c.name === 'Grizzly Bears')).toBe(true);
    const faker = card('Grizzly Bears', 'ai2');
    const done = kill(cast(fourSeatState({ ai2Battlefield: [faker] }), 'Fake Your Own Death', faker), faker);
    expect(done.ai2Battlefield.some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(tokensOf(done, 'ai2').filter(t => /Treasure/.test(t.typeLine || ''))).toHaveLength(1);
  });
  it('the practice seat holds a death-return grant rather than casting it into an empty main phase', () => {
    const malice = card('Undying Malice', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [malice], aiBattlefield: [card('Swamp', 'ai'), card('Hill Giant', 'ai')], playerBattlefield: [card('Craterhoof Behemoth', 'player')] });
    expect((generateDummyActions(s).actions || []).some(a => a.cardId === malice.instanceId)).toBe(false);
  });
  it('Malakir Rebirth still costs 2 life and returns the creature', () => {
    const giant = card('Hill Giant', 'ai2');
    const granted = cast(fourSeatState({ ai2Battlefield: [giant] }), 'Malakir Rebirth // Malakir Mire', giant);
    expect(granted.ai2Life).toBe(38);
    expect(kill(granted, giant).ai2Battlefield.some(c => c.name === 'Hill Giant')).toBe(true);
  });
});

describe('142: a trigger an Aura or Equipment grants its creature', () => {
  it('Combat Research draws when its creature hits a player', () => {
    const host = attacker('Grizzly Bears', 'ai2', 'ai3');
    const s = combat({ ai2Battlefield: [host, card('Combat Research', 'ai2', { attachedTo: host.instanceId })], ai2Library: many('Island', 3, 'ai2') });
    const done = settle(resolveCombatDamageStep(s));
    expect(done.ai2Hand).toHaveLength(1);
  });
  it('Sticky Fingers makes a Treasure when its creature hits a player, and nothing for another creature', () => {
    const host = attacker('Grizzly Bears', 'ai2', 'ai3'), other = attacker('Hill Giant', 'ai2', 'ai3');
    const s = combat({ ai2Battlefield: [host, other, card('Sticky Fingers', 'ai2', { attachedTo: host.instanceId })] });
    const done = settle(resolveCombatDamageStep(s));
    expect(tokensOf(done, 'ai2').filter(t => /Treasure/.test(t.typeLine || ''))).toHaveLength(1);
  });
  it('Kaldra Compleat exiles the creature its creature dealt combat damage to', () => {
    const host = attacker('Hill Giant', 'ai2', 'ai3', { power: '8', toughness: '8', blockedBy: ['ai3_block'] });
    const blocker = card('Serra Angel', 'ai3', { instanceId: 'ai3_block', blocking: host.instanceId, keywords: ['Indestructible'] });
    const s = combat({ ai2Battlefield: [host, card('Kaldra Compleat', 'ai2', { attachedTo: host.instanceId })], ai3Battlefield: [blocker] });
    const done = settle(resolveCombatDamageStep(s));
    expect(done.ai3Exile.map(c => c.name)).toContain('Serra Angel');
  });
});

describe('142: review', () => {
  it('Security Bypass\'s "it connives" is not delivered to the Aura, and an Aura on another seat\'s creature pays nobody', () => {
    const host = attacker('Grizzly Bears', 'ai2', 'ai3');
    // (A nonland library: connive's counter lands only after a nonland discard.)
    const s = combat({ ai2Battlefield: [host, card('Security Bypass', 'ai2', { attachedTo: host.instanceId })], ai2Library: many('Hill Giant', 3, 'ai2') });
    const done = settle(resolveCombatDamageStep(s));
    expect(done.ai2Graveyard.filter(c => c.name === 'Hill Giant')).toHaveLength(0);
    expect(done.ai2Battlefield.find(c => c.name === 'Security Bypass').counters?.['+1/+1'] ?? 0).toBe(0);
    const theirs = attacker('Grizzly Bears', 'ai2', 'ai3');
    const t = combat({ ai2Battlefield: [theirs], aiBattlefield: [card('Combat Research', 'ai', { attachedTo: theirs.instanceId })], aiLibrary: many('Island', 3, 'ai') });
    expect(settle(resolveCombatDamageStep(t)).aiHand).toHaveLength(0);
  });
  it('Mari keeps her own combat-damage trigger (an Assassin herself), as does any class grant on a member', () => {
    const mari = attacker('Mari, the Killing Quill', 'ai2', 'ai3');
    expect(resolveCombatDamageStep(combat({ ai2Battlefield: [mari] })).stack.length).toBeGreaterThan(0);
    const knight = attacker('Grizzly Bears', 'ai2', 'ai3', { name: 'Probe Knight', typeLine: 'Creature — Human Knight',
      rulesText: 'Knights you control have "Whenever this creature deals combat damage to a player, draw a card."' });
    expect(resolveCombatDamageStep(combat({ ai2Battlefield: [knight] })).stack.length).toBeGreaterThan(0);
  });
  it('a grant to a commander hears a death while the commander is there, and nobody hears it without one (Agent of the Iron Throne)', () => {
    const heard = isCommander => {
      const agent = card('Agent of the Iron Throne', 'ai2'), bears = card('Grizzly Bears', 'ai2'), chief = { ...card('Hill Giant', 'ai2'), isCommander };
      const s = fourSeatState({ ai2Battlefield: [agent, bears, chief] });
      const died = mutate(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'player');
      return died.stack.some(i => /Agent of the Iron Throne/.test(i.card?.name || '')) || died.playerLife < s.playerLife;
    };
    expect([heard(true), heard(false)]).toEqual([true, false]);
  });
  it('a keyword list before a quote is read only when it is keywords; the attack is delivered after one', () => {
    const conditional = { ...card('Bear Umbra', 'ai2'), name: 'Probe Charm', rulesText: 'Enchant creature\nEnchanted creature has flying as long as you control an Island, and "Whenever this creature attacks, create a Treasure token."' };
    expect(compileAbilities(conditional).some(a => a.derived)).toBe(false);
    const vigilant = { ...card('Diamond Pick-Axe', 'ai2'), name: 'Probe Pick', rulesText: 'Equipped creature has vigilance and "Whenever this creature attacks, create a Treasure token."\nEquip {2}' };
    const host = attacker('Grizzly Bears', 'ai2', 'ai3');
    const s = fourSeatState({ ai2Battlefield: [host, { ...vigilant, attachedTo: host.instanceId }] });
    const done = settle(emitEvent(s, { type: 'attack', controller: 'ai2', subject: host, payload: { defender: 'ai3' } }, ctx).state);
    expect(tokensOf(done, 'ai2').filter(t => /Treasure/.test(t.typeLine || ''))).toHaveLength(1);
  });
  it('a token quote that grants a keyword is refused (it would read as the token\'s own)', () => {
    expect(parseTokenSpec('Create a 1/1 white Soldier creature token with "{T}: Target creature gains flying until end of turn."')).toBe(null);
  });
});

describe('142: review — seats and endings', () => {
  it('Kaldra\'s "exile that creature" does nothing once first strike killed it (not the enactor\'s)', () => {
    const host = attacker('Hill Giant', 'ai2', 'ai3', { power: '8', toughness: '8', keywords: ['First strike'], blockedBy: ['ai3_chump'] });
    const chump = card('Grizzly Bears', 'ai3', { instanceId: 'ai3_chump', blocking: host.instanceId });
    const s = combat({ ai2Battlefield: [host, card('Kaldra Compleat', 'ai2', { attachedTo: host.instanceId })], ai3Battlefield: [chump] });
    const done = settle(resolveCombatDamageStep(s));
    expect(done.ai3Graveyard.map(c => c.name)).toContain('Grizzly Bears');
    expect(done.ai3Exile || []).toEqual([]);
  });
  it('the practice seat answers removal aimed at its creature with a death-return grant', () => {
    const giant = card('Hill Giant', 'ai'), malice = card('Undying Malice', 'ai'), murder = card('Murder', 'player');
    const s = fourSeatState({ activePlayer: 'player', priorityPlayer: 'ai', aiHand: [malice], aiBattlefield: [card('Swamp', 'ai'), giant],
      stack: [{ instanceId: 'stack_murder', card: murder, controller: 'player', targetCardId: giant.instanceId, countered: false }] });
    const reply = generateDummyResponse(s);
    expect(reply.actions[0]).toMatchObject({ type: 'CAST_SPELL', cardId: malice.instanceId, targetCardId: giant.instanceId });
  });
  it('a helpful Aura goes only on the seat\'s own creature; with none it is held', () => {
    const research = card('Combat Research', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [research], aiBattlefield: [card('Island', 'ai'), card('Island', 'ai')], playerBattlefield: [card('Hill Giant', 'player')] });
    expect((generateDummyActions(s).actions || []).some(a => a.cardId === research.instanceId)).toBe(false);
  });
  it('the audit owns an Aura\'s delivered quote, and not a soulbond or class grant', () => {
    const research = card('Combat Research');
    expect(ownsStaticGrant({ ...research, rulesText: 'Enchanted creature has "Whenever this creature deals combat damage to a player, draw a card."' })).toBe(true);
    expect(hostQuotesServed('Enchanted creature has menace and "Whenever this creature deals combat damage to a player, create a Treasure token." (It can\'t be blocked except by two or more creatures. The token is an artifact with "{T}, Sacrifice this token: Add one mana of any color.")')).toBe(true);
    expect(hostQuotesServed('As long as Tandem Lookout is paired with another creature, each of those creatures has "Whenever this creature deals damage to an opponent, draw a card."')).toBe(false);
  });
});

describe('142: Circle of Power whole', () => {
  it('draws two, loses two, makes the Wizard, and pumps the Wizards with lifelink', () => {
    const circle = card('Circle of Power', 'ai2');
    // (A Wizard already there: the new token is made after the pump is aimed —
    // every line of a spell is emitted against the board it started on.)
    const mage = card('Grizzly Bears', 'ai2', { name: 'Probe Mage', typeLine: 'Creature — Human Wizard' });
    const s = fourSeatState({ ai2Library: many('Island', 4, 'ai2'), ai2Battlefield: [mage] });
    const item = { instanceId: 'stack_circle', card: circle, controller: 'ai2', targetCardId: null, countered: false };
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    expect(r.handled).toBe(true);
    const done = r.state;
    expect(done.ai2Hand).toHaveLength(2);
    expect(done.ai2Life).toBe(38);
    expect(tokensOf(done, 'ai2')).toHaveLength(1);
    expect(done.ai2Battlefield.find(c => c.name === 'Probe Mage').tempPower).toBe(1);
  });
});
