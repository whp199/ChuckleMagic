// 0.7.5 U4 — "put a +1/+1 counter on EACH <filter>" is a board sweep.
//
// Found sweeping the user's debug log rather than reported: Steel Overseer's
// activation logged exactly one counter placement, on the same card ID,
// three turns running — the counter emitter's self-fallback ate the word
// "each" and buffed only the Overseer itself. Avenger of Zendikar's landfall
// (in the merged corpus) has the identical shape.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations } from '../abilities';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `u4_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText: over.rulesText || '', counters: 0, tapped: false, ...over
});

describe('U4 — each-counter sweeps', () => {
  it('Steel Overseer buffs EVERY artifact creature it controls, not itself alone', () => {
    const overseer = card('Steel Overseer', 'Artifact Creature — Construct',
      { rulesText: '{T}: Put a +1/+1 counter on each artifact creature you control.' });
    const trawler = card('Scrap Trawler', 'Artifact Creature — Construct');
    const osgir = card('Osgir, the Reconstructor', 'Legendary Artifact Creature — Human Artificer');
    const bear = card('Grizzly Bears', 'Creature — Bear');           // not artifact
    const mine = card('Player Thing', 'Artifact Creature — Golem', { owner: 'player' });
    const state = { aiBattlefield: [overseer, trawler, osgir, bear], playerBattlefield: [mine] };
    const ab = compileAbilities(overseer).find(a => a.kind === 'activated');
    const muts = toMutations(ab, { controller: 'ai', sourceCard: overseer, targetId: null, state });
    const ids = muts.filter(m => m.type === 'ADD_COUNTER').map(m => m.cardId).sort();
    expect(ids).toEqual([overseer.instanceId, osgir.instanceId, trawler.instanceId].sort());
  });

  it("Avenger of Zendikar's landfall reaches every Plant", () => {
    const avenger = card('Avenger of Zendikar', 'Creature — Elemental',
      { owner: 'player', rulesText: 'When this creature enters, create a 0/1 green Plant creature token for each land you control.\nLandfall — Whenever a land you control enters, you may put a +1/+1 counter on each Plant creature you control.' });
    const p1 = card('Plant Token', 'Token Creature — Plant', { owner: 'player', instanceId: 'u4_p1' });
    const p2 = card('Plant Token', 'Token Creature — Plant', { owner: 'player', instanceId: 'u4_p2' });
    const state = { playerBattlefield: [avenger, p1, p2], aiBattlefield: [] };
    const landfall = compileAbilities(avenger).find(a => /put a \+1\/\+1 counter/i.test(a.raw || ''));
    const muts = toMutations({ effects: (landfall.effects || []) },
      { controller: 'player', sourceCard: avenger, targetId: null, state });
    const ids = muts.filter(m => m.type === 'ADD_COUNTER').map(m => m.cardId).sort();
    expect(ids).toEqual(['u4_p1', 'u4_p2']);
  });

  it('"each OTHER creature" excludes the source — Thunderwolf Cavalry stops self-buffing', () => {
    const cavalry = card('Thunderwolf Cavalry', 'Creature — Human Knight',
      { owner: 'player', rulesText: 'Whenever this creature deals combat damage to a player, put a +1/+1 counter on each other creature you control.' });
    const a = card('Ally A', 'Creature — Soldier', { owner: 'player', instanceId: 'u4_a' });
    const b = card('Ally B', 'Creature — Soldier', { owner: 'player', instanceId: 'u4_b' });
    const state = { playerBattlefield: [cavalry, a, b], aiBattlefield: [] };
    const trig = compileAbilities(cavalry).find(x => x.kind === 'triggered');
    const muts = toMutations({ effects: trig.effects },
      { controller: 'player', sourceCard: cavalry, targetId: null, state });
    const ids = muts.filter(m => m.type === 'ADD_COUNTER').map(m => m.cardId).sort();
    expect(ids).toEqual(['u4_a', 'u4_b']);
  });

  it('a self-reference still lands on the source (the Chasm Skulker guard holds)', () => {
    const ancient = card('Forgotten Ancient', 'Creature — Elemental',
      { rulesText: 'Whenever a player casts a spell, you may put a +1/+1 counter on this creature.' });
    const ab = compileAbilities(ancient).find(a => a.kind === 'triggered');
    const muts = toMutations({ effects: ab.effects },
      { controller: 'ai', sourceCard: ancient, targetId: null, state: { aiBattlefield: [ancient], playerBattlefield: [] } });
    expect(muts.filter(m => m.type === 'ADD_COUNTER').map(m => m.cardId)).toEqual([ancient.instanceId]);
  });
});
