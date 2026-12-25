// Damage divided "among any number of target creatures" is aimed like "any
// number of targets": the person's table turned the whole spell down.
import { describe, it, expect } from 'vitest';
import { card, table, spell } from './r3-person.fixture';
import { needsVariableTargets } from '../abilities';
import { announceZoneTargets, chooseZoneTriggerTarget, chooseDamageDivision } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';

describe('a division among any number of target creatures', () => {
  it.each(['Fire Covenant', 'Pyrokinesis'])('%s can be cast by a person', (name) => { expect(needsVariableTargets(card(name))).toBe(false); });
  it('the person names the creatures and divides (CR 601.2c, 601.2d)', () => {
    const s = table({ player: { bf: ['Grizzly Bears'] }, ai: { bf: ['Hill Giant', 'Sol Ring'] } });
    const asked = announceZoneTargets({ ...s, stack: [spell('Pyrokinesis')] });
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Pyrokinesis' });
    const giant = s.aiBattlefield[0].instanceId, bears = s.playerBattlefield[0].instanceId;
    const aimed = chooseDamageDivision(chooseZoneTriggerTarget(asked, [giant, bears]), [{ targetId: giant, amount: 3 }, { targetId: bears, amount: 1 }]);
    const done = resolveScriptedItem(aimed, aimed.stack[0], { tokensData: {} }).state;
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Hill Giant']);
    expect(done.playerBattlefield[0].damageMarked).toBe(1);
  });
  it('a spell whose any number of targets nothing asks for is still turned down', () => {
    expect(needsVariableTargets({ ...card('Shock'), name: 'Probe', rulesText: 'Return any number of target creatures to their owners\' hands.' })).toBe(true);
  });
});
