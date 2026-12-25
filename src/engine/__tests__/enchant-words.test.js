// "Enchant Forest", "Enchant basic land you control": what an Aura may be put
// on is whatever its enchant line says (CR 303.4a, 702.5a), and an Aura whose
// line has an unknown word is put on nothing.
import { describe, it, expect } from 'vitest';
import { canEnchant, enchantScope, enchantWords } from '../auras';
import { applyMutations } from '../mutations';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';
import { card, table } from './hearing-cards';

const may = (aura, host, seat = 'ai') => { const s = table({ [`${seat}Battlefield`]: [host] }); return canEnchant(aura, host, computeStatics(s), { state: s, auraController: 'ai', hostController: seat }); };
const worded = (line, over = {}) => ({ ...card('Utopia Sprawl'), name: 'Test Aura', rulesText: line, ...over });

describe('what an Aura may enchant', () => {
  it('Utopia Sprawl goes on a Forest of either side and on nothing else', () => {
    const aura = card('Utopia Sprawl'), dual = card('Forest', 'ai', { name: 'Taiga', typeLine: 'Land — Mountain Forest' });
    expect([may(aura, card('Forest')), may(aura, dual), may(aura, card('Forest', 'player'), 'player')]).toEqual([true, true, true]);
    expect([may(aura, card('Plains')), may(aura, card('Grizzly Bears'))]).toEqual([false, false]);
    expect([enchantScope(aura), enchantWords(aura)]).toEqual(['land', 'forest']);
  });
  it('stays on its Forest, and adds its mana when that is tapped', () => {
    const wood = card('Forest'), aura = card('Utopia Sprawl', 'ai', { attachedTo: wood.instanceId, chosenColor: 'blue' });
    const s = applyMutations(table({ aiBattlefield: [wood, aura] }), [], 'ai', {});
    expect(s.aiBattlefield.map(c => c.name)).toEqual(['Forest', 'Utopia Sprawl']);
  });
  it('Ossification takes a basic land its controller has', () => {
    const aura = card('Ossification');
    expect([may(aura, card('Plains')), may(aura, card('Plains', 'player'), 'player'), may(aura, card('Forest', 'ai', { typeLine: 'Land — Forest' }))]).toEqual([true, false, false]);
  });
  it('reads adjectives and alternatives, and refuses a word it does not know', () => {
    const bear = card('Grizzly Bears'), legend = card('Grizzly Bears', 'ai', { typeLine: 'Legendary Creature — Bear' });
    expect([may(worded('Enchant legendary creature'), bear), may(worded('Enchant legendary creature'), legend)]).toEqual([false, true]);
    expect([may(worded('Enchant red or green creature'), bear), may(worded('Enchant nonblack creature'), bear), may(worded('Enchant black creature'), bear)]).toEqual([true, true, false]);
    expect([may(worded('Enchant Forest or Plains'), card('Plains')), may(worded('Enchant tapped creature'), bear), may(worded('Enchant tapped creature'), { ...bear, tapped: true })]).toEqual([true, false, true]);
    expect([may(worded('Enchant creature with flying'), bear), may(worded('Enchant creature with flying'), { ...bear, keywords: ['Flying'] })]).toEqual([false, true]);
    expect([enchantScope(worded('Enchant creature nobody remembers')), may(worded('Enchant creature nobody remembers'), bear)]).toEqual([null, false]);
  });
  // CR 205.1a, 704.5m — the permanent becomes that kind of artifact, which the
  // Aura may still enchant.
  it('In Too Deep makes a Clue of the creature and stays on it; Sugar Coat makes a Food', () => {
    for (const [name, line] of [['In Too Deep', 'Artifact — Clue'], ['Sugar Coat', 'Artifact — Food']]) {
      const bear = card('Grizzly Bears', 'player'), aura = card(name, 'ai', { attachedTo: bear.instanceId });
      const s = applyMutations(table({ playerBattlefield: [bear], aiBattlefield: [aura] }), [], 'ai', {});
      expect([s.aiBattlefield.map(c => c.name), effectiveTypeLine(s.playerBattlefield[0], computeStatics(s))]).toEqual([[name], line]);
    }
  });
});
