import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activations-371.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities, graveyardActivatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ac_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const lands = (who, n, name = 'Forest') => Array.from({ length: n }, () => card(name, who));
const tokens = (s, who, subtype) => s[who + 'Battlefield'].filter(c => c.isToken && new RegExp(`\\b${subtype}\\b`).test(c.typeLine || c.name || ''));
// The engine seat's activation, through the validator every surface asks.
const action = (s, source, pick = () => true, extra = {}, graveyard = false) => {
  const abilities = graveyard ? graveyardActivatableAbilities(source) : activatableAbilities(source, computeStatics(s));
  return { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: abilities.find(pick).id, ...extra };
};
const allowed = (s, who, a) => validateAiAction(viewFor(s, who), swapAction(a, who, 'ai')).ok;
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const enter = (s, who, c) => applyMutations({ ...s, [who + 'Hand']: [...s[who + 'Hand'], c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who);

describe('activation conditions (EDHREC cluster 371)', () => {
  it.each(ENGINE)('%s: Tectonic Edge waits for an opponent with four or more lands', who => {
    const [foe] = foesOf(who), edge = card('Tectonic Edge', who), tower = card('Command Tower', foe);
    const s = board(who, { [who + 'Battlefield']: [edge, card('Forest', who)], [foe + 'Battlefield']: [tower, ...lands(foe, 2, 'Island')] });
    const a = action(s, edge, x => x.effects?.[0]?.kind === 'destroy', { targetCardId: tower.instanceId });
    expect(allowed(s, who, a)).toBe(false);
    const four = { ...s, [foe + 'Battlefield']: [...s[foe + 'Battlefield'], card('Island', foe)] };
    expect(allowed(four, who, a)).toBe(true);
    const done = act(four, who, a);
    expect(done[foe + 'Battlefield'].some(c => c.instanceId === tower.instanceId)).toBe(false);
    expect(done[foe + 'Graveyard'].some(c => c.name === 'Command Tower')).toBe(true);
  });

  it.each(ENGINE)('%s: Speaker of the Heavens makes an Angel at 7 life over the starting total, as a sorcery', who => {
    const speaker = card('Speaker of the Heavens', who);
    const s = board(who, { [who + 'Battlefield']: [speaker], [who + 'Life']: 46 });
    const a = action(s, speaker, x => x.effects?.[0]?.kind === 'token');
    expect(allowed(s, who, a)).toBe(false);
    const rich = { ...s, [who + 'Life']: 47 };
    expect(allowed(rich, who, a)).toBe(true);
    expect(allowed({ ...rich, currentPhase: 'beginCombat' }, who, a)).toBe(false);
    expect(tokens(act(rich, who, a), who, 'Angel')).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Goro-Goro makes a Dragon Spirit while a modified creature of its controller attacks', who => {
    const goro = card('Goro-Goro, Disciple of Ryusei', who), [foe] = foesOf(who);
    const plain = card('Grizzly Bears', who, { attacking: true, attackingPlayer: foe });
    const s = board(who, { currentPhase: 'declareBlockers', blocksDeclared: true, [who + 'Battlefield']: [goro, plain], [who + 'ManaPool']: pool({ R: 2, C: 3 }) });
    const a = action(s, goro, x => x.effects?.[0]?.kind === 'token');
    expect(allowed(s, who, a)).toBe(false);
    const modified = { ...s, [who + 'Battlefield']: [goro, { ...plain, counters: { '+1/+1': 1 } }] };
    expect(allowed(modified, who, a)).toBe(true);
    expect(tokens(act(modified, who, a), who, 'Dragon')).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Lilypad Village surveils after a Frog entered under its controller\'s control this turn', who => {
    const village = card('Lilypad Village', who);
    const s = board(who, { [who + 'Battlefield']: [village], [who + 'ManaPool']: pool({ U: 1 }), [who + 'Library']: lands(who, 4, 'Island') });
    const a = action(s, village, x => x.effects?.[0]?.kind === 'surveil');
    expect(allowed(enter(s, who, card('Grizzly Bears', who)), who, a)).toBe(false);
    const frog = enter(s, who, card('Spore Frog', who));
    expect(allowed(frog, who, a)).toBe(true);
    expect(act(frog, who, a)[who + 'Graveyard']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Bloodsoaked Champion returns from its graveyard once its controller attacked this turn', who => {
    const champ = card('Bloodsoaked Champion', who);
    const s = board(who, { [who + 'Graveyard']: [champ], [who + 'ManaPool']: pool({ B: 1, C: 1 }) });
    const a = action(s, champ, () => true, {}, true);
    expect(allowed(s, who, a)).toBe(false);
    const raided = { ...s, attackedWithThisTurn: { [who]: 1 } };
    expect(allowed(raided, who, a)).toBe(true);
    expect(act(raided, who, a)[who + 'Battlefield'].some(c => c.name === 'Bloodsoaked Champion')).toBe(true);
  });

  it.each(ENGINE)('%s: Diamond City moves its shield counter once two creatures entered under its controller\'s control', who => {
    const city = card('Diamond City', who, { counters: { shield: 1 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [city, bears] });
    const a = action(s, city, x => x.effects?.[0]?.kind === 'moveSourceCounterTo', { targetCardId: bears.instanceId });
    const one = enter(s, who, card('Hill Giant', who));
    expect(allowed(one, who, a)).toBe(false);
    const two = enter(one, who, card('Spore Frog', who));
    expect(allowed(two, who, a)).toBe(true);
    const moved = act(two, who, a);
    expect(normalizeCounters(moved[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId)).shield).toBe(1);
    expect(normalizeCounters(moved[who + 'Battlefield'].find(c => c.instanceId === city.instanceId)).shield || 0).toBe(0);
  });

  it.each(ENGINE)('%s: Metallurgic Summonings returns its controller\'s instants and sorceries with six artifacts out', who => {
    const summon = card('Metallurgic Summonings', who);
    const rings = n => Array.from({ length: n }, () => card('Sol Ring', who));
    const s = board(who, { [who + 'Battlefield']: [summon, ...rings(5)], [who + 'Graveyard']: [card('Lightning Bolt', who), card('Opt', who), card('Grizzly Bears', who)], [who + 'ManaPool']: pool({ U: 2, C: 3 }) });
    const a = action(s, summon, x => x.effects?.[0]?.kind === 'graveyardToHandAll');
    expect(allowed(s, who, a)).toBe(false);
    const six = { ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], card('Sol Ring', who)] };
    expect(allowed(six, who, a)).toBe(true);
    const done = act(six, who, a);
    expect(done[who + 'Hand'].map(c => c.name).sort()).toEqual(['Lightning Bolt', 'Opt']);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done[who + 'Exile'].some(c => c.name === 'Metallurgic Summonings')).toBe(true);
  });
});
