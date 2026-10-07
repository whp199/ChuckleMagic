import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-backgrounds-365.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, staticClauseServed, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { declareAttackers } from '../attackers';
import { commanderGrantQuotes, commanderGrantView } from '../commanderGrants';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const commander = (name, owner, extra = {}) => card(name, owner, { isCommander: true, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const fire = (s, event) => drain(emitEvent(s, event, { forceStackTriggers: true }).state);
const library = (who, n = 5) => Array.from({ length: n }, () => card('Island', who));
const token = (owner, extra = {}) => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', rulesText: '', isToken: true,
  instanceId: `${owner}_tok_${++seq}`, owner, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const lostBy = (s0, s, seats) => seats.reduce((n, seat) => n + s0[seat + 'Life'] - s[seat + 'Life'], 0);

describe('the reads (EDHREC cluster 365)', () => {
  it("reads each Background's quotes; a trigger quote is a derived ability scoped to its controller's commanders", () => {
    expect(commanderGrantQuotes(card('Inspiring Leader', 'ai').rulesText)).toEqual(['Creature tokens you control get +2/+2.']);
    for (const name of ['Inspiring Leader', 'Agent of the Iron Throne', 'Guild Artisan', 'Folk Hero', 'Passionate Archaeologist']) {
      const bg = card(name, 'ai');
      expect(staticClauseServed(bg, bg.rulesText.split('\n')[0]), name).toBe(true);
    }
    const agent = compileAbilities(card('Agent of the Iron Throne', 'ai')).filter(a => a.kind === 'triggered');
    expect(agent).toHaveLength(1);
    expect(agent[0]).toMatchObject({ scope: 'ownCommander', derived: true, effects: [{ kind: 'life', amount: -1, who: 'opponent' }] });
    expect(compileAbilities(card('Guild Artisan', 'ai')).find(a => a.kind === 'triggered').interveningIf).toEqual({ kind: 'attackingMostLife', opponentsOnly: true });
    expect(compileAbilities(card('Haunted One', 'ai')).some(a => a.scope === 'ownCommander')).toBe(false);
    const s = board('ai', { aiBattlefield: [card('Inspiring Leader', 'ai'), commander('Hill Giant', 'ai')] });
    expect(commanderGrantView(s).aiBattlefield[1].rulesText).toMatch(/Creature tokens you control get \+2\/\+2\./);
    expect(commanderGrantView(board('ai', { aiBattlefield: [card('Hill Giant', 'ai')] })).aiBattlefield[0].rulesText).toBe('');
  });
});

describe('the Backgrounds (EDHREC cluster 365)', () => {
  it.each(ENGINE)("%s: Inspiring Leader gives its controller's creature tokens +2/+2 while their commander is out, and only theirs", who => {
    const [foe] = foesOf(who), mine = token(who), theirs = token(foe);
    const s = board(who, { [who + 'Battlefield']: [card('Inspiring Leader', who), commander('Hill Giant', who), mine], [foe + 'Battlefield']: [theirs] });
    expect(effectiveStats(s, mine)).toMatchObject({ power: 3, toughness: 3 });
    expect(effectiveStats(s, theirs)).toMatchObject({ power: 1, toughness: 1 });
    const noCommander = board(who, { [who + 'Battlefield']: [card('Inspiring Leader', who), card('Hill Giant', who), mine] });
    expect(effectiveStats(noCommander, mine)).toMatchObject({ power: 1, toughness: 1 });
    const stolen = board(who, { [who + 'Battlefield']: [card('Inspiring Leader', who), mine], [foe + 'Battlefield']: [commander('Hill Giant', who)] });
    expect(effectiveStats(stolen, mine)).toMatchObject({ power: 1, toughness: 1 });
    expect(computeStatics(s).get(mine.instanceId).powerDelta).toBe(2);
  });

  it.each(ENGINE)("%s: Agent of the Iron Throne drains each opponent when its controller's creature dies, while their commander is out", who => {
    const bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Agent of the Iron Throne', who), commander('Hill Giant', who), bears] });
    const s = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(lostBy(s0, s, foesOf(who))).toBe(3);
    const lone = card('Grizzly Bears', who);
    const t0 = board(who, { [who + 'Battlefield']: [card('Agent of the Iron Throne', who), lone] });
    const t = drain(applyMutations(t0, [{ type: 'MOVE_CARD', cardId: lone.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(lostBy(t0, t, foesOf(who))).toBe(0);
  });

  it.each(ENGINE)('%s: Guild Artisan makes two Treasures when the commander attacks a player no opponent has more life than', who => {
    const [a, b] = foesOf(who);
    const attack = (lives, defender) => {
      const general = commander('Hill Giant', who);
      const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [card('Guild Artisan', who), general], ...lives });
      return drain(declareAttackers(s, who, [{ cardId: general.instanceId, defender }]).state);
    };
    const treasures = s => s[who + 'Battlefield'].filter(c => /Treasure/.test(c.name)).length;
    expect(treasures(attack({ [a + 'Life']: 40, [b + 'Life']: 30 }, a))).toBe(2);
    expect(treasures(attack({ [a + 'Life']: 30, [b + 'Life']: 40 }, a))).toBe(0);
    expect(treasures(attack({ [who + 'Life']: 50, [a + 'Life']: 40, [b + 'Life']: 40 }, a))).toBe(2);
    const plain = card('Hill Giant', who);
    const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [card('Guild Artisan', who), plain] });
    expect(treasures(drain(declareAttackers(s, who, [{ cardId: plain.instanceId, defender: a }]).state))).toBe(0);
  });

  it.each(ENGINE)('%s: Folk Hero draws once a turn for a spell sharing a creature type with the commander', who => {
    const s0 = board(who, { [who + 'Battlefield']: [card('Folk Hero', who), commander('Llanowar Elves', who)], [who + 'Library']: library(who), [who + 'Hand']: [] });
    const elf = fire(s0, { type: 'cast', controller: who, subject: card('Elvish Mystic', who) });
    expect(elf[who + 'Hand']).toHaveLength(1);
    const again = fire(elf, { type: 'cast', controller: who, subject: card('Elvish Mystic', who) });
    expect(again[who + 'Hand']).toHaveLength(1);
    expect(fire(s0, { type: 'cast', controller: who, subject: card('Goblin Guide', who) })[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Passionate Archaeologist: a spell cast from exile has the commander deal its mana value to an opponent', who => {
    // The commander deals it: its lifelink gains its controller the life.
    const general = commander('Hill Giant', who, { keywords: ['Lifelink'], rulesText: 'Lifelink' });
    const s0 = board(who, { [who + 'Battlefield']: [card('Passionate Archaeologist', who), general] });
    const fromExile = fire(s0, { type: 'cast', controller: who, subject: card('Sol Ring', who), payload: { castFrom: 'exile' } });
    expect(lostBy(s0, fromExile, foesOf(who))).toBe(1);
    expect(fromExile[who + 'Life']).toBe(41);
    expect(lostBy(s0, fire(s0, { type: 'cast', controller: who, subject: card('Sol Ring', who) }), foesOf(who))).toBe(0);
  });
});
