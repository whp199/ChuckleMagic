// EDHREC cluster 537 — kicker in all its forms (CR 702.33). A kick is a
// fact about a cast: the spell says "If this spell was kicked, … instead" and
// has that text while it is kicked, the permanent it becomes enters with its
// counters, fires its "if it was kicked" trigger, and counts "each time it
// was kicked". "Kicker {A} and/or {B}" is two kickers recorded by cost,
// "Kicker—<cost>" a kicker that is not mana, and multikicker's count sizes
// targets and tokens. A copy of a kicked spell is kicked (CR 707.10); a
// permanent that entered without being cast, a copy of one on the
// battlefield and the card anywhere else were not. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-kicker-537.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, fixedSpellTargetSpec, additionalCastCostOptions, validateAdditionalCastPayment,
  kickRead, kickerChoiceOf } from '../abilities';
import { kickedInsteadTexts, kickerCostTexts, kickedWithFor, kickedStamps, kickedEntriesOf, kickCountOf } from '../kicker';
import { castKickerPaid } from '../bargain';
import { applyMutations, seedKickedEntry, kickedEntryServed } from '../mutations';
import { announceZoneTargets } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { fixedTargetCandidates } from '../fixedTargets';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { getKickerCost, hasKeyword } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_kk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
// The same with the targets of a trigger chosen as it goes on the stack (CR 603.3d).
const drainAimed = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingZoneTarget; i++) { n = announceZoneTargets(n); if (n.pendingZoneTarget) break; const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const foeOf = who => SEATS.find(s => s !== who);
const pips = cost => Object.fromEntries(Object.entries({ ...(cost?.pips || {}), generic: cost?.generic || 0 }).filter(([, n]) => n > 0));
const lifeLost = s => SEATS.reduce((n, seat) => n + Math.max(0, 40 - s[seat + 'Life']), 0);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const kinds = c => compiledSpellEffects(c).flatMap(a => a.effects.map(e => e.kind));
// The seat's own choice (the practice policy), and an action carried out as that seat.
const practice = (s, who) => (generateDummyActions(viewFor(s, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const valid = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const table = (who, hand, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  [who + 'Hand']: hand.map(n => card(n, who)), ...over });
const cast = (s, who, extra = {}) => ({ type: 'CAST_SPELL', cardId: s[who + 'Hand'][0].instanceId, ...extra });
const spell = (c, who, over = {}) => ({ instanceId: `stack_${c.instanceId}`, card: c, controller: who, targetCardId: null, countered: false, ...over });
const on = (s, who, name) => s[who + 'Battlefield'].find(c => c.name === name);
const plus = c => c?.counters?.['+1/+1'] || 0;

describe('"If this spell was kicked, … instead" (EDHREC cluster 537)', () => {
  it('reads the line as the unkicked spell and as the kicked one, and only when both are read', () => {
    expect(kickedInsteadTexts('Burst Lightning deals 2 damage to any target. If this spell was kicked, it deals 4 damage instead.'))
      .toEqual({ base: 'Burst Lightning deals 2 damage to any target.', kicked: 'Burst Lightning deals 4 damage to any target.' });
    expect(kickedInsteadTexts("Return target creature or planeswalker you don't control to its owner's hand. If this spell was kicked, put that permanent on the bottom of its owner's library instead.").kicked)
      .toBe("Put target creature or planeswalker you don't control on the bottom of its owner's library.");
    const bolt = card('Burst Lightning', 'ai'), kickedBolt = { ...bolt, isKicked: true };
    expect(compiledSpellEffects(bolt)[0]).toMatchObject({ kickedInstead: true, confidence: 'parsed', effects: [{ kind: 'damage', amount: 2, target: 'any target' }] });
    expect(compiledSpellEffects(kickedBolt)[0].effects).toMatchObject([{ kind: 'damage', amount: 4, target: 'any target' }]);
    expect([compiledSpellTargetSpec(bolt), compiledSpellTargetSpec(kickedBolt)].map(spec => spec.zone)).toEqual(['damageTargets', 'damageTargets']);
    const charts = card('Consult the Star Charts', 'ai');
    expect([false, true].map(k => compiledSpellEffects({ ...charts, isKicked: k })[0].effects[0].slots[0].max)).toEqual([1, 2]);
    const vortex = card("Rona's Vortex", 'ai');
    expect([kinds(vortex), kinds({ ...vortex, isKicked: true })]).toEqual([['bounce'], ['tuckTarget']]);
    const overload = card('Overload', 'ai');
    expect([false, true].map(k => compiledSpellEffects({ ...overload, isKicked: k })[0].effects[0].ifTargetMvMax)).toEqual([2, 5]);
    const kick = card('Chocobo Kick', 'ai');
    expect([false, true].map(k => !!compiledSpellEffects({ ...kick, isKicked: k })[0].effects[0].twice)).toEqual([false, true]);
    expect([bolt, charts, vortex, overload, kick].every(kickRead)).toBe(true);
    // Fight with Fire kicked aims differently (ten damage divided): still refused, both ways.
    const fire = card('Fight with Fire', 'ai');
    expect([compiledSpellEffects(fire), compiledSpellEffects({ ...fire, isKicked: true }), kickRead(fire)]).toEqual([[], [], false]);
    // Rite of Replication keeps its own reader.
    expect(compiledSpellEffects(card('Rite of Replication', 'ai'))[0]).toMatchObject({ effects: [{ kind: 'tokenCopyOfTarget', amount: 1, kickedAmount: 5 }] });
    expect(compiledSpellEffects(card('Rite of Replication', 'ai'))[0].kickedInstead).toBeUndefined();
  });

  it.each(ENGINE)('%s kicks Burst Lightning when it can pay {4} more — 4 damage — and casts it for 2 when it cannot', who => {
    const rich = table(who, ['Burst Lightning'], { [who + 'ManaPool']: pool({ R: 1, C: 4 }) });
    const kicked = practice(rich, who);
    expect(kicked).toMatchObject({ cardId: rich[who + 'Hand'][0].instanceId, kicked: true });
    expect(valid(rich, who, kicked)).toBe(true);
    const onStack = act(rich, who, kicked);
    expect([onStack.stack.map(i => [i.card.name, i.card.isKicked]), onStack[who + 'ManaPool']]).toEqual([[['Burst Lightning', true]], pool()]);
    const done = drain(onStack);
    expect([lifeLost(done), names(done[who + 'Graveyard']), done[who + 'Graveyard'][0].isKicked, fallback(done)]).toEqual([4, ['Burst Lightning'], undefined, false]);
    const poor = table(who, ['Burst Lightning'], { [who + 'ManaPool']: pool({ R: 1, C: 3 }) });
    const plain = practice(poor, who);
    expect(plain.kicked).toBeUndefined();
    const small = drain(act(poor, who, plain));
    expect([lifeLost(small), small[who + 'ManaPool'].C]).toEqual([2, 3]);
  });

  it.each(ENGINE)("%s kicks Rona's Vortex: the creature goes to the bottom of its owner's library, not to hand", who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe);
    const s = table(who, ["Rona's Vortex"], { [who + 'ManaPool']: pool({ U: 1, B: 1, C: 2 }), [foe + 'Battlefield']: [giant], [foe + 'Library']: [card('Forest', foe)] });
    const action = practice(s, who);
    expect(action).toMatchObject({ targetCardId: giant.instanceId, kicked: true });
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Hand']), names(done[foe + 'Library'])]).toEqual([[], [], ['Forest', 'Hill Giant']]);
    const plain = drain(act(s, who, { ...action, kicked: undefined }));
    expect([names(plain[foe + 'Hand']), names(plain[foe + 'Library']), plain[who + 'ManaPool']]).toEqual([['Hill Giant'], ['Forest'], pool({ B: 1, C: 2 })]);
  });

  it('the human who kicked Consult the Star Charts is asked for two of the cards looked at; unkicked, for one', () => {
    for (const [kicked, picks] of [[true, ['Opt', 'Lightning Bolt']], [false, ['Opt']]]) {
      const library = ['Opt', 'Forest', 'Lightning Bolt', 'Grizzly Bears', 'Island'].map(n => card(n, 'player'));
      const s = human(table('player', ['Consult the Star Charts'], { playerManaPool: pool({ U: 2, C: 2 }), playerLibrary: library,
        playerBattlefield: ['Island', 'Island', 'Forest'].map(n => card(n, 'player', { tapped: true })) }), 'player');
      const asked = drain(act(s, 'player', cast(s, 'player', kicked ? { kicked } : {})));
      expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', controller: 'player', sourceCardName: 'Consult the Star Charts',
        payload: { spec: { amount: 3, slots: [{ min: picks.length, max: picks.length, to: 'hand' }] } } });
      const done = answerResolutionChoice(asked, picks.map(n => library.find(c => c.name === n).instanceId), {});
      expect([names(done.playerHand), done.playerLibrary.length, Object.values(done.playerManaPool).reduce((n, v) => n + v, 0)]).toEqual([picks, 5 - picks.length, kicked ? 0 : 2]);
    }
  });

  it('Overload kicked destroys an artifact of mana value 5 or less; unkicked it spares what costs more than 2', () => {
    for (const [kicked, left, said] of [[false, ['Manalith'], true], [true, [], false]]) {
      const rock = card('Manalith', 'ai2');
      const s = table('ai', ['Overload'], { aiManaPool: pool({ R: 1, C: 2 }), ai2Battlefield: [rock] });
      const done = drain(act(s, 'ai', cast(s, 'ai', { targetCardId: rock.instanceId, ...(kicked ? { kicked } : {}) })));
      expect([names(done.ai2Battlefield), done.logHistory.some(l => /"Manalith" has mana value 3, more than 2 — it is not destroyed/.test(l)), names(done.aiGraveyard), fallback(done)])
        .toEqual([left, said, ['Overload'], false]);
    }
  });

  it('a copy of a kicked spell is kicked (CR 707.10), and the card in the graveyard is not: cast again unkicked, it deals 2', () => {
    const bolt = card('Burst Lightning', 'ai2', { isKicked: true }), twin = card('Twincast', 'ai');
    const s = { ...table('ai', [], { aiHand: [twin], aiManaPool: pool({ U: 2 }) }), stack: [spell(bolt, 'ai2', { targetCardId: 'ai3' })] };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: twin.instanceId, targetCardId: s.stack[0].instanceId }));
    expect([done.ai3Life, done.logHistory.some(l => /The copy of "Burst Lightning" resolves/.test(l))]).toEqual([32, true]);
    const spent = done.ai2Graveyard.find(c => c.name === 'Burst Lightning');
    expect([spent.isKicked, compiledSpellEffects(spent)[0].effects[0].amount]).toEqual([undefined, 2]);
    const again = { ...done, activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Graveyard: [], ai2Hand: [spent], ai2ManaPool: pool({ R: 1 }) };
    expect(drain(act(again, 'ai2', { type: 'CAST_SPELL', cardId: spent.instanceId, targetCardId: 'ai3' })).ai3Life).toBe(30);
  });
});

describe('"If this creature was kicked, it enters with …" (EDHREC cluster 537)', () => {
  it('reads the counters, the keywords and the quoted ability of each line, by the kicker it names', () => {
    expect(kickedEntriesOf(card('Gnarlid Colony', 'ai'))).toEqual([{ with: null, counters: { '+1/+1': 2 }, keywords: [], quoted: [], perEach: null }]);
    expect(kickedEntriesOf(card('Pouncing Wurm', 'ai'))).toEqual([{ with: null, counters: { '+1/+1': 3 }, keywords: ['haste'], quoted: [], perEach: null }]);
    expect(kickedEntriesOf(card('Ravaging Riftwurm', 'ai'))).toEqual([{ with: null, counters: { time: 3 }, keywords: [], quoted: [], perEach: null }]);
    expect(kickedEntriesOf(card('Myriad Construct', 'ai'))).toMatchObject([{ counters: { '+1/+1': 1 }, perEach: 'nonbasicLandOpponents' }]);
    expect(kickedEntriesOf(card('Necravolver', 'ai'))).toEqual([
      { with: '{1}{G}', counters: { '+1/+1': 2 }, keywords: ['trample'], quoted: [], perEach: null },
      { with: '{W}', counters: { '+1/+1': 1 }, keywords: [], quoted: ['Whenever this creature deals damage, you gain that much life.'], perEach: null }]);
    const colony = card('Gnarlid Colony', 'ai');
    expect([plus(seedKickedEntry({ ...colony, isKicked: true })), plus(seedKickedEntry(colony)), kickRead(colony)]).toEqual([2, 0, true]);
    expect(kickedEntryServed({ ...colony, rulesText: 'If this creature was kicked, it enters with two +1/+1 counters on it.' }, colony)).toBeTruthy();
    // A line that asks for a kicker the card does not print is not served.
    expect(kickedEntryServed({ ...colony, rulesText: 'If this creature was kicked with its {W} kicker, it enters with a +1/+1 counter on it.' }, colony)).toBeNull();
  });

  it.each(ENGINE)('%s kicks Gnarlid Colony when it can — two +1/+1 counters — and casts it bare when it cannot', who => {
    const rich = table(who, ['Gnarlid Colony'], { [who + 'ManaPool']: pool({ G: 2, C: 3 }) });
    expect(practice(rich, who)).toMatchObject({ kicked: true });
    const done = drain(act(rich, who, practice(rich, who)));
    expect([plus(on(done, who, 'Gnarlid Colony')), on(done, who, 'Gnarlid Colony').isKicked, done[who + 'ManaPool'], fallback(done)]).toEqual([2, true, pool(), false]);
    const poor = table(who, ['Gnarlid Colony'], { [who + 'ManaPool']: pool({ G: 1, C: 3 }) });
    expect(practice(poor, who).kicked).toBeUndefined();
    const bare = drain(act(poor, who, practice(poor, who)));
    expect([plus(on(bare, who, 'Gnarlid Colony')), on(bare, who, 'Gnarlid Colony').isKicked, bare[who + 'ManaPool'].C]).toEqual([0, undefined, 2]);
  });

  it.each(ENGINE)('%s: a kicked Pouncing Wurm has three counters and haste; Ravaging Riftwurm five time counters; Myriad Construct one per opposing nonbasic land', who => {
    const foe = foeOf(who);
    const s = table(who, ['Pouncing Wurm'], { [who + 'ManaPool']: pool({ G: 2, C: 5 }) });
    const wurm = on(drain(act(s, who, cast(s, who, { kicked: true }))), who, 'Pouncing Wurm');
    expect([plus(wurm), wurm.permanentKeywords, hasKeyword(wurm, 'haste'), wurm.summoningSickness]).toEqual([3, ['haste'], true, true]);
    const plain = on(drain(act(s, who, cast(s, who))), who, 'Pouncing Wurm');
    expect([plus(plain), plain.permanentKeywords, hasKeyword(plain, 'haste')]).toEqual([0, undefined, false]);
    const r = table(who, ['Ravaging Riftwurm'], { [who + 'ManaPool']: pool({ G: 2, C: 5 }) });
    expect([on(drain(act(r, who, cast(r, who, { kicked: true }))), who, 'Ravaging Riftwurm').counters, on(drain(act(r, who, cast(r, who))), who, 'Ravaging Riftwurm').counters])
      .toEqual([{ time: 5 }, { time: 2 }]);
    const m = table(who, ['Myriad Construct'], { [who + 'ManaPool']: pool({ C: 7 }),
      [foe + 'Battlefield']: [card('Command Tower', foe), card('Forest', foe)], [who + 'Battlefield']: [card('Command Tower', who)],
      [SEATS.find(x => x !== who && x !== foe) + 'Battlefield']: [card('Command Tower', SEATS.find(x => x !== who && x !== foe))] });
    expect(plus(on(drain(act(m, who, cast(m, who, { kicked: true }))), who, 'Myriad Construct'))).toBe(2);
  });

  it('a kick is the cast\'s: a blink, a put from hand with the stamp, a Clone and a token copy of the kicked creature enter without it', () => {
    const colony = card('Gnarlid Colony', 'ai', { isKicked: true });
    const entered = drain({ ...table('ai', []), stack: [spell(colony, 'ai')] });
    expect([plus(on(entered, 'ai', 'Gnarlid Colony')), on(entered, 'ai', 'Gnarlid Colony').kickCount]).toEqual([2, 1]);
    const shift = card('Cloudshift', 'ai');
    const blinked = drain(act({ ...entered, aiHand: [shift], aiManaPool: pool({ W: 1 }) }, 'ai', { type: 'CAST_SPELL', cardId: shift.instanceId, targetCardId: colony.instanceId }));
    expect([plus(on(blinked, 'ai', 'Gnarlid Colony')), on(blinked, 'ai', 'Gnarlid Colony').isKicked, on(blinked, 'ai', 'Gnarlid Colony').kickCount]).toEqual([0, undefined, undefined]);
    const stamped = card('Gnarlid Colony', 'ai2', { isKicked: true });
    const put = applyMutations({ ...table('ai2', []), ai2Hand: [stamped] }, [{ type: 'MOVE_CARD', cardId: stamped.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', ctx);
    expect([plus(on(put, 'ai2', 'Gnarlid Colony')), on(put, 'ai2', 'Gnarlid Colony').isKicked]).toEqual([0, undefined]);
    const clone = card('Clone', 'ai3');
    const cloned = drain(act({ ...entered, activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Hand: [clone], ai3ManaPool: pool({ U: 1, C: 3 }) }, 'ai3',
      { type: 'CAST_SPELL', cardId: clone.instanceId, targetCardId: colony.instanceId }));
    expect(cloned.ai3Battlefield.map(c => [c.name, plus(c), c.isKicked])).toEqual([['Gnarlid Colony', 0, undefined]]);
    const rite = card('Rite of Replication', 'ai3');
    const copied = drain(act({ ...entered, activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Hand: [rite], ai3ManaPool: pool({ U: 2, C: 2 }) }, 'ai3',
      { type: 'CAST_SPELL', cardId: rite.instanceId, targetCardId: colony.instanceId }));
    expect(copied.ai3Battlefield.map(c => [c.name, !!c.isToken, plus(c), c.isKicked])).toEqual([['Gnarlid Colony', true, 0, undefined]]);
  });

  it('a kicked creature spell that is countered goes to the graveyard unkicked', () => {
    const wurm = card('Pouncing Wurm', 'ai', { isKicked: true }), counter = card('Counterspell', 'ai2');
    const s = { ...table('ai', []), stack: [spell(wurm, 'ai')], ai2Hand: [counter], ai2ManaPool: pool({ U: 2 }), priorityPlayer: 'ai2' };
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: counter.instanceId, targetCardId: s.stack[0].instanceId }));
    expect(done.aiGraveyard.map(c => [c.name, c.isKicked])).toEqual([['Pouncing Wurm', undefined]]);
  });
});

describe('"When this creature enters, if it was kicked, …" (EDHREC cluster 537)', () => {
  it('reads the gate as the trigger\'s intervening "if" and the effect it gates as the trigger\'s text', () => {
    const chronicler = compileAbilities(card('Ghitu Chronicler', 'ai')).find(a => a.kind === 'triggered');
    expect(chronicler).toMatchObject({ interveningIf: { kind: 'subjectKicked' }, effects: [{ kind: 'regrowth', filter: 'instant or sorcery' }],
      effectText: 'Return target instant or sorcery card from your graveyard to your hand.' });
    expect(compileAbilities(card('Cunning Geysermage', 'ai')).find(a => a.kind === 'triggered'))
      .toMatchObject({ interveningIf: { kind: 'subjectKicked' }, effects: [{ kind: 'bounce', target: 'another creature', targetMin: 0 }],
        effectText: 'if it was kicked, return up to one other target creature to its owner\'s hand.' });
    expect(compileAbilities(card('Goblin Bushwhacker', 'ai')).find(a => a.kind === 'triggered')).toMatchObject({ interveningIf: { kind: 'subjectKicked' }, effects: [{ kind: 'massPump' }] });
    expect([card('Ghitu Chronicler', 'ai'), card('Cunning Geysermage', 'ai'), card('Goblin Bushwhacker', 'ai')].every(kickRead)).toBe(true);
  });

  it.each(ENGINE)('%s kicks Ghitu Chronicler and gets its Lightning Bolt back; unkicked, nothing triggers', who => {
    const yard = () => [card('Lightning Bolt', who), card('Grizzly Bears', who)];
    const rich = table(who, ['Ghitu Chronicler'], { [who + 'ManaPool']: pool({ R: 2, C: 4 }), [who + 'Graveyard']: yard() });
    expect(practice(rich, who)).toMatchObject({ kicked: true });
    const done = drainAimed(act(rich, who, practice(rich, who)));
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), names(done[who + 'Battlefield']), fallback(done)]).toEqual([['Lightning Bolt'], ['Grizzly Bears'], ['Ghitu Chronicler'], false]);
    const poor = table(who, ['Ghitu Chronicler'], { [who + 'ManaPool']: pool({ R: 1, C: 1 }), [who + 'Graveyard']: yard() });
    const bare = drain(act(poor, who, practice(poor, who)));
    expect([names(bare[who + 'Hand']), names(bare[who + 'Graveyard']), bare.logHistory.some(l => /ETB/.test(l))]).toEqual([[], ['Lightning Bolt', 'Grizzly Bears'], false]);
  });

  it.each(ENGINE)('%s: a kicked Cunning Geysermage returns an opposing creature to hand, never itself', who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe);
    const s = table(who, ['Cunning Geysermage'], { [who + 'ManaPool']: pool({ U: 2, C: 4 }), [foe + 'Battlefield']: [giant] });
    const done = drain(act(s, who, cast(s, who, { kicked: true })));
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), names(done[foe + 'Hand'])]).toEqual([['Cunning Geysermage'], [], ['Hill Giant']]);
    const plain = drain(act(s, who, cast(s, who)));
    expect([names(plain[foe + 'Battlefield']), plain.stack]).toEqual([['Hill Giant'], []]);
  });

  it('for the human the kicked trigger goes on the stack and waits for the table\'s card picker; unkicked there is none', () => {
    const board = () => human(table('player', ['Ghitu Chronicler'], { playerManaPool: pool({ R: 2, C: 4 }), playerGraveyard: [card('Lightning Bolt', 'player'), card('Opt', 'player')] }), 'player');
    const s = board(), kicked = drainAimed(act(s, 'player', cast(s, 'player', { kicked: true })));
    expect(kicked.pendingZoneTarget).toBeTruthy();
    expect([kicked.stack.map(i => i.card.name), kicked.stack[0].card.ability.interveningIf, names(kicked.playerGraveyard)])
      .toEqual([['Ghitu Chronicler ETB Trigger'], { kind: 'subjectKicked' }, ['Lightning Bolt', 'Opt']]);
    const t = board(), plain = drain(act(t, 'player', cast(t, 'player')));
    expect([plain.stack, names(plain.playerBattlefield)]).toEqual([[], ['Ghitu Chronicler']]);
  });
});

describe('"Kicker {A} and/or {B}" (EDHREC cluster 537)', () => {
  it('reads two kicker costs, charges the ones a cast names, and gates each trigger on the kicker it names', () => {
    const mage = card('Thornscape Battlemage', 'ai');
    expect([kickerCostTexts(mage), kickerCostTexts(card('Burst Lightning', 'ai')), kickerCostTexts(card('Grizzly Bears', 'ai'))]).toEqual([['{R}', '{W}'], ['{4}'], []]);
    expect(compileAbilities(mage).map(a => [a.kind, a.interveningIf ?? null, (a.effects || []).map(e => e.kind)])).toEqual([
      ['additionalCost', null, []], ['triggered', { kind: 'subjectKickedWith', cost: '{R}' }, ['damage']], ['triggered', { kind: 'subjectKickedWith', cost: '{W}' }, ['destroy']]]);
    expect([kickedWithFor(mage, true), kickedWithFor(mage, [1]), kickedWithFor(mage, [1, 0]), kickedWithFor(mage, [2]), kickedWithFor(mage, [0, 0]), kickedWithFor(mage, false)])
      .toEqual([['{R}', '{W}'], ['{W}'], ['{R}', '{W}'], null, null, null]);
    expect(kickedStamps(mage, ['{W}'])).toEqual({ isKicked: true, kickedWith: ['{W}'], timesKicked: 1 });
    expect(kickedStamps(card('Burst Lightning', 'ai'), ['{4}'])).toEqual({ isKicked: true });
    expect([pips(getKickerCost({ ...mage, kickedWith: ['{R}', '{W}'] })), pips(getKickerCost({ ...mage, kickedWith: ['{W}'] })), pips(getKickerCost(mage))]).toEqual([{ R: 1, W: 1 }, { W: 1 }, { R: 1 }]);
    const angel = compileAbilities(card('Archangel of Wrath', 'ai')).filter(a => a.kind === 'triggered');
    expect(angel.map(a => a.interveningIf)).toEqual([{ kind: 'subjectKicked' }, { kind: 'subjectKickedTwice' }]);
    const waste = compileAbilities(card('Wastescape Battlemage', 'ai')).filter(a => a.kind === 'triggered');
    expect(waste.map(a => [a.trigger, a.interveningIf, a.effects[0].kind])).toEqual([
      ['When you cast this spell', { kind: 'subjectKickedWith', cost: '{G}' }, 'exileTarget'], ['When you cast this spell', { kind: 'subjectKickedWith', cost: '{1}{U}' }, 'bounce']]);
    // An index the card does not print, or a kick on a card with no kicker, is refused.
    const s = table('ai', ['Thornscape Battlemage'], { aiManaPool: pool({ G: 1, R: 1, W: 1, C: 2 }) });
    expect([valid(s, 'ai', cast(s, 'ai', { kicked: [2] })), valid(s, 'ai', cast(s, 'ai', { kicked: [1] }))]).toEqual([false, true]);
  });

  it.each(ENGINE)('%s pays both of Thornscape Battlemage\'s kickers when it can — 2 damage and an artifact destroyed — and one alone when only that one pays', who => {
    const foe = foeOf(who), board = over => table(who, ['Thornscape Battlemage'], { [foe + 'Battlefield']: [card('Sol Ring', foe)], ...over });
    const both = board({ [who + 'ManaPool']: pool({ G: 1, R: 1, W: 1, C: 2 }) });
    expect(practice(both, who)).toMatchObject({ kicked: [0, 1] });
    const done = drain(act(both, who, practice(both, who)));
    expect([lifeLost(done), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), on(done, who, 'Thornscape Battlemage').kickedWith, on(done, who, 'Thornscape Battlemage').kickCount, done[who + 'ManaPool'], fallback(done)])
      .toEqual([2, [], ['Sol Ring'], ['{R}', '{W}'], 2, pool(), false]);
    const white = board({ [who + 'ManaPool']: pool({ G: 1, W: 1, C: 2 }) });
    expect(practice(white, who)).toMatchObject({ kicked: [1] });
    const w = drain(act(white, who, practice(white, who)));
    expect([lifeLost(w), names(w[foe + 'Graveyard']), on(w, who, 'Thornscape Battlemage').kickedWith]).toEqual([0, ['Sol Ring'], ['{W}']]);
    const red = board({ [who + 'ManaPool']: pool({ G: 1, R: 1, C: 2 }) });
    expect(practice(red, who)).toMatchObject({ kicked: [0] });
    const r = drain(act(red, who, practice(red, who)));
    expect([lifeLost(r), names(r[foe + 'Battlefield'])]).toEqual([2, ['Sol Ring']]);
    const none = board({ [who + 'ManaPool']: pool({ G: 1, C: 2 }) });
    const n = drain(act(none, who, practice(none, who)));
    expect([practice(none, who).kicked, lifeLost(n), names(n[foe + 'Battlefield']), on(n, who, 'Thornscape Battlemage').isKicked]).toEqual([undefined, 0, ['Sol Ring'], undefined]);
  });

  it.each(ENGINE)('%s: Archangel of Wrath kicked once deals 2 damage, kicked twice 4; Wastescape Battlemage\'s cast triggers answer to their own kickers', who => {
    const foe = foeOf(who);
    for (const [kicked, lost] of [[undefined, 0], [[1], 2], [[0, 1], 4]]) {
      const s = table(who, ['Archangel of Wrath'], { [who + 'ManaPool']: pool({ W: 2, B: 1, R: 1, C: 2 }) });
      const done = drain(act(s, who, cast(s, who, kicked ? { kicked } : {})));
      expect([kicked ?? null, lifeLost(done), done[who + 'Life'], names(done[who + 'Battlefield'])]).toEqual([kicked ?? null, lost, 40 + lost, ['Archangel of Wrath']]);
    }
    for (const [kicked, exile, hand] of [[[0], ['Sol Ring'], []], [[1], [], ['Grizzly Bears']], [[0, 1], ['Sol Ring'], ['Grizzly Bears']]]) {
      const s = table(who, ['Wastescape Battlemage'], { [who + 'ManaPool']: pool({ G: 1, U: 1, C: 4 }), [foe + 'Battlefield']: [card('Sol Ring', foe), card('Grizzly Bears', foe)] });
      const onStack = act(s, who, cast(s, who, { kicked }));
      // The triggers are on the stack above the spell that is still being cast.
      expect(onStack.stack.map(i => i.card.name)).toEqual(['Wastescape Battlemage', ...kicked.map(() => 'Wastescape Battlemage Cast Trigger')]);
      const done = drain(onStack);
      expect([names(done[foe + 'Exile']), names(done[foe + 'Hand']), names(done[who + 'Battlefield'])]).toEqual([exile, hand, ['Wastescape Battlemage']]);
    }
  });

  it.each(ENGINE)('%s: Necravolver enters with what each kicker it paid gives — two counters and trample, one counter and its lifegain trigger', who => {
    const entered = kicked => { const s = table(who, ['Necravolver'], { [who + 'ManaPool']: pool({ B: 1, G: 1, W: 1, C: 3 }) });
      return on(drain(act(s, who, cast(s, who, kicked ? { kicked } : {}))), who, 'Necravolver'); };
    const drains = c => compileAbilities(c).some(a => a.kind === 'triggered' && /deals damage/i.test(a.trigger));
    expect([[0, 1], [0], [1], undefined].map(k => { const c = entered(k); return [plus(c), c.permanentKeywords ?? null, drains(c)]; }))
      .toEqual([[3, ['trample'], true], [2, ['trample'], false], [1, null, true], [0, null, false]]);
    const s = table(who, ['Necravolver'], { [who + 'ManaPool']: pool({ B: 1, G: 1, W: 1, C: 3 }) });
    expect(practice(s, who)).toMatchObject({ kicked: [0, 1] });
  });

  it('for the human, a kicked Archangel of Wrath\'s trigger waits on the stack for its target; the kickers paid ride the permanent', () => {
    const s = human(table('player', ['Archangel of Wrath'], { playerManaPool: pool({ W: 2, R: 1, C: 2 }) }), 'player');
    const done = drain(act(s, 'player', cast(s, 'player', { kicked: [1] })));
    expect([done.stack.map(i => i.card.name), on(done, 'player', 'Archangel of Wrath').kickedWith, done.playerManaPool]).toEqual([['Archangel of Wrath ETB Trigger'], ['{R}'], pool()]);
  });
});

describe('"Kicker—<a cost that is not mana>" (EDHREC cluster 537)', () => {
  it('reads the cost as an optional additional cost: a sacrifice, life, a tap, a return to hand', () => {
    const choiceOf = name => kickerChoiceOf(card(name, 'ai'));
    expect(choiceOf('Vicious Offering')).toEqual({ kind: 'choice', kicker: true, declined: 1, options: [[{ kind: 'sacrifice', self: false, count: 1, filter: 'creature' }], []],
      labels: ['Kicker — sacrifice a creature', 'No kicker'] });
    expect(choiceOf('Phyrexian Scuta').options[0]).toEqual([{ kind: 'life', amount: 3 }]);
    expect(choiceOf('Blood Tribute').options[0]).toEqual([{ kind: 'tapOther', count: 1, filter: 'Vampire' }]);
    expect(choiceOf('Chocobo Kick').options[0]).toEqual([{ kind: 'sacrifice', self: false, count: 1, filter: 'land', returnToHand: true }]);
    expect([choiceOf('Burst Lightning'), choiceOf('Grizzly Bears')]).toEqual([null, null]);
    // Dwarven Landslide kicked destroys "another target land", a second target the cast does not ask: its kicker stays unread.
    expect([choiceOf('Dwarven Landslide'), compiledSpellEffects(card('Dwarven Landslide', 'ai'))]).toEqual([null, []]);
    const offering = card('Vicious Offering', 'ai');
    expect([compiledSpellEffects(offering)[0].effects[0].power, compiledSpellEffects({ ...offering, isKicked: true })[0].effects[0].power, kickRead(offering)]).toEqual([-2, -5, true]);
  });

  it.each(ENGINE)('%s gives up an Ornithopter to kick Vicious Offering (−5/−5), but not its only Craw Wurm (−2/−2)', who => {
    const foe = foeOf(who), board = mine => table(who, ['Vicious Offering'], { [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Battlefield']: mine.map(n => card(n, who)), [foe + 'Battlefield']: [card('Hill Giant', foe)] });
    const s = board(['Ornithopter', 'Craw Wurm']), action = practice(s, who);
    expect(action).toMatchObject({ additionalCostChoices: [0], sacrificeIds: [on(s, who, 'Ornithopter').instanceId], targetCardId: on(s, foe, 'Hill Giant').instanceId });
    const onStack = act(s, who, action);
    expect([onStack.stack.map(i => [i.card.name, i.card.isKicked]), names(onStack[who + 'Graveyard']), castKickerPaid(s[who + 'Hand'][0], s, who, [0])]).toEqual([[['Vicious Offering', true]], ['Ornithopter'], true]);
    const done = drain(onStack);
    expect([names(done[foe + 'Battlefield']), names(done[who + 'Battlefield']), fallback(done)]).toEqual([[], ['Craw Wurm'], false]);
    const t = board(['Craw Wurm']), kept = practice(t, who);
    expect(kept.additionalCostChoices).toEqual([1]);
    const small = drain(act(t, who, kept));
    expect([names(small[who + 'Battlefield']), names(small[foe + 'Battlefield']), small[foe + 'Battlefield'][0].tempToughness ?? small[foe + 'Battlefield'][0].tempToughnessMod ?? -2]).toEqual([['Craw Wurm'], ['Hill Giant'], -2]);
  });

  it.each(ENGINE)('%s pays 3 life for Phyrexian Scuta\'s counters, taps a Vampire for Blood Tribute\'s life, and returns a spare land to double Chocobo Kick', who => {
    const foe = foeOf(who);
    const scuta = table(who, ['Phyrexian Scuta'], { [who + 'ManaPool']: pool({ B: 1, C: 3 }) });
    expect(practice(scuta, who)).toMatchObject({ additionalCostChoices: [0] });
    const s1 = drain(act(scuta, who, practice(scuta, who)));
    expect([s1[who + 'Life'], plus(on(s1, who, 'Phyrexian Scuta')), on(s1, who, 'Phyrexian Scuta').isKicked]).toEqual([37, 2, true]);
    // At 14 life the seat keeps its life.
    const low = { ...scuta, [who + 'Life']: 14 };
    expect([practice(low, who).additionalCostChoices, plus(on(drain(act(low, who, practice(low, who))), who, 'Phyrexian Scuta'))]).toEqual([[1], 0]);
    const tribute = table(who, ['Blood Tribute'], { [who + 'ManaPool']: pool({ B: 2, C: 4 }), [who + 'Battlefield']: [card('Vampire Nighthawk', who), card('Grizzly Bears', who)] });
    const paid = practice(tribute, who);
    expect(paid).toMatchObject({ additionalCostChoices: [0], tapIds: [on(tribute, who, 'Vampire Nighthawk').instanceId] });
    const s2 = drain(act(tribute, who, paid));
    expect([s2[who + 'Battlefield'].map(c => !!c.tapped), lifeLost(s2), s2[who + 'Life']]).toEqual([[true, false], 20, 60]);
    // With no Vampire the branch is not available, and the spell only takes the life.
    const dry = table(who, ['Blood Tribute'], { [who + 'ManaPool']: pool({ B: 2, C: 4 }), [who + 'Battlefield']: [card('Grizzly Bears', who)] });
    expect([additionalCastCostOptions(dry[who + 'Hand'][0], dry, who)[0].options.map(o => o.available), drain(act(dry, who, practice(dry, who)))[who + 'Life']]).toEqual([[false, true], 40]);
    const lands = n => Array.from({ length: n }, () => card('Forest', who, { tapped: true }));
    const kick = table(who, ['Chocobo Kick'], { [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Battlefield']: [card('Craw Wurm', who), ...lands(8)], [foe + 'Battlefield']: [card('Hill Giant', foe)] });
    const kicked = practice(kick, who);
    expect(kicked).toMatchObject({ additionalCostChoices: [0], sacrificeIds: [kick[who + 'Battlefield'][1].instanceId] });
    const s3 = drain(act(kick, who, kicked));
    expect([names(s3[who + 'Hand']), names(s3[who + 'Graveyard']), names(s3[foe + 'Battlefield']), s3.logHistory.some(l => /"Craw Wurm" deals 12 damage to "Hill Giant"/.test(l)), fallback(s3)])
      .toEqual([['Forest'], ['Chocobo Kick'], [], true, false]);
    // With four lands it keeps them: 6 damage is still enough for the Giant.
    const few = table(who, ['Chocobo Kick'], { [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Battlefield']: [card('Craw Wurm', who), ...lands(4)], [foe + 'Battlefield']: [card('Hill Giant', foe)] });
    expect(practice(few, who).additionalCostChoices).toEqual([1]);
    expect(drain(act(few, who, practice(few, who))).logHistory.some(l => /"Craw Wurm" deals 6 damage to "Hill Giant"/.test(l))).toBe(true);
  });

  it('the human is offered both branches with what each takes, and the one they choose is validated and stamped', () => {
    const s = human(table('player', ['Vicious Offering'], { playerManaPool: pool({ B: 1, C: 1 }), playerBattlefield: [card('Ornithopter', 'player'), card('Sol Ring', 'player')], aiBattlefield: [card('Hill Giant', 'ai')] }), 'player');
    const offering = s.playerHand[0], [group] = additionalCastCostOptions(offering, s, 'player');
    expect([group.kicker, group.options.map(o => [o.label, o.available, names(o.candidates)])])
      .toEqual([true, [['Kicker — sacrifice a creature', true, ['Ornithopter']], ['No kicker', true, []]]]);
    const thopter = s.playerBattlefield[0], ring = s.playerBattlefield[1], giant = s.aiBattlefield[0];
    expect(validateAdditionalCastPayment(offering, s, 'player', { additionalCostChoices: [0], sacrificeIds: [ring.instanceId] }).ok).toBe(false);
    expect(validateAdditionalCastPayment(offering, s, 'player', { additionalCostChoices: [0], sacrificeIds: [thopter.instanceId] })).toMatchObject({ ok: true, sacrificeIds: [thopter.instanceId], returnIds: [] });
    const kicked = drain(act(s, 'player', cast(s, 'player', { targetCardId: giant.instanceId, additionalCostChoices: [0], sacrificeIds: [thopter.instanceId] })));
    expect([names(kicked.aiBattlefield), names(kicked.playerBattlefield), names(kicked.playerGraveyard)]).toEqual([[], ['Sol Ring'], ['Ornithopter', 'Vicious Offering']]);
    const plain = drain(act(s, 'player', cast(s, 'player', { targetCardId: giant.instanceId, additionalCostChoices: [1] })));
    expect([names(plain.aiBattlefield), names(plain.playerBattlefield)]).toEqual([['Hill Giant'], ['Ornithopter', 'Sol Ring']]);
    // A return to hand is chosen like a sacrifice and paid as a return.
    const k = human(table('player', ['Chocobo Kick'], { playerBattlefield: [card('Forest', 'player'), card('Grizzly Bears', 'player')] }), 'player');
    expect(validateAdditionalCastPayment(k.playerHand[0], k, 'player', { additionalCostChoices: [0], sacrificeIds: [k.playerBattlefield[0].instanceId] }))
      .toMatchObject({ ok: true, sacrificeIds: [], returnIds: [k.playerBattlefield[0].instanceId] });
  });
});

describe('"for each time it was kicked" (EDHREC cluster 537)', () => {
  it('reads the count off the cast: multikicker\'s payments, or the kickers paid of an and/or card', () => {
    expect([kickCountOf({ timesKicked: 3 }), kickCountOf({ isKicked: true }), kickCountOf({ isKicked: true, kickedWith: ['{G}', '{W}'], timesKicked: 2 }), kickCountOf({})]).toEqual([3, 1, 2, 0]);
    expect(compileAbilities(card('Wolfbriar Elemental', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'token', amount: 'X', subtype: 'Wolf', xFrom: { kind: 'timesKicked' } }]);
    expect(compileAbilities(card('Lightkeeper of Emeria', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'life', per: 2, xFrom: { kind: 'timesKicked' } }]);
    expect(compileAbilities(card('Stronghold Arena', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'life', per: 3, xFrom: { kind: 'timesKicked' } }]);
    const storm = card('Comet Storm', 'ai');
    expect(compiledSpellEffects(storm)[0].effects).toMatchObject([{ kind: 'fixedTargets', action: 'damage', anyTarget: true, min: 1, max: 1, perKick: true, per: 1 }]);
    expect([0, 1, 3].map(n => { const spec = fixedSpellTargetSpec({ ...storm, timesKicked: n }, fourSeatState(), 'ai'); return [spec.min, spec.max]; })).toEqual([[1, 1], [2, 2], [4, 4]]);
    expect(compiledSpellEffects(card('Strength of the Tajuru', 'ai'))[0].effects).toMatchObject([{ kind: 'fixedTargets', action: 'counter', amount: 'X', counterType: '+1/+1', types: ['creature'], perKick: true }]);
  });

  it.each(ENGINE)('%s pays Wolfbriar Elemental\'s multikicker three times for three Wolves, Lightkeeper\'s for 6 life, and both of Stronghold Arena\'s kickers for 6', who => {
    const wolves = table(who, ['Wolfbriar Elemental'], { [who + 'ManaPool']: pool({ G: 5, C: 2 }) });
    const w = drain(act(wolves, who, practice(wolves, who)));
    expect([names(w[who + 'Battlefield']), on(w, who, 'Wolfbriar Elemental').kickCount, on(w, who, 'Wolfbriar Elemental').timesKicked, fallback(w)])
      .toEqual([['Wolfbriar Elemental', 'Wolf Token', 'Wolf Token', 'Wolf Token'], 3, undefined, false]);
    const bare = table(who, ['Wolfbriar Elemental'], { [who + 'ManaPool']: pool({ G: 2, C: 2 }) });
    expect(names(drain(act(bare, who, practice(bare, who)))[who + 'Battlefield'])).toEqual(['Wolfbriar Elemental']);
    const keeper = table(who, ['Lightkeeper of Emeria'], { [who + 'ManaPool']: pool({ W: 4, C: 3 }) });
    expect(drain(act(keeper, who, practice(keeper, who)))[who + 'Life']).toBe(46);
    const arena = table(who, ['Stronghold Arena'], { [who + 'ManaPool']: pool({ B: 1, G: 1, W: 1, C: 1 }) });
    expect(practice(arena, who)).toMatchObject({ kicked: [0, 1] });
    expect(drain(act(arena, who, practice(arena, who)))[who + 'Life']).toBe(46);
    const one = table(who, ['Stronghold Arena'], { [who + 'ManaPool']: pool({ B: 1, W: 1, C: 1 }) });
    expect([practice(one, who).kicked, drain(act(one, who, practice(one, who)))[who + 'Life']]).toEqual([[1], 43]);
  });

  it.each(ENGINE)('%s: Comet Storm kicked twice with X=3 deals 3 to each of three targets, a player among them; one kick short of its targets is refused', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe);
    const s = table(who, ['Comet Storm'], { [who + 'ManaPool']: pool({ R: 2, C: 5 }), [foe + 'Battlefield']: [bears, wurm] });
    const action = cast(s, who, { timesKicked: 2, xValue: 3, targetCardIds: [bears.instanceId, wurm.instanceId, foe] });
    expect([valid(s, who, action), valid(s, who, { ...action, timesKicked: 1 }), valid(s, who, { ...action, targetCardIds: [bears.instanceId, bears.instanceId, foe] })]).toEqual([true, false, false]);
    const onStack = act(s, who, action);
    expect([onStack.stack.map(i => [i.card.name, i.card.timesKicked, i.card.xValue, i.targetCardIds.length]), onStack[who + 'ManaPool']]).toEqual([[['Comet Storm', 2, 3, 3]], pool()]);
    const done = drain(onStack);
    expect([names(done[foe + 'Battlefield']), done[foe + 'Battlefield'][0].damageMarked, done[foe + 'Life'], names(done[who + 'Graveyard']), done[who + 'Graveyard'][0].timesKicked, fallback(done)])
      .toEqual([['Craw Wurm'], 3, 37, ['Comet Storm'], undefined, false]);
    // Unkicked: one target.
    const single = drain(act(s, who, cast(s, who, { xValue: 5, targetCardIds: [foe] })));
    expect([single[foe + 'Life'], names(single[foe + 'Battlefield'])]).toEqual([35, ['Grizzly Bears', 'Craw Wurm']]);
  });

  it.each(ENGINE)('%s: Strength of the Tajuru kicked once puts X +1/+1 counters on each of two creatures', who => {
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = table(who, ['Strength of the Tajuru'], { [who + 'ManaPool']: pool({ G: 2, C: 3 }), [who + 'Battlefield']: [bears, giant] });
    const done = drain(act(s, who, cast(s, who, { timesKicked: 1, xValue: 2, targetCardIds: [bears.instanceId, giant.instanceId] })));
    expect([done[who + 'Battlefield'].map(plus), done[who + 'ManaPool'], fallback(done)]).toEqual([[2, 2], pool(), false]);
  });

  it('the human who paid Comet Storm\'s multikicker twice is asked for three targets, players among the candidates', () => {
    const s = human(table('player', ['Comet Storm'], { playerManaPool: pool({ R: 2, C: 5 }), aiBattlefield: [card('Grizzly Bears', 'ai')] }), 'player');
    const storm = { ...s.playerHand[0], timesKicked: 2 };
    expect(fixedSpellTargetSpec(storm, s, 'player')).toMatchObject({ min: 3, max: 3, anyTarget: true });
    expect(fixedTargetCandidates(s, storm, 'player').map(c => c.name)).toEqual(['PLAYER', 'AI', 'AI2', 'AI3', 'Grizzly Bears']);
    const done = drain(act(s, 'player', cast(s, 'player', { timesKicked: 2, xValue: 3, targetCardIds: ['ai', 'ai2', 'ai3'] })));
    expect([done.aiLife, done.ai2Life, done.ai3Life, done.playerLife]).toEqual([37, 37, 37, 40]);
  });
});
