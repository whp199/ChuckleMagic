import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sagas-325.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const foeOf = who => othersOf(who)[0];
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
// The chapter N trigger: N−1 lore counters, then one more.
const chapter = (s, who, saga, n) => drain(applyMutations({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === saga.instanceId ? { ...c, counters: { lore: n - 1 } } : c) },
  [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
// A double-faced card's Saga is its back face.
const sagaFace = c => c.cardFaces?.[1] && /\bSaga\b/.test(c.cardFaces[1].typeLine || '') ? { ...c, ...c.cardFaces[1], name: c.cardFaces[1].name, transformed: true, cardFaces: c.cardFaces } : c;
const chapters = (name) => compileAbilities(sagaFace(card(name, 'ai'))).filter(a => a.kind === 'triggered' && a.stage?.kind === 'chapter');

describe('the reads (EDHREC cluster 325)', () => {
  it('reads each Saga chapter', () => {
    expect(chapters('One Ring to Rule Them All')[2].effects).toMatchObject([{ kind: 'opponentsLoseByOwnGraveyard', per: 1, cardType: 'creature' }]);
    expect(chapters('Phyrexian Scriptures')[2].effects).toMatchObject([{ kind: 'exileZone', zone: 'graveyard', side: 'opponent' }]);
    expect(chapters('The Mending of Dominaria')[2].effects.map(e => e.kind)).toEqual(['returnAllGraveyard', 'shuffleGraveyardIn']);
    expect(chapters("Dion, Bahamut's Dominant // Bahamut, Warden of Light")[0].effects.map(e => e.kind)).toEqual(['counter', 'massGrant']);
    expect(chapters('Jin-Gitaxias // The Great Synthesis')[1].effects).toMatchObject([{ kind: 'massBounce', exceptSubtype: 'Phyrexian' }]);
    expect(chapters('Summon: Leviathan')[0].effects).toMatchObject([{ kind: 'massBounce', exceptSubtype: ['Kraken', 'Leviathan', 'Merfolk', 'Octopus', 'Serpent'] }]);
  });
});

describe('Saga chapters (EDHREC cluster 325)', () => {
  it.each(ENGINE)("%s: One Ring's third chapter drains each opponent for their own graveyard's creatures", who => {
    const ring = card('One Ring to Rule Them All', who), [a, b, c] = othersOf(who);
    const s0 = board(who, { [who + 'Battlefield']: [ring], [a + 'Graveyard']: [card('Grizzly Bears', a), card('Hill Giant', a)], [b + 'Graveyard']: [card('Lightning Bolt', b)] });
    const s = chapter(s0, who, ring, 3);
    expect([a, b, c].map(seat => s0[seat + 'Life'] - s[seat + 'Life'])).toEqual([2, 0, 0]);
  });

  it.each(ENGINE)("%s: Phyrexian Scriptures' third chapter exiles every opponent's graveyard, not its own", who => {
    const saga = card('Phyrexian Scriptures', who), foe = foeOf(who);
    const s = chapter(board(who, { [who + 'Battlefield']: [saga], [who + 'Graveyard']: [card('Grizzly Bears', who)], [foe + 'Graveyard']: [card('Hill Giant', foe)] }), who, saga, 3);
    expect(s[foe + 'Graveyard']).toHaveLength(0);
    expect(s[who + 'Graveyard'].some(c => c.name === 'Grizzly Bears')).toBe(true);
  });

  it.each(ENGINE)("%s: The Mending of Dominaria's third chapter returns its lands and shuffles the rest into the library", who => {
    const saga = card('The Mending of Dominaria', who), forest = card('Forest', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [saga], [who + 'Graveyard']: [forest, bears] });
    const s = chapter(s0, who, saga, 3);
    expect(on(s, who, forest)).toBeTruthy();
    expect(s[who + 'Graveyard'].some(c => c.instanceId === bears.instanceId)).toBe(false);
    expect(s[who + 'Library'].some(c => c.instanceId === bears.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Dion's Saga puts a counter on each other creature and gives them flying", who => {
    const bahamut = sagaFace(card("Dion, Bahamut's Dominant // Bahamut, Warden of Light", who));
    const bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [bahamut, bears] });
    const s = chapter(s0, who, bahamut, 1);
    expect(on(s, who, bears).counters['+1/+1']).toBe(1);
    expect(hasKeywordWithStatics(on(s, who, bears), 'flying', computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: the non-Phyrexian bounce and Summon: Leviathan's spared sea creatures", who => {
    const foe = foeOf(who), rager = card('Phyrexian Rager', foe), bears = card('Grizzly Bears', foe), octo = card('Octoprophet', foe);
    const synthesis = sagaFace(card('Jin-Gitaxias // The Great Synthesis', who));
    const s = chapter(board(who, { [who + 'Battlefield']: [synthesis], [foe + 'Battlefield']: [rager, bears] }), who, synthesis, 2);
    expect(on(s, foe, rager)).toBeTruthy();
    expect(on(s, foe, bears)).toBeUndefined();
    const lev = card('Summon: Leviathan', who);
    const t = chapter(board(who, { [who + 'Battlefield']: [lev], [foe + 'Battlefield']: [octo, card('Hill Giant', foe)] }), who, lev, 1);
    expect(on(t, foe, octo)).toBeTruthy();
    expect(t[foe + 'Battlefield'].some(c => c.name === 'Hill Giant')).toBe(false);
    expect(on(t, who, lev)).toBeTruthy();
  });
});

describe('the human decides (EDHREC cluster 325)', () => {
  it("loses life to an engine seat's One Ring for the creatures in their graveyard", () => {
    const ring = card('One Ring to Rule Them All', 'ai');
    const s0 = human(board('ai', { aiBattlefield: [ring], playerGraveyard: [card('Grizzly Bears', 'player'), card('Llanowar Elves', 'player'), card('Hill Giant', 'player')] }), 'player');
    expect(chapter(s0, 'ai', ring, 3).playerLife).toBe(s0.playerLife - 3);
  });
});
