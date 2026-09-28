// EDHREC cluster 176 — casting permissions and board statics: "You may play
// lands and cast spells from the top of your library" (One with the
// Multiverse) and "… Bird spells …" (Traveling Chocobo), flash for
// "colorless spells and artifact spells" (Liberator) and "legendary spells and
// artifact spells" (Gandalf the White), "Players have no maximum hand size"
// (Folio of Fancies), Meekstone's power-3 untap lock, Zombie Master's
// swampwalk for every other Zombie, and Halvar's double strike for enchanted
// or equipped creatures. Every oracle string is real Scryfall text
// (fixtures/edhrec-permissions-176.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-permissions-176.json';
import { fourSeatState } from './deckd.fixture';
import { canCastFromTop } from '../libraryCasting';
import { hasInstantTimingPermission } from '../castingTiming';
import { maxHandSizeFor } from '../handSize';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const has = (s, c, kw) => hasKeywordWithStatics(c, kw, computeStatics(s));

describe('casting permissions', () => {
  it('One with the Multiverse casts any top card; Traveling Chocobo only a Bird', () => {
    const bolt = card('Lightning Bolt', 'player'), birds = card('Birds of Paradise', 'player');
    const one = fourSeatState({ playerBattlefield: [card('One with the Multiverse', 'player')], playerLibrary: [bolt] });
    expect(canCastFromTop(one, bolt, 'player')).toBe(true);
    const choco = fourSeatState({ playerBattlefield: [card('Traveling Chocobo', 'player')], playerLibrary: [bolt] });
    expect(canCastFromTop(choco, bolt, 'player')).toBe(false);
    expect(canCastFromTop({ ...choco, playerLibrary: [birds] }, birds, 'player')).toBe(true);
  });
  it('Liberator flashes colorless and artifact spells; Gandalf legendary and artifact spells', () => {
    const lib = fourSeatState({ playerBattlefield: [card('Liberator, Urza\'s Battlethopter', 'player')] });
    expect(hasInstantTimingPermission(card('Sol Ring', 'player'), lib, 'player')).toBe(true);
    expect(hasInstantTimingPermission(card('Grizzly Bears', 'player'), lib, 'player')).toBe(false);
    const gandalf = fourSeatState({ playerBattlefield: [card('Gandalf the White', 'player')] });
    expect(hasInstantTimingPermission(card('Isamaru, Hound of Konda', 'player'), gandalf, 'player')).toBe(true);
    expect(hasInstantTimingPermission(card('Grizzly Bears', 'player'), gandalf, 'player')).toBe(false);
  });
});

describe('board statics', () => {
  it('Folio of Fancies: no player has a maximum hand size', () => {
    const s = fourSeatState({ playerBattlefield: [card('Folio of Fancies', 'player')] });
    expect(maxHandSizeFor(s, 'ai')).toBe(Infinity);
    expect(maxHandSizeFor(s, 'player')).toBe(Infinity);
  });
  it('Meekstone keeps power-3 creatures tapped in their untap steps', () => {
    const angel = card('Serra Angel', 'ai', { tapped: true }), bears = card('Grizzly Bears', 'ai', { tapped: true });
    let n = fourSeatState({ playerBattlefield: [card('Meekstone', 'player')], aiBattlefield: [angel, bears], activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'end',
      playerLibrary: [card('Forest', 'player')], aiLibrary: [card('Forest', 'ai')] });
    for (let i = 0; i < 6 && n.activePlayer === 'player'; i++) n = progressPhase(n);
    expect(n.aiBattlefield.find(c => c.instanceId === angel.instanceId).tapped).toBe(true);
    expect(n.aiBattlefield.find(c => c.instanceId === bears.instanceId).tapped).toBe(false);
  });
  it('Zombie Master gives every other Zombie swampwalk; Halvar double strike to the equipped', () => {
    const master = card('Zombie Master', 'player'), ghoul = card('Diregraf Ghoul', 'ai');
    const s = fourSeatState({ playerBattlefield: [master], aiBattlefield: [ghoul] });
    expect(has(s, ghoul, 'swampwalk')).toBe(true);
    expect(has(s, master, 'swampwalk')).toBe(false);
    const halvar = card('Halvar, God of Battle // Sword of the Realms', 'player'), bears = card('Grizzly Bears', 'player'), bare = card('Grizzly Bears', 'player');
    const h = fourSeatState({ playerBattlefield: [halvar, bears, bare, card('Bonesplitter', 'player', { attachedTo: bears.instanceId })] });
    expect(has(h, bears, 'double strike')).toBe(true);
    expect(has(h, bare, 'double strike')).toBe(false);
  });
});
