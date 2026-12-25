import { rememberRules } from './rememberedReads';

// These clauses prevent a trigger from happening. They do not counter an
// ability already on the stack or disable entry replacement effects.
export const triggerSuppressionOf = text => {
  const m = String(text || '').trim().match(/^(creatures|artifacts and creatures|permanents) entering(?: the battlefield)?( or dying)? don['’]t cause abilities( of permanents your opponents control)? to trigger\.?$/i);
  if (!m) return null;
  return { types: m[1].toLowerCase() === 'permanents' ? ['permanent'] : m[1].toLowerCase().split(' and ').map(t => t.slice(0, -1)),
    events: m[2] ? ['etb', 'dies'] : ['etb'], opponentsPermanents: !!m[3] };
};
export const triggerSuppressions = rememberRules(text => text.split('\n').map(triggerSuppressionOf).filter(Boolean));
