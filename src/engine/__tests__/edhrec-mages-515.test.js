// EDHREC cluster 515 — Cornered by Black Mages: "Target opponent sacrifices a
// creature of their choice. Create a 0/1 black Wizard creature token with
// "Whenever you cast a noncreature spell, this token deals 1 damage to each
// opponent."" Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mages-515.json';
import { fourSeatState, SEATS, human, eliminated } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec, edictThenTokenShape } from '../abilities';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingKeepSacrifice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (r.requests) return { ...r.state || n, stack: n.stack.slice(0, -1), pendingKeepSacrifice: r.requests[0] }; if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, target) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, ...(target ? { targetCardId: target } : {}) }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name).sort();
const table = (who, foe, theirs) => {
  const mages = card('Cornered by Black Mages', who);
  return { mages, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Hand']: [mages], [who + 'ManaPool']: pool({ B: 3 }), [foe + 'Battlefield']: theirs.map(n => card(n, foe)) } };
};

describe('Cornered by Black Mages (EDHREC cluster 515)', () => {
  it('reads the targeted edict, then the Wizard with its quoted trigger, as one spell aimed at an opponent', () => {
    const mages = card('Cornered by Black Mages', 'ai');
    const [spell] = compiledSpellEffects(mages);
    expect(spell.effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', targetPlayer: true, opponentOnly: true },
      { kind: 'token', amount: 1, subtype: 'Wizard', color: 'black', power: 0, toughness: 1, rulesText: 'Whenever you cast a noncreature spell, this token deals 1 damage to each opponent.' }]);
    expect(edictThenTokenShape(spell)).toBeTruthy();
    expect(compiledSpellTargetSpec(mages)).toMatchObject({ zone: 'players', opponentOnly: true, edict: true });
  });

  it.each(ENGINE)('%s: the target opponent gives up Grizzly Bears, the Wizard is made, and it pings each opponent for a noncreature spell', who => {
    const foe = SEATS.find(s => s !== who);
    const { s, mages } = table(who, foe, ['Grizzly Bears', 'Craw Wurm']);
    const done = drain(cast(s, who, mages, foe));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), names(done[who + 'Graveyard'])]).toEqual([['Craw Wurm'], ['Grizzly Bears'], ['Cornered by Black Mages']]);
    const wizard = done[who + 'Battlefield'].find(c => c.name === 'Wizard Token');
    expect(wizard).toMatchObject({ power: 0, toughness: 1, isToken: true });
    // A creature spell is no trigger; Night's Whisper is.
    const elves = card('Llanowar Elves', who), whisper = card("Night's Whisper", who);
    const ready = { ...done, [who + 'Hand']: [elves, whisper], [who + 'ManaPool']: pool({ G: 1, B: 2 }), [who + 'Library']: [card('Grizzly Bears', who), card('Grizzly Bears', who)] };
    const creature = drain(cast(ready, who, elves));
    expect(SEATS.map(x => creature[x + 'Life'])).toEqual(SEATS.map(() => 40));
    const pinged = drain(cast(creature, who, whisper));
    expect(SEATS.map(x => pinged[x + 'Life'])).toEqual(SEATS.map(x => x === who ? 38 : 39));
  });

  it.each(ENGINE)('%s: an opponent with no creature sacrifices nothing, and the Wizard is still made', who => {
    const foe = SEATS.find(s => s !== who);
    const { s, mages } = table(who, foe, []);
    const done = drain(cast(s, who, mages, foe));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard'])]).toEqual([['Wizard Token'], ['Cornered by Black Mages']]);
  });

  it('the human it targets chooses Craw Wurm; the Wizard is its caster\'s, and a smuggled ability is dropped', () => {
    const { s, mages } = table('ai2', 'player', ['Grizzly Bears', 'Craw Wurm']);
    const asked = drain(cast(human(s, 'player'), 'ai2', mages, 'player'));
    const req = asked.pendingKeepSacrifice;
    expect(req).toMatchObject({ type: 'keepSacrifice', sacrifice: 1, filter: 'creature', sourceCardName: 'Cornered by Black Mages' });
    const wurm = asked.playerBattlefield.find(c => c.name === 'Craw Wurm');
    const done = completeTwoSeatKeepSacrifice(asked, req, [wurm.instanceId]);
    expect([names(done.playerBattlefield), names(done.playerGraveyard), names(done.ai2Battlefield), names(done.ai2Graveyard)])
      .toEqual([['Grizzly Bears'], ['Craw Wurm'], ['Wizard Token'], ['Cornered by Black Mages']]);
    expect(done.ai2Battlefield[0]).toMatchObject({ power: 0, toughness: 1, rulesText: 'Whenever you cast a noncreature spell, this token deals 1 damage to each opponent.' });
    const smuggled = { ...req, payload: { ...req.payload, after: req.payload.after.map(m => ({ ...m, rulesText: 'x'.repeat(201) })) } };
    expect(names(completeTwoSeatKeepSacrifice(asked, smuggled, [wurm.instanceId]).ai2Battlefield)).toEqual([]);
  });

  it('a target illegal as it resolves counters the whole spell: no sacrifice, no Wizard (CR 608.2b)', () => {
    const { s, mages } = table('ai', 'ai3', ['Grizzly Bears']);
    const onStack = cast(s, 'ai', mages, 'ai3');
    expect(onStack.stack).toHaveLength(1);
    const warded = drain({ ...onStack, ai3Battlefield: [...onStack.ai3Battlefield, card('Leyline of Sanctity', 'ai3')] });
    expect([names(warded.ai3Battlefield), warded.aiBattlefield, names(warded.aiGraveyard)]).toEqual([['Grizzly Bears', 'Leyline of Sanctity'], [], ['Cornered by Black Mages']]);
    expect(warded.logHistory.some(l => /\[Fizzle\] "Cornered by Black Mages"/.test(l))).toBe(true);
    const gone = drain(eliminated(onStack, 'ai3'));
    expect([gone.aiBattlefield, names(gone.aiGraveyard)]).toEqual([[], ['Cornered by Black Mages']]);
  });

  it('keeps refusing an untargeted edict, two tokens, a tapped token or a token for another player beside it', () => {
    const mages = card('Cornered by Black Mages', 'ai');
    const printed = rulesText => compiledSpellEffects({ ...mages, rulesText });
    expect(printed('Each opponent sacrifices a creature of their choice.\nCreate a 0/1 black Wizard creature token.')).toEqual([]);
    expect(printed('Target opponent sacrifices a creature of their choice.\nCreate two 0/1 black Wizard creature tokens.')).toEqual([]);
    expect(printed('Target opponent sacrifices a creature of their choice.\nCreate a tapped 0/1 black Wizard creature token.')).toEqual([]);
    expect(printed('Target opponent sacrifices a creature of their choice.\nTarget player creates a 0/1 black Wizard creature token.')).toEqual([]);
  });
});
