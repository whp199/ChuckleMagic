export const drawAfterShape=ability=>{
 const e=ability?.effects?.length===1&&ability.effects[0];
 return e?.kind==='drawAfter'&&Number.isInteger(e.draw)&&e.draw>0&&
  (e.handSizeLifeLoss===true||e.target===true&&Number.isInteger(e.discard)&&e.discard>0||
   // EDHREC cluster 464 — the controller's own draw, then cards put back (Brainstone).
   !e.target&&Number.isInteger(e.putBack)&&e.putBack>0)?e:null;
};
export const drawAfterTargetSpec=ability=>drawAfterShape(ability)?.target?{zone:'players',hint:'player',legal:()=>false}:null;
