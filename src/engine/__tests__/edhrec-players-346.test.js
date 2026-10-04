import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-players-346.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, soleTargetPlayersEach, spellTargetPlayersEach, fixedSpellTargetSpec, compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { enterBattlefield } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor, playersEachPicks } from '../sequencedTargets';
import { fixedTargetCandidates, fixedTargetSelection } from '../fixedTargets';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 12 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const lands = (who, ...names) => names.map(n => card(n, who));
const triggered = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const activated = (c, re) => compileAbilities(c).find(a => a.kind === 'activated' && re.test(a.raw || ''));
// The engine seat's cast, at the players its policy picks.
const castAimed = (s, who, spell) => {
  const ids = playersEachPicks(s, who, spellTargetPlayersEach(spell), fixedTargetCandidates(s, spell, who).map(c => c.instanceId));
  return drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardIds: ids }));
};
const activateAimed = (s, who, source, ability) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id,
  ...(aiSingleTargetFor(s, who, ability, source) || {}) }));
const enter = (s, who, c) => drain(enterBattlefield(s, c, who, { forceStackTriggers: true }));

describe('the reads (EDHREC cluster 346)', () => {
  it('reads each "target players" spell and ability', () => {
    expect(compiledSpellEffects(card('Singularity Rupture', 'ai'))[0].effects).toMatchObject([{ kind: 'wipe', filter: 'creature' }, { kind: 'targetPlayersEach', min: 0, each: [{ kind: 'mill', half: true }] }]);
    expect(spellTargetPlayersEach(card('Call the Coppercoats', 'ai'))).toMatchObject({ opponentOnly: true, each: [], creatureTokens: { power: 1, toughness: 1, subtype: 'Human Soldier' } });
    expect(spellTargetPlayersEach(card('Scheming Symmetry', 'ai'))).toMatchObject({ min: 2, max: 2, each: [{ kind: 'tutorTop' }] });
    expect(fixedSpellTargetSpec(card('Scheming Symmetry', 'ai'))).toMatchObject({ playersOnly: true, min: 2, max: 2 });
    expect(compiledSpellTargetSpec(card('Singularity Rupture', 'ai'))).toBeNull();
    const tiny = card('Tinybones Joins Up', 'ai');
    expect(soleTargetPlayersEach(triggered(tiny, /Tinybones Joins Up enters/))).toMatchObject({ each: [{ kind: 'discard', amount: 1 }] });
    expect(soleTargetPlayersEach(triggered(tiny, /legendary creature/))).toMatchObject({ each: [{ kind: 'mill', amount: 1 }, { kind: 'loseLife', amount: 1 }] });
    const brewing = card('Communal Brewing', 'ai');
    expect(soleTargetPlayersEach(triggered(brewing, /enters/))).toMatchObject({ opponentOnly: true, drawnCounters: 'ingredient', each: [{ kind: 'draw', amount: 1 }] });
    expect(triggered(brewing, /cast a creature spell/).effects).toMatchObject([{ kind: 'subjectSpellCounters', amount: 'X', xFrom: { kind: 'selfCounters', counterType: 'ingredient' } }]);
    expect(soleTargetPlayersEach(activated(card('Riverchurn Monument', 'ai'), /graveyard/))).toMatchObject({ each: [{ kind: 'mill', ownGraveyard: true }] });
    expect(soleTargetPlayersEach(activated(card('Stonespeaker Crystal', 'ai'), /graveyards/))).toMatchObject({ each: [{ kind: 'exileGraveyard' }], then: [{ kind: 'draw', amount: 1 }] });
  });
});

describe('spells aimed at players (EDHREC cluster 346)', () => {
  it.each(ENGINE)('%s: Singularity Rupture destroys every creature, then mills each opponent half their library', who => {
    const rupture = card('Singularity Rupture', who);
    const s = castAimed(board(who, { [who + 'Hand']: [rupture], [who + 'Battlefield']: [card('Grizzly Bears', who), ...lands(who, 'Island', 'Swamp', 'Swamp', 'Swamp', 'Island', 'Island')],
      ...Object.fromEntries(othersOf(who).map(f => [f + 'Battlefield', [card('Hill Giant', f)]])) }), who, rupture);
    SEATS.forEach(seat => expect(s[seat + 'Battlefield'].some(c => /\bcreature\b/i.test(c.typeLine))).toBe(false));
    othersOf(who).forEach(f => { expect(s[f + 'Library']).toHaveLength(6); expect(s[f + 'Graveyard']).toHaveLength(7); });
    expect(s[who + 'Library']).toHaveLength(12);
    expect(s[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Singularity Rupture']);
  });

  it.each(ENGINE)("%s: Call the Coppercoats strives for the opponents with creatures, a Soldier for each of theirs", who => {
    const call = card('Call the Coppercoats', who), [a, b, c] = othersOf(who);
    const s = castAimed(board(who, { [who + 'Hand']: [call], [who + 'Battlefield']: lands(who, 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'),
      [a + 'Battlefield']: [card('Grizzly Bears', a), card('Hill Giant', a)], [b + 'Battlefield']: [card('Llanowar Elves', b)], [c + 'Battlefield']: [] }), who, call);
    expect(s[who + 'Battlefield'].filter(t => t.isToken && /Soldier/.test(t.name))).toHaveLength(3);
    expect(s[who + 'Battlefield'].filter(l => l.tapped)).toHaveLength(5);
  });

  it.each(ENGINE)('%s: Scheming Symmetry has it and the opponent with the fewest cards each put a card on top', who => {
    const scheme = card('Scheming Symmetry', who), [a, b, c] = othersOf(who);
    const giants = Object.fromEntries(SEATS.map(seat => [seat, card('Hill Giant', seat)]));
    const s = castAimed(board(who, { [who + 'Hand']: [scheme], [who + 'Battlefield']: lands(who, 'Swamp'),
      ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', [...Array.from({ length: 6 }, () => card('Island', seat)), giants[seat]]])),
      [a + 'Hand']: [card('Island', a), card('Island', a)], [b + 'Hand']: [card('Island', b)], [c + 'Hand']: [card('Island', c), card('Island', c), card('Island', c)] }), who, scheme);
    expect(s[who + 'Library'][0].name).toBe('Hill Giant');
    expect(s[b + 'Library'][0].name).toBe('Hill Giant');
    expect([a, c].every(seat => s[seat + 'Library'].at(-1).instanceId === giants[seat].instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: a seat cannot aim Call the Coppercoats at itself", who => {
    const call = card('Call the Coppercoats', who);
    const s = board(who, { [who + 'Hand']: [call], [who + 'Battlefield']: lands(who, 'Plains', 'Plains', 'Plains') });
    expect(fixedTargetSelection(s, call, who, [who])).toBe(false);
    expect(fixedTargetSelection(s, call, who, [othersOf(who)[0]])).toBe(true);
  });
});

describe('abilities aimed at players (EDHREC cluster 346)', () => {
  it.each(ENGINE)("%s: Tinybones Joins Up makes each opponent discard, then mill and lose a life when a legend enters", who => {
    const tiny = card('Tinybones Joins Up', who);
    let s = board(who, Object.fromEntries(othersOf(who).map(f => [f + 'Hand', [card('Island', f), card('Hill Giant', f)]])));
    s = enter(s, who, tiny);
    othersOf(who).forEach(f => { expect(s[f + 'Hand']).toHaveLength(1); expect(s[f + 'Graveyard']).toHaveLength(1); });
    s = enter(s, who, card('Isamaru, Hound of Konda', who));
    othersOf(who).forEach(f => { expect(s[f + 'Graveyard']).toHaveLength(2); expect(s[f + 'Life']).toBe(39); });
    expect(s[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)("%s: Communal Brewing's opponents each draw; its counters size the next creature it casts", who => {
    const brewing = card('Communal Brewing', who);
    let s = enter(board(who), who, brewing);
    othersOf(who).forEach(f => expect(s[f + 'Hand']).toHaveLength(1));
    expect(s[who + 'Battlefield'].find(c => c.instanceId === brewing.instanceId).counters.ingredient).toBe(4);
    const bears = card('Grizzly Bears', who);
    s = drain(pushSpellToStack({ ...s, [who + 'Hand']: [bears] }, spellItem(bears, who)).state);
    expect(s[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears').counters['+1/+1']).toBe(4);
  });

  it.each(ENGINE)("%s: Riverchurn Monument's exhaust mills each opponent their graveyard's worth; Stonespeaker Crystal exiles their graveyards", who => {
    const monument = card('Riverchurn Monument', who);
    const graves = Object.fromEntries(othersOf(who).map((f, i) => [f + 'Graveyard', Array.from({ length: i + 1 }, () => card('Island', f))]));
    const s = activateAimed(board(who, { [who + 'Battlefield']: [monument, ...lands(who, 'Island', 'Island', 'Island', 'Island')], ...graves }), who, monument, activated(monument, /graveyard/));
    othersOf(who).forEach((f, i) => expect(s[f + 'Graveyard']).toHaveLength(2 * (i + 1)));
    const crystal = card('Stonespeaker Crystal', who);
    const t = activateAimed(board(who, { [who + 'Battlefield']: [crystal, ...lands(who, 'Island', 'Island')], ...graves }), who, crystal, activated(crystal, /graveyards/));
    othersOf(who).forEach(f => expect(t[f + 'Graveyard']).toHaveLength(0));
    expect(t[who + 'Hand']).toHaveLength(1);
  });
});

describe('the human decides (EDHREC cluster 346)', () => {
  it("finds a card for the top when an engine seat's Scheming Symmetry names them", () => {
    const scheme = card('Scheming Symmetry', 'ai'), giant = card('Hill Giant', 'player');
    const s = human(board('ai', { playerLibrary: [card('Island', 'player'), card('Island', 'player'), giant] }), 'player');
    const asked = drain(pushSpellToStack(s, spellItem(scheme, 'ai', { targetCardIds: ['ai', 'player'], targetCardId: 'ai' })).state);
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'librarySearchChoice', min: 1, max: 1 });
    expect(answerResolutionChoice(asked, []).pendingResolutionChoice).toBeTruthy();
    const found = answerResolutionChoice(asked, [giant.instanceId]);
    expect(found.pendingResolutionChoice).toBeFalsy();
    expect(found.playerLibrary[0].instanceId).toBe(giant.instanceId);
  });

  it("chooses the discard Tinybones Joins Up asks of them", () => {
    const s = human(board('ai', { playerHand: [card('Island', 'player'), card('Hill Giant', 'player')] }), 'player');
    const stacked = enterBattlefield(s, card('Tinybones Joins Up', 'ai'), 'ai', { forceStackTriggers: true });
    const item = { ...stacked.stack.at(-1), targetCardIds: ['player'] };
    const done = resolveScriptedItem({ ...stacked, stack: [item] }, item).state;
    expect(done.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
  });
});
