import { rememberRules } from './rememberedReads';

// Complete clauses only: these effects add trigger instances, not copies of
// abilities already on the stack. Their controller and source scopes differ.
export const scopedTriggerDoublerOf = text => {
  const line = String(text || '').trim();
  if (/^if a triggered ability of a legendary creature you control triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'legendaryCreature';
  // EDHREC cluster 281 — Fractured Realm: every permanent you control.
  if (/^if a triggered ability of a permanent you control triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'anyPermanent';
  if (/^if a triggered ability of a colorless spell you control or another colorless permanent you control triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'colorless';
  if (/^as long as (.+?) is equipped, if a (?:triggered )?ability of \1 or an equipment attached to it triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'equippedSource';
  // EDHREC cluster 354 — Wizard's Staff: the triggered abilities of the
  // creature it is attached to.
  if (/^if a triggered ability of equipped creature triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'equippedCreature';
  if (/^if a legendary permanent or an artifact entering or leaving the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time\.?$/i.test(line))
    return 'legendaryOrArtifactArrivalDeparture';
  // EDHREC cluster 553 — Bifur, Melodic Rider: a Dwarf's, while its controller
  // has an enduring story (engine/storied.js).
  if (/^as long as you have an enduring story, if a triggered ability of a dwarf you control triggers, that ability triggers an additional time\.?$/i.test(line))
    return 'storyDwarf';
  return null;
};

export const scopedTriggerDoublers = rememberRules(text => text.split('\n').map(scopedTriggerDoublerOf).filter(Boolean));
export const hasScopedTriggerDoubler = card => scopedTriggerDoublers(card).length > 0;
