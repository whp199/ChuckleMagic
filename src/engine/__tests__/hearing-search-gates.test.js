// A search with something printed around it: a cost before it that has to be
// paid, and life gained after it.
import { describe, it, expect } from 'vitest';
import { card, table, move, settle } from './hearing-cards';
import { answerResolutionChoice } from '../resolutionChoices';

const enter = (name, seat, over) => { const it = card(name, seat); return settle(move(table({ [`${seat}Hand`]: [it], ...over }), it.instanceId, 'battlefield', seat)); };
const names = cards => cards.map(c => c.name).sort();

describe('Riveteers Overlook', () => {
  it('is sacrificed, fetches a land and gives 1 life', () => {
    const s = enter('Riveteers Overlook', 'ai', { aiLibrary: [card('Plains'), card('Mountain')] });
    expect([names(s.aiBattlefield), names(s.aiGraveyard), s.aiLife]).toEqual([['Mountain'], ['Riveteers Overlook'], 41]);
  });
});

describe('Springbloom Druid', () => {
  it('fetches two basic lands for an AI seat only for a land it sacrifices', () => {
    const paid = enter('Springbloom Druid', 'ai', { aiBattlefield: [card('Forest')], aiLibrary: [card('Plains'), card('Mountain'), card('Shock')] });
    expect([names(paid.aiBattlefield), names(paid.aiGraveyard)]).toEqual([['Mountain', 'Plains', 'Springbloom Druid'], ['Forest']]);
    const landless = enter('Springbloom Druid', 'ai', { aiLibrary: [card('Plains'), card('Mountain')] });
    expect([names(landless.aiBattlefield), landless.aiLibrary.length]).toEqual([['Springbloom Druid'], 2]);
  });
  it('asks a person which land, and one who gives none finds none', () => {
    const asked = enter('Springbloom Druid', 'player', { playerBattlefield: [card('Forest', 'player')], playerLibrary: [card('Plains', 'player')] });
    expect(asked.pendingResolutionChoice).toMatchObject({ controller: 'player', min: 0, max: 1, resumeKey: 'sacrificeGate' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Forest']);
    const no = answerResolutionChoice(asked, []);
    expect([names(no.playerBattlefield), no.playerLibrary.length, no.pendingResolutionChoice ?? null]).toEqual([['Forest', 'Springbloom Druid'], 1, null]);
    const yes = answerResolutionChoice(asked, [asked.pendingResolutionChoice.cards[0].instanceId]);
    expect(names(yes.playerGraveyard)).toEqual(['Forest']);
    // The search is the person's own.
    expect(yes.pendingResolutionChoice).toMatchObject({ controller: 'player', resumeKey: 'librarySearchChoice' });
    expect(names(yes.pendingResolutionChoice.cards)).toEqual(['Plains']);
  });
});
