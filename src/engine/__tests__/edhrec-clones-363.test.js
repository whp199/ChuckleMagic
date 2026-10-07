import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-clones-363.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { cloneShapeOf, activatableAbilities } from '../abilities';
import { cloneCandidates, enterBattlefield, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { emitEvent } from '../events';
import { graveyardTokenCopySpec } from '../tokens';
import { getManaProduction, hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const enter = (s, c, side, ctx = {}) => { const r = enterBattlefield(s, c, side, ctx); return r.state ?? r; };
const field = (s, who) => s[who + 'Battlefield'];
const live = (s, who, c) => field(s, who).find(x => x.instanceId === c.instanceId);
const names = cs => cs.map(c => c.name).sort();

describe('the reads (EDHREC cluster 363)', () => {
  it("reads each clone's filter, scope and riders", () => {
    expect(cloneShapeOf(card('Sakashima the Impostor', 'ai'))).toMatchObject({ keepName: true, legendary: true, addedAbilities: [expect.stringMatching(/^\{2\}\{U\}\{U\}: Return Sakashima the Impostor/)] });
    expect(cloneShapeOf(card("Sakashima's Student", 'ai'))).toMatchObject({ addTypes: ['Ninja'] });
    expect(cloneShapeOf(card('Deceptive Frostkite', 'ai'))).toMatchObject({ scope: 'own', minPower: 4, addTypes: ['Dragon'], keywords: ['flying'] });
    expect(cloneShapeOf(card('Altered Ego', 'ai'))).toMatchObject({ extraCounter: '+1/+1', extraCounterX: true });
    expect(cloneShapeOf(card('Echoing Deeps', 'ai'))).toMatchObject({ tapped: true, scope: 'graveyard', filter: 'land card', addTypes: ['Cave'] });
    expect(cloneShapeOf(card('Vizier of Many Faces', 'ai'))).toMatchObject({ embalmedRider: true });
  });

  it("offers only what each clone may copy", () => {
    const who = 'ai', foe = foeOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Craw Wurm', who), card('Hill Giant', who)], [foe + 'Battlefield']: [card('Serra Angel', foe)],
      [foe + 'Graveyard']: [card('Forest', foe), card('Grizzly Bears', foe)], [who + 'Graveyard']: [card('Island', who)] });
    const offered = c => names(cloneCandidates(s, c, who, cloneShapeOf(c)));
    expect(offered(card('Deceptive Frostkite', who))).toEqual(['Craw Wurm']);
    expect(offered(card('Echoing Deeps', who))).toEqual(['Forest', 'Island']);
    expect(offered(card("Sakashima's Student", who))).toEqual(['Craw Wurm', 'Hill Giant', 'Serra Angel']);
  });
});

describe('the clones enter (EDHREC cluster 363)', () => {
  it.each(ENGINE)("%s: Sakashima the Impostor copies Serra Angel under its own name, legendary, and returns itself to hand at the next end step", who => {
    const foe = foeOf(who), sakashima = card('Sakashima the Impostor', who);
    const s = enter(board(who, { [foe + 'Battlefield']: [card('Serra Angel', foe)], [who + 'ManaPool']: pool({ U: 2, C: 2 }) }), sakashima, who);
    const copy = live(s, who, sakashima);
    expect(copy).toMatchObject({ name: 'Sakashima the Impostor', power: '4', toughness: '4' });
    expect(copy.typeLine).toMatch(/^Legendary Creature — Angel/);
    expect(hasKeywordWithStatics(copy, 'flying', computeStatics(s))).toBe(true);
    const bounce = activatableAbilities(copy, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'delayedBounceSelf');
    const action = { type: 'ACTIVATE_ABILITY', cardId: copy.instanceId, abilityId: bounce.id };
    const armed = drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
    expect(live(armed, who, sakashima)).toBeTruthy();
    const done = drain(emitEvent({ ...armed, currentPhase: 'end' }, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect(live(done, who, sakashima)).toBeUndefined();
    expect(done[who + 'Hand'].map(c => c.name)).toContain('Sakashima the Impostor');
  });

  it.each(ENGINE)("%s: Sakashima's Student is a Ninja too; Deceptive Frostkite copies its controller's Craw Wurm as a flying Dragon", who => {
    const foe = foeOf(who), student = card("Sakashima's Student", who);
    const s = enter(board(who, { [foe + 'Battlefield']: [card('Serra Angel', foe)] }), student, who);
    expect(live(s, who, student).typeLine).toMatch(/Angel Ninja$/);
    const kite = card('Deceptive Frostkite', who);
    const t = enter(board(who, { [who + 'Battlefield']: [card('Craw Wurm', who), card('Hill Giant', who)], [foe + 'Battlefield']: [card('Shivan Dragon', foe)] }), kite, who);
    const copy = live(t, who, kite);
    expect(copy).toMatchObject({ name: 'Craw Wurm', power: '6' });
    expect(copy.typeLine).toMatch(/Wurm Dragon$/);
    expect(hasKeywordWithStatics(copy, 'flying', computeStatics(t))).toBe(true);
    const alone = card('Deceptive Frostkite', who);
    const u = enter(board(who, { [who + 'Battlefield']: [card('Hill Giant', who)], [foe + 'Battlefield']: [card('Shivan Dragon', foe)] }), alone, who);
    expect(live(u, who, alone).name).toBe('Deceptive Frostkite');
  });

  it.each(ENGINE)('%s: Altered Ego cast for X = 3 copies Craw Wurm with three more +1/+1 counters', who => {
    const ego = card('Altered Ego', who, { xValue: 3 });
    const s = enter(board(who, { [who + 'Battlefield']: [card('Craw Wurm', who)] }), ego, who, { castEntry: true });
    expect(live(s, who, ego)).toMatchObject({ name: 'Craw Wurm', counters: { '+1/+1': 3 } });
    const free = card('Altered Ego', who);
    const t = enter(board(who, { [who + 'Battlefield']: [card('Craw Wurm', who)] }), free, who);
    expect(live(t, who, free).counters['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Echoing Deeps enters tapped as a copy of a graveyard's Forest, a Cave too", who => {
    const foe = foeOf(who), deeps = card('Echoing Deeps', who);
    const s = enter(board(who, { [foe + 'Graveyard']: [card('Forest', foe)] }), deeps, who);
    const copy = live(s, who, deeps);
    expect(copy).toMatchObject({ name: 'Forest', tapped: true });
    expect(copy.typeLine).toMatch(/Forest Cave$/);
    expect(getManaProduction(copy)?.options?.some(o => o.bundle.G === 1)).toBe(true);
    const empty = card('Echoing Deeps', who);
    expect(live(enter(board(who), empty, who), who, empty).name).toBe('Echoing Deeps');
  });

  it.each(ENGINE)("%s: Vizier of Many Faces' embalmed token copies Shivan Dragon as a white Zombie with no mana cost; the card copies it plainly", who => {
    const foe = foeOf(who), vizier = card('Vizier of Many Faces', who);
    const s = board(who, { [foe + 'Battlefield']: [card('Shivan Dragon', foe)] });
    const token = graveyardTokenCopySpec(vizier, who, { eternalize: false });
    const done = applyMutations(s, [token], who, {});
    const copy = field(done, who).find(c => c.isToken);
    expect(copy).toMatchObject({ name: 'Shivan Dragon', manaCost: '', colors: ['W'] });
    expect(copy.typeLine).toMatch(/Dragon Zombie$/);
    const plain = enter(s, card('Vizier of Many Faces', who), who);
    const dragon = field(plain, who).find(c => c.name === 'Shivan Dragon');
    expect(dragon).toMatchObject({ manaCost: fixture.cards.find(c => c.name === 'Shivan Dragon').manaCost, colors: ['R'] });
    expect(dragon.typeLine).not.toMatch(/Zombie/);
  });
});
