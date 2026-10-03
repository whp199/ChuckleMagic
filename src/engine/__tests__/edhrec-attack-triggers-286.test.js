import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attack-triggers-286.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_at_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const attack = (s, who, ids, foe) => drain(act(s, who, { type: 'DECLARE_ATTACKERS', attackers: ids.map(cardId => ({ cardId, target: foe })) }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const trigger = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered' && /attack/i.test(a.trigger || ''));

describe('the reads (EDHREC cluster 286)', () => {
  it('reads the attack payoffs', () => {
    expect(trigger('Brimaz, King of Oreskos').effects).toMatchObject([{ kind: 'token', attacking: true, tapped: false }]);
    expect(trigger('Soaring Lightbringer').effects).toMatchObject([{ kind: 'token', attacking: true, tapped: true, thatPlayer: true }]);
    expect(trigger('Brimaz, King of Oreskos').effects[0].thatPlayer).toBeUndefined();
    expect(trigger('Rampaging Brontodon').effects).toMatchObject([{ kind: 'pumpIt', power: 1, toughness: 1, perCount: true }]);
    expect(trigger('Orcish Siegemaster').effects).toMatchObject([{ kind: 'pumpIt', power: 'X', toughness: 0, xFrom: { kind: 'greatestStat' } }]);
    expect(trigger('Smaug the Magnificent').effects).toMatchObject([{ kind: 'damage', target: 'any target', xCount: { filter: 'treasures' } }]);
    expect(trigger('Chocobo Knights').effects).toMatchObject([{ kind: 'massGrant', keywords: ['double strike'], withAnyCounter: true }]);
    expect(trigger('Oliphaunt').effects).toMatchObject([{ kind: 'pump', target: 'another creature you control', power: 2, keywords: ['trample'] }]);
    expect(compileAbilities(card('Muxus, Goblin Grandee', 'ai')).find(a => /enters/.test(a.trigger || '')).effects).toMatchObject([{ kind: 'libraryDig', slots: [{ max: 'all', mvMax: 5, to: 'battlefield' }] }]);
  });
});

describe('attacking tokens (EDHREC cluster 286)', () => {
  it.each(ENGINE)('%s: Brimaz\'s Cat Soldier and Soaring Lightbringer\'s Glimmer join the attack on the same player', who => {
    const foe = foeOf(who), brimaz = card('Brimaz, King of Oreskos', who), bringer = card('Soaring Lightbringer', who);
    const s = attack(board(who, { [who + 'Battlefield']: [brimaz, bringer] }), who, [brimaz.instanceId], foe);
    const cat = tokens(s, who, /Cat Soldier/)[0], glimmer = tokens(s, who, /Glimmer/)[0];
    expect(cat).toMatchObject({ attacking: true });
    expect(cat.tapped).toBeFalsy();
    expect(cat.attackingPlayer ?? cat.attackTarget ?? foe).toBe(foe);
    expect(glimmer).toMatchObject({ attacking: true, tapped: true, attackingPlayer: foe });
  });
});

describe('a crewed Vehicle and an animated land (EDHREC cluster 286)', () => {
  it.each(ENGINE)("%s: Parhelion II's two attacking Angels; Restless Ridgeline pumps and untaps another attacker", who => {
    const foe = foeOf(who);
    const ship = card('Parhelion II', who, { typeLine: 'Legendary Artifact Creature — Vehicle', originalTypeLine: 'Legendary Artifact — Vehicle', crewedThisTurn: true });
    const p = attack(board(who, { [who + 'Battlefield']: [ship] }), who, [ship.instanceId], foe);
    const angels = tokens(p, who, /Angel/);
    expect(angels).toHaveLength(2);
    expect(angels.every(a => a.attacking && !a.tapped && a.attackingPlayer === foe)).toBe(true);
    // Restless Ridgeline, animated, attacks beside a Hill Giant: the Giant gets +2/+0 and untaps.
    const ridge = card('Restless Ridgeline', who), giant = card('Hill Giant', who);
    const r0 = { ...board(who, { [who + 'Battlefield']: [ridge, giant], [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 1, G: 1, C: 2 } }), currentPhase: 'main1' };
    const animate = compileAbilities(ridge).findIndex(a => a.kind === 'activated' && (a.effects || []).some(e => /becomes?/i.test(e.raw || '')));
    expect(animate).toBeGreaterThanOrEqual(0);
    const r1 = drain(act(r0, who, { type: 'ACTIVATE_ABILITY', cardId: ridge.instanceId, abilityIndex: animate }));
    const hit = attack({ ...r1, currentPhase: 'declareAttackers' }, who, [ridge.instanceId, giant.instanceId], foe);
    expect(effectiveStats(hit, on(hit, giant.instanceId)).power).toBe(5);
    expect(on(hit, giant.instanceId).tapped).toBeFalsy();
    expect(on(hit, giant.instanceId).attacking).toBeTruthy();
  });
});

describe("Muxus's entry (EDHREC cluster 286)", () => {
  it.each(ENGINE)('%s: the Goblins of mana value 5 or less among the top six enter; the rest go to the bottom', who => {
    const muxus = card('Muxus, Goblin Grandee', who);
    const top = [card('Raging Goblin', who), card('Island', who), card('Muxus, Goblin Grandee', who), card('Raging Goblin', who), card('Hill Giant', who), card('Island', who)];
    const rest = Array.from({ length: 4 }, () => card('Swamp', who));
    const s = { ...board(who, { [who + 'Hand']: [muxus], [who + 'Library']: [...top, ...rest], [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 2, G: 0, C: 4 } }), currentPhase: 'main1' };
    const n = drain(act(s, who, { type: 'CAST_SPELL', cardId: muxus.instanceId }));
    const entered = n[who + 'Battlefield'].map(c => c.instanceId);
    expect(entered).toEqual(expect.arrayContaining([muxus.instanceId, top[0].instanceId, top[3].instanceId]));
    expect(entered).not.toContain(top[2].instanceId);
    const library = n[who + 'Library'].map(c => c.instanceId);
    expect(library.slice(0, 4)).toEqual(rest.map(c => c.instanceId));
    expect(new Set(library.slice(4))).toEqual(new Set([top[1], top[2], top[4], top[5]].map(c => c.instanceId)));
  });
});

describe('attack pumps and damage (EDHREC cluster 286)', () => {
  it.each(ENGINE)('%s: Rampaging Brontodon, Muxus, Orcish Siegemaster, Smaug, Chocobo Knights and Oliphaunt', who => {
    const foe = foeOf(who);
    // Brontodon: +1/+1 for each land you control (three).
    const bronto = card('Rampaging Brontodon', who), lands = [card('Forest', who), card('Forest', who), card('Mountain', who)];
    const b = attack(board(who, { [who + 'Battlefield']: [bronto, ...lands] }), who, [bronto.instanceId], foe);
    expect(effectiveStats(b, on(b, bronto.instanceId))).toMatchObject({ power: 10, toughness: 10 });
    // Muxus: +1/+1 for each OTHER Goblin you control (two).
    const muxus = card('Muxus, Goblin Grandee', who), goblins = [card('Raging Goblin', who), card('Raging Goblin', who)];
    const m = attack(board(who, { [who + 'Battlefield']: [muxus, ...goblins] }), who, [muxus.instanceId], foe);
    expect(effectiveStats(m, on(m, muxus.instanceId))).toMatchObject({ power: 6, toughness: 6 });
    // Orcish Siegemaster: +X/+0, X the greatest power among creatures you control (the Craw Wurm's 6).
    const orc = card('Orcish Siegemaster', who), wurm = card('Craw Wurm', who);
    const o = attack(board(who, { [who + 'Battlefield']: [orc, wurm] }), who, [orc.instanceId], foe);
    expect(effectiveStats(o, on(o, orc.instanceId))).toMatchObject({ power: 6, toughness: 5 });
    // Smaug: damage equal to the Treasures you control (three) to any target.
    const smaug = card('Smaug the Magnificent', who);
    const treasure = () => ({ instanceId: `${who}_treasure_${++seq}`, owner: who, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true,
      rulesText: '{T}, Sacrifice this token: Add one mana of any color.', counters: {}, enteredAt: seq });
    const sm = board(who, { [who + 'Battlefield']: [smaug, treasure(), treasure(), treasure()] });
    expect(tokens(sm, who, /Treasure/)).toHaveLength(3);
    const smashed = attack(sm, who, [smaug.instanceId], foe);
    const lost = SEATS.filter(s => s !== who).reduce((n, s) => n + (40 - smashed[s + 'Life']), 0);
    expect(lost).toBe(3);
    // Chocobo Knights: creatures you control with counters on them gain double strike.
    const knights = card('Chocobo Knights', who), countered = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), plain = card('Hill Giant', who);
    const c = attack(board(who, { [who + 'Battlefield']: [knights, countered, plain] }), who, [knights.instanceId], foe);
    const st = computeStatics(c);
    expect(hasKeywordWithStatics(on(c, countered.instanceId), 'double strike', st)).toBe(true);
    expect(hasKeywordWithStatics(on(c, plain.instanceId), 'double strike', st)).toBe(false);
    // Oliphaunt: another creature you control gets +2/+0 and trample.
    const oli = card('Oliphaunt', who), bears = card('Grizzly Bears', who);
    const ol = attack(board(who, { [who + 'Battlefield']: [oli, bears] }), who, [oli.instanceId], foe);
    expect(effectiveStats(ol, on(ol, bears.instanceId)).power).toBe(4);
    expect(hasKeywordWithStatics(on(ol, bears.instanceId), 'trample', computeStatics(ol))).toBe(true);
    expect(effectiveStats(ol, on(ol, oli.instanceId)).power).toBe(6);
  });
});
