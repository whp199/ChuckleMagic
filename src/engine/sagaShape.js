// Saga text and chapter-event predicates, independent of the mutation bus.
export const CHAPTER_LINE = /^\s*([IVXLCDM]+(?:,\s*[IVXLCDM]+)*)\s*[—–-]\s*(.+)$/s;
export const romanNumber = numeral => {
 const values={I:1,V:5,X:10,L:50,C:100,D:500,M:1000},letters=[...numeral];
 return letters.reduce((sum,c,i)=>sum+(values[c]<values[letters[i+1]]?-values[c]:values[c]),0);
};
export const isSaga = card => /\bsaga\b/i.test(card?.typeLine||'');
export const hasReadAhead = card => /(?:^|\n)\s*read ahead\b/i.test(card?.rulesText||'');
export const finalChapter = card => Math.max(0,...String(card?.rulesText||'').split('\n').flatMap(line=>{
 const match=CHAPTER_LINE.exec(line);return match?match[1].split(/,\s*/).map(romanNumber):[];
}));
export const sagaTurn = state => ({turnNumber:state?.turnNumber??0,activePlayer:state?.activePlayer??null});
export const chapterReached = (card,ability,state,payload={}) => {
 const n=ability.stage?.n,after=card.counters?.lore||0;
 // Legacy callers that report just one counter still have an unambiguous
 // interval. Entry and actual counter instructions supply the full interval.
 const before=payload?.previousLore??Math.max(0,after-1);
 const entered=card.sagaEnteredTurn,current=sagaTurn(state);
 const readAhead=hasReadAhead(card)&&entered&&entered.turnNumber===current.turnNumber&&entered.activePlayer===current.activePlayer;
 return n>before&&n<=after&&(!readAhead||n===after);
};

export const chapterLabel = (card,n) => {
 const line=String(card?.rulesText||'').split('\n').map(line=>CHAPTER_LINE.exec(line))
  .find(match=>match&&match[1].split(/,\s*/).map(romanNumber).includes(Number(n)));
 return `Chapter ${n}${line?` — ${line[2]}`:''}`;
};
