// 0.102 — Omens (CR 720): as an Omen spell resolves, its card is shuffled into
// its owner's library. It was filed as an Adventure, in exile, castable again.
import { describe, it, expect } from 'vitest';
import { card, cards, table, cast, drain, where } from './zone-changes.fixture';
import { castFaceOf, faceChoicesOf, filedPile, isAdventureSpell, isOmenSpell, resolvedSpellFiling } from '../castFaces';

const regent = (owner = 'ai') => card('Marang River Regent', owner);

describe('an Omen spell', () => {
  it('resolves, and its card is shuffled into its owner’s library as the whole card', () => {
    const c = regent(), s = drain(cast(table(), 'ai', c, { faceIndex: 1 }));
    expect(where(s, c)).toEqual(['aiLibrary']);
    expect(s.aiLibrary.find(x => x.instanceId === c.instanceId)).toMatchObject({ typeLine: 'Creature — Dragon' });
    expect(s.aiHand.length + s.aiGraveyard.length).toBe(3); // three drawn, one of them discarded
    expect(s.aiExile).toEqual([]);
  });
  it('countered, it goes to the graveyard like any other spell', () => {
    const c = regent();
    let s = cast(table(), 'ai', c, { faceIndex: 1 });
    s = drain(cast(s, 'ai2', card('Counterspell', 'ai2'), { targetCardId: s.stack[0].instanceId }));
    expect(where(s, c)).toEqual(['aiGraveyard']);
  });
  it('the creature face is an ordinary creature spell', () => {
    const c = regent(), s = drain(cast(table(), 'ai', c, { faceIndex: 0 }));
    expect(where(s, c)).toEqual(['aiBattlefield']);
  });
  it('an Adventure still goes on its adventure, in exile', () => {
    const c = card('Murderous Rider'), bear = card('Grizzly Bears', 'ai2');
    const s = drain(cast(table({ ai2Battlefield: [bear] }), 'ai', c, { faceIndex: 1, targetCardId: bear.instanceId }));
    expect(where(s, c)).toEqual(['aiExile']);
    expect(where(s, bear)).toEqual(['ai2Graveyard']);
  });
  it('a person’s table files it the same way, and names the two apart', () => {
    const omen = castFaceOf(regent('player'), 'hand', 1), stomp = castFaceOf(card('Bonecrusher Giant', 'player'), 'hand', 1);
    expect([isOmenSpell(omen), isAdventureSpell(omen), isOmenSpell(stomp), isAdventureSpell(stomp)]).toEqual([true, false, false, true]);
    const filed = resolvedSpellFiling(omen), pile = cards(30, 'Forest', 'player'), after = filedPile(pile, filed);
    expect([filed.zone, after.length]).toEqual(['Library', 31]);
    expect(after.slice(0, 30).map(c => c.instanceId)).not.toEqual(pile.map(c => c.instanceId));
    expect(resolvedSpellFiling(card('Divination', 'player')).zone).toBe('Graveyard');
    expect(faceChoicesOf(regent('player')).map(f => [!!f.omen, !!f.adventure])).toEqual([[false, false], [true, false]]);
  });
});
