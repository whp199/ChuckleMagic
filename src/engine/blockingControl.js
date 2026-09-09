import {seatsOf,liveSeats} from './seats';
import {turnOrdinal} from './phases';

export const blockChooserFor=(state,defender)=>{
 const effect=state.blockChooser;
 if(!effect||effect.untilTurn!==turnOrdinal(state))return defender;
 const live=liveSeats(state);
 if(live.includes(effect.controller))return effect.controller;
 // CR 800.4h: the next player in turn order makes a departed player's choice.
 const seats=seatsOf(state),start=seats.indexOf(effect.controller);
 return Array.from({length:seats.length},(_,i)=>seats[(start+i+1)%seats.length]).find(s=>live.includes(s))||defender;
};
