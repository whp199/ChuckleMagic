import {describe,it,expect} from 'vitest';
import {fourSeatState,SEATS,bear} from './deckd.fixture';
import {hasTurnBasedAction,turnActionAvailable} from '../stops';
import {viewFor} from '../mirror';
import {recordBlocksDeclared,blockWindowOf} from '../../services/tableSeats';
import {finishBlockDeclarations} from '../combatDeclarations';
describe('completed blocker declarations yield ordinary priority',()=>{
 for(const active of SEATS)it(`keeps all owed declarations but releases completed defenders with ${active} active`,()=>{
  const index=SEATS.indexOf(active);
  const defenders=[...SEATS.slice(index+1),...SEATS.slice(0,index)];
  let s=fourSeatState({activePlayer:active,currentPhase:'declareBlockers',blocksDeclared:false,blocksDeclaredBy:{},
   [active+'Battlefield']:defenders.map((side,i)=>bear(active,`attacker${i}`,{attacking:true,attackingPlayer:side}))});
  for(const side of defenders){
   expect(blockWindowOf(s).pendingSeat).toBe(side);
   expect(hasTurnBasedAction(s,side)).toBe(true);
   expect(turnActionAvailable(s,side)).toBe('blockers to declare');
   s={...s,...recordBlocksDeclared(s,side)};
   expect(hasTurnBasedAction(s,side)).toBe(false);
   expect(hasTurnBasedAction(viewFor(s,side),'ai')).toBe(false);
   expect(turnActionAvailable(s,side)).toBeNull();
  }
  s=finishBlockDeclarations(s);expect(s.blockTriggersFired).toBe(true);expect(s.priorityPlayer).toBe(active);
  expect(blockWindowOf(s).pendingSeat).toBeNull();
 });
 it('accepts a legacy completed-block flag without a per-seat map',()=>{
  const s=fourSeatState({currentPhase:'declareBlockers',activePlayer:'ai',blocksDeclared:true,
   aiBattlefield:[bear('ai','attack',{attacking:true,attackingPlayer:'player'})]});
  expect(hasTurnBasedAction(s,'player')).toBe(false);expect(turnActionAvailable(s,'player')).toBeNull();
 });
});
