const count=text=>({a:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10})[text.toLowerCase()]??Number(text);
const N='(a|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
const lead=`look at the top ${N} cards? of your library\\. `;
const many=new RegExp(`^${lead}put ${N} of them into your hand and the rest on the bottom of your library in any order\\.?$`,'i');
const creature=new RegExp(`^${lead}you may reveal a creature card( with mana value less than or equal to the number of lands you control)? from among them and put it (into your hand|onto the battlefield)\\. Put the rest on the bottom(?: of your library)? in (any|a random) order\\.?$`,'i');
// EDHREC cluster 66 — Expressive Iteration: one to hand, one to the bottom,
// one exiled with a play window until the turn ends.
const split=new RegExp(`^${lead}put one of them into your hand, put one of them on the bottom of your library, and exile one of them\\. you may play the exiled card this turn\\.?$`,'i');
export const parseLibrarySelection=text=>{
 const oracle=/^look at the top x cards of your library, where x is your devotion to (white|blue|black|red|green)\. put up to one of them on top of your library and the rest on the bottom of your library in a random order\. if x is greater than or equal to the number of cards in your library, you win the game\.?$/i.exec(text);
 if(oracle)return {kind:'librarySelection',look:'devotion',color:({white:'W',blue:'U',black:'B',red:'R',green:'G'})[oracle[1].toLowerCase()],take:1,to:'top',order:'random',optional:true,reveal:false,winIfLibraryAtMostLook:true};
 const m=many.exec(text),c=!m&&creature.exec(text),x=!m&&!c&&split.exec(text);
 if(x&&count(x[1])>0)return {kind:'librarySelection',look:count(x[1]),take:1,to:'hand',order:'chosen',optional:false,reveal:false,exile:1,exilePlay:'endOfTurn'};
 if(m&&count(m[1])>0&&count(m[2])>0)return {kind:'librarySelection',look:count(m[1]),take:count(m[2]),to:'hand',order:'chosen',optional:false,reveal:false};
 if(c&&count(c[1])>0)return {kind:'librarySelection',look:count(c[1]),take:1,to:c[3]==='into your hand'?'hand':'battlefield',order:c[4]==='any'?'chosen':'random',optional:true,reveal:true,creature:true,...(c[2]?{mvFromLands:true}:{})};
 return null;
};
export const librarySelectionShape=ability=>ability?.effects?.length===1&&ability.effects[0].kind==='librarySelection'?ability.effects[0]:null;
