import { readStaticCondition } from './staticConditions';
import { liveStationText } from './station';

// The landwalk forms for which combat can inspect a defending battlefield.
export const LANDWALK_KEYWORDS = ['swampwalk','islandwalk','forestwalk','mountainwalk','plainswalk','nonbasic landwalk'];

// Whole printed self-restrictions only. Conditions and additional instructions
// must not become unconditional evasion or a partial coverage claim.
// EDHREC cluster 178 — the card's own name reads as "this creature" (Skrelv,
// Defector Mite: "Skrelv can't block."): the whole name or the part before
// its comma.
const selfNamed = (line, name) => {
  const text = String(line || '').trim();
  const full = String(name || '').trim(), short = full.split(',')[0].trim();
  // EDHREC cluster 330 — a double-faced card's face by its own name ("Norman
  // Osborn can't be blocked." on Norman Osborn // Green Goblin).
  const faces = full.includes(' // ') ? full.split(' // ').flatMap(f => [f.trim(), f.split(',')[0].trim()]) : [];
  for (const n of [full, short, ...faces]) if (n && text.startsWith(`${n} `)) return `This creature ${text.slice(n.length + 1)}`;
  return text;
};
export const selfBlockingRestriction = (line, name = null) => {
  // EDHREC cluster 333 — and "This land can't be blocked." (Secret Tunnel, a creature once animated).
  const match=/^this (?:creature|token|land) can't (block and can't be blocked|block or be blocked|be blocked|block)\.?$/i.exec(selfNamed(line, name));
  if(!match)return null;
  const text=match[1].toLowerCase();
  return {cantBlock:text!=='be blocked',unblockable:text!=='block'};
};
// EDHREC cluster 226 — read the live text: a band (level up, station) the
// permanent has not reached prints no restriction.
export const hasSelfBlockingRestriction = (card,property) => String(liveStationText(card)||'').split('\n')
  .some(line=>selfBlockingRestriction(line,card?.name)?.[property]);
// EDHREC cluster 178 — "This creature can't attack or block unless you have
// the city's blessing" (Wayward Swordtooth), "… unless you control seven or
// more lands" (Topiary Stomper): the restriction holds while the condition
// (staticConditions.js) does not. computeStatics marks it.
export const conditionalCombatRestriction = (line, name = null) => {
  const m = /^this creature can't (attack or block|attack|block) unless (.+?)\.?$/i.exec(selfNamed(line, name));
  const condition = m && readStaticCondition(m[2]);
  if (!condition) return null;
  const what = m[1].toLowerCase();
  return { attack: what !== 'block', block: what !== 'attack', condition };
};
