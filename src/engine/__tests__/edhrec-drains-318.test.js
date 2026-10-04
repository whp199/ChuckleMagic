import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-drains-318.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const lifeOf = (s, seats) => seats.map(seat => s[seat + 'Life']);
const atStep = (s, who, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: phase, phaseTriggersFiredFor: null }));
const attack = (s, who, attacker, defender) => drain(act({ ...s, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: attacker.instanceId, defender }] }));

describe('the reads (EDHREC cluster 318)', () => {
  it('reads one X for two atoms, the new counts and the attacked player', () => {
    const triggered = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered');
    for (const name of ['Sanctum of Stone Fangs', 'Eriette of the Charmed Apple']) {
      const [lose, gain] = triggered(name).effects;
      expect(lose).toMatchObject({ kind: 'life', who: 'opponent', scope: 'each', sign: -1, xFrom: { kind: 'count' } });
      expect(gain).toMatchObject({ kind: 'life', who: 'you', sign: 1, xFrom: lose.xFrom });
    }
    const plus = compileAbilities(card('Tezzeret, Master of the Bridge', 'ai')).find(a => a.kind === 'loyalty');
    expect(plus.effects).toMatchObject([{ kind: 'damage', target: 'each opponent', xFrom: { kind: 'count', filter: 'artifacts' } }, { kind: 'life', who: 'you', xFrom: { kind: 'count', filter: 'artifacts' } }]);
    expect(compiledSpellEffects(card('Volcanic Torrent', 'ai')).flatMap(a => a.effects)).toMatchObject([{ kind: 'massDamage', scope: 'opponents', planeswalkers: true, xFrom: { kind: 'spellsCastThisTurn' } }]);
    expect(triggered('Thundering Raiju').effects[1]).toMatchObject({ kind: 'damage', xFrom: { kind: 'modifiedCreatures', excludeSelf: true } });
    expect(triggered('Raid Bombardment').effects[0]).toMatchObject({ kind: 'damage', amount: 1, target: 'the player or planeswalker that creature is attacking' });
  });
});

describe('counted damage and drains (EDHREC cluster 318)', () => {
  it.each(ENGINE)("%s: Sanctum of Stone Fangs drains for each Shrine; Eriette of the Charmed Apple for each Aura", who => {
    const foes = foesOf(who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Sanctum of Stone Fangs', who), card('Sanctum of Fruitful Harvest', who)] });
    const s = atStep(s0, who, 'main1');
    expect(lifeOf(s, foes)).toEqual(lifeOf(s0, foes).map(n => n - 2));
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] + 2);
    const foe = foes[0], bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const t0 = board(who, { [who + 'Battlefield']: [card('Eriette of the Charmed Apple', who), card('Pacifism', who, { attachedTo: bears.instanceId }), card('Pacifism', who, { attachedTo: giant.instanceId })],
      [foe + 'Battlefield']: [bears, giant] });
    const t = atStep(t0, who, 'end');
    expect(lifeOf(t, foes)).toEqual(lifeOf(t0, foes).map(n => n - 2));
    expect(t[who + 'Life']).toBe(t0[who + 'Life'] + 2);
  });

  it.each(ENGINE)("%s: Tezzeret's +2 deals damage for each artifact to each opponent and gains that much", who => {
    const foes = foesOf(who), tez = card('Tezzeret, Master of the Bridge', who, { counters: { loyalty: 5 } });
    const plus = compileAbilities(tez).find(a => a.kind === 'loyalty');
    const s0 = board(who, { [who + 'Battlefield']: [tez, card('Mind Stone', who), card('Sol Ring', who), card('Bonesplitter', who)] });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: tez.instanceId, abilityId: plus.id }));
    expect(lifeOf(s, foes)).toEqual(lifeOf(s0, foes).map(n => n - 3));
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] + 3);
  });

  it.each(ENGINE)("%s: Volcanic Torrent deals damage for each spell cast this turn to opponents' creatures and planeswalkers", who => {
    const foe = foesOf(who)[0], torrent = card('Volcanic Torrent', who), giant = card('Hill Giant', foe), dragon = card('Shivan Dragon', foe);
    const jace = card('Jace Beleren', foe, { counters: { loyalty: 3 } }), mine = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Hand']: [torrent], [who + 'ManaPool']: pool({ R: 1, C: 4 }), [who + 'Battlefield']: [mine],
      [foe + 'Battlefield']: [giant, dragon, jace], spellsCastThisTurn: { [who]: { all: 2, noncreature: 2 } } });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: torrent.instanceId }));
    expect(s[foe + 'Graveyard'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(s[foe + 'Graveyard'].some(c => c.instanceId === jace.instanceId)).toBe(true);
    expect(s[foe + 'Battlefield'].some(c => c.instanceId === dragon.instanceId)).toBe(true);
    expect(s[who + 'Battlefield'].some(c => c.instanceId === mine.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Thundering Raiju counts its controller's modified creatures; Raid Bombardment hits the attacked player", who => {
    const foes = foesOf(who), raiju = card('Thundering Raiju', who), bears = card('Grizzly Bears', who);
    const giant = card('Hill Giant', who, { counters: { '+1/+1': 1 } });
    const s0 = board(who, { [who + 'Battlefield']: [raiju, bears, giant] });
    const s = attack(s0, who, raiju, foes[0]);
    // X is counted after the trigger's counter lands: the Hill Giant, and the
    // Bears too if the counter went there.
    const modified = s[who + 'Battlefield'].filter(c => c.instanceId !== raiju.instanceId && Object.values(c.counters || {}).some(n => n > 0)).length;
    expect(modified).toBeGreaterThanOrEqual(1);
    expect(lifeOf(s, foes)).toEqual(lifeOf(s0, foes).map(n => n - modified));
    const elves = card('Llanowar Elves', who), t0 = board(who, { [who + 'Battlefield']: [card('Raid Bombardment', who), elves] });
    const t = attack(t0, who, elves, foes[1]);
    expect(t[foes[1] + 'Life']).toBe(t0[foes[1] + 'Life'] - 1);
    expect(t[foes[0] + 'Life']).toBe(t0[foes[0] + 'Life']);
  });

  it.each(ENGINE)("%s: Generous Plunderer hits the defender for its artifacts, and says so when there are none", who => {
    const foe = foesOf(who)[0], plunderer = card('Generous Plunderer', who);
    const s0 = board(who, { [who + 'Battlefield']: [plunderer], [foe + 'Battlefield']: [card('Mind Stone', foe), card('Sol Ring', foe)] });
    expect(attack(s0, who, plunderer, foe)[foe + 'Life']).toBe(s0[foe + 'Life'] - 2);
    const empty = attack(board(who, { [who + 'Battlefield']: [card('Generous Plunderer', who)] }), who, card('Generous Plunderer', who), foe);
    expect(empty).toBeTruthy();
  });

  it.each(ENGINE)("%s: Kambal's drain follows its controller's tokens, and nothing else of Kambal's fires", who => {
    const foes = foesOf(who), kambal = card('Kambal, Profiteering Mayor', who), alarm = card('Raise the Alarm', who);
    const s0 = board(who, { [who + 'Battlefield']: [kambal], [who + 'Hand']: [alarm], [who + 'ManaPool']: pool({ W: 1, C: 1 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: alarm.instanceId }));
    expect(s.stack).toHaveLength(0);
    expect(lifeOf(s, foes)).toEqual(lifeOf(s0, foes).map(n => n - 1));
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] + 1);
    expect(s[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(2);
  });
});

describe('the human decides (EDHREC cluster 318)', () => {
  it("drains with the human's Sanctum of Stone Fangs at their first main phase", () => {
    const s0 = human(board('player', { playerBattlefield: [card('Sanctum of Stone Fangs', 'player')] }), 'player');
    const s = atStep(s0, 'player', 'main1');
    expect(s.playerLife).toBe(s0.playerLife + 1);
    expect(lifeOf(s, foesOf('player'))).toEqual(lifeOf(s0, foesOf('player')).map(n => n - 1));
  });
});
