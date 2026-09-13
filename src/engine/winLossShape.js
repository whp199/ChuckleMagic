// Complete continuous clauses only; durations and conditions need their own
// records or evaluators before they can claim any prevention.
export const winLossRestrictionOf = line => {
 const text=String(line||'').trim();
 const paired=/^You can't (win|lose) the game and your opponents can't (win|lose) the game\.?$/i.exec(text);
 if(paired)return {self:paired[1].toLowerCase(),opponents:paired[2].toLowerCase()};
 const self=/^You can't (win|lose) the game\.?$/i.exec(text);
 if(self)return {self:self[1].toLowerCase()};
 const opponents=/^Your opponents can't (win|lose) the game\.?$/i.exec(text);
 return opponents?{opponents:opponents[1].toLowerCase()}:null;
};
