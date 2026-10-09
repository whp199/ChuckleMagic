// EDHREC cluster 439 — Perpetual Timepiece: "{2}, Exile this artifact:
// Shuffle any number of target cards from your graveyard into your library."
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-timepiece-439.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities, parseEffectAtoms } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const names = (s, seat, zone) => (s[seat + zone] || []).map(c => c.name).sort();
const shuffleAbility = source => compileAbilities(source).find(a => a.effects?.[0]?.kind === 'graveyardShuffle');

describe('Perpetual Timepiece (EDHREC cluster 439)', () => {
  it('reads the shuffle, "any number" or a printed count', () => {
    expect(parseEffectAtoms('Shuffle any number of target cards from your graveyard into your library.')).toMatchObject([{ kind: 'graveyardShuffle', max: null }]);
    expect(parseEffectAtoms('Shuffle up to three target cards from your graveyard into your library.')).toMatchObject([{ kind: 'graveyardShuffle', max: 3 }]);
  });

  it.each(ENGINE)('%s: an engine seat exiles the Timepiece and shuffles its nonland cards into its library', who => {
    const timepiece = card('Perpetual Timepiece', who);
    const s = table(who, { [who + 'Battlefield']: [timepiece], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Library']: [card('Plains', who)],
      [who + 'Graveyard']: [card('Grizzly Bears', who), card('Hill Giant', who), card('Forest', who), card('Lightning Bolt', who)] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: timepiece.instanceId, abilityId: shuffleAbility(timepiece).id });
    expect(names(done, who, 'Exile')).toEqual(['Perpetual Timepiece']);
    expect(names(done, who, 'Graveyard')).toEqual(['Forest']);
    expect(names(done, who, 'Library')).toEqual(['Grizzly Bears', 'Hill Giant', 'Lightning Bolt', 'Plains']);
    expect(done.stack).toEqual([]);
  });

  it('the human picks any number of their graveyard cards; choosing none still shuffles', () => {
    const timepiece = card('Perpetual Timepiece', 'player'), bears = card('Grizzly Bears', 'player'), forest = card('Forest', 'player'), bolt = card('Lightning Bolt', 'player');
    const ability = shuffleAbility(timepiece);
    const item = { instanceId: 'stack_pt', controller: 'player', card: { name: 'Perpetual Timepiece', isAbility: true, originalCard: timepiece, ability, rulesText: ability.effectText } };
    const s = { ...table('player', { playerGraveyard: [bears, forest, bolt], playerLibrary: [card('Plains', 'player')], stack: [item] }),
      seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const asked = drain(s);
    expect([asked.pendingResolutionChoice?.kind, asked.pendingResolutionChoice?.cards.map(c => c.name).sort(), asked.pendingResolutionChoice?.max])
      .toEqual(['cards', ['Forest', 'Grizzly Bears', 'Lightning Bolt'], 3]);
    const done = drain(answerResolutionChoice(asked, [bears.instanceId, forest.instanceId]));
    expect([names(done, 'player', 'Graveyard'), names(done, 'player', 'Library'), done.stack.length]).toEqual([['Lightning Bolt'], ['Forest', 'Grizzly Bears', 'Plains'], 0]);
    const none = drain(answerResolutionChoice(drain(s), []));
    expect([names(none, 'player', 'Graveyard'), none.logHistory.some(l => /shuffles their Library/.test(l))]).toEqual([['Forest', 'Grizzly Bears', 'Lightning Bolt'], true]);
  });
});
