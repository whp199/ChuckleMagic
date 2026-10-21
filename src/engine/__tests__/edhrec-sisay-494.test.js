// EDHREC cluster 494 — Sisay, Weatherlight Captain: "Sisay gets +1/+1 for
// each color among other legendary permanents you control." and "{W}{U}{B}{R}{G}:
// Search your library for a legendary permanent card with mana value less
// than Sisay's power, put that card onto the battlefield, then shuffle." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sisay-494.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sy_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingCardPick; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const sisayOf = (s, who) => s[who + 'Battlefield'].find(c => /^Sisay/.test(c.name));
const stats = (s, who) => { const e = effectiveStats(s, sisayOf(s, who)); return [e.power, e.toughness]; };
const table = (who, others) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  [who + 'Battlefield']: [card('Sisay, Weatherlight Captain', who), ...others.map(n => card(n, who))], [who + 'ManaPool']: pool({ W: 1, U: 1, B: 1, R: 1, G: 1 }),
  [who + 'Library']: [card('Emrakul, the Aeons Torn', who), card('Thalia, Guardian of Thraben', who), card('Grizzly Bears', who)] });
const search = (s, who) => { const sisay = sisayOf(s, who); return drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sisay.instanceId, abilityId: compileAbilities(sisay).find(a => a.kind === 'activated').id })); };

describe('Sisay, Weatherlight Captain (EDHREC cluster 494)', () => {
  it.each(SEATS)('%s: +1/+1 for each color among the other legendary permanents (white Isamaru, red Ragavan), not a nonlegendary one', who => {
    expect([stats(table(who, []), who), stats(table(who, ['Isamaru, Hound of Konda']), who),
      stats(table(who, ['Isamaru, Hound of Konda', 'Ragavan, Nimble Pilferer', 'Grizzly Bears']), who)]).toEqual([[2, 2], [3, 3], [4, 4]]);
  });

  it.each(ENGINE)('%s: at power 4 the search finds Thalia (mana value 2), never Emrakul nor the Bears; at power 2, nothing', who => {
    const big = search(table(who, ['Isamaru, Hound of Konda', 'Ragavan, Nimble Pilferer']), who);
    expect(big[who + 'Battlefield'].map(c => c.name)).toContain('Thalia, Guardian of Thraben');
    expect(big[who + 'Library'].map(c => c.name).sort()).toEqual(['Emrakul, the Aeons Torn', 'Grizzly Bears']);
    const small = search(table(who, []), who);
    expect([small[who + 'Battlefield'].length, small[who + 'Library'].length]).toEqual([1, 3]);
  });
});
