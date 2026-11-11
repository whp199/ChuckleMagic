// EDHREC cluster 534 — Werewolves. Day and night (CR 730): the game starts
// with neither; a daybound permanent makes it day; at each untap step the
// previous turn's active player's spells decide the change (none: day becomes
// night; two or more: night becomes day); a daybound permanent shows its
// front while it's day and its back while it's night, and transforms no
// other way (CR 702.145). The older Werewolves are upkeep triggers that read
// the previous turn's spells. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-werewolves-534.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, activatableAbilities, compiledSpellEffects, optionalLootShape, soleHandBottomDraw } from '../abilities';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { runStateBasedActions } from '../sba';
import { effectiveStats } from '../statics';
import { dayboundCard, hasDaybound, hasNightbound, isDayNightBound, becomesDayOnEntry, settleDayNight, becomeDayNight, untapDayNight } from '../dayNight';
import { boardTriggerConditionHolds } from '../boardTriggerConditions';
import { progressPhase } from '../../services/gameEngine';
import { toScenario } from '../../services/scenario';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_ww_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const cast = (s, who, c, targetCardId) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...(targetCardId ? { targetCardId } : {}) }));
const ENGINE = SEATS.filter(s => s !== 'player');
const after = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
// Every seat has a library, so the turns between draw without decking.
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
// Step to the beginning of `seat`'s next upkeep, and raise its triggers.
const toUpkeep = (s, seat) => {
  let n = s;
  for (let i = 0; i < 40 && !(n.activePlayer === seat && n.currentPhase === 'upkeep' && n !== s); i++) n = progressPhase(n);
  expect([n.activePlayer, n.currentPhase]).toEqual([seat, 'upkeep']);
  return beginPhaseTriggers(n, ctx);
};
const shown = (s, who) => s[who + 'Battlefield'].filter(c => /\bCreature\b/.test(c.typeLine)).map(c => [c.name, effectiveStats(s, c).power, effectiveStats(s, c).toughness]);

describe('Daybound and nightbound (EDHREC cluster 534)', () => {
  it('reads the keyword on each face, and the card as one the day and the night turn over', () => {
    const liberator = card('Outland Liberator', 'ai'), loner = card('Ill-Tempered Loner', 'ai'), back = { ...liberator, ...liberator.cardFaces[1] };
    // A bare keyword line, like "Trample": the compiler leaves it to the rung that reads the keyword.
    expect(compileAbilities(liberator).map(a => [a.kind, a.raw])).toEqual([['activated', '{1}, Sacrifice this creature: Destroy target artifact or enchantment.'], ['spell', 'Daybound']]);
    expect(compileAbilities(back).at(-1)).toMatchObject({ kind: 'spell', raw: 'Nightbound' });
    expect([hasDaybound(liberator), hasNightbound(liberator), hasDaybound(back), hasNightbound(back), isDayNightBound(loner)]).toEqual([true, false, false, true, true]);
    expect([dayboundCard(liberator), dayboundCard(loner), dayboundCard(card('Duskwatch Recruiter', 'ai')), dayboundCard(card('Grizzly Bears', 'ai'))]).toEqual([true, true, false, false]);
    expect([isDayNightBound(card('Duskwatch Recruiter', 'ai')), isDayNightBound(card('The Celestus', 'ai'))]).toEqual([false, false]);
  });

  it.each(ENGINE)('%s: the game has neither until Outland Liberator enters — then it is day; a turn without a spell brings night and Frenzied Trapbreaker', who => {
    const liberator = card('Outland Liberator', who);
    const s = table(who, { [who + 'Hand']: [liberator], [who + 'ManaPool']: pool({ G: 2 }) });
    expect(s.dayNight).toBeUndefined();
    const day = cast(s, who, liberator);
    expect([day.dayNight, shown(day, who)]).toEqual(['day', [['Outland Liberator // Frenzied Trapbreaker', 2, 2]]]);
    expect(logged(day, /^\[Day\/Night\] It becomes day \("Outland Liberator"\)\.$/)).toBe(true);
    // Its controller cast one spell this turn: the next untap step changes nothing.
    const next = after(who), third = after(next);
    const still = toUpkeep(day, next);
    expect([still.dayNight, still.spellsCastLastTurn[who], names(still[who + 'Battlefield'])]).toEqual(['day', 1, ['Outland Liberator // Frenzied Trapbreaker']]);
    // The next player casts nothing: as the turn after theirs begins, it becomes night.
    const night = toUpkeep(still, third);
    expect([night.dayNight, night.spellsCastLastTurn, shown(night, who)]).toEqual(['night', undefined, [['Frenzied Trapbreaker', 3, 3]]]);
    expect(logged(night, new RegExp(`^\\[Day/Night\\] ${next.toUpperCase()} cast no spells last turn — it becomes night\\.$`))).toBe(true);
    expect(logged(night, /^\[Transform\] "Outland Liberator \/\/ Frenzied Trapbreaker" transforms into "Frenzied Trapbreaker" — it is night\.$/)).toBe(true);
    expect([night.dayNightTurned, fallback(night)]).toEqual([undefined, false]);
    // The back face is the permanent now: nightbound, and its attack trigger.
    expect(compileAbilities(night[who + 'Battlefield'][0]).map(a => [a.kind, a.trigger || a.raw])).toEqual([['activated', '{1}, Sacrifice this creature: Destroy target artifact or enchantment.'], ['triggered', 'Whenever this creature attacks'], ['spell', 'Nightbound']]);
  });

  it.each(ENGINE)('%s: at night, one spell is not enough — two by the turn\'s own player bring the day and the front face back', who => {
    const loner = card('Ill-Tempered Loner', who, { transformFaceIndex: 0 }), bolt = card('Lightning Bolt', who), shock = card('Shock', who), late = card('Shock', who);
    const foe = after(who);
    const s = runStateBasedActions({ ...table(who, { [who + 'Battlefield']: [loner], [who + 'Hand']: [bolt, shock, late], [who + 'ManaPool']: pool({ R: 3 }) }), dayNight: 'night' });
    expect([s.dayNight, shown(s, who)]).toEqual(['night', [['Howlpack Avenger', 4, 4]]]);
    const one = toUpkeep(cast(s, who, bolt, foe), foe);
    expect([one.dayNight, one.spellsCastLastTurn[who], names(one[who + 'Battlefield'])]).toEqual(['night', 1, ['Howlpack Avenger']]);
    const two = toUpkeep(cast(cast(cast(s, who, bolt, foe), who, shock, foe), who, late, foe), foe);
    expect([two.dayNight, two.spellsCastLastTurn[who], shown(two, who)]).toEqual(['day', 3, [['Ill-Tempered Loner // Howlpack Avenger', 3, 3]]]);
    expect(logged(two, new RegExp(`^\\[Day/Night\\] ${who.toUpperCase()} cast 3 spells last turn — it becomes day\\.$`))).toBe(true);
    expect(logged(two, /^\[Transform\] "Howlpack Avenger" transforms into "Ill-Tempered Loner \/\/ Howlpack Avenger" — it is day\.$/)).toBe(true);
  });

  it.each(ENGINE)('%s: only the spells of the player whose turn it was count — an opponent\'s two instants in that turn do not bring the day', who => {
    const loner = card('Ill-Tempered Loner', who), foe = after(who), bolt = card('Lightning Bolt', foe), shock = card('Shock', foe);
    const s = runStateBasedActions({ ...table(who, { [who + 'Battlefield']: [loner], [foe + 'Hand']: [bolt, shock], [foe + 'ManaPool']: pool({ R: 2 }) }), dayNight: 'night' });
    const done = toUpkeep(cast(cast(s, foe, bolt, who), foe, shock, who), foe);
    expect([done.dayNight, done.spellsCastLastTurn, names(done[who + 'Battlefield'])]).toEqual(['night', { player: 0, ai: 0, ai2: 0, ai3: 0, [foe]: 2 }, ['Howlpack Avenger']]);
  });

  it.each(ENGINE)('%s: cast while it is night, Kessig Naturalist enters transformed, as Lord of the Ulvenwald', who => {
    const naturalist = card('Kessig Naturalist', who), bears = card('Grizzly Bears', who);
    const s = { ...table(who, { [who + 'Hand']: [naturalist], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 1, G: 1 }) }), dayNight: 'night' };
    const done = cast(s, who, naturalist);
    expect(done[who + 'Battlefield'].map(c => [c.name, c.transformFaceIndex ?? 0, c.transformCount ?? 0])).toEqual([['Grizzly Bears', 0, 0], ['Lord of the Ulvenwald', 1, 0]]);
    expect(logged(done, /^"Kessig Naturalist" enters transformed as "Lord of the Ulvenwald" — it is night\.$/)).toBe(true);
    expect([done.dayNight, fallback(done)]).toEqual(['night', false]);
  });

  it('a nightbound permanent alone makes it night, and a daybound one beside it makes it day instead (CR 702.145d, g)', () => {
    const back = card('Outland Liberator', 'ai'), turned = { ...back, ...back.cardFaces[1], name: 'Frenzied Trapbreaker', transformFaceIndex: 1, transformFront: { name: back.name, typeLine: back.typeLine, rulesText: back.rulesText, manaCost: back.manaCost, cmc: back.cmc, power: back.power, toughness: back.toughness, colors: back.colors, keywords: back.keywords } };
    const alone = runStateBasedActions(table('ai', { aiBattlefield: [turned] }));
    expect([alone.dayNight, names(alone.aiBattlefield)]).toEqual(['night', ['Frenzied Trapbreaker']]);
    const both = runStateBasedActions(table('ai', { aiBattlefield: [turned], ai2Battlefield: [card('Ill-Tempered Loner', 'ai2')] }));
    expect([both.dayNight, names(both.aiBattlefield), names(both.ai2Battlefield)]).toEqual(['day', ['Outland Liberator // Frenzied Trapbreaker'], ['Ill-Tempered Loner // Howlpack Avenger']]);
  });

  it('transforms no other way: Moonmist turns the older Human Werewolf and leaves the daybound one (CR 702.145b)', () => {
    const liberator = card('Outland Liberator', 'ai'), recruiter = card('Duskwatch Recruiter', 'ai'), moonmist = card('Moonmist', 'ai');
    const s = runStateBasedActions(table('ai', { aiBattlefield: [liberator, recruiter], aiHand: [moonmist], aiManaPool: pool({ G: 2 }) }));
    const done = cast(s, 'ai', moonmist);
    expect([done.dayNight, names(done.aiBattlefield)]).toEqual(['day', ['Outland Liberator // Frenzied Trapbreaker', 'Krallenhorde Howler']]);
    expect(logged(done, /^"Outland Liberator \/\/ Frenzied Trapbreaker" can't transform — only day and night turn it\.$/)).toBe(true);
    // The applier itself refuses, whatever asks.
    const direct = applyMutations(s, [{ type: 'TRANSFORM', cardId: liberator.instanceId }], 'ai', {});
    expect(names(direct.aiBattlefield)).toEqual(['Outland Liberator // Frenzied Trapbreaker', 'Duskwatch Recruiter // Krallenhorde Howler']);
  });

  it('a daybound creature that has lost its abilities (Darksteel Mutation) neither makes it day nor turns over', () => {
    const liberator = card('Outland Liberator', 'ai'), mutation = card('Darksteel Mutation', 'ai2', { attachedTo: liberator.instanceId, attachedAt: 3 });
    const s = runStateBasedActions(table('ai', { aiBattlefield: [liberator], ai2Battlefield: [mutation] }));
    expect(s.dayNight).toBeUndefined();
    const night = runStateBasedActions({ ...s, dayNight: 'night' });
    expect(names(night.aiBattlefield)).toEqual(['Outland Liberator // Frenzied Trapbreaker']);
  });

  it('"it becomes day" while it is day changes nothing; from neither it is not day becoming night; the untap check waits for a designation', () => {
    const s = table('ai', { aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(untapDayNight(s, 'player', 0)).toEqual({ state: s, transformed: [], changed: false });
    const day = becomeDayNight(s, 'day');
    expect([day.state.dayNight, day.changed, day.transformed]).toEqual(['day', false, []]);
    expect(becomeDayNight(day.state, 'day').state).toBe(day.state);
    const night = becomeDayNight(day.state, 'night');
    expect([night.state.dayNight, night.changed]).toEqual(['night', true]);
    expect(settleDayNight(night.state)).toEqual({ state: night.state, transformed: [], changed: false });
  });

  it('day or night, last turn\'s casts and a change not yet raised survive a save, a seat\'s view and a scenario capture', () => {
    const liberator = card('Outland Liberator', 'ai2');
    const s = { ...table('ai2', { ai2Battlefield: [liberator] }), dayNight: 'night', spellsCastLastTurn: { player: 0, ai: 2, ai2: 1, ai3: 0 },
      dayNightTurned: { changed: true, transformed: [liberator.instanceId] } };
    const saved = JSON.parse(JSON.stringify(s));
    expect([saved.dayNight, saved.spellsCastLastTurn, saved.dayNightTurned]).toEqual(['night', s.spellsCastLastTurn, s.dayNightTurned]);
    const view = viewFor(s, 'ai2');
    expect([view.dayNight, view.spellsCastLastTurn, view.dayNightTurned.transformed[0].startsWith('ai_')]).toEqual(['night', { player: 0, ai: 1, ai2: 2, ai3: 0 }, true]);
    expect(fromView(view, 'ai2')).toEqual(s);
    const captured = toScenario(s);
    expect([captured.dayNight, captured.spellsCastLastTurn, captured.dayNightTurned]).toEqual(['night', s.spellsCastLastTurn, s.dayNightTurned]);
  });
});

describe('The older Werewolves — "if no spells were cast last turn" (EDHREC cluster 534)', () => {
  const upkeepOf = c => compileAbilities(c).find(a => a.kind === 'triggered' && /upkeep/.test(a.trigger));
  const stackOf = s => s.stack.map(i => [i.card.name, i.controller]);
  // `seat` casts `n` instants at `at` in the step it is in.
  const castInstants = (s, seat, n, at) => {
    const spells = Array.from({ length: n }, (_, i) => card(i % 2 ? 'Shock' : 'Lightning Bolt', seat));
    return spells.reduce((st, spell) => cast(st, seat, spell, at), { ...s, [seat + 'Hand']: spells, [seat + 'ManaPool']: pool({ R: n }) });
  };

  it('reads each face\'s upkeep trigger as an intervening if on the previous turn\'s casts, and the transform as its effect', () => {
    const recruiter = card('Duskwatch Recruiter', 'ai'), mayor = card('Mayor of Avabruck', 'ai');
    expect(upkeepOf(recruiter)).toMatchObject({ trigger: 'At the beginning of each upkeep', interveningIf: { kind: 'boardTrigger', condition: 'noSpellsLastTurn' }, effects: [{ kind: 'transformSelf', subjectName: 'this creature' }] });
    expect(upkeepOf({ ...recruiter, ...recruiter.cardFaces[1] })).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'twoSpellsLastTurn' }, effects: [{ kind: 'transformSelf' }] });
    expect([upkeepOf(mayor).interveningIf.condition, upkeepOf({ ...mayor, ...mayor.cardFaces[1] }).interveningIf.condition]).toEqual(['noSpellsLastTurn', 'twoSpellsLastTurn']);
    expect(boardTriggerConditionHolds('noSpellsLastTurn', { state: {}, controller: 'ai' })).toBe(true);
    expect(boardTriggerConditionHolds('noSpellsLastTurn', { state: { spellsCastLastTurn: { player: 0, ai2: 1 } }, controller: 'ai' })).toBe(false);
    expect(boardTriggerConditionHolds('twoSpellsLastTurn', { state: { spellsCastLastTurn: { player: 1, ai2: 1 } }, controller: 'ai' })).toBe(false);
    expect(boardTriggerConditionHolds('twoSpellsLastTurn', { state: { spellsCastLastTurn: { player: 0, ai2: 2 } }, controller: 'ai' })).toBe(true);
  });

  it.each(ENGINE)('%s: Duskwatch Recruiter — after a turn without a spell it transforms at the next upkeep, anyone\'s; a player casting two brings it back; one spell moves neither face', who => {
    const recruiter = card('Duskwatch Recruiter', who), next = after(who), third = after(next), fourth = after(third);
    const s = table(who, { [who + 'Battlefield']: [recruiter] });
    const up = toUpkeep(s, next);
    expect([up.spellsCastLastTurn, stackOf(up)]).toEqual([undefined, [['Duskwatch Recruiter // Krallenhorde Howler Upkeep Trigger', who]]]);
    const howler = drain(up);
    expect([shown(howler, who), howler.stack.length, fallback(howler)]).toEqual([[['Krallenhorde Howler', 3, 3]], 0, false]);
    expect(logged(howler, /^\[Transform\] "Duskwatch Recruiter \/\/ Krallenhorde Howler" transforms into "Krallenhorde Howler"\.$/)).toBe(true);
    // The player whose upkeep it is casts two instants this turn.
    const up2 = toUpkeep(castInstants(howler, next, 2, who), third);
    expect([up2.spellsCastLastTurn[next], stackOf(up2)]).toEqual([2, [['Krallenhorde Howler Upkeep Trigger', who]]]);
    const back = drain(up2);
    expect([shown(back, who), back.stack.length]).toEqual([[['Duskwatch Recruiter // Krallenhorde Howler', 2, 2]], 0]);
    // One spell: "no spells" is false and "two or more" is false — nothing triggers.
    const up3 = toUpkeep(castInstants(back, third, 1, who), fourth);
    expect([up3.spellsCastLastTurn[third], up3.stack.length, names(up3[who + 'Battlefield'])]).toEqual([1, 0, ['Duskwatch Recruiter // Krallenhorde Howler']]);
  });

  it.each(ENGINE)('%s: "a player cast two or more spells" is one player\'s two — two players casting one each leave Howlpack Alpha as it is', who => {
    const mayor = card('Mayor of Avabruck', who), next = after(who), third = after(next);
    const alpha = drain(toUpkeep(table(who, { [who + 'Battlefield']: [mayor] }), next));
    expect(shown(alpha, who)).toEqual([['Howlpack Alpha', 3, 3]]);
    const split = toUpkeep(castInstants(castInstants(alpha, next, 1, who), third, 1, who), third);
    expect([split.spellsCastLastTurn[next], split.spellsCastLastTurn[third], split.stack.length, names(split[who + 'Battlefield'])]).toEqual([1, 1, 0, ['Howlpack Alpha']]);
  });

  it.each(ENGINE)('%s: Huntmaster of the Fells — a Wolf and 2 life as it enters, and again as it transforms back from Ravager of the Fells', who => {
    const huntmaster = card('Huntmaster of the Fells', who), next = after(who), third = after(next), fourth = after(third);
    const entered = cast(table(who, { [who + 'Hand']: [huntmaster], [who + 'ManaPool']: pool({ R: 2, G: 2 }) }), who, huntmaster);
    expect([shown(entered, who), entered[who + 'Life']]).toEqual([[['Huntmaster of the Fells // Ravager of the Fells', 2, 2], ['Wolf Token', 2, 2]], 42]);
    // Its controller cast it this turn: nothing at the next upkeep. The turn after is silent: it transforms.
    const quiet = toUpkeep(toUpkeep(entered, next), third);
    expect(stackOf(quiet)).toEqual([['Huntmaster of the Fells // Ravager of the Fells Upkeep Trigger', who]]);
    const ravager = drain(quiet);
    expect(shown(ravager, who)).toEqual([['Ravager of the Fells', 4, 4], ['Wolf Token', 2, 2]]);
    // Ravager's own "transforms into Ravager of the Fells" trigger is on the stack — its two-target damage is not read.
    expect(stackOf(ravager)).toEqual([['Ravager of the Fells Transform Trigger', who]]);
    const cleared = { ...ravager, stack: [] };
    const loud = toUpkeep(castInstants(cleared, third, 2, next), fourth);
    expect(stackOf(loud)).toEqual([['Ravager of the Fells Upkeep Trigger', who]]);
    const again = drain(loud);
    expect([shown(again, who), again[who + 'Life'], again.stack.length, fallback(again)]).toEqual([[['Huntmaster of the Fells // Ravager of the Fells', 2, 2], ['Wolf Token', 2, 2], ['Wolf Token', 2, 2]], 44, 0, false]);
    expect(logged(again, /^\[Trigger\] "Huntmaster of the Fells \/\/ Ravager of the Fells" transforms — Huntmaster of the Fells \/\/ Ravager of the Fells trigger\(s\) go on the Stack\.$/)).toBe(true);
  });
});

describe('Day and night on other cards — "it becomes day", "it becomes night" (EDHREC cluster 534)', () => {
  const switchOf = c => activatableAbilities(c).find(a => a.effects.some(e => e.kind === 'becomeDayNight'));
  const dayNightOf = c => compileAbilities(c).find(a => a.kind === 'triggered' && /day becomes night/.test(a.trigger));
  const stackOf = s => s.stack.map(i => [i.card.name, i.controller]);
  const before = who => SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length];
  const bare = e => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'raw'));

  it('reads the entry line, The Celestus\'s switch and its loot behind a life gain, and Tovolar\'s upkeep; the two sorceries stay unread past "it becomes night"', () => {
    const celestus = card('The Celestus', 'ai'), tovolar = card('Tovolar, Dire Overlord', 'ai');
    expect(['The Celestus', 'Vadrik, Astral Archmage', 'Firmament Sage', 'Sunstreak Phoenix', 'Outland Liberator', 'Grizzly Bears'].map(n => becomesDayOnEntry(card(n, 'ai')))).toEqual([true, true, true, true, false, false]);
    expect([switchOf(celestus).effects.map(bare), switchOf(celestus).timing]).toEqual([[{ kind: 'becomeDayNight', to: 'other' }], 'sorcery']);
    expect([dayNightOf(celestus).trigger, optionalLootShape(dayNightOf(celestus))]).toEqual(['Whenever day becomes night or night becomes day', { audience: 'own', draw: 1, loot: true, gainFirst: 1 }]);
    const upkeep = compileAbilities(tovolar).find(a => /upkeep/.test(a.trigger || ''));
    expect([upkeep.interveningIf, upkeep.effects.map(bare)]).toEqual([{ kind: 'boardTrigger', condition: 'eitherTypeCountAtLeast', params: { min: 3, types: ['Wolf', 'Werewolf'] } },
      [{ kind: 'becomeDayNight', to: 'night' }, { kind: 'transformAnyNumber', subtypes: ['Human', 'Werewolf'] }]]);
    // Into the Night: the night, then Valakut Awakening's choice with the cards discarded.
    const night = card('Into the Night', 'ai');
    expect(compiledSpellEffects(night)[0].effects.map(bare)).toEqual([{ kind: 'becomeDayNight', to: 'night' }, { kind: 'handBottomDraw', plus: 1, discard: true }]);
    expect(soleHandBottomDraw(compiledSpellEffects(night))).toMatchObject({ kind: 'handBottomDraw', plus: 1, discard: true, first: { kind: 'becomeDayNight', to: 'night' } });
    // Unnatural Moonrise's quoted trigger until end of turn is not read: a spell with an unread effect refuses whole.
    expect(compileAbilities(card('Unnatural Moonrise', 'ai'))[0].effects.map(e => e.kind)).toEqual(['becomeDayNight', 'unparsed']);
    expect(compiledSpellEffects(card('Unnatural Moonrise', 'ai'))).toEqual([]);
  });

  it.each(ENGINE)('%s: Into the Night — it becomes night, the spare lands and uncastable cards are discarded, and that many plus one are drawn', who => {
    const spell = card('Into the Night', who), loner = card('Ill-Tempered Loner', who), sage = card('Firmament Sage', who);
    const hand = [spell, card('Mountain', who), card('Mountain', who), card('Mountain', who), card('Craw Wurm', who), card('Grizzly Bears', who)];
    const s = runStateBasedActions(table(who, { [who + 'Battlefield']: [loner, sage], [who + 'Hand']: hand, [who + 'ManaPool']: pool({ R: 1, C: 3 }) }));
    expect(s.dayNight).toBe('day');
    const done = cast(s, who, spell);
    // No lands out: two lands are kept; the third and the six-drop go, and three cards come back. The Sage's trigger draws one more.
    expect([done.dayNight, shown(done, who)[0], names(done[who + 'Graveyard']).sort(), done[who + 'Hand'].length, done[who + 'Library'].length, done.stack.length, fallback(done)])
      .toEqual(['night', ['Howlpack Avenger', 4, 4], ['Craw Wurm', 'Into the Night', 'Mountain'], 7, 2, 0, false]);
    expect(logged(done, new RegExp(`^\\[Stack Resolve\\] "Into the Night": ${who.toUpperCase()} discards 2 cards and draws 3\\.$`))).toBe(true);
  });

  it('the human chooses Into the Night\'s discards after night has fallen — any number, none included', () => {
    const spell = card('Into the Night', 'player'), wurm = card('Craw Wurm', 'player'), bears = card('Grizzly Bears', 'player'), mountain = card('Mountain', 'player');
    const s = human({ ...table('player', { playerHand: [spell, wurm, bears, mountain], playerManaPool: pool({ R: 1, C: 3 }) }), dayNight: 'day' }, 'player');
    const onStack = act(s, 'player', { type: 'CAST_SPELL', cardId: spell.instanceId });
    const asked = resolveScriptedItem(onStack, onStack.stack.at(-1), ctx).state;
    expect([asked.dayNight, asked.stack.length]).toEqual(['night', 1]);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', sourceCardName: 'Into the Night', min: 0, max: 3,
      selectableIds: [wurm.instanceId, bears.instanceId, mountain.instanceId], prompt: 'Discard any number of cards, then draw that many plus 1. Choose none to draw 1.' });
    const two = answerResolutionChoice(asked, [wurm.instanceId, mountain.instanceId], ctx);
    expect([names(two.playerHand).sort(), names(two.playerGraveyard).sort(), two.playerLibrary.length, two.stack.length]).toEqual([['Forest', 'Forest', 'Forest', 'Grizzly Bears'], ['Craw Wurm', 'Into the Night', 'Mountain'], 3, 0]);
    const none = answerResolutionChoice(asked, [], ctx);
    expect([none.playerHand.length, names(none.playerGraveyard), none.playerLibrary.length]).toEqual([4, ['Into the Night'], 5]);
  });

  it.each(ENGINE)('%s: The Celestus enters and it becomes day; its switch brings night — the daybound creature turns over and each "day becomes night" ability triggers', who => {
    const celestus = card('The Celestus', who), loner = card('Ill-Tempered Loner', who), vadrik = card('Vadrik, Astral Archmage', who), sage = card('Firmament Sage', who), vandal = card('Brimstone Vandal', who);
    const s = table(who, { [who + 'Hand']: [celestus, card('Mountain', who)], [who + 'Battlefield']: [loner, vadrik, sage, vandal], [who + 'ManaPool']: pool({ C: 3 }) });
    const day = cast(s, who, celestus);
    // From neither to day is not day becoming night: nothing triggers.
    expect([day.dayNight, day.stack.length, logged(day, /^\[Day\/Night\] It becomes day as "The Celestus" enters\.$/)]).toEqual(['day', 0, true]);
    const live = day[who + 'Battlefield'].find(c => c.name === 'The Celestus');
    const switched = act({ ...day, [who + 'ManaPool']: pool({ C: 3 }) }, who, { type: 'ACTIVATE_ABILITY', cardId: live.instanceId, abilityId: switchOf(live).id });
    const night = resolveScriptedItem(switched, switched.stack.at(-1), ctx).state;
    expect([night.dayNight, shown(night, who)[0], stackOf(night)]).toEqual(['night', ['Howlpack Avenger', 4, 4],
      ['Vadrik, Astral Archmage', 'Firmament Sage', 'Brimstone Vandal', 'The Celestus'].map(n => [`${n} Day/Night Trigger`, who])]);
    const done = drain(night);
    // Vadrik's counter, the Sage's card, the Vandal's damage, and The Celestus's life and loot (a card drawn, a card discarded).
    expect([done[who + 'Battlefield'].find(c => c.name === 'Vadrik, Astral Archmage').counters, done[who + 'Hand'].length, done[who + 'Graveyard'].length, done[who + 'Library'].length]).toEqual([{ '+1/+1': 1 }, 2, 1, 4]);
    expect(SEATS.map(seat => done[seat + 'Life'])).toEqual(SEATS.map(seat => seat === who ? 41 : 39));
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
    // Switched again (untapped for the test): it is night, so it becomes day, and everything triggers again.
    const again = { ...done, [who + 'ManaPool']: pool({ C: 3 }), [who + 'Battlefield']: done[who + 'Battlefield'].map(c => c.name === 'The Celestus' ? { ...c, tapped: false } : c) };
    const dawn = act(again, who, { type: 'ACTIVATE_ABILITY', cardId: live.instanceId, abilityId: switchOf(live).id });
    const morning = resolveScriptedItem(dawn, dawn.stack.at(-1), ctx).state;
    expect([morning.dayNight, shown(morning, who)[0], morning.stack.length]).toEqual(['day', ['Ill-Tempered Loner // Howlpack Avenger', 3, 3], 4]);
  });

  it('entering while it is already night, The Celestus changes nothing; "it becomes night" at night says so and triggers nothing', () => {
    const celestus = card('The Celestus', 'ai'), sage = card('Firmament Sage', 'ai');
    const s = { ...table('ai', { aiHand: [celestus], aiBattlefield: [sage], aiManaPool: pool({ C: 3 }) }), dayNight: 'night' };
    const done = cast(s, 'ai', celestus);
    expect([done.dayNight, done.stack.length, logged(done, /It becomes day/)]).toEqual(['night', 0, false]);
    const same = applyMutations(done, [{ type: 'BECOME_DAY_NIGHT', to: 'night' }], 'ai', ctx);
    expect([same.dayNight, same.stack.length, logged(same, /^\[Day\/Night\] It is already night\.$/)]).toEqual(['night', 0, true]);
  });

  it('the human is asked The Celestus\'s draw — the life is gained whether they draw or not', () => {
    const celestus = card('The Celestus', 'player');
    const s = human({ ...table('player', { playerBattlefield: [celestus], playerHand: [card('Mountain', 'player')] }), dayNight: 'day' }, 'player');
    const night = applyMutations(s, [{ type: 'BECOME_DAY_NIGHT', to: 'night' }], 'player', ctx);
    expect(stackOf(night)).toEqual([['The Celestus Day/Night Trigger', 'player']]);
    const asked = resolveScriptedItem(night, night.stack.at(-1), ctx);
    const request = asked.requests?.[0];
    expect(request).toMatchObject({ type: 'chooseOne', who: 'player', sourceCardName: 'The Celestus', labels: ['Draw a card, then discard a card', 'Do not draw'] });
    const declined = resumeRequest(night, JSON.parse(JSON.stringify(request)), 1, ctx).state;
    expect([declined.playerLife, declined.playerHand.length, declined.playerLibrary.length, declined.stack.length]).toEqual([41, 1, 6, 0]);
    const drawn = resumeRequest(night, JSON.parse(JSON.stringify(request)), 0, ctx).state;
    expect([drawn.playerLife, drawn.playerHand.length, drawn.pendingDiscardRequest?.count]).toEqual([41, 2, 1]);
    const discarded = resumeRequest(drawn, JSON.parse(JSON.stringify(drawn.pendingDiscardRequest)), [drawn.playerHand[0].instanceId], ctx).state;
    expect([discarded.playerHand.length, names(discarded.playerGraveyard), discarded.stack.length]).toEqual([1, ['Mountain'], 0]);
  });

  it.each(ENGINE)('%s: what the untap step turned triggers as the upkeep begins — Wildsong Howler\'s "transforms into" look and Firmament Sage\'s card', who => {
    const piper = card('Howlpack Piper', who), sage = card('Firmament Sage', who), next = after(who);
    const library = [card('Forest', who), card('Grizzly Bears', who), ...Array.from({ length: 6 }, () => card('Forest', who))];
    const s = runStateBasedActions(table(who, { [who + 'Battlefield']: [piper, sage], [who + 'Library']: library }));
    expect(s.dayNight).toBe('day');
    // Its controller casts nothing this turn: night falls in the next untap step, and the upkeep raises both triggers.
    const up = toUpkeep(s, next);
    expect([up.dayNight, up.dayNightTurned, shown(up, who)[0], stackOf(up).sort()]).toEqual(['night', undefined, ['Wildsong Howler', 4, 4],
      [['Firmament Sage Day/Night Trigger', who], ['Wildsong Howler Transform Trigger', who]]]);
    const done = drain(up);
    expect([done.stack.length, names(done[who + 'Hand']).sort(), fallback(done)]).toEqual([0, ['Forest', 'Grizzly Bears'], false]);
  });

  it.each(ENGINE)('%s: Tovolar, Dire Overlord — with three Werewolves its upkeep brings night, it turns over itself, and the older Human Werewolves transform', who => {
    const tovolar = card('Tovolar, Dire Overlord', who), recruiter = card('Duskwatch Recruiter', who), mayor = card('Mayor of Avabruck', who), prev = before(who), bolt = card('Lightning Bolt', prev);
    // The player before casts one spell, so the untap step keeps the day and the older Werewolves' own triggers stay quiet.
    const s = runStateBasedActions(table(prev, { [who + 'Battlefield']: [tovolar, recruiter, mayor], [prev + 'Hand']: [bolt], [prev + 'ManaPool']: pool({ R: 1 }) }));
    const up = toUpkeep(cast(s, prev, bolt, after(who)), who);
    expect([up.dayNight, stackOf(up)]).toEqual(['day', [['Tovolar, Dire Overlord // Tovolar, the Midnight Scourge Upkeep Trigger', who]]]);
    const done = drain(up);
    expect([done.dayNight, names(done[who + 'Battlefield']), done.stack.length, fallback(done)]).toEqual(['night', ['Tovolar, the Midnight Scourge', 'Krallenhorde Howler', 'Howlpack Alpha'], 0, false]);
    // Two Werewolves are not three: no trigger.
    const two = toUpkeep(cast({ ...s, [who + 'Battlefield']: [tovolar, recruiter] }, prev, bolt, after(who)), who);
    expect([two.dayNight, two.stack.length]).toEqual(['day', 0]);
  });

  it('the human chooses which Human Werewolves Tovolar transforms — any number of the older ones, none included', () => {
    const tovolar = card('Tovolar, Dire Overlord', 'player'), recruiter = card('Duskwatch Recruiter', 'player'), mayor = card('Mayor of Avabruck', 'player'), bolt = card('Lightning Bolt', 'ai3');
    const s = human(runStateBasedActions(table('ai3', { playerBattlefield: [tovolar, recruiter, mayor], ai3Hand: [bolt], ai3ManaPool: pool({ R: 1 }) })), 'player');
    const up = toUpkeep(cast(s, 'ai3', bolt, 'ai'), 'player');
    const asked = resolveScriptedItem(up, up.stack.at(-1), ctx).state;
    // Night has fallen and Tovolar has turned; the daybound one is not offered.
    expect([asked.dayNight, names(asked.playerBattlefield)[0]]).toEqual(['night', 'Tovolar, the Midnight Scourge']);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2, resumeKey: 'transformAny', choiceLabel: 'Transform which?',
      selectableIds: [recruiter.instanceId, mayor.instanceId] });
    const one = answerResolutionChoice(asked, [mayor.instanceId], ctx);
    expect([names(one.playerBattlefield), one.pendingResolutionChoice ?? null, one.stack.length]).toEqual([['Tovolar, the Midnight Scourge', 'Duskwatch Recruiter // Krallenhorde Howler', 'Howlpack Alpha'], null, 0]);
    const none = answerResolutionChoice(asked, [], ctx);
    expect([names(none.playerBattlefield), none.pendingResolutionChoice ?? null]).toEqual([['Tovolar, the Midnight Scourge', 'Duskwatch Recruiter // Krallenhorde Howler', 'Mayor of Avabruck // Howlpack Alpha'], null]);
    // An id that was not offered asks again.
    expect(answerResolutionChoice(asked, [tovolar.instanceId], ctx).pendingResolutionChoice?.resumeKey).toBe('transformAny');
  });

  it.each(ENGINE)('%s: Sunrise Cavalier\'s counter, Obsessive Astronomer\'s rummage and Component Collector\'s offer, as night falls', who => {
    const cavalier = card('Sunrise Cavalier', who), astronomer = card('Obsessive Astronomer', who), collector = card('Component Collector', who);
    const hand = [card('Mountain', who), card('Island', who), card('Grizzly Bears', who)];
    const s = { ...table(who, { [who + 'Battlefield']: [cavalier, astronomer, collector], [who + 'Hand']: hand }), dayNight: 'day' };
    const done = drain(applyMutations(s, [{ type: 'BECOME_DAY_NIGHT', to: 'night' }], who, ctx));
    expect([done.stack.length, fallback(done)]).toEqual([0, false]);
    // One +1/+1 counter on a creature its controller controls; up to two cards discarded and as many drawn.
    expect(done[who + 'Battlefield'].reduce((n, c) => n + (c.counters?.['+1/+1'] || 0), 0)).toBe(1);
    expect([done[who + 'Hand'].length, done[who + 'Graveyard'].length, 6 - done[who + 'Library'].length]).toEqual([3, done[who + 'Graveyard'].length, done[who + 'Graveyard'].length]);
    expect(done[who + 'Graveyard'].length).toBeLessThanOrEqual(2);
  });

  it('Sunstreak Phoenix listens from its graveyard only, and the human is asked to pay {1}{R} for its return', () => {
    const buried = card('Sunstreak Phoenix', 'player'), flying = card('Sunstreak Phoenix', 'ai2');
    const s = human({ ...table('ai2', { playerGraveyard: [buried], ai2Battlefield: [flying] }), dayNight: 'day' }, 'player');
    const night = applyMutations(s, [{ type: 'BECOME_DAY_NIGHT', to: 'night' }], 'ai2', ctx);
    expect(stackOf(night)).toEqual([['Sunstreak Phoenix Day/Night Trigger', 'player']]);
    const request = resolveScriptedItem(night, night.stack.at(-1), ctx).requests?.[0];
    expect(request).toMatchObject({ type: 'payGate', sourceCardName: 'Sunstreak Phoenix', manaCost: '{1}{R}' });
  });
});

describe('Outside the family — "When this creature transforms into …" on another transforming card (EDHREC cluster 534)', () => {
  const board = who => {
    const pariah = card('Voldaren Pariah', who), foe = after(who);
    return { pariah, foe, s: table(who, { [who + 'Battlefield']: [pariah, ...[1, 2, 3].map(() => card('Grizzly Bears', who))],
      [foe + 'Battlefield']: [card('Craw Wurm', foe), ...[1, 2, 3].map(() => card('Grizzly Bears', foe))] }) };
  };
  const transformIt = (s, who, pariah) => {
    const ability = activatableAbilities(pariah)[0];
    expect(ability.effects.map(e => e.kind)).toEqual(['transformSelf']);
    const activated = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: pariah.instanceId, abilityId: ability.id });
    return resolveScriptedItem(activated, activated.stack.at(-1), ctx).state;
  };

  it.each(ENGINE)('%s: Voldaren Pariah — transformed by its own ability, Abolisher of Bloodlines triggers; the seat names the opponent with the board, who sacrifices three creatures', who => {
    const { s, pariah, foe } = board(who);
    const turned = transformIt(s, who, pariah);
    expect([names(turned[who + 'Battlefield']), turned.stack.map(i => [i.card.name, i.controller, i.triggerContext?.eventType])]).toEqual([['Abolisher of Bloodlines'], [['Abolisher of Bloodlines Transform Trigger', who, 'transformed']]]);
    const done = drain(turned);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), done.stack.length, fallback(done)]).toEqual([['Craw Wurm'], ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'], 0, false]);
    // Transformed back (the test turns it), nothing triggers: the front face prints no such ability.
    const back = applyMutations(done, [{ type: 'TRANSFORM', cardId: pariah.instanceId }], who, ctx);
    expect([names(back[who + 'Battlefield']), back.stack.length]).toEqual([['Voldaren Pariah // Abolisher of Bloodlines'], 0]);
  });

  it('the human\'s Abolisher: the opponent the table\'s target names sacrifices; with no player named the trigger does nothing', () => {
    const { s, pariah } = board('player');
    const turned = transformIt(human(s, 'player'), 'player', pariah);
    expect(turned.stack.map(i => [i.card.name, i.targetCardId])).toEqual([['Abolisher of Bloodlines Transform Trigger', null]]);
    const unnamed = drain(turned);
    expect([names(unnamed.aiBattlefield).length, logged(unnamed, /^\[Trigger\] "Abolisher of Bloodlines": no player chosen — it does nothing\.$/)]).toEqual([4, true]);
    const named = drain({ ...turned, stack: turned.stack.map(i => ({ ...i, targetCardId: 'ai' })) });
    expect([names(named.aiBattlefield), names(named.aiGraveyard).length, named.stack.length]).toEqual([['Craw Wurm'], 3, 0]);
  });
});
