// EDHREC cluster 130 — Savage Beating's "Cast this spell only during combat on your turn."
export const COMBAT_CAST_TIMING=/^Cast this spell only during combat on (your|an opponent's) turn\.?$/i;
export const FRENZY_TIMING=/^Cast this spell only before combat or during combat before blockers are declared\.?$/i;
// EDHREC cluster 560 — Rapid Fire: "Cast this spell only before blockers are declared."
export const BEFORE_BLOCKERS_CAST_TIMING=/^Cast this spell only before blockers are declared\.?$/i;
// EDHREC cluster 382 — Berserk: "Cast this spell only before the combat damage step."
export const BEFORE_COMBAT_DAMAGE_TIMING=/^Cast this spell only before the combat damage step\.?$/i;
// EDHREC cluster 542 — Illusionist's Gambit: "Cast this spell only during the declare blockers step on an opponent's turn."
export const DECLARE_BLOCKERS_CAST_TIMING=/^Cast this spell only during the declare blockers step on an opponent['’]s turn\.?$/i;
// EDHREC cluster 550 — "Cast this spell only during the declare attackers
// step[ and only if you've been attacked this step]." (Harsh Justice, Heavy
// Fog, Deep Wood; Tears of Rage and Teleport without the second condition).
export const DECLARE_ATTACKERS_CAST_TIMING=/^Cast this spell only during the declare attackers step( and only if you['’]ve been attacked this step)?\.?$/i;
const LINES=[/^Roll two d20 and ignore the lower roll\.?$/i,
 /^1[—–-]14\s*\|\s*Choose any number of creatures\. They block this turn if able\.?$/i,
 /^15[—–-]20\s*\|\s*You choose which creatures block this turn and how those creatures block\.?$/i];
export const frenzyClause=line=>LINES.some(pattern=>pattern.test(String(line||'').trim()));
export const frenzyShape=card=>{
 const lines=String(card?.rulesText||'').split('\n').map(s=>s.trim()).filter(Boolean);
 return lines.length===4&&FRENZY_TIMING.test(lines[0])&&LINES.every((pattern,index)=>pattern.test(lines[index+1]));
};
// EDHREC cluster 436 — "You can't cast Rakdos unless an opponent lost life
// this turn." (Rakdos, Lord of Riots): a cast restriction read off the turn's
// life ledger (castingTiming.js).
export const OPPONENT_LOST_LIFE_CAST=/^You can['’]t cast [^.]+ unless an opponent lost life this turn\.?$/i;
