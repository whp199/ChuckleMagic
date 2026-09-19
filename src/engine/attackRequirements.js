import {seatsOf} from './seats';

export const attackRequirementOf=text=>{
 const s=String(text||'').trim();
 if(/^creatures your opponents control attack this turn if able\.?$/i.test(s))return {duration:'thisTurn',otherPlayer:false};
 if(/^until your next turn, creatures your opponents control attack each combat if able and attack a player other than you if able\.?$/i.test(s))return {duration:'untilNextTurn',otherPlayer:true};
 return null;
};

// These change the rules of combat, not the characteristics or goaded status
// of a fixed group. New creatures and new controllers are read at declaration.
export const attackRequirementsFor=(state,side)=>(state.attackRequirements||[]).filter(r=>r.controller!==side);

// Expire before the next turn starts, including a departed player's skipped
// turn (800.4m). Seat-valued records survive every mirror; no positional
// deadline from a seatless two-player view is stored on the canonical state.
export const expireAttackRequirementsAtTurn=(state,nextActive)=>{
 if(!state.attackRequirements?.length)return state;
 const order=seatsOf(state),start=Math.max(0,order.indexOf(state.activePlayer));
 const crossed=[];
 for(let n=1;n<=order.length;n++){const side=order[(start+n)%order.length];crossed.push(side);if(side===nextActive)break;}
 return {...state,attackRequirements:state.attackRequirements.filter(r=>r.duration!=='untilNextTurn'||!crossed.includes(r.controller))};
};
