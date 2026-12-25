// EDHREC cluster 560 — Absorb N (CR 702.64): "If a source would deal damage
// to this creature, prevent N of that damage."
//
// Static damage prevention applied per damage source through the replacement
// layer (`replacements.js` `mode: 'preventAmount'`), respecting "damage can't
// be prevented" (`cannotPrevent`) and stacking separately per instance
// (CR 702.64b), including Sliver grants (Lymph Sliver).

import { rememberRules } from './rememberedReads';
import { effectiveTypeLine } from './replacements';

const withoutReminder = text => String(text || '').replace(/\([^)]*\)/g, '').trim();

export const printedAbsorbValues = rememberRules((text) => {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = withoutReminder(raw);
    for (const part of line.split(/[,;]\s*/)) {
      const m = part.trim().match(/^absorb (\d+)\.?$/i);
      if (m) out.push(Number(m[1]));
    }
  }
  return out;
});

export const absorbReplacementsFor = (card, side, statics = null) => {
  if (!card || card.phasedOut) return [];
  const rec = statics?.get?.(card.instanceId);
  if (!rec?.absorbValues?.length && !card.tempKeywordGrants?.length && !card.nextTurnGrants?.length && !printedAbsorbValues(card).length) return [];
  if (!/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return [];
  const printed = !rec?.losesAbilities ? printedAbsorbValues(card) : [];
  const granted = rec?.absorbValues || [];
  const temp = (card.tempKeywordGrants || [])
    .filter(g => g.keyword === 'absorb' && Number(g.amount) > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt))
    .map(g => Number(g.amount));
  const nextTurn = (card.nextTurnGrants || [])
    .filter(g => g.keyword === 'absorb' && Number(g.amount) > 0 &&
      (rec?.abilityLossAt == null || (g.timestamp != null && g.timestamp > rec.abilityLossAt)))
    .map(g => Number(g.amount));
  return [...printed, ...granted, ...temp, ...nextTurn]
    .filter(n => Number.isFinite(n) && n > 0)
    .map((amount, idx) => ({
      id: `${card.instanceId}:absorb:${idx}`,
      source: card.name,
      sourceInstanceId: card.instanceId,
      side,
      event: 'damage',
      mode: 'preventAmount',
      amount,
      scope: 'toSelf'
    }));
};
