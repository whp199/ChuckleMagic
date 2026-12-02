// EDHREC cluster 562 — Gravestorm (CR 702.69):
// "When you cast this spell, copy it for each permanent put into a graveyard
// from the battlefield this turn. If the spell has any targets, you may choose
// new targets for any of the copies."

import { turnOrdinal } from './phases';
import { generateInstanceId } from '../services/gameEngine';

const GRAVESTORM_LINE = /^gravestorm\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Number of Gravestorm instances printed on `card` (CR 702.69b). */
export const gravestormInstances = card => String(card?.rulesText || '')
  .split('\n')
  .filter(line => GRAVESTORM_LINE.test(stripReminder(line)))
  .length;

/** Is this printed line a Gravestorm keyword line? */
export const isGravestormLine = line => GRAVESTORM_LINE.test(stripReminder(line));

/** Record one permanent moving from the battlefield to a graveyard this turn. */
export const notePermanentToGraveyard = state => {
  if (!state) return state;
  const now = turnOrdinal(state);
  const prev = state.permanentsToGraveyardThisTurn?.turn === now
    ? (Number(state.permanentsToGraveyardThisTurn.count) || 0) : 0;
  return { ...state, permanentsToGraveyardThisTurn: { turn: now, count: prev + 1 } };
};

/** How many permanents have been put into a graveyard from the battlefield this turn. */
export const gravestormCountOf = state => {
  if (!state) return 0;
  const now = turnOrdinal(state);
  return state.permanentsToGraveyardThisTurn?.turn === now
    ? Math.max(0, Number(state.permanentsToGraveyardThisTurn.count) || 0) : 0;
};

/** Gravestorm trigger stack items created when `stackItem` is cast (CR 702.69a-b). */
export const gravestormTriggersFor = (state, stackItem) => {
  if (!stackItem?.card || stackItem.card.isAbility || stackItem.card.isTrigger || (stackItem.card.isCopy && !stackItem.castFrom)) return [];
  const instances = gravestormInstances(stackItem.card);
  if (!instances) return [];
  const count = gravestormCountOf(state);
  return Array.from({ length: instances }, () => ({
    instanceId: generateInstanceId('trigger'),
    controller: stackItem.controller,
    isTrigger: true,
    card: {
      instanceId: generateInstanceId('trigger_card'),
      name: `${stackItem.card.name} Gravestorm`,
      typeLine: 'Triggered Ability',
      isTrigger: true,
      originalCard: stackItem.card,
      copyInstruction: { kind: 'gravestorm', count, original: stackItem },
      rulesText: `Copy this spell ${count} time(s). You may choose new targets for each copy.`
    }
  }));
};
