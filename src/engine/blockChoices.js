import {blockChooserFor} from './blockingControl';
import {blockingContext,blockPlanProblem,requiredBlockPlan,applyBlockPlan} from './blockRequirements';
import {seatIsHuman,labelFor,zoneKey} from './seats';
import {blockWindowOf,recordBlocksDeclared} from '../services/tableSeats';
import {assignAiBlocks} from '../services/combat';
import {registerResumer} from './resumers';
import {blockCostForPlan,blockPaymentFor} from './blockCosts';
import {applyManaTapPlan,payManaPool} from './manaPool';
import {applyTapPlanSacrifices,applyMutations} from './mutations';
import {orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {blockRoomFor} from './combatLimits';

const commit=(state,defender,plan,controller)=>({...applyBlockPlan(state,defender,plan),...recordBlocksDeclared(state,defender),
 logHistory:[...state.logHistory,`[Combat] ${labelFor(controller)} chooses ${plan.length} blocker(s) for ${labelFor(defender)}.`,
 ...plan.map(p=>{const {blockers,attackers}=blockingContext(state,defender);return `[Combat] "${blockers.find(c=>c.instanceId===p.blockerId)?.name}" blocks "${attackers.find(c=>c.instanceId===p.attackerId)?.name}".`;})]});
const request=(state,payload,message='')=>{
 const {defender,controller,stage,plan}=payload,{blockers,attackers,legal}=blockingContext(state,defender);
 const base={type:'resolutionChoice',controller,who:controller,audience:controller,sourceCardName:state.blockChooser?.sourceName||'Blocking costs',
  resumeKey:'chosenBlocks',remainingSeats:[],answers:[],payload};
 if(stage==='actions'){
  const summary=message||(plan.length?plan.map(p=>`${blockers.find(c=>c.instanceId===p.blockerId)?.name} blocks ${attackers.find(c=>c.instanceId===p.attackerId)?.name}.`).join('\n'):'No blockers assigned.');
  return {...state,pendingResolutionChoice:{...base,kind:'options',labels:['Assign a blocker','Clear blocks','Confirm blocks'],
   choiceLabel:'action',prompt:summary,choiceNote:`Choose ${labelFor(defender)}'s blockers.\n${summary}`}};
 }
 const cards=stage==='blocker'?blockers.filter(c=>attackers.some(a=>legal(c,a))):attackers.filter(a=>legal(blockers.find(c=>c.instanceId===payload.blockerId),a));
 if(!cards.length)return request(state,{...payload,stage:'actions'},'No creatures can make that block.');
 return {...state,pendingResolutionChoice:{...base,kind:'cards',cards,min:1,max:1,
  choiceLabel:stage==='blocker'?`choose a blocker controlled by ${labelFor(defender)}`:'choose the attacker it blocks',
  prompt:stage==='blocker'?`Choose a blocker controlled by ${labelFor(defender)}`:null}};
};
registerResumer('chosenBlocks',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const p=req.payload,answer=answers.at(-1)?.answer;
 if(blockWindowOf(state).pendingSeat!==p.defender||blockChooserFor(state,p.defender)!==p.controller)return state;
 if(p.stage==='actions'){
  if(answer===0)return request(state,{...p,stage:'blocker'});
  if(answer===1)return request(state,{...p,plan:[]});
  const problem=blockPlanProblem(state,p.defender,p.plan);
  return problem?request(state,p,problem):confirmBlockPlan(state,p.defender,p.plan,p.controller,ctx);
 }
 if(p.stage==='blocker')return request(state,{...p,stage:'attacker',blockerId:answer[0]});
 return request(state,{...p,stage:'actions',plan:[...p.plan.filter(a=>a.blockerId!==p.blockerId),{blockerId:p.blockerId,attackerId:answer[0]}]});
}}));
export const beginChosenBlocks=(state,defender,ctx={})=>{
 if(state.pendingResolutionChoice||blockWindowOf(state).pendingSeat!==defender)return state;
 const controller=blockChooserFor(state,defender);
 if(seatIsHuman(state,controller))return request(state,{defender,controller,stage:'actions',plan:[]});
 const {attackers,blockers,map,field}=blockingContext(state,defender);
 let plan=[];
 if(controller===defender){const chosen=assignAiBlocks({attackers,blockers,defenderLife:state[zoneKey(defender,'Life')],staticsMap:map,defendingField:field,maxBlockers:blockRoomFor(state,defender,map).room}).assignments;
  plan=Object.entries(chosen).flatMap(([attackerId,ids])=>ids.map(blockerId=>({blockerId,attackerId})));
 }
 if(blockPlanProblem(state,defender,plan))plan=requiredBlockPlan(state,defender).assignments;
 return confirmBlockPlan(state,defender,plan,controller,ctx);
};

const retryBlocks=(state,p,message)=>{
 const cleared=applyBlockPlan(state,p.defender,[]);
 if(seatIsHuman(cleared,p.controller))return request(cleared,{...p,stage:'actions',plan:[]},message);
 return commit(cleared,p.defender,requiredBlockPlan(cleared,p.defender).assignments,p.controller);
};
const payAndCommit=(state,p,payment,ctx)=>{
 const baseline=state.stack||[],fieldKey=zoneKey(p.defender,'Battlefield'),poolKey=zoneKey(p.defender,'ManaPool');
 let next=commit(state,p.defender,p.plan,p.controller);
 const deferred={...ctx,resolvingCard:null,forceStackTriggers:true,deferStateBasedActions:true,deferTriggerAnnouncement:true};
 next=applyTapPlanSacrifices({...next,[fieldKey]:applyManaTapPlan(next[fieldKey],payment.tapPlan),
  [poolKey]:payManaPool(next[poolKey],payment),logHistory:[...next.logHistory,`[Blocking cost] ${labelFor(p.defender)} pays {${blockCostForPlan(state,p.plan)}} for ${p.plan.length} blocker(s).`]},payment.tapPlan,p.defender,deferred);
 next=applyMutations(next,[],p.defender,{...deferred,deferStateBasedActions:false});
 return orderNewControllerTriggers(orderSimultaneousTriggers(next,baseline),baseline);
};
export const confirmBlockPlan=(state,defender,plan,controller=blockChooserFor(state,defender),ctx={})=>{
 if(state.pendingResolutionChoice||blockWindowOf(state).pendingSeat!==defender)return state;
 const p={defender,controller,plan},problem=blockPlanProblem(state,defender,plan);
 if(problem)return retryBlocks(state,p,problem);
 const amount=blockCostForPlan(state,plan);
 if(!amount)return commit(state,defender,plan,controller);
 if(!seatIsHuman(state,defender)){
  const payment=blockPaymentFor(state,defender,plan);
  return payment.ok?payAndCommit(state,p,payment,ctx):retryBlocks(state,p,`${labelFor(defender)} cannot pay {${amount}}. Propose new blocks.`);
 }
 // The defending player pays, even when Frenzy gives the proposal to someone else.
 return {...applyBlockPlan(state,defender,[]),pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:defender,who:defender,audience:defender,sourceCardName:'Blocking costs',resumeKey:'chosenBlocksTax',
  labels:[`Pay {${amount}} and block`,'Decline and choose new blocks'],choiceLabel:'payment',
  choiceNote:`${labelFor(defender)} must pay {${amount}} for these blocks.\n`+plan.map(pair=>{
   const {blockers,attackers}=blockingContext(state,defender);
   return `${blockers.find(c=>c.instanceId===pair.blockerId)?.name} blocks ${attackers.find(c=>c.instanceId===pair.attackerId)?.name}.`;
  }).join('\n'),remainingSeats:[],answers:[],payload:p}};
};
registerResumer('chosenBlocksTax',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const p=req.payload;
 if(blockWindowOf(state).pendingSeat!==p.defender||blockChooserFor(state,p.defender)!==p.controller)return state;
 if(answers.at(-1)?.answer!==0)return retryBlocks(state,p,`${labelFor(p.defender)} declined the blocking cost. Propose new blocks.`);
 const problem=blockPlanProblem(state,p.defender,p.plan),payment=blockPaymentFor(state,p.defender,p.plan);
 if(problem||!payment.ok)return retryBlocks(state,p,problem||`${labelFor(p.defender)} cannot pay the blocking cost. Propose new blocks.`);
 return payAndCommit(state,p,payment,ctx);
}}));
