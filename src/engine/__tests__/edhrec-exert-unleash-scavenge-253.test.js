import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exert-unleash-scavenge-253.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardActivatableAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { enterBattlefield, completeAsEntersChoice } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { UNLEASH_CHOICES } from '../riotShape';
import { blockPairError } from '../../services/combat';
import { normalizeCounters } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_eu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const previousSeat = who => SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length];
const attack = (s, who, ids, foe) => declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, ids.map(cardId => ({ cardId, defender: foe }))).state;

describe('exert (EDHREC cluster 253)', () => {
  it('reads the plain exert, a named one, the bare one and the exert trigger', () => {
    const gate = name => compileAbilities(card(name, 'ai')).find(a => a.exertGate);
    expect(gate('Hooded Brawler')).toMatchObject({ trigger: 'Whenever this creature attacks', effects: [{ kind: 'pumpIt', power: 2, toughness: 2 }] });
    expect(gate('Themberchaud')).toMatchObject({ effects: [{ kind: 'grantKeywordsIt' }] });
    expect(gate('Trueheart Twins')).toMatchObject({ effects: [] });
    expect(compileAbilities(card('Trueheart Twins', 'ai')).find(a => /exert a creature/.test(a.trigger || ''))).toMatchObject({ effects: [{ kind: 'massPump' }] });
  });

  it.each(ENGINE)('%s: Hooded Brawler is exerted for +2/+2 and stays tapped through its controller\'s next untap step', who => {
    const foe = foeOf(who), brawler = card('Hooded Brawler', who);
    const s = attack(board(who, { [who + 'Battlefield']: [brawler] }), who, [brawler.instanceId], foe);
    expect(s.stack.some(i => i.card.ability?.exertGate)).toBe(true);
    const done = drain(s);
    expect(live(done, brawler.instanceId)).toMatchObject({ exertedThisTurn: true, skipNextUntap: true });
    expect(effectiveStats(done, live(done, brawler.instanceId))).toMatchObject({ power: 5, toughness: 4 });
    const untap = progressPhase({ ...done, activePlayer: previousSeat(who), priorityPlayer: null, currentPhase: 'end', stack: [] });
    expect(untap.activePlayer).toBe(who);
    expect(live(untap, brawler.instanceId).tapped).toBe(true);
  });

  it('a bare exert is taken for Trueheart Twins\' own "whenever you exert a creature", and Vizier of the True taps an opposing creature', () => {
    const twins = card('Trueheart Twins', 'ai2'), vizier = card('Vizier of the True', 'ai2'), angel = card('Serra Angel', 'ai3');
    const s = attack(board('ai2', { ai2Battlefield: [twins, vizier], ai3Battlefield: [angel] }), 'ai2', [twins.instanceId], 'ai3');
    const done = drain(s);
    expect(live(done, twins.instanceId).exertedThisTurn).toBe(true);
    expect(effectiveStats(done, live(done, twins.instanceId)).power).toBe(5);
    expect(effectiveStats(done, live(done, vizier.instanceId)).power).toBe(4);
    expect(live(done, angel.instanceId).tapped).toBe(true);
    const alone = drain(attack(board('ai2', { ai2Battlefield: [card('Battlefield Scavenger', 'ai2', { instanceId: 'scav' })] }), 'ai2', ['scav'], 'ai3'));
    expect(alone.ai2Battlefield[0].exertedThisTurn).toBe(true);
    const plain = card('Trueheart Twins', 'ai', { rulesText: 'You may exert this creature as it attacks.' });
    const declined = drain(attack(board('ai', { aiBattlefield: [plain] }), 'ai', [plain.instanceId], 'ai2'));
    expect(declined.aiBattlefield[0].exertedThisTurn).toBeUndefined();
  });

  it('a human is asked, and the payoff\'s "it" is the exerted creature', () => {
    const brawler = card('Hooded Brawler', 'player');
    const s = attack(human(board('player', { playerBattlefield: [brawler] }), 'player'), 'player', [brawler.instanceId], 'ai');
    const r = resolveScriptedItem(s, s.stack.at(-1));
    expect(r.requests[0]).toMatchObject({ type: 'mayGate', subject: expect.objectContaining({ instanceId: brawler.instanceId }) });
    expect(r.requests[0].mayEffects.map(e => e.kind)).toEqual(['exertSelf', 'pumpIt']);
  });
});

describe('scavenge (EDHREC cluster 253)', () => {
  it.each(ENGINE)('%s: exiles the card from the graveyard to put its power in counters on a target creature', who => {
    const mangler = card('Dreg Mangler', who, { lastKnownPower: 6 }), bears = card('Grizzly Bears', who);
    const ability = graveyardActivatableAbilities(mangler).find(a => a.keyword === 'scavenge');
    expect(ability).toMatchObject({ activationZone: 'graveyard', timing: 'sorcery' });
    const s = board(who, { [who + 'Graveyard']: [mangler], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ B: 1, G: 1, C: 3 }) });
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: mangler.instanceId, abilityId: ability.id, targetCardId: bears.instanceId }));
    expect(plus(live(done, bears.instanceId))).toBe(Number(mangler.power));
    expect(done[who + 'Exile'].map(c => c.instanceId)).toContain(mangler.instanceId);
    expect(done[who + 'Graveyard'].map(c => c.instanceId)).not.toContain(mangler.instanceId);
  });
});

describe('unleash (EDHREC cluster 253)', () => {
  it.each(ENGINE)('%s: an engine seat unleashes; the countered creature can\'t block', who => {
    const cackler = card('Rakdos Cackler', who), foe = foeOf(who), raider = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Hand']: [cackler], [who + 'ManaPool']: pool({ B: 1, R: 1 }), [foe + 'Battlefield']: [raider] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: cackler.instanceId }));
    const entered = live(done, cackler.instanceId);
    expect(plus(entered)).toBe(1);
    expect(blockPairError(raider, entered, computeStatics(done))).toBeTruthy();
  });

  it('a human chooses: declined, the creature has no counter and blocks', () => {
    const cackler = card('Rakdos Cackler', 'player'), raider = card('Grizzly Bears', 'ai');
    let s = human(board('player', { aiBattlefield: [raider] }), 'player');
    s = enterBattlefield(s, cackler, 'player');
    expect(s.pendingAsEntersChoice).toMatchObject({ kind: 'riot', heading: 'unleash?', options: UNLEASH_CHOICES });
    s = completeAsEntersChoice(s, UNLEASH_CHOICES[1]);
    const entered = s.playerBattlefield.find(c => c.name === 'Rakdos Cackler');
    expect(plus(entered)).toBe(0);
    expect(blockPairError(raider, entered, computeStatics(s))).toBeNull();
    let t = human(board('player', { aiBattlefield: [raider] }), 'player');
    t = completeAsEntersChoice(enterBattlefield(t, card('Rakdos Cackler', 'player'), 'player'), UNLEASH_CHOICES[0]);
    expect(plus(t.playerBattlefield.find(c => c.name === 'Rakdos Cackler'))).toBe(1);
  });

  it('Chaos Imps has trample while it has a +1/+1 counter', () => {
    const imps = card('Chaos Imps', 'ai3', { counters: { '+1/+1': 1 } });
    const s = board('ai3', { ai3Battlefield: [imps] });
    expect(computeStatics(s).get(imps.instanceId)?.grantedKeywords || []).toContain('trample');
    const bare = { ...imps, counters: {} };
    expect(computeStatics(board('ai3', { ai3Battlefield: [bare] })).get(imps.instanceId)?.grantedKeywords || []).not.toContain('trample');
  });
});
