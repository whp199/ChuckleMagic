// "When you discard this card": the discarded card itself hears it, where it went (CR 603.6).
import { describe, it, expect } from 'vitest';
import { table, cast, names } from './r2-effects-table.fixture';

const afterMindRot = (hand, gy = []) => cast(table({ ai: { hand: ['Mind Rot'] }, ai2: { hand, gy } }), 'Mind Rot', { targets: ['ai2'] });

describe('when you discard this card', () => {
  it('Titanbones gains its player 3 life, another card nothing', () => {
    expect([afterMindRot(['Titanbones, Towering Heart']).ai2Life, afterMindRot(['Hill Giant']).ai2Life]).toEqual([43, 40]);
  });
  it('Titanbones in play does not hear another card go', () => {
    const s = table({ ai: { hand: ['Mind Rot'] }, ai2: { hand: ['Hill Giant'], bf: ['Titanbones, Towering Heart'] } });
    expect(cast(s, 'Mind Rot', { targets: ['ai2'] }).ai2Life).toBe(40);
  });
  it('Bartered Cow makes a Food when discarded and when it dies', () => {
    expect(names(afterMindRot(['Bartered Cow']), 'ai2', 'Battlefield')).toEqual(['Food Token']);
    const s = table({ ai: { hand: ['Murder'] }, ai2: { bf: ['Bartered Cow'] } });
    expect(names(cast(s, 'Murder', { targets: ['Bartered Cow'] }), 'ai2', 'Battlefield')).toEqual(['Food Token']);
  });
});

describe('Edgar\'s Awakening', () => {
  it('returns a creature to the battlefield when cast', () => {
    const z = cast(table({ ai: { hand: ['Edgar\'s Awakening'], gy: ['Craw Wurm'] } }), 'Edgar\'s Awakening', { targets: ['Craw Wurm'] });
    expect([z.unread, names(z, 'ai', 'Battlefield'), names(z, 'ai', 'Graveyard')]).toEqual([undefined, ['Craw Wurm'], ['Edgar\'s Awakening']]);
  });
  it('and one to the hand for {B} when discarded, once', () => {
    const z = afterMindRot(['Edgar\'s Awakening'], ['Hill Giant']);
    expect([names(z, 'ai2', 'Hand'), names(z, 'ai2', 'Graveyard'), z.ai2ManaPool.B]).toEqual([['Hill Giant'], ['Edgar\'s Awakening'], 19]);
  });
});
