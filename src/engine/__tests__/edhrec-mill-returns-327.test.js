import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mill-returns-327.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, soleMillThenPick, soleMayGateShape } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { adventureFaceIndex, faceForCast } from '../castFaces';
import { pickerPool } from '../millPicks';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const has = (zone, c) => zone.some(x => x.instanceId === c.instanceId);
const enter = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
const attack = (s, who, attacker) => drain(act({ ...s, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: attacker.instanceId, defender: foeOf(who) }] }));
const library = (who, names) => [...names.map(n => card(n, who)), ...Array.from({ length: 6 }, () => card('Island', who))];
const adventure = name => compiledSpellEffects(faceForCast(card(name, 'ai'), adventureFaceIndex(card(name, 'ai'))))[0];
const castAdventure = (s, who, c) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, castFace: adventureFaceIndex(c) }));

describe('the reads (EDHREC cluster 327)', () => {
  it('reads each mill and the pick after it', () => {
    const trigger = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered' && a.effects.some(e => e.kind === 'mill'));
    expect(trigger('Blossoming Tortoise').effects).toMatchObject([{ kind: 'mill', amount: 3 }, { kind: 'reanimate', filter: 'land', tapped: true }]);
    expect(soleMillThenPick(trigger('Blossoming Tortoise'))).toBeTruthy();
    expect(trigger('Teval, the Balanced Scale').effects).toMatchObject([{ kind: 'mill', amount: 3 }, { kind: 'reanimate', filter: 'land', tapped: true, optional: true }]);
    expect(soleMayGateShape(trigger('Teval, the Balanced Scale'))).toBeTruthy();
    const minus = compileAbilities(card('Tyvar, Jubilant Brawler', 'ai')).find(a => a.kind === 'loyalty' && a.costs[0].amount === -2);
    expect(minus.effects).toMatchObject([{ kind: 'mill', amount: 3 }, { kind: 'reanimate', filter: 'creature', maxManaValue: 2, optional: true }]);
    expect(soleMillThenPick(minus)).toBeTruthy();
    expect(adventure('Monster Manual // Zoological Study').effects).toMatchObject([{ kind: 'mill', amount: 5 }, { kind: 'regrowth', filter: 'creature', milledOnly: true }]);
    expect(adventure('Bramble Familiar // Fetch Quest').effects).toMatchObject([{ kind: 'mill', amount: 7 }, { kind: 'reanimate', filter: 'creature or enchantment or land', milledOnly: true }]);
  });

  it('reads the pool: the filter, the cap and the milled cards', () => {
    const bears = card('Grizzly Bears', 'ai'), giant = card('Hill Giant', 'ai'), forest = card('Forest', 'ai'), arena = card('Phyrexian Arena', 'ai'), bolt = card('Lightning Bolt', 'ai');
    const s = { aiGraveyard: [bears, giant, forest, arena, bolt] };
    expect(pickerPool(s, 'ai', { kind: 'reanimate', filter: 'creature', maxManaValue: 2 }).map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(pickerPool(s, 'ai', { kind: 'reanimate', filter: 'creature or enchantment or land', milledOnly: true }, null, [forest.instanceId, arena.instanceId, bolt.instanceId]).map(c => c.name)).toEqual(['Forest', 'Phyrexian Arena']);
  });
});

describe('mill, then return (EDHREC cluster 327)', () => {
  it.each(ENGINE)('%s: Blossoming Tortoise mills three and returns a land tapped', who => {
    const tortoise = card('Blossoming Tortoise', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [tortoise], [who + 'Library']: library(who, ['Grizzly Bears', 'Forest', 'Lightning Bolt']) }), who, tortoise));
    const forest = s[who + 'Battlefield'].find(c => c.name === 'Forest');
    expect(forest?.tapped).toBe(true);
    expect(s[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Lightning Bolt']);
  });

  it.each(ENGINE)("%s: Teval's attack mills three and may return a land tapped", who => {
    const teval = card('Teval, the Balanced Scale', who);
    const s = attack(board(who, { [who + 'Battlefield']: [teval], [who + 'Library']: library(who, ['Hill Giant', 'Swamp', 'Lightning Bolt']) }), who, teval);
    expect(s[who + 'Battlefield'].find(c => c.name === 'Swamp')?.tapped).toBe(true);
    expect(s[who + 'Graveyard'].some(c => c.name === 'Swamp')).toBe(false);
  });

  it.each(ENGINE)("%s: Tyvar's −2 returns a creature card of mana value 2 or less, not a bigger one", who => {
    const tyvar = card('Tyvar, Jubilant Brawler', who, { counters: { loyalty: 3 } });
    const s0 = board(who, { [who + 'Battlefield']: [tyvar], [who + 'Library']: library(who, ['Hill Giant', 'Grizzly Bears', 'Llanowar Elves']) });
    const minus = compileAbilities(tyvar).find(a => a.kind === 'loyalty' && a.costs[0].amount === -2);
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: tyvar.instanceId, abilityId: minus.id }));
    expect(s[who + 'Battlefield'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(s[who + 'Graveyard'].some(c => c.name === 'Hill Giant')).toBe(true);
    expect(on(s, who, tyvar).counters.loyalty).toBe(1);
  });

  it.each(ENGINE)('%s: Zoological Study returns a creature card milled this way, not one already there', who => {
    const manual = card('Monster Manual // Zoological Study', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Hand']: [manual], [who + 'Graveyard']: [giant], [who + 'ManaPool']: pool({ G: 1, C: 2 }),
      [who + 'Library']: library(who, ['Grizzly Bears', 'Forest', 'Island', 'Llanowar Elves', 'Island']) });
    const s = castAdventure(s0, who, manual);
    expect(s[who + 'Hand'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(has(s[who + 'Graveyard'], giant)).toBe(true);
    expect(s[who + 'Exile'].some(c => c.instanceId === manual.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Fetch Quest puts a creature, enchantment or land card from among the milled cards onto the battlefield', who => {
    const familiar = card('Bramble Familiar // Fetch Quest', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Hand']: [familiar], [who + 'Graveyard']: [giant], [who + 'ManaPool']: pool({ G: 2, C: 5 }),
      [who + 'Library']: library(who, ['Grizzly Bears', 'Phyrexian Arena', 'Lightning Bolt', 'Forest', 'Island', 'Island', 'Island']) });
    const s = castAdventure(s0, who, familiar);
    expect(s[who + 'Battlefield'].some(c => c.name === 'Phyrexian Arena')).toBe(true);
    expect(has(s[who + 'Graveyard'], giant)).toBe(true);
  });

  it.each(ENGINE)('%s: nothing that fits is milled — the mill alone, and a line', who => {
    const tortoise = card('Blossoming Tortoise', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [tortoise], [who + 'Library']: library(who, ['Grizzly Bears', 'Lightning Bolt', 'Hill Giant']) }), who, tortoise));
    expect(s[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant', 'Lightning Bolt']);
    expect(s.logHistory.some(l => /nothing to return/.test(l))).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 327)', () => {
  it("is asked to pick Blossoming Tortoise's land, and may decline Tyvar's creature", () => {
    const tortoise = card('Blossoming Tortoise', 'player');
    const entered = enter(human(board('player', { playerHand: [tortoise] }), 'player'), 'player', tortoise);
    const r = resolveScriptedItem(entered, entered.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'mayGate', mandatory: true, pickerAtom: { kind: 'reanimate', filter: 'land', tapped: true } });
    const tyvar = card('Tyvar, Jubilant Brawler', 'player', { counters: { loyalty: 3 } });
    const minus = compileAbilities(tyvar).find(a => a.kind === 'loyalty' && a.costs[0].amount === -2);
    const s = act(human(board('player', { playerBattlefield: [tyvar] }), 'player'), 'player', { type: 'ACTIVATE_ABILITY', cardId: tyvar.instanceId, abilityId: minus.id });
    const t = resolveScriptedItem(s, s.stack.at(-1));
    expect(t.requests?.[0]).toMatchObject({ type: 'mayGate', mandatory: false, pickerAtom: { maxManaValue: 2 } });
  });
});
