// EDHREC cluster 474 — Vraska, Betrayal's Sting's "−2: Target creature
// becomes a Treasure artifact with "{T}, Sacrifice this artifact: Add one
// mana of any color" and loses all other card types and abilities." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-treasure-474.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_vt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const minusTwo = v => compileAbilities(v).find(a => a.costs?.[0]?.kind === 'loyalty' && a.costs[0].amount === -2);

describe("Vraska, Betrayal's Sting's −2 (EDHREC cluster 474)", () => {
  it.each(ENGINE)("%s: an opponent's Serra Angel becomes a white Treasure artifact with the Treasure's ability and nothing else, until it leaves", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', vraska = card("Vraska, Betrayal's Sting", who, { counters: { loyalty: 6 } }), angel = card('Serra Angel', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [vraska], [foe + 'Battlefield']: [angel] };
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: vraska.instanceId, abilityId: minusTwo(vraska).id, targetCardId: angel.instanceId });
    const treasure = done[foe + 'Battlefield'].find(c => c.instanceId === angel.instanceId);
    const statics = computeStatics(done);
    expect(effectiveTypeLine(treasure, statics)).toBe('Artifact — Treasure');
    expect([treasure.power, treasure.toughness]).toEqual([undefined, undefined]);
    expect(hasKeywordWithStatics(treasure, 'flying', statics)).toBe(false);
    expect(compileAbilities(treasure).filter(a => a.kind === 'mana').length).toBe(1);
    expect(treasure.colors).toEqual(angel.colors);
    expect(done[who + 'Battlefield'][0].counters.loyalty).toBe(4);
    // Destroyed, it is the Serra Angel card again in its owner's graveyard.
    const gone = applyMutations(done, [{ type: 'MOVE_CARD', cardId: angel.instanceId, to: 'graveyard', destroy: true }], who);
    const corpse = gone[foe + 'Graveyard'].find(c => c.instanceId === angel.instanceId);
    expect([corpse?.typeLine, corpse?.power]).toEqual(['Creature — Angel', angel.power]);
  });
});
