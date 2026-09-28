// EDHREC cluster 188 — graveyard and equip permissions: Squee, the Immortal
// ("You may cast this card from your graveyard or from exile"), The
// Indomitable (a counted condition), and the free first equip each turn
// (Bruenor Battlehammer; Forge Anew on its controller's turns). Every oracle
// string is real Scryfall text (fixtures/edhrec-permissions-188.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-permissions-188.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions, castableFromExile, manaCostOf } from '../abilities';
import { applyMutations } from '../mutations';
import { payNonManaCosts } from '../abilityCosts';
import { turnOrdinal } from '../phases';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const equipOf = c => compileAbilities(c).find(a => a.keyword === 'equip');

describe('casting from the graveyard and exile', () => {
  it('Squee is castable from its owner\'s graveyard, and from exile once it lands there', () => {
    const squee = card('Squee, the Immortal', 'player');
    const s = fourSeatState({ playerGraveyard: [squee] });
    expect(graveyardCastOptions(squee, s, 'player').map(o => o.id)).toContain('printed-permission');
    const exiled = applyMutations(s, [{ type: 'MOVE_CARD', cardId: squee.instanceId, to: 'exile' }], 'player', ctx);
    const inExile = exiled.playerExile.find(c => c.instanceId === squee.instanceId);
    expect(inExile.castPermission).toEqual(expect.objectContaining({ by: 'player' }));
    expect(castableFromExile(inExile, exiled, 'player')).toBe(true);
    expect(castableFromExile(inExile, exiled, 'ai')).toBe(false);
  });
  it('The Indomitable needs three tapped Pirates and/or Vehicles', () => {
    const indomitable = card('The Indomitable', 'player');
    const tappedVehicle = () => card('Smuggler\'s Copter', 'player', { tapped: true });
    const opts = (field) => graveyardCastOptions(indomitable, fourSeatState({ playerGraveyard: [indomitable], playerBattlefield: field }), 'player').map(o => o.id);
    expect(opts([tappedVehicle(), tappedVehicle()])).not.toContain('printed-permission');
    expect(opts([tappedVehicle(), tappedVehicle(), card('Smuggler\'s Copter', 'player')])).not.toContain('printed-permission');
    expect(opts([tappedVehicle(), tappedVehicle(), tappedVehicle()])).toContain('printed-permission');
  });
});

describe('the first equip each turn', () => {
  it('Bruenor Battlehammer: the first equip costs {0}, the second its printed cost', () => {
    const bruenor = card('Bruenor Battlehammer', 'player'), splitter = card('Bonesplitter', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [bruenor, splitter, bears] });
    const equip = equipOf(splitter);
    expect(manaCostOf(equip, s, 'player').generic).toBe(0);
    const paid = payNonManaCosts(s, equip, splitter, 'player', {}).state;
    expect(paid.equipsActivatedTurn.player).toBe(turnOrdinal(s));
    expect(manaCostOf(equip, paid, 'player').generic).toBe(1);
  });
  it('Forge Anew makes it free only during its controller\'s turn', () => {
    const forge = card('Forge Anew', 'player'), splitter = card('Bonesplitter', 'player');
    const equip = equipOf(splitter);
    expect(manaCostOf(equip, fourSeatState({ playerBattlefield: [forge, splitter], activePlayer: 'player' }), 'player').generic).toBe(0);
    expect(manaCostOf(equip, fourSeatState({ playerBattlefield: [forge, splitter], activePlayer: 'ai' }), 'player').generic).toBe(1);
  });
});
