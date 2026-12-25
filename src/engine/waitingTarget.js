// The target a waiting triggered ability still has to be given: it takes its
// targets if there are legal ones (CR 603.3d), unless its words say "up to" or
// "may".
import { modalAbilityClause, modalAbilityTargetSpecs, triggerTargetSpec } from './abilities';
import { getEffectTargetSpec } from './effects';
import { legalTargetsForSpec } from './resolution';
import { OPTIONAL, sentencesOf } from './mustChoose';
import { computeStatics } from './statics';

// The word "target", or a keyword that stands for it: "earthbend 2" (target
// land you control), mentor (CR 702.134a) and backup (CR 702.165a). Modular and
// soulshift stand for "you may".
const AIMS = /\btargets?\b|\bearthbend\b|^(?:mentor|backup)\b/i;

/** The target spec a waiting trigger (or modal ability) asks for, and the words that ask. */
export const waitingTargetSpec = (item) => {
  const wrapper = item?.card;
  if (!wrapper) return { spec: null, text: '' };
  // EDHREC cluster 519 — a modal ability's chosen mode is asked of that mode's own spec.
  const modal = Array.isArray(item.chosenModes) && wrapper.ability ? modalAbilityClause(wrapper.ability) : null;
  const modeSpecs = modal ? modalAbilityTargetSpecs(modal) || [] : [];
  const mode = modal ? item.chosenModes.find(i => modeSpecs[i]) : undefined;
  if (mode !== undefined) return { spec: modeSpecs[mode], text: modal.modes[mode]?.raw || modal.modes[mode]?.text || modal.modes[mode]?.label || '' };
  return {
    spec: (wrapper.ability && triggerTargetSpec(wrapper.ability, wrapper.originalCard || wrapper)) || getEffectTargetSpec(wrapper) || null,
    text: wrapper.ability?.raw || wrapper.rulesText || ''
  };
};

/**
 * The spec whose target the player still owes a waiting trigger: its words
 * leave no choice and a legal target is there. Null when it may go without
 * one ("up to one", "you may", nothing legal, words nothing here reads).
 */
export const targetStillOwed = (state, item, controller = 'player') => {
  const { spec, text } = waitingTargetSpec(item);
  if (!spec?.legal || spec.min === 0 || spec.optional) return null;
  // New targets for a copy are the copy's own question, asked after this one.
  const said = sentencesOf(String(text).replace(/(?:,? and )?\byou may choose new targets for [^.;\n]*/gi, '')).filter(s => AIMS.test(s));
  // Nor does "When you do, destroy up to one target creature" speak of the
  // target asked for before it (CR 603.12): Dimension X Pizzasaur's counters.
  const own = said.filter(s => !/^when you do\b/i.test(s.trim())), asks = own.length ? own : said;
  if (asks.length === 0 || asks.some(s => OPTIONAL.test(s))) return null;
  const source = item.card.originalCard || item.card, statics = computeStatics(state);
  const legal = legalTargetsForSpec(state, spec, source, controller);
  // A permanent also has to pass the check its click gets.
  return legal.some(c => (spec.zone || 'battlefield') !== 'battlefield' || spec.legal(c, statics, state)) ? spec : null;
};
