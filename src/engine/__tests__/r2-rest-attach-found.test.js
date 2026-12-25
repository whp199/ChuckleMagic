// "Search your library for an Equipment card, put it onto the battlefield,
// attach it to a creature you control, then shuffle": the creature is chosen
// as the ability resolves (CR 608.2c, 701.3a).
import { describe, it, expect } from 'vitest';
import { table, activate, card, named, human, idIn } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { completeLibraryEntry } from '../libraryEntry';
import { answerResolutionChoice } from '../resolutionChoices';
import { resolveScriptedItem } from '../resolution';

const bf = ['Stonehewer Giant', 'Hill Giant'], lib = ['Island', 'Bonesplitter', 'Forest'];

describe('an Equipment that is searched for and attached', () => {
  it('is attached to a creature of a computer seat', () => {
    const s = activate(table({ ai: { bf, lib }, ai2: { bf: ['Craw Wurm'] } }), 'Stonehewer Giant', /Search/);
    expect(s.aiBattlefield.map(c => c.instanceId)).toContain(named(s, 'ai', 'Bonesplitter')[0].attachedTo);
  });
  it('stays unattached without a creature to put it on', () => {
    const s = activate(table({ ai: { bf: [card('Quest for the Holy Relic', 'ai', { counters: { quest: 5 } })], lib } }), 'Quest for the Holy Relic', /Search/);
    expect(named(s, 'ai', 'Bonesplitter')).toHaveLength(1);
    expect(named(s, 'ai', 'Bonesplitter')[0].attachedTo ?? null).toBe(null);
  });
  it('lets a person choose among their own creatures', () => {
    const s = human(table({ player: { bf, lib }, ai2: { bf: ['Craw Wurm'] } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const source = s.playerBattlefield[0], ability = compileAbilities(source).find(a => /Search/.test(a.raw));
    const item = { instanceId: 'stack_1', controller: 'player', targetCardId: null, card: { isAbility: true, name: 'Stonehewer Giant Ability', originalCard: source, ability } };
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, { tokensData: {} }), request = r.requests[0];
    const found = s.playerLibrary[1];
    const asked = completeLibraryEntry({ ...s, stack: [] }, { controller: 'player', assignments: { battlefield: [found] },
      newLibrary: s.playerLibrary.filter(c => c !== found), request: { ...request, card: item.card, newStack: [], slotConfig: [{ id: 'battlefield', tapped: false }] } });
    expect(asked.pendingResolutionChoice.cards.map(c => c.name)).toEqual(bf);
    const giant = idIn(asked, 'player', 'Battlefield', 'Hill Giant');
    const done = answerResolutionChoice(asked, [giant]);
    expect(named(done, 'player', 'Bonesplitter')[0].attachedTo).toBe(giant);
  });
  it('an Aura put onto the battlefield attached to an attacker is not read', () => {
    const search = compileAbilities(table({ ai: { bf: ['Sovereigns of Lost Alara'] } }).aiBattlefield[0]).find(a => /search/.test(a.raw));
    expect(search.effects.map(e => e.kind)).toEqual(['unparsed']);
  });
});
