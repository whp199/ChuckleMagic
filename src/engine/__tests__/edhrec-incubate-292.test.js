import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-incubate-292.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats, computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_in_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const incubators = (s, who) => s[who + 'Battlefield'].filter(c => c.isToken && /Incubator|Phyrexian/.test(c.name));
const effects = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []).filter(e => e.kind === 'incubate');

describe('the reads (EDHREC cluster 292)', () => {
  it('reads incubate and its counts', () => {
    expect(effects('Converter Beast')).toMatchObject([{ amount: 5 }]);
    expect(effects('Chrome Host Seedshark')).toMatchObject([{ amount: 'X', xFrom: { kind: 'subjectMv' } }]);
    expect(effects('Sunfall')).toMatchObject([{ amount: 'X', xFrom: { kind: 'casualties' } }]);
    expect(effects('Bloated Processor')).toMatchObject([{ amount: 'X' }]);
    expect(effects('Merciless Repurposing')).toMatchObject([{ amount: 3 }]);
  });
});

describe('incubate (EDHREC cluster 292)', () => {
  it.each(ENGINE)('%s: Converter Beast makes an Incubator with five counters, which transforms into a 5/5 Phyrexian', who => {
    const beast = card('Converter Beast', who);
    const s = cast(board(who, { [who + 'Hand']: [beast], [who + 'ManaPool']: pool({ G: 1, C: 3 }) }), who, beast);
    const [incubator] = incubators(s, who);
    expect(incubator).toMatchObject({ name: 'Incubator Token' });
    expect(incubator.counters['+1/+1']).toBe(5);
    expect(/\bcreature\b/i.test(effectiveTypeLine(incubator, computeStatics(s)))).toBe(false);
    const transform = compileAbilities(incubator).find(a => a.kind === 'activated');
    const t = drain(act({ ...s, [who + 'ManaPool']: pool({ C: 2 }) }, who, { type: 'ACTIVATE_ABILITY', cardId: incubator.instanceId, abilityId: transform.id }));
    const phyrexian = incubators(t, who)[0];
    expect(phyrexian.name).toMatch(/Phyrexian/);
    expect(/\bartifact creature\b/i.test(effectiveTypeLine(phyrexian, computeStatics(t)))).toBe(true);
    expect(effectiveStats(t, phyrexian)).toMatchObject({ power: 5, toughness: 5 });
  });

  it.each(ENGINE)("%s: Chrome Host Seedshark sized by the spell, Sunfall by the creatures exiled, Merciless Repurposing's three", who => {
    const foe = foeOf(who), shark = card('Chrome Host Seedshark', who), divination = card('Divination', who);
    const d = cast(board(who, { [who + 'Battlefield']: [shark], [who + 'Hand']: [divination], [who + 'ManaPool']: pool({ U: 1, C: 2 }) }), who, divination);
    expect(incubators(d, who).map(c => c.counters['+1/+1'])).toEqual([3]);
    // Sunfall: three creatures exiled across the table, an Incubator with three counters.
    const sunfall = card('Sunfall', who);
    const f = cast(board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who)], [foe + 'Battlefield']: [card('Hill Giant', foe), card('Grizzly Bears', foe)], [who + 'Hand']: [sunfall], [who + 'ManaPool']: pool({ W: 2, C: 3 }) }), who, sunfall);
    expect(SEATS.every(s => !f[s + 'Battlefield'].some(c => /\bcreature\b/i.test(c.typeLine || '') && !c.isToken))).toBe(true);
    expect(incubators(f, who).map(c => c.counters['+1/+1'])).toEqual([3]);
    // Merciless Repurposing: the target exiled, an Incubator with three counters.
    const repurpose = card('Merciless Repurposing', who), giant = card('Hill Giant', foe);
    const m = cast(board(who, { [who + 'Hand']: [repurpose], [who + 'ManaPool']: pool({ B: 2, C: 4 }), [foe + 'Battlefield']: [giant] }), who, repurpose, { targetCardId: giant.instanceId });
    expect(m[foe + 'Exile'].map(c => c.instanceId)).toContain(giant.instanceId);
    expect(incubators(m, who).map(c => c.counters['+1/+1'])).toEqual([3]);
  });

  it.each(ENGINE)("%s: Injector Crocodile's death incubates three; Bloated Processor's its power", who => {
    const croc = card('Injector Crocodile', who);
    const c = drain(applyMutations(board(who, { [who + 'Battlefield']: [croc] }), [{ type: 'DAMAGE_CREATURE', cardId: croc.instanceId, amount: 9 }], who, { forceStackTriggers: true }));
    expect(incubators(c, who).map(x => x.counters['+1/+1'])).toEqual([3]);
    const processor = card('Bloated Processor', who, { counters: { '+1/+1': 2 } });
    const power = effectiveStats(board(who, { [who + 'Battlefield']: [processor] }), processor).power;
    const p = drain(applyMutations(board(who, { [who + 'Battlefield']: [processor] }), [{ type: 'DAMAGE_CREATURE', cardId: processor.instanceId, amount: 20 }], who, { forceStackTriggers: true }));
    expect(incubators(p, who).map(x => x.counters['+1/+1'])).toEqual([power]);
  });
});
