// The coverage report asks each rung about a clause; the table asks the
// resolver about the spell. Where the resolver leaves the whole cast to the
// players, no line of it is served, however readable each looks alone.
import { describe, it, expect } from 'vitest';
import { classifyPerAbility, refusedAsCast, rowsAsCast } from '../../../scripts/coverage-report.mjs';
import { compileAbilities, parseEffectAtoms } from '../abilities';
import * as unreadEffects from '../unreadEffects';
import * as castFaces from '../castFaces';
import * as abilities from '../abilities';
import * as abilityTriggers from '../abilityTriggers';
import * as asEnters from '../asEnters';
import * as auras from '../auras';
import * as battles from '../battles';
import * as effects from '../effects';
import * as equipment from '../equipment';
import * as eventAmount from '../eventAmount';
import * as events from '../events';
import * as gift from '../gift';
import * as landEntry from '../landEntry';
import * as mutations from '../mutations';
import * as planeswalkers from '../planeswalkers';
import * as prepare from '../prepare';
import * as replacements from '../replacements';
import * as splitFaces from '../splitFaces';
import * as statics from '../statics';
import * as transform from '../transform';
import * as rules from '../../services/rules';
import * as triggers from '../../services/triggers';
import { card, table, activate, named, names, size } from './play-table.fixture';

const engine = { unreadEffects, castFaces };
const whole = { ...engine, abilities, abilityTriggers, asEnters, auras, battles, effects, equipment, eventAmount, events, gift, landEntry, mutations, planeswalkers, prepare, replacements, splitFaces, statics, transform, rules, triggers };
const served = name => {
  const c = card(name), abilities = compileAbilities(c);
  const rows = abilities.map(a => ({ text: a.raw, kind: a.kind, served: true, by: 'emits' }));
  return rowsAsCast(c, abilities, rows, engine).map(r => r.served);
};

describe('a spell the resolver refuses is not listed as served', () => {
  it('Faebloom Trick and Hidden Strings: no instruction is served', () => {
    for (const name of ['Faebloom Trick', 'Hidden Strings']) {
      expect(refusedAsCast(card(name), engine)).toBe(true);
      expect(served(name)[0]).toBe(false);
    }
  });
  it('a spell it plays, and a permanent, keep their rows', () => {
    for (const name of ['Broken Bond', 'Nexus of Fate', 'Toxic Deluge', 'Devoted Druid']) {
      expect(refusedAsCast(card(name), engine)).toBe(false);
      expect(served(name)).not.toContain(false);
    }
  });
});

describe('a line is served only for what the engine does with it', () => {
  it('an ability given in quotes, and an enchant line, are read to their end or not served', () => {
    const first = name => { const r = classifyPerAbility(card(name), whole); return !!(r.rows || r)[0].served; };
    // "look at the top five cards" alone is no reading of The Sword of Kahless,
    // and Heartseeker is not a spell that destroys a creature.
    expect(['The Sword of Kahless', 'Heartseeker', 'Umbral Mantle', 'Combat Research'].map(first)).toEqual([false, false, true, true]);
    // CR 303.4a — what nobody reads finds nothing to enchant.
    expect(['Become the Pilot', 'Daybreak Coronet', 'Witness Protection', 'Combat Research'].map(first)).toEqual([false, true, true, true]);
  });
  it('the player a blocked creature attacks is known to the report too (CR 509.3)', () => {
    const r = classifyPerAbility(card("Tormentor's Helm"), whole);
    expect((r.rows || r).map(x => !!x.served)).toEqual([true, true, true]);
  });
});

it('"Transform target Incubator token you control" does not transform the card that says it (Seedpod Caretaker)', () => {
  expect(parseEffectAtoms('Transform target Incubator token you control.').map(a => a.kind)).toEqual(['unparsed']);
  expect(parseEffectAtoms('Transform Heliod.')).toMatchObject([{ kind: 'transformSelf', subjectName: 'Heliod' }]);
});

describe('a -1/-1 counter as the cost (CR 118.1)', () => {
  const druid = (counters = {}) => table({ ai: { bf: [card('Devoted Druid', 'ai', { tapped: true, counters })] } });
  it('Devoted Druid gets the counter and untaps', () => {
    const s = activate(druid(), 'Devoted Druid', /Untap this/);
    expect([size(s, 'Devoted Druid'), named(s, 'ai', 'Devoted Druid')[0].tapped]).toEqual(['-1/1', false]);
  });
  // CR 704.5f — and the cost stays paid when it puts the creature into the graveyard.
  it('the second counter puts it into the graveyard', () => {
    const s = activate(druid({ '-1/-1': 1 }), 'Devoted Druid', /Untap this/);
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Graveyard')]).toEqual([[], ['Devoted Druid']]);
  });
});
