// Assignment permission leaves the creature blocked. In particular it does
// not prevent blockers from dealing damage or trigger an unblocked ability.
export const combatAssignmentShape=line=>{
 const text=String(line||'').trim();
 if(/^enchanted creature's controller may have it assign its combat damage as though it weren't blocked\.?$/i.test(text))return 'enchanted';
 if(/^you may have this creature assign its combat damage as though it weren't blocked\.?$/i.test(text))return 'self';
 return null;
};
