export const triggeredLibraryOrder = ability => {
 const effects=ability?.effects;
 return ability?.kind==='triggered'&&effects?.length===1&&effects[0].kind==='reorderTop'&&Number.isSafeInteger(effects[0].amount)&&effects[0].amount>=0
  ?{count:effects[0].amount}:null;
};
