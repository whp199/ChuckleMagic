import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-returns-326.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { graveyardReturnShape } from '../graveyardReturns';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { pushSpellToStack } from '../events';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const enter = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
const cast = (s, spell, target) => drain(pushSpellToStack(s, { ...spellItem(spell, spell.owner), targetCardId: target.instanceId }).state);
const trigger = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered').at(-1);
const spellShape = name => graveyardReturnShape(compiledSpellEffects(card(name, 'ai'))[0]);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
// The chapter N trigger: N−1 lore counters, then one more.
const chapter = (s, who, saga, n) => drain(applyMutations({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === saga.instanceId ? { ...c, counters: { lore: n - 1 } } : c) },
  [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
const attack = (s, who, attacker) => drain(act({ ...s, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: attacker.instanceId, defender: foeOf(who) }] }));
const endStep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'end', phaseTriggersFiredFor: null }));
const HELIOD = 'Heliod, the Radiant Dawn // Heliod, the Warped Eclipse';

describe('the reads (EDHREC cluster 326)', () => {
  it('reads each return and its riders', () => {
    expect(trigger('Metamorphosis Fanatic').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'creature', targetMin: 0, entryCounters: { lifelink: 1 } }]);
    expect(trigger('Yuna, Hope of Spira').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'enchantment', targetMin: 0, entryCounter: 'finality' }]);
    expect(trigger('Gixian Puppeteer').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'creature', another: true, maxManaValue: 3 }]);
    expect(trigger('Salvation Engine').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'artifact', targetMin: 0 }]);
    expect(spellShape('Unnatural Restoration')).toMatchObject({ destination: 'hand', riders: [{ kind: 'proliferate' }] });
    expect(spellShape('Revive the Shire')).toMatchObject({ destination: 'hand', riders: [{ kind: 'token' }] });
    expect(spellShape("Sam's Desperate Rescue")).toMatchObject({ destination: 'hand', riders: [{ kind: 'ringTempts' }] });
    expect(trigger('Carmen, Cruel Skymarcher').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'permanent', maxManaValue: 'sourcePower', targetMin: 0 }]);
    expect(trigger('Guardian Scalelord').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'nonland permanent', maxManaValue: 'sourcePower' }]);
    expect(compileAbilities(card(HELIOD, 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'graveyardReturn', destination: 'hand', exceptSubtype: 'God' }]);
    expect(compileAbilities(card('Mudflat Village', 'ai')).at(-1).effects).toMatchObject([{ kind: 'graveyardReturn', destination: 'hand', subtypes: ['Bat', 'Lizard', 'Rat', 'Squirrel'] }]);
    expect(compileAbilities(card('Bladewing the Risen', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'permanent', subtypes: ['Dragon'], optional: true }]);
    expect(graveyardReturnShape(compileAbilities(card('Elspeth Conquers Death', 'ai')).filter(a => a.stage?.kind === 'chapter')[2])).toMatchObject({ filter: 'creature or planeswalker', entryCounterByType: { creature: '+1/+1', planeswalker: 'loyalty' } });
    expect(trigger("Moseo, Vein's New Dean").effects).toMatchObject([{ kind: 'graveyardReturn', targetMin: 0, maxManaValue: 'lifeGainedThisTurn' }]);
    expect(graveyardReturnShape(trigger('Spawnbed Protector'))).toMatchObject({ destination: 'hand', filter: 'creature', subtypes: ['Eldrazi'], targetMin: 0, riders: [{ kind: 'token' }] });
  });
});

describe('graveyard returns (EDHREC cluster 326)', () => {
  it.each(ENGINE)('%s: Metamorphosis Fanatic returns its best creature card with a lifelink counter', who => {
    const fanatic = card('Metamorphosis Fanatic', who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [fanatic], [who + 'Graveyard']: [bears, giant] }), who, fanatic));
    expect(on(s, who, giant).counters.lifelink).toBe(1);
    expect(hasKeywordWithStatics(on(s, who, giant), 'lifelink', computeStatics(s))).toBe(true);
    expect(s[who + 'Graveyard'].map(c => c.instanceId)).toEqual([bears.instanceId]);
  });

  it.each(ENGINE)('%s: Metamorphosis Fanatic with no creature card returns nothing and nothing fizzles', who => {
    const fanatic = card('Metamorphosis Fanatic', who), forest = card('Forest', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [fanatic], [who + 'Graveyard']: [forest] }), who, fanatic));
    expect(s.stack).toHaveLength(0);
    expect(s[who + 'Graveyard'].map(c => c.instanceId)).toEqual([forest.instanceId]);
    expect(s.logHistory.some(l => /Fizzle/.test(l) && /Metamorphosis Fanatic/.test(l))).toBe(false);
  });

  it.each(ENGINE)("%s: Yuna's end step returns an enchantment with a finality counter, exiled when destroyed", who => {
    const arena = card('Phyrexian Arena', who);
    const s = drain(beginPhaseTriggers({ ...board(who, { [who + 'Battlefield']: [card('Yuna, Hope of Spira', who)], [who + 'Graveyard']: [arena] }), currentPhase: 'end', phaseTriggersFiredFor: null }));
    expect(on(s, who, arena).counters.finality).toBe(1);
    const gone = applyMutations(s, [{ type: 'MOVE_CARD', cardId: arena.instanceId, to: 'graveyard', destroy: true }], foeOf(who));
    expect(gone[who + 'Exile'].some(c => c.instanceId === arena.instanceId)).toBe(true);
    expect(gone[who + 'Graveyard'].some(c => c.instanceId === arena.instanceId)).toBe(false);
  });

  it.each(ENGINE)('%s: Gixian Puppeteer returns another creature card of mana value 3 or less', who => {
    const puppeteer = card('Gixian Puppeteer', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [puppeteer], [who + 'Graveyard']: [giant, bears] });
    const s = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: puppeteer.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    expect(on(s, who, bears)).toBeTruthy();
    expect(on(s, who, giant)).toBeUndefined();
    expect(s[who + 'Graveyard'].some(c => c.instanceId === puppeteer.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: a crewed Salvation Engine attacks and returns an artifact card', who => {
    const engine = card('Salvation Engine', who), stone = card('Mind Stone', who);
    const s0 = applyMutations(board(who, { [who + 'Battlefield']: [engine], [who + 'Graveyard']: [stone] }), [{ type: 'BECOME_CREATURE', cardIds: [engine.instanceId], sourceName: 'Salvation Engine' }], who);
    const s = drain(act({ ...s0, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: engine.instanceId, defender: foeOf(who) }] }));
    expect(on(s, who, stone)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Unnatural Restoration returns a card to hand and proliferates", who => {
    const spell = card('Unnatural Restoration', who), bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who, { counters: { '+1/+1': 1 } });
    const s = cast(board(who, { [who + 'Battlefield']: [elves], [who + 'Graveyard']: [bears] }), spell, bears);
    expect(s[who + 'Hand'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(on(s, who, elves).counters['+1/+1']).toBe(2);
    expect(s[who + 'Graveyard'].some(c => c.name === 'Unnatural Restoration')).toBe(true);
  });

  it.each(ENGINE)('%s: Revive the Shire returns a card and makes a Food; the Ring tempts after Sam\'s Desperate Rescue', who => {
    const shire = card('Revive the Shire', who), stone = card('Mind Stone', who);
    const s = cast(board(who, { [who + 'Graveyard']: [stone] }), shire, stone);
    expect(s[who + 'Hand'].some(c => c.instanceId === stone.instanceId)).toBe(true);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Food/.test(c.name))).toHaveLength(1);
    const rescue = card("Sam's Desperate Rescue", who), bears = card('Grizzly Bears', who);
    const t = cast(board(who, { [who + 'Battlefield']: [card('Llanowar Elves', who)], [who + 'Graveyard']: [bears] }), rescue, bears);
    expect(t[who + 'Hand'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect((t.emblems || []).find(e => e.kind === 'theRing' && e.controller === who)?.tempted).toBe(1);
  });

  it.each(ENGINE)("%s: the riders wait for the return — a spell whose card left resolves nothing", who => {
    const spell = card('Revive the Shire', who), stone = card('Mind Stone', who);
    const pending = pushSpellToStack(board(who, { [who + 'Graveyard']: [stone] }), { ...spellItem(spell, who), targetCardId: stone.instanceId }).state;
    const s = drain(applyMutations(pending, [{ type: 'MOVE_CARD', cardId: stone.instanceId, to: 'exile' }], who));
    expect(s[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
    expect(s[who + 'Hand'].some(c => c.instanceId === stone.instanceId)).toBe(false);
  });
});

describe('more graveyard returns (EDHREC cluster 326)', () => {
  it.each(ENGINE)("%s: Carmen's attack returns a permanent card of mana value up to its power, and not one above it", who => {
    const carmen = card('Carmen, Cruel Skymarcher', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = attack(board(who, { [who + 'Battlefield']: [carmen], [who + 'Graveyard']: [giant, bears] }), who, carmen);
    expect(on(s, who, bears)).toBeTruthy();
    expect(on(s, who, giant)).toBeUndefined();
    const big = { ...carmen, counters: { '+1/+1': 2 } };
    const t = attack(board(who, { [who + 'Battlefield']: [big], [who + 'Graveyard']: [giant, bears] }), who, big);
    expect(on(t, who, giant)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Guardian Scalelord's attack returns a nonland permanent card of mana value up to its power", who => {
    const lord = card('Guardian Scalelord', who), stone = card('Mind Stone', who), forest = card('Forest', who), giant = card('Hill Giant', who);
    const s = attack(board(who, { [who + 'Battlefield']: [lord], [who + 'Graveyard']: [forest, giant, stone] }), who, lord);
    expect(on(s, who, stone)).toBeTruthy();
    expect(on(s, who, forest)).toBeUndefined();
    expect(on(s, who, giant)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Heliod returns an enchantment card that isn't a God", who => {
    const heliod = card(HELIOD, who), arena = card('Phyrexian Arena', who), god = card('Purphoros, God of the Forge', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [heliod], [who + 'Graveyard']: [god, arena] }), who, heliod));
    expect(s[who + 'Hand'].some(c => c.instanceId === arena.instanceId)).toBe(true);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === god.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Mudflat Village returns a Rat card, not a Bear", who => {
    const village = card('Mudflat Village', who), rat = card('Pack Rat', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [village], [who + 'Graveyard']: [bears, rat], [who + 'ManaPool']: pool({ B: 1, C: 1 }) });
    const ability = compileAbilities(village).at(-1);
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: village.instanceId, abilityId: ability.id, targetCardId: rat.instanceId }));
    expect(s[who + 'Hand'].some(c => c.instanceId === rat.instanceId)).toBe(true);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === village.instanceId)).toBe(true);
    const refused = act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: village.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    expect(refused[who + 'Graveyard'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(refused[who + 'Battlefield'].some(c => c.instanceId === village.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Bladewing returns a Dragon permanent card", who => {
    const bladewing = card('Bladewing the Risen', who), shivan = card('Shivan Dragon', who), giant = card('Hill Giant', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [bladewing], [who + 'Graveyard']: [giant, shivan] }), who, bladewing));
    expect(on(s, who, shivan)).toBeTruthy();
    expect(on(s, who, giant)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Elspeth Conquers Death's third chapter returns a planeswalker with a loyalty counter, a creature with a +1/+1 counter", who => {
    const saga = card('Elspeth Conquers Death', who), jace = card('Jace Beleren', who);
    const s = chapter(board(who, { [who + 'Battlefield']: [saga], [who + 'Graveyard']: [jace] }), who, saga, 3);
    expect(on(s, who, jace).counters.loyalty).toBe(4);
    const saga2 = card('Elspeth Conquers Death', who), angel = card('Serra Angel', who);
    const t = chapter(board(who, { [who + 'Battlefield']: [saga2], [who + 'Graveyard']: [angel] }), who, saga2, 3);
    expect(on(t, who, angel).counters['+1/+1']).toBe(1);
  });

  it.each(ENGINE)("%s: Moseo returns a creature card of mana value up to the life gained this turn", who => {
    const moseo = card("Moseo, Vein's New Dean", who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [moseo], [who + 'Graveyard']: [giant, bears], lifeGainedThisTurn: { [who]: 3 } });
    const s = endStep(s0);
    expect(on(s, who, bears)).toBeTruthy();
    expect(on(s, who, giant)).toBeUndefined();
    const none = endStep({ ...s0, lifeGainedThisTurn: {} });
    expect(on(none, who, bears)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Spawnbed Protector returns an Eldrazi creature card and makes two Scions, with or without one", who => {
    const protector = card('Spawnbed Protector', who), reshaper = card('Matter Reshaper', who), bears = card('Grizzly Bears', who);
    const s = endStep(board(who, { [who + 'Battlefield']: [protector], [who + 'Graveyard']: [bears, reshaper] }));
    expect(s[who + 'Hand'].some(c => c.instanceId === reshaper.instanceId)).toBe(true);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Scion/.test(c.name))).toHaveLength(2);
    const t = endStep(board(who, { [who + 'Battlefield']: [card('Spawnbed Protector', who)], [who + 'Graveyard']: [bears] }));
    expect(t[who + 'Battlefield'].filter(c => c.isToken && /Scion/.test(c.name))).toHaveLength(2);
    expect(t[who + 'Graveyard'].some(c => c.instanceId === bears.instanceId)).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 326)', () => {
  it("chooses Metamorphosis Fanatic's target, or none", () => {
    const fanatic = card('Metamorphosis Fanatic', 'player'), giant = card('Hill Giant', 'player');
    const s0 = human(board('player', { playerHand: [fanatic], playerGraveyard: [giant] }), 'player');
    const pending = enter(s0, 'player', fanatic);
    expect(pending.pendingZoneTarget).toBeTruthy();
    const chosen = drain(chooseZoneTriggerTarget(pending, [giant.instanceId]));
    expect(on(chosen, 'player', giant).counters.lifelink).toBe(1);
    const declined = drain(chooseZoneTriggerTarget(pending, []));
    expect(declined.playerGraveyard.map(c => c.instanceId)).toEqual([giant.instanceId]);
    expect(declined.stack).toHaveLength(0);
  });

  it('proliferates by choice after Unnatural Restoration returns the card', () => {
    const spell = card('Unnatural Restoration', 'player'), bears = card('Grizzly Bears', 'player'), elves = card('Llanowar Elves', 'player', { counters: { '+1/+1': 1 } });
    const s = cast(human(board('player', { playerBattlefield: [elves], playerGraveyard: [bears] }), 'player'), spell, bears);
    expect(s.playerHand.some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(s.pendingResolutionChoice).toMatchObject({ resumeKey: 'proliferate', who: 'player' });
  });
});
