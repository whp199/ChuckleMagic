// The landwalk forms for which combat can inspect a defending battlefield.
export const LANDWALK_KEYWORDS = ['swampwalk','islandwalk','forestwalk','mountainwalk','plainswalk','nonbasic landwalk'];

// Whole printed self-restrictions only. Conditions and additional instructions
// must not become unconditional evasion or a partial coverage claim.
export const selfBlockingRestriction = line => {
  const match=/^this (?:creature|token) can't (block and can't be blocked|block or be blocked|be blocked|block)\.?$/i.exec(String(line||'').trim());
  if(!match)return null;
  const text=match[1].toLowerCase();
  return {cantBlock:text!=='be blocked',unblockable:text!=='block'};
};
export const hasSelfBlockingRestriction = (card,property) => String(card?.rulesText||'').split('\n')
  .some(line=>selfBlockingRestriction(line)?.[property]);
