import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { computeStatics, effectiveStats, staticsFor, ownsStaticGrant } from '../statics';

describe('included precon conditional continuous effects', () => {
  it.each(seats)('Anger in %s’s graveyard grants haste only while that seat has a Mountain', side => {
    const s = podState(); const target = creature(`${side}_bear`, { owner: side });
    s[`${side}Battlefield`] = [target];
    s[`${side}Graveyard`] = [card('Anger', side)];
    for (const other of seats.filter(x => x !== side)) s[`${other}Battlefield`] = [card('Mountain', other), creature(`${other}_bear`)];
    const keywords = state => staticsFor(computeStatics(state), target).grantedKeywords;
    expect(keywords(s)).not.toContain('haste');
    const withMountain = { ...s, [`${side}Battlefield`]: [...s[`${side}Battlefield`], card('Mountain', side)] };
    expect(keywords(withMountain)).toContain('haste');
    for (const other of seats.filter(x => x !== side)) expect(staticsFor(computeStatics(withMountain),
      withMountain[`${other}Battlefield`][1]).grantedKeywords).not.toContain('haste');
    expect(keywords({ ...withMountain, [`${side}Graveyard`]: [], [`${side}Exile`]: s[`${side}Graveyard`] })).not.toContain('haste');
    expect(keywords({ ...withMountain, [`${side}Graveyard`]: [], [`${side}Battlefield`]: [...withMountain[`${side}Battlefield`], card('Anger', side)] })).not.toContain('haste');
    expect(ownsStaticGrant(card('Anger'))).toBe(true);
  });

  it.each(seats)('Jor Kadeen counts %s’s artifacts and updates as they leave', side => {
    const s = podState(); const jor = card('Jor Kadeen, the Prevailer', side); const bear = creature(`${side}_bear`);
    const artifacts = ['Sol Ring', 'Arcane Signet', 'Solemn Simulacrum'].map(name => card(name, side));
    s[`${side}Battlefield`] = [jor, bear, ...artifacts];
    expect(effectiveStats(s, jor).power).toBe(8);
    expect(effectiveStats(s, bear).power).toBe(6);
    expect(effectiveStats(s, artifacts[2]).power).toBe(5);
    const lost = { ...s, [`${side}Battlefield`]: s[`${side}Battlefield`].filter(c => c.name !== 'Sol Ring') };
    expect(effectiveStats(lost, bear).power).toBe(3);
    expect(ownsStaticGrant(jor)).toBe(true);
  });
});
