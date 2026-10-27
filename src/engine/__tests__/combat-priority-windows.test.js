import {describe,it,expect} from 'vitest';
import {fourSeatState,SEATS,bear,human} from './deckd.fixture';
import {hasTurnBasedAction,turnActionAvailable} from '../stops';
import {viewFor} from '../mirror';
import {recordBlocksDeclared,blockWindowOf} from '../../services/tableSeats';
import {finishBlockDeclarations} from '../combatDeclarations';
import {confirmBlockPlan} from '../blockChoices';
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
 // Play report 2026-10-27 — Swords to Plowshares cast before the human's
 // blocks: the object waits for the owed declaration (CR 509.1, 117.3a) and
 // resolves after it. The press closes the window over the stack, so the
 // stack panel drawing Confirm Blocks is the whole way out of the hang.
 it('an object on the stack waits for an owed human declaration, and the active seat gets priority over it after',()=>{
  const s=human(fourSeatState({activePlayer:'ai3',priorityPlayer:'player',currentPhase:'declareBlockers',attackersDeclared:true,turnNumber:3,
   blocksDeclared:false,blocksDeclaredBy:{},ai3Battlefield:[bear('ai3','cf',{attacking:true,attackingPlayer:'player',tapped:true})],
   stack:[{instanceId:'stp1',name:'Swords to Plowshares',controller:'player',target:'ai3_cf'}]}),'player');
  expect(blockWindowOf(s).pendingSeat).toBe('player');
  const c=confirmBlockPlan(s,'player',[],'player');
  expect(blockWindowOf(c).pendingSeat).toBeNull();expect(c.blocksDeclared).toBe(true);
  const f=finishBlockDeclarations(c);
  expect(f.blockTriggersFired).toBe(true);expect(f.priorityPlayer).toBe('ai3');expect(f.passedInSuccession||0).toBe(0);
  expect(f.stack.map(i=>i.instanceId)).toEqual(['stp1']);
 });
});
