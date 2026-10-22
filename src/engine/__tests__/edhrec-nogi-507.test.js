// EDHREC cluster 507 — Nogi, Draco-Zealot: "Whenever Nogi attacks, if you
// control three or more Dragons, until end of turn, Nogi becomes a Dragon
// with base power and toughness 5/5 and gains flying." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-nogi-507.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ng_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');

describe('Nogi, Draco-Zealot (EDHREC cluster 507)', () => {
  it.each(ENGINE)('%s: with three Dragons, attacking Nogi becomes a 5/5 flying Dragon, a Kobold Shaman no more; with two, nothing', who => {
    const foe = who === 'ai' ? 'ai2' : 'ai';
    for (const [dragons, expected] of [[3, [5, 5, true, 'Legendary Creature — Dragon']], [2, [3, 3, false, 'Legendary Creature — Kobold Shaman']]]) {
      const nogi = card('Nogi, Draco-Zealot', who);
      const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers', [who + 'Battlefield']: [nogi, ...Array.from({ length: dragons }, () => card('Shivan Dragon', who))] });
      const done = drain(declareAttackers(s, who, [{ cardId: nogi.instanceId, defender: foe }]).state);
      const live = done[who + 'Battlefield'].find(c => c.instanceId === nogi.instanceId), st = computeStatics(done), stats = effectiveStats(done, live);
      expect([stats.power, stats.toughness, hasKeywordWithStatics(live, 'flying', st), effectiveTypeLine(live, st)]).toEqual(expected);
    }
  });
});
