// "Choose one — … • Exile target card from a graveyard" as a permanent enters:
// a person was offered every permanent on the battlefield for that mode, could
// exile one, and was never offered the cards in the graveyards.
import { describe, it, expect } from 'vitest';
import { card, table, names } from './r3-person.fixture';
import { compileAbilities } from '../abilities';
import { enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { announcedTriggerSpec, chooseZoneTriggerTarget, zoneTargetCandidates } from '../zoneTargets';
import '../fight';

const waiting = s => s.stack.find(i => i.instanceId === s.pendingZoneTarget?.stackItemId);
const offered = s => zoneTargetCandidates(s, announcedTriggerSpec(waiting(s)), 'player');
const enter = (name, zones = {}) => enterBattlefield(table({
  player: { bf: ['Forest'], gy: ['Shock'], ...zones.player }, ai: { bf: ['Grizzly Bears', ...(zones.enchantment ? ['Holy Strength'] : [])], gy: ['Hill Giant'], ...zones.ai } }), card(name), 'player');
const mode = (s, index) => chooseZoneTriggerTarget(s, offered(s).find(c => c.modeIndex === index).instanceId);

describe('the graveyard mode of a "choose one" trigger', () => {
  it('Dawnbringer Cleric: the mode first (CR 603.3c), then a card in any graveyard, and no permanent', () => {
    const asked = mode(enter('Dawnbringer Cleric'), 2);
    expect(names(offered(asked)).sort()).toEqual(['Hill Giant', 'Shock']);
    const aimed = chooseZoneTriggerTarget(asked, asked.aiGraveyard[0].instanceId);
    const done = resolveScriptedItem(aimed, aimed.stack.at(-1), { tokensData: {} }).state;
    expect(names(done.aiGraveyard)).toEqual([]);
    expect(names(done.aiExile)).toEqual(['Hill Giant']);
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
  });
  it('a mode without a legal target is not offered (CR 603.3c)', () => {
    expect(offered(enter('Dawnbringer Cleric')).map(c => c.modeIndex)).toEqual([0, 2]);
    expect(offered(enter('Dawnbringer Cleric', { enchantment: true })).map(c => c.modeIndex)).toEqual([0, 1, 2]);
    expect(offered(enter('Dawnbringer Cleric', { player: { gy: [] }, ai: { bf: ['Holy Strength'], gy: [] } })).map(c => c.modeIndex)).toEqual([0, 1]);
  });
  it('Commander Raffi Musiker: "up to one target card" is a mode even with empty graveyards', () => {
    expect(offered(enter('Commander Raffi Musiker', { player: { gy: [] }, ai: { gy: [] } })).map(c => c.modeIndex)).toEqual([0, 1]);
  });
  it('a trigger whose modes all aim at the battlefield keeps its one window', () => {
    const reads = rulesText => compileAbilities({ ...card('Dawnbringer Cleric'), instanceId: 'm', rulesText }).find(a => Array.isArray(a.modes));
    expect(reads('When this creature enters, choose one —\n• You gain 2 life.\n• Destroy target enchantment.').collapseModes).toBeUndefined();
  });
});
