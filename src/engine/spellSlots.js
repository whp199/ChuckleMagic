// An instant or sorcery that prints several targets, each its own "target"
// ("Destroy target permanent. Target player draws four cards.", "Destroy
// target artifact, target creature, target enchantment, and target land."):
// one place for each, described from its printed words. All of them are
// announced as the spell is cast (CR 601.2c); as it resolves, each part is
// done to its own target, and a part whose target is gone is left out (CR
// 608.2b). The announcement is a grouped one (groupedTargets.js).
import { compileAbilities, compiledSpellEffects, fixedSpellTargetSpec, graveyardVariableSpec, groupedGraveyardReturnShape, parseEffectAtoms, printedAims, sequencedSpellTargetSpecs, soleModalClause, toMutations } from './abilities';
import { printedTargets } from './triggerReading';

// What a part may do to its one target: effects that need no answer as they resolve.
const AIMED_KINDS = new Set(['destroy', 'exileTarget', 'bounce', 'damage', 'pump', 'targetGrant', 'counter', 'tapTarget', 'draw', 'discard', 'life', 'millPlayer', 'mill', 'massPump', 'extraTurn', 'gainControl', 'regrowth', 'counterSpell', 'playerCreatureCounters']);
const PLAIN_KINDS = new Set([...AIMED_KINDS, 'token', 'skipNextUntap', 'exileSelfSpell', 'mana', 'amass', 'scry', 'surveil', 'proliferate', 'gainLifeFromDamage', 'massGrant', 'massDamage', 'learn', 'ringTempts', 'treasure', 'untapIt', 'grantHasteIt', 'exchangeControl']);

// "A, B, and C" behind one verb, as the parts it stands for.
const partsOf = (atom, card) => {
  const raw = String(atom.raw || '').replace(/\.$/, ''), any = /\bany (?:other )?target\b/gi, isAny = w => /^any /i.test(w);
  const aims = printedTargets(raw.replace(any, m => '-'.repeat(m.length)), card);
  if (aims.some(a => !a.alts || !a.whole)) return null;
  const words = [...raw.match(any) || [], ...aims.map(a => a.words)].sort((a, b) => raw.indexOf(a) - raw.indexOf(b));
  const rest = words.reduce((text, w) => text.replace(w, '#'), raw);
  const verb = rest.match(/^(Destroy|Exile) #(?:(?:, | and |, and )(?:up to one )?#)+$/i)?.[1];
  const counter = rest.match(/^Counter # and (.+? deals \d+ damage) to #$/i);
  let said = counter ? [`Counter ${words[0]}.`, `${counter[1]} to ${words[1]}.`] : verb ? words.map(w => `${verb} ${w.replace(/\b(?:an)?other (?=target\b)/i, '')}.`) : null;
  if (!said && /^Put (?:(?:, |, and | and )?(?:an?|one|two|three|four) \S+ counters? on (?:an? (?:second|third) )?#)+$/i.test(rest))
    said = [...rest.matchAll(/((?:an?|one|two|three|four) \S+ counters?) on (?:an? (?:second|third) )?#/gi)].map((m, i) => `Put ${m[1]} on ${words[i]}.`);
  if (!said && /^.+? deals (?:(?:, |, and | and )?\d+ damage to (?:an? (?:second|third) )?#)+$/i.test(rest))
    said = [...rest.matchAll(/(\d+ damage) to (?:an? (?:second|third) )?#/gi)].map((m, i) => `${rest.split(' deals ')[0]} deals ${m[1]} to ${isAny(words[i]) ? 'any target' : words[i]}.`);
  const parts = said?.map(text => parseEffectAtoms(text));
  return parts?.every(p => p.length === 1 && AIMED_KINDS.has(p[0].kind)) ? parts.map(p => p[0]) : null;
};

const readSlots = card => {
  if (!/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') || card.isAbility || card.isTrigger || card.isOverloaded || card.castFaceDown || soleModalClause(card) || sequencedSpellTargetSpecs(card) ||
      graveyardVariableSpec(card) || fixedSpellTargetSpec(card) || groupedGraveyardReturnShape(compiledSpellEffects(card))) return null;
  const served = compiledSpellEffects(card), lines = served.length ? served : compileAbilities(card).filter(a => a.kind === 'spell');
  if (compileAbilities(card).some(a => a.modes?.length || a.kind === 'modal')) return null;
  const parts = [];
  for (const [i, atom] of lines.flatMap(a => a.effects || []).entries()) {
    // "They can't be regenerated" is said of what was destroyed before it.
    if (atom.kind === 'preventRegeneration') { parts.forEach(p => { if (p.atom.kind === 'destroy') p.after = atom; }); continue; }
    // "The damage dealt this way" is that of the part just before (Enter the God-Eternals).
    if (atom.kind === 'gainLifeFromDamage') { const hit = parts.at(-1); if (hit?.atom.kind !== 'damage' || hit.after) return null; hit.after = atom; continue; }
    // Two targets in one sentence are no one instruction to the reader of
    // sentences: what it leaves unread is taken apart below, or not at all.
    // "Up to one target artifact" leaves the choice with the targets; "you may" is asked later.
    if (!PLAIN_KINDS.has(atom.kind) && atom.kind !== 'unparsed' || atom.optional && !/^\w+ up to one (?:other )?target\b/i.test(atom.raw || '')) return null;
    // "Target player draws X cards, … deals X damage to any target, and …": the
    // first of them keeps the whole sentence, and only its own words count here.
    const next = lines.flatMap(a => a.effects || [])[i + 1]?.raw, until = next ? String(atom.raw || '').indexOf(next, 1) : -1;
    const aims = printedAims(until > 0 ? atom.raw.slice(0, until) : atom.raw, card);
    if (!aims) return null;
    if (aims.length < 2) { if (atom.kind === 'unparsed' || aims.length && (aims[0].max !== 1 || !AIMED_KINDS.has(atom.kind))) return null; parts.push({ atom: /^any other target$/i.test(atom.target) ? { ...atom, target: 'any target' } : atom, spec: aims[0] || null }); continue; }
    // "Exchange control of A and B" is one thing done to both (CR 701.12).
    if (atom.kind === 'exchangeControl' && aims.length === 2) { aims.forEach((spec, i) => parts.push({ atom, spec, both: i ? 'last' : 'first' })); continue; }
    const split = partsOf(atom, card);
    if (split?.length !== aims.length) return null;
    split.forEach((piece, i) => parts.push({ atom: piece, spec: aims[i] }));
  }
  const slots = parts.filter(p => p.spec).map(p => p.spec);
  // Every target the card prints has its place, or none of this is claimed. A
  // single one is another reader's, but for "target spell or creature"
  // (Unsubstantiate), which looks in two places.
  if (slots.length < 2 && !(parts.length === 1 && slots[0]?.zone === 'spellOrPermanent' && parts[0].atom.kind === 'bounce') || printedAims(lines.map(a => a.raw).join(' '), card)?.length !== slots.length) return null;
  return { parts, slots: slots.map(spec => ({ ...spec, hint: String(spec.hint || '').replace(/^target /i, ''), zone: spec.zone || 'battlefield', sourceCard: card, excludeSelf: false })) };
};

/** A permanent, or a spell that so leaves the stack without being countered, to its owner's hand. */
export const toHand = (state, cardId) => {
  const spell = (state?.stack || []).find(i => i.instanceId === cardId);
  return { type: 'MOVE_CARD', cardId, to: 'hand', ...(spell ? { controller: spell.controller } : {}) };
};

const slotsMemo = new WeakMap();
/** The parts of such a spell and the description of each target, or null. */
export const spellSlots = card => {
  if (!card || typeof card !== 'object') return null;
  if (!slotsMemo.has(card)) slotsMemo.set(card, readSlots(card));
  return slotsMemo.get(card);
};

// "It", "that creature", "dealt this way": said of the target of the part before.
const ABOUT_TARGET = /\b(?:this way|that (?:creature|permanent|player|land|artifact|card)|it|its|they|their)\b/i;

/**
 * What the spell does: `targets[k]` is the k-th target while it is still a
 * legal one, null where none was chosen or it no longer is.
 */
export const slotMutations = (shape, targets, ctx) => {
  let slot = -1;
  return shape.parts.flatMap(({ atom, spec, both, after }) => {
    if (spec) slot += 1;
    if (both) return both === 'first' || !targets[slot - 1] || !targets[slot] ? []
      : toMutations({ kind: 'spell', effects: [atom], raw: atom.raw }, { ...ctx, targetId: targets[slot - 1], targetIds: [targets[slot - 1], targets[slot]], modeTargeted: true });
    const targetId = slot < 0 ? null : targets[slot];
    if (!targetId && (spec || (slot >= 0 && ABOUT_TARGET.test(atom.raw || '')))) return [];
    if (spec?.zone === 'spellOrPermanent' && atom.kind === 'bounce') return [toHand(ctx.state, targetId)];
    if (spec && atom.kind === 'regrowth') return [{ type: 'MOVE_CARD', cardId: targetId, to: 'hand' }];
    if (spec?.zone === 'graveyard' && atom.kind === 'exileTarget') return [{ type: 'MOVE_CARD', cardId: targetId, to: 'exile' }];
    return toMutations({ kind: 'spell', effects: after ? [atom, after] : [atom], raw: atom.raw }, { ...ctx, targetId, targetIds: targetId ? [targetId] : null, modeTargeted: true });
  });
};
