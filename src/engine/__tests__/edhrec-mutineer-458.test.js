// EDHREC cluster 458 — Amphin Mutineer: "When this creature enters, exile up
// to one target non-Salamander creature. That creature's controller creates
// a 4/3 blue Salamander Warrior creature token." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mutineer-458.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities, parseEffectAtoms } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_am_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Amphin Mutineer (EDHREC cluster 458)', () => {
  it('reads up to one target non-Salamander creature', () => {
    expect(parseEffectAtoms('Exile up to one target non-Salamander creature.')).toMatchObject([{ kind: 'exileTarget', target: 'non-Salamander creature', targetMin: 0 }]);
    const entry = compileAbilities(card('Amphin Mutineer', 'ai')).find(a => a.kind === 'triggered');
    expect(entry.effects.map(e => e.kind)).toEqual(['exileTarget', 'token']);
  });

  it.each(ENGINE)('%s: its entry exiles an opponent\'s Hill Giant, whose controller gets a 4/3 Salamander Warrior', who => {
    const foe = foeOf(who), mutineer = card('Amphin Mutineer', who), giant = card('Hill Giant', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [mutineer], [who + 'ManaPool']: pool({ U: 2, C: 2 }),
      [foe + 'Battlefield']: [giant] };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: mutineer.instanceId });
    expect(done[foe + 'Exile'].map(c => c.name)).toEqual(['Hill Giant']);
    const token = done[foe + 'Battlefield'].find(c => c.isToken);
    expect([token?.name, Number(token?.power), Number(token?.toughness)]).toEqual(['Salamander Warrior Token', 4, 3]);
    expect(done[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: a Salamander is never its target — with only one, nothing is exiled and no token made', who => {
    const foe = foeOf(who), mutineer = card('Amphin Mutineer', who), salamander = card('Hill Giant', foe, { name: 'Salamander Brute', typeLine: 'Creature — Salamander Warrior' });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [mutineer], [who + 'ManaPool']: pool({ U: 2, C: 2 }),
      [foe + 'Battlefield']: [salamander] };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: mutineer.instanceId });
    expect([done[foe + 'Battlefield'].map(c => c.name), done[foe + 'Exile']]).toEqual([['Salamander Brute'], []]);
  });
});
