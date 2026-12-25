import { liveSeats, zoneKey, labelFor } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { saying } from './fieldTexts';

const saysAscend = text => /(?:^|\n)ascend\b/i.test(text);
export const hasAscend = card => saysAscend(card?.rulesText || '');

export const canAscend = (state,side,spell=null) => {
  const field=state[zoneKey(side,'Battlefield')] || [];
  if (field.length < 10 || field.filter(c=>!c.phasedOut).length < 10) return false;
  if (spell && !spell.isAbility && !spell.isTrigger && /\b(?:instant|sorcery)\b/i.test(spell.typeLine || '') && hasAscend(spell)) return true;
  const sources=saying(field,saysAscend).filter(c=>!c.phasedOut);
  if (!sources.length) return false;
  const statics=computeStatics(state);
  return sources.some(card=>!hasLostAllAbilities(statics,card));
};

export const hasCityBlessing = (state,side) => !!state.cityBlessing?.[side] || canAscend(state,side);

// Ascend on a permanent is continuous, including during resolution, before
// SBAs remove a tenth permanent. Once obtained, the designation cannot lapse.
export const updateCityBlessing = (state,spell=null,controller=null) => {
  let next=state;
  for (const side of liveSeats(state)) {
    if (next.cityBlessing?.[side] || !canAscend(next,side,side===controller?spell:null)) continue;
    next={...next,cityBlessing:{...next.cityBlessing,[side]:true},
      logHistory:[...(next.logHistory || []),`[Ascend] ${labelFor(side)} gains the city's blessing for the rest of the game.`]};
  }
  return next;
};
