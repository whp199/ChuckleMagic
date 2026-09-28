// EDHREC cluster 167 — entering and dying qualifiers: the creature the event
// named, and what it was. Enduring Courage's "it gets +2/+0 and gains haste",
// Guide of Souls' energy (and an energy cost that is checked and paid),
// Amulet of Vigor's "enters tapped", Intruder Alarm's untap and its untap-step
// lock, Junk Winder's frozen tap, Hero's Blade and Thornbite Staff attaching
// to the creature that entered, Lord Skitter's "up to one" graveyard exile,
// Luminous Broodmoth's "without flying" and Necroskitter's "-1/-1 counter"
// returns, Chainer's "if you didn't cast it from your hand", Wilhelt's
// "another Zombie … if it didn't have decayed", Massacre Girl's toughness,
// Meren's experience, Liesa's end-step return and Unstoppable Slasher's
// "if it had no counters on it". Every oracle string is real Scryfall text
// (fixtures/edhrec-arrivals-167.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-arrivals-167.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations, enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { effectiveStats } from '../statics';
import { playerCountersOf } from '../playerCounters';
import { announcedTriggerSpec } from '../zoneTargets';
import { progressPhase } from '../../services/gameEngine';
import { hasKeyword } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const put = (s, c, side, extra = {}) => applyMutations({ ...s, [`${side}Hand`]: [...(s[`${side}Hand`] || []), c] },
  [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', ...extra }], side, ctx);
const kill = (s, c, side) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], side, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('entering', () => {
  it('Enduring Courage: the creature that entered gets +2/+0 and haste', () => {
    const courage = card('Enduring Courage', 'player'), bears = card('Grizzly Bears', 'player');
    const s = put(fourSeatState({ playerBattlefield: [courage] }), bears, 'player');
    const done = resolve(s, stackedBy(s, 'Enduring Courage')[0]);
    expect(effectiveStats(done, live(done, bears)).power).toBe(4);
    expect(hasKeyword(live(done, bears), 'haste')).toBe(true);
  });
  it('Guide of Souls: a life and an energy; an energy cost is checked against the counters and paid', () => {
    const guide = card('Guide of Souls', 'player');
    const s = put(fourSeatState({ playerBattlefield: [guide] }), card('Grizzly Bears', 'player'), 'player');
    const done = resolve(s, stackedBy(s, 'Guide of Souls')[0]);
    expect(done.playerLife).toBe(s.playerLife + 1);
    expect(playerCountersOf(done, 'player').energy).toBe(1);
    const ancient = card('Aethersquall Ancient', 'player');
    const bounce = compileAbilities(ancient).find(a => a.kind === 'activated');
    expect(validateCosts(bounce, ancient, fourSeatState({ playerBattlefield: [ancient] }), 'player').ok).toBe(false);
    const rich = fourSeatState({ playerBattlefield: [ancient], playerCounters: { player: { energy: 9 } } });
    expect(validateCosts(bounce, ancient, rich, 'player').ok).toBe(true);
    expect(playerCountersOf(payNonManaCosts(rich, bounce, ancient, 'player').state, 'player').energy).toBe(1);
  });
  it('Amulet of Vigor untaps a permanent that entered tapped, and ignores one that did not', () => {
    const amulet = card('Amulet of Vigor', 'player'), forest = card('Forest', 'player');
    const tapped = put(fourSeatState({ playerBattlefield: [amulet] }), forest, 'player', { tapped: true });
    expect(live(tapped, forest).tapped).toBe(true);
    const done = resolve(tapped, stackedBy(tapped, 'Amulet of Vigor')[0]);
    expect(live(done, forest).tapped).toBe(false);
    const untapped = put(fourSeatState({ playerBattlefield: [amulet] }), card('Forest', 'player'), 'player');
    expect(stackedBy(untapped, 'Amulet of Vigor')).toHaveLength(0);
  });
  it('Intruder Alarm untaps every player\'s creatures, and no creature untaps in its controller\'s untap step', () => {
    const alarm = card('Intruder Alarm', 'player'), mine = card('Grizzly Bears', 'player', { tapped: true }), theirs = card('Serra Angel', 'ai', { tapped: true });
    const s = put(fourSeatState({ playerBattlefield: [alarm, mine], aiBattlefield: [theirs] }), card('Llanowar Elves', 'ai'), 'ai');
    const done = resolve(s, stackedBy(s, 'Intruder Alarm')[0]);
    expect(live(done, mine).tapped).toBe(false);
    expect(live(done, theirs).tapped).toBe(false);
    const forest = card('Forest', 'ai', { tapped: true }), elves = card('Llanowar Elves', 'ai', { tapped: true });
    let n = fourSeatState({ playerBattlefield: [alarm], aiBattlefield: [forest, elves], activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'end',
      playerLibrary: [card('Forest', 'player')], aiLibrary: [card('Forest', 'ai')] });
    for (let i = 0; i < 6 && n.activePlayer === 'player'; i++) n = progressPhase(n);
    expect(n.activePlayer).toBe('ai');
    expect(live(n, forest).tapped).toBe(false);
    expect(live(n, elves).tapped).toBe(true);
  });
  it('Junk Winder taps an opponent\'s permanent that skips its next untap', () => {
    const winder = card('Junk Winder', 'player'), ring = card('Sol Ring', 'ai');
    const ability = compileAbilities(winder).find(a => a.kind === 'triggered');
    const s = fourSeatState({ playerBattlefield: [winder], aiBattlefield: [ring] });
    const item = { instanceId: 'jw', controller: 'player', isTrigger: true, targetCardId: ring.instanceId,
      card: { name: 'Junk Winder ETB Trigger', isTrigger: true, typeLine: 'Triggered Ability', originalCard: winder, ability },
      triggerContext: { eventType: 'etb', subject: { ...card('Grizzly Bears', 'player'), isToken: true }, subjectController: 'player' } };
    const done = resolve({ ...s, stack: [item] }, item);
    expect(live(done, ring)).toMatchObject({ tapped: true, skipNextUntap: true });
  });
  it('Hero\'s Blade attaches to a legendary creature that entered; Thornbite Staff to a Shaman', () => {
    const blade = card('Hero\'s Blade', 'ai'), isamaru = card('Isamaru, Hound of Konda', 'ai');
    const s = put(fourSeatState({ aiBattlefield: [blade] }), isamaru, 'ai');
    expect(stackedBy(put(fourSeatState({ aiBattlefield: [blade] }), card('Grizzly Bears', 'ai'), 'ai'), 'Hero\'s Blade')).toHaveLength(0);
    const done = resolve(s, stackedBy(s, 'Hero\'s Blade')[0]);
    expect(live(done, blade).attachedTo).toBe(isamaru.instanceId);
    const staff = card('Thornbite Staff', 'ai'), shaman = card('Fauna Shaman', 'ai');
    const t = put(fourSeatState({ aiBattlefield: [staff] }), shaman, 'ai');
    expect(live(resolve(t, stackedBy(t, 'Thornbite Staff')[0]), staff).attachedTo).toBe(shaman.instanceId);
  });
  it('Lord Skitter: another Rat entering aims at up to one card in an opponent\'s graveyard', () => {
    const skitter = card('Lord Skitter, Sewer King', 'player');
    const s = put(fourSeatState({ playerBattlefield: [skitter], aiGraveyard: [card('Lightning Bolt', 'ai')] }), card('Pack Rat', 'player'), 'player');
    const item = stackedBy(s, 'Lord Skitter, Sewer King')[0];
    expect(item).toBeTruthy();
    expect(announcedTriggerSpec(item)).toMatchObject({ zone: 'graveyard', opponentOnly: true, min: 0, max: 1 });
    expect(stackedBy(put(fourSeatState({ playerBattlefield: [skitter] }), card('Grizzly Bears', 'player'), 'player'), 'Lord Skitter, Sewer King')).toHaveLength(0);
  });
  it('Chainer: a creature put onto the battlefield gains haste until your next turn; one cast from hand does not trigger', () => {
    const chainer = card('Chainer, Nightmare Adept', 'player'), bears = card('Grizzly Bears', 'player');
    const s = put(fourSeatState({ playerBattlefield: [chainer] }), bears, 'player');
    const done = resolve(s, stackedBy(s, 'Chainer, Nightmare Adept')[0]);
    expect(live(done, bears).nextTurnGrants).toEqual([expect.objectContaining({ keyword: 'haste', seat: 'player' })]);
    const cast = enterBattlefield(fourSeatState({ playerBattlefield: [chainer] }), card('Grizzly Bears', 'player'), 'player', { ...ctx, castEntry: true, entryCastFrom: 'hand' });
    expect(stackedBy(cast.state ?? cast, 'Chainer, Nightmare Adept')).toHaveLength(0);
  });
});

describe('dying', () => {
  it('Luminous Broodmoth returns a creature without flying with a flying counter; not Serra Angel', () => {
    const moth = card('Luminous Broodmoth', 'player'), bears = card('Grizzly Bears', 'player'), angel = card('Serra Angel', 'player');
    const s = kill(fourSeatState({ playerBattlefield: [moth, bears, angel] }), bears, 'player');
    const done = resolve(s, stackedBy(s, 'Luminous Broodmoth')[0]);
    expect(live(done, bears)?.counters?.flying).toBe(1);
    expect(stackedBy(kill(fourSeatState({ playerBattlefield: [moth, angel] }), angel, 'player'), 'Luminous Broodmoth')).toHaveLength(0);
  });
  it('Necroskitter takes an opponent\'s creature that died with a -1/-1 counter', () => {
    const skitter = card('Necroskitter', 'player'), withered = card('Grizzly Bears', 'ai', { counters: { '-1/-1': 1 } }), plain = card('Serra Angel', 'ai');
    const s = kill(fourSeatState({ playerBattlefield: [skitter], aiBattlefield: [withered, plain] }), withered, 'ai');
    const done = resolve(s, stackedBy(s, 'Necroskitter')[0]);
    expect(done.playerBattlefield.map(c => c.name)).toContain('Grizzly Bears');
    expect(stackedBy(kill(fourSeatState({ playerBattlefield: [skitter], aiBattlefield: [plain] }), plain, 'ai'), 'Necroskitter')).toHaveLength(0);
  });
  it('Wilhelt: another Zombie without decayed makes a decayed Zombie; a Bear or a decayed Zombie does not', () => {
    const wilhelt = card('Wilhelt, the Rotcleaver', 'player'), ghoul = card('Diregraf Ghoul', 'player');
    const s = kill(fourSeatState({ playerBattlefield: [wilhelt, ghoul] }), ghoul, 'player');
    const done = resolve(s, stackedBy(s, 'Wilhelt, the Rotcleaver')[0]);
    expect(done.playerBattlefield.filter(c => c.isToken && /Zombie/.test(c.name))).toHaveLength(1);
    const bears = card('Grizzly Bears', 'player');
    expect(stackedBy(kill(fourSeatState({ playerBattlefield: [wilhelt, bears] }), bears, 'player'), 'Wilhelt, the Rotcleaver')).toHaveLength(0);
    const decayed = card('Diregraf Ghoul', 'player', { keywords: ['decayed'] });
    expect(stackedBy(kill(fourSeatState({ playerBattlefield: [wilhelt, decayed] }), decayed, 'player'), 'Wilhelt, the Rotcleaver')).toHaveLength(0);
  });
  it('Massacre Girl, Known Killer draws for a death at toughness below 1 only', () => {
    const girl = card('Massacre Girl, Known Killer', 'player'), shrunk = card('Grizzly Bears', 'ai', { counters: { '-1/-1': 2 } }), plain = card('Serra Angel', 'ai');
    const s = kill(fourSeatState({ playerBattlefield: [girl], aiBattlefield: [shrunk], playerLibrary: [card('Forest', 'player')] }), shrunk, 'ai');
    const item = stackedBy(s, 'Massacre Girl, Known Killer')[0];
    expect(item).toBeTruthy();
    expect(resolve(s, item).playerHand).toHaveLength(1);
    expect(stackedBy(kill(fourSeatState({ playerBattlefield: [girl], aiBattlefield: [plain] }), plain, 'ai'), 'Massacre Girl, Known Killer')).toHaveLength(0);
  });
  it('Meren gets an experience counter; Liesa returns the card to hand at the next end step', () => {
    const meren = card('Meren of Clan Nel Toth', 'player'), bears = card('Grizzly Bears', 'player');
    const s = kill(fourSeatState({ playerBattlefield: [meren, bears] }), bears, 'player');
    expect(playerCountersOf(resolve(s, stackedBy(s, 'Meren of Clan Nel Toth')[0]), 'player').experience).toBe(1);
    const liesa = card('Liesa, Forgotten Archangel', 'player'), angel = card('Serra Angel', 'player');
    const l = kill(fourSeatState({ playerBattlefield: [liesa, angel] }), angel, 'player');
    const done = resolve(l, stackedBy(l, 'Liesa, Forgotten Archangel')[0]);
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ cardId: angel.instanceId, action: 'handFromGraveyard' })]);
  });
  it('Unstoppable Slasher returns tapped with two stun counters only if it had no counters', () => {
    const slasher = card('Unstoppable Slasher', 'player');
    const s = kill(fourSeatState({ playerBattlefield: [slasher] }), slasher, 'player');
    const done = resolve(s, stackedBy(s, 'Unstoppable Slasher')[0]);
    expect(live(done, slasher)).toMatchObject({ tapped: true, counters: { stun: 2 } });
    const stunned = card('Unstoppable Slasher', 'player', { counters: { stun: 1 } });
    const t = kill(fourSeatState({ playerBattlefield: [stunned] }), stunned, 'player');
    const again = stackedBy(t, 'Unstoppable Slasher')[0];
    const after = again ? resolve(t, again) : t;
    expect(after.playerBattlefield.some(c => c.name === 'Unstoppable Slasher')).toBe(false);
  });
});
