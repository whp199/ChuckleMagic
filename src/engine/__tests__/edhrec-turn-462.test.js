// EDHREC cluster 462 — triggers for the rest of the turn. Vizkopa Guildmage:
// "{1}{W}{B}: Whenever you gain life this turn, each opponent loses that much
// life." Rite of Harmony: "Whenever a creature or enchantment you control
// enters this turn, draw a card." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-turn-462.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { viewFor, fromView, swapAction } from '../mirror';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const library = seat => Array.from({ length: 6 }, () => card('Plains', seat));

describe('Triggers for the rest of the turn (EDHREC cluster 462)', () => {
  it.each(ENGINE)("%s: Vizkopa Guildmage's ability drains each opponent for the life its controller gains this turn, and ends with the turn", who => {
    const guild = card('Vizkopa Guildmage', who), ability = compileAbilities(guild).find(a => a.effects?.[0]?.kind === 'quotedEmblem');
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [guild], [who + 'ManaPool']: pool({ W: 1, B: 1, C: 1 }) };
    const armed = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: guild.instanceId, abilityId: ability.id });
    expect(armed.emblems).toMatchObject([{ controller: who, thisTurn: true, text: 'Whenever you gain life, each opponent loses that much life.' }]);
    const gained = drain(applyMutations(armed, [{ type: 'CHANGE_LIFE', target: who, amount: 3 }], who, { forceStackTriggers: true }));
    expect(SEATS.filter(x => x !== who).map(x => gained[x + 'Life'])).toEqual([37, 37, 37]);
    const nextTurn = progressPhase({ ...gained, currentPhase: 'end', turnNumber: 6 });
    expect((nextTurn.emblems || []).filter(e => e.thisTurn)).toEqual([]);
  });

  it.each(ENGINE)('%s: after Rite of Harmony, its caster draws for each creature of theirs that enters this turn, never for an opponent\'s', who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', rite = card('Rite of Harmony', who), bears = card('Grizzly Bears', who), theirs = card('Grizzly Bears', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [rite, bears], [who + 'Library']: library(who),
      [foe + 'Hand']: [theirs], [who + 'ManaPool']: pool({ G: 1, W: 1, C: 3 }) };
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: rite.instanceId });
    const handBefore = cast[who + 'Hand'].length;
    const entered = drain(applyMutations(cast, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    expect(entered[who + 'Hand'].length).toBe(handBefore);
    const theirsIn = drain(applyMutations(entered, [{ type: 'MOVE_CARD', cardId: theirs.instanceId, to: 'battlefield', controller: foe }], foe, { forceStackTriggers: true }));
    expect(theirsIn[who + 'Hand'].length).toBe(handBefore);
    expect(theirsIn[who + 'Library'].length).toBe(5);
  });
});
