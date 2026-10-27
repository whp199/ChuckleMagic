import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-draws-376.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const library = (who, n = 10) => Array.from({ length: n }, () => card('Island', who));
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const hand = (s, who) => (s[who + 'Hand'] || []).length;

describe('card draw variants (EDHREC cluster 376)', () => {
  it.each(ENGINE)('%s: Visions of Beyond draws three once any graveyard holds twenty cards, else one', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Library']: library(who), [who + 'ManaPool']: pool({ U: 1 }) });
    expect(hand(cast(s, who, card('Visions of Beyond', who)), who)).toBe(1);
    const full = { ...s, [foe + 'Graveyard']: library(foe, 20) };
    expect(hand(cast(full, who, card('Visions of Beyond', who)), who)).toBe(3);
  });

  it.each(ENGINE)("%s: Tezzeret, Artifice Master's 0 draws two with three artifacts, else one", who => {
    const at = n => {
      const tezzeret = card('Tezzeret, Artifice Master', who, { counters: { loyalty: 5 } });
      const s = board(who, { [who + 'Battlefield']: [tezzeret, ...Array.from({ length: n }, () => card('Sol Ring', who))], [who + 'Library']: library(who) });
      const zero = activatableAbilities(tezzeret, computeStatics(s)).find(a => a.kind === 'loyalty' && a.effects?.[0]?.kind === 'conditional');
      return hand(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tezzeret.instanceId, abilityId: zero.id }), who);
    };
    expect(at(2)).toBe(1);
    expect(at(3)).toBe(2);
  });

  it.each(ENGINE)('%s: Flow of Knowledge draws one for each Island, then discards two', who => {
    const s = board(who, { [who + 'Battlefield']: library(who, 3), [who + 'Library']: library(who), [who + 'ManaPool']: pool({ U: 1, C: 4 }) });
    const done = cast(s, who, card('Flow of Knowledge', who));
    expect(hand(done, who)).toBe(1);
    expect(done[who + 'Graveyard'].filter(c => c.name === 'Island')).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Keep Watch draws one for each attacking creature, anyone\'s', who => {
    const [foe] = foesOf(who);
    const s = board(who, { activePlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true, [foe + 'Battlefield']: [card('Grizzly Bears', foe, { attacking: true, attackingPlayer: who }), card('Hill Giant', foe, { attacking: true, attackingPlayer: who }), card('Craw Wurm', foe)],
      [who + 'Library']: library(who), [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    expect(hand(cast(s, who, card('Keep Watch', who)), who)).toBe(2);
  });

  it.each(ENGINE)("%s: Soul's Majesty draws its target creature's power", who => {
    const wurm = card('Craw Wurm', who);
    const s = board(who, { [who + 'Battlefield']: [wurm, card('Grizzly Bears', who)], [who + 'Library']: library(who), [who + 'ManaPool']: pool({ G: 1, C: 4 }) });
    expect(hand(cast(s, who, card("Soul's Majesty", who), { targetCardId: wurm.instanceId }), who)).toBe(6);
  });

  it.each(ENGINE)("%s: Kaito's 0 surveils 2, then draws one for each opponent who lost life this turn", who => {
    const [a, b] = foesOf(who), kaito = card('Kaito, Bane of Nightmares', who, { counters: { loyalty: 4 } });
    const s = board(who, { [who + 'Battlefield']: [kaito], [who + 'Library']: library(who), lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0, [a]: 3, [b]: 1 } });
    const zero = activatableAbilities(kaito, computeStatics(s)).find(x => x.kind === 'loyalty' && x.effects?.[0]?.kind === 'surveil');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: kaito.instanceId, abilityId: zero.id });
    expect(hand(done, who)).toBe(2);
    expect(done[who + 'Graveyard'].length + done[who + 'Library'].length).toBe(8);
  });
});
