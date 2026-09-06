import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {resumeRequest} from '../requests';
import {stampPlayerProtection} from '../playerProtection';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {castableFromExile,castCostUnderPermission,modalTargetSpecs,soleModalClause} from '../abilities';
import {parseManaCost,canCastNow} from '../../services/rules';
import {windowExpiry} from '../phases';

const name='You Find Some Prisoners';
const setup=(side='ai2',human=false)=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;if(human)s.seats[side].kind='human';
  s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={R:2};
  for(const other of seats.filter(x=>x!==side))s[other+'Library']=['Forest','Phyrexian Rager','Swamp','Island'].map(n=>card(n,other));
  return s;
};
const action=(side,target,mode=1)=>({type:'CAST_SPELL',cardId:side+'_'+name,chosenModes:[mode],targetCardIds:[target]});
const execute=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const cast=(s,side,target,mode=1)=>execute(s,side,action(side,target,mode));
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r;};

describe('You Find Some Prisoners',()=>{
  it.each(seats)('%s names one opponent, exiles three, and pays other colors to cast only the chosen card',side=>{
    const target=seats.find(x=>x!==side),s=setup(side);
    expect(validateAiAction(viewFor(s,side),swapAction(action(side,target),side,'ai')).ok).toBe(true);
    const pending=cast(s,side,target);expect(pending.stack[0].modeTargets).toEqual([{mode:1,targetId:target}]);
    expect(pending[target+'Library']).toHaveLength(4);const next=resolve(pending).state;
    expect(next[target+'Library'].map(c=>c.name)).toEqual(['Island']);
    expect(next[target+'Exile'].map(c=>c.name)).toEqual(['Forest','Phyrexian Rager','Swamp']);
    const chosen=next[target+'Exile'][1];expect(chosen.owner).toBe(target);
    expect(chosen.castPermission).toMatchObject({by:side,includeLands:true,anyColor:true,free:false,anyType:false,
      expiresAfterTurn:windowExpiry(s,side,'endOfNextTurn')});
    expect(castableFromExile(chosen,next,side)).toBe(true);expect(castableFromExile(chosen,next,target)).toBe(false);
    expect(next[target+'Exile'][0].castPermission).toBeUndefined();expect(next[target+'Exile'][2].castPermission).toBeUndefined();
    next[side+'ManaPool']={R:3};const played=execute(next,side,{type:'CAST_SPELL',cardId:chosen.instanceId});
    expect(played.stack.at(-1)).toMatchObject({controller:side,castFrom:'exile',card:{name:'Phyrexian Rager',owner:target}});
    expect(played[side+'ManaPool'].R).toBe(0);expect(played[target+'Exile']).toHaveLength(2);
    expect(played[side+'Graveyard'][0].name).toBe(name);
  });
  it.each(['ai2','missing'])('refuses %s as the opponent before paying mana',target=>{
    const s=setup(),a=action('ai2',target);expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
    const next=cast(s,'ai2',target);expect(next.ai2ManaPool).toEqual({R:2});expect(next.stack).toHaveLength(0);
  });
  it('requires an announced mode and target, and respects player protection',()=>{
    const s=stampPlayerProtection(setup(),'ai3',{everything:true});
    expect(cast(s,'ai2','ai3').stack).toHaveLength(0);
    expect(execute(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_'+name}).stack).toHaveLength(0);
  });
  it('fizzles if the opponent becomes protected before resolution',()=>{
    const pending=cast(setup(),'ai2','ai3'),next=resolve(stampPlayerProtection(pending,'ai3',{everything:true})).state;
    expect(next.ai3Library).toHaveLength(4);expect(next.ai3Exile).toHaveLength(0);expect(next.ai2Graveyard[0].name).toBe(name);
  });
  it('the human chooses after all three cards are exiled and resumes from JSON',()=>{
    const r=resolve(cast(setup('player',true),'player','ai3'));
    expect(r.state.ai3Exile).toHaveLength(3);expect(r.requests[0].labels).toEqual(['Forest','Phyrexian Rager','Swamp']);
    expect(r.state.stack).toHaveLength(1);expect(r.state.playerGraveyard).toHaveLength(0);
    const saved=JSON.parse(JSON.stringify(r));const next=resumeRequest(saved.state,saved.requests[0],2).state;
    expect(next.stack).toHaveLength(0);expect(next.ai3Exile.filter(c=>c.castPermission).map(c=>c.name)).toEqual(['Swamp']);
    expect(next.playerGraveyard[0].name).toBe(name);
    const land=execute(next,'player',{type:'PLAY_LAND',cardId:'ai3_Swamp'});
    expect(land.playerBattlefield[0]).toMatchObject({name:'Swamp',owner:'ai3'});expect(land.ai3Exile).toHaveLength(2);
  });
  it.each([0,1,2])('handles a library with only %s cards without a failed draw',n=>{
    const s=setup();s.ai3Library=s.ai3Library.slice(0,n);const next=resolve(cast(s,'ai2','ai3')).state;
    expect(next.ai3Exile).toHaveLength(n);expect(next.stack).toHaveLength(0);expect(next.failedDraw).toBeUndefined();
    expect(next.ai3Exile.filter(c=>c.castPermission)).toHaveLength(n?1:0);
  });
  it('uses the library at resolution and keeps the permission only through the next turn',()=>{
    const s=cast(setup(),'ai2','ai3');s.activePlayer='ai3';s.ai3Library=[card('Sol Ring','ai3')];const next=resolve(s).state;
    const chosen=next.ai3Exile[0],future={...next,activePlayer:'ai2',turnNumber:next.turnNumber+1};
    expect(castableFromExile(chosen,future,'ai2')).toBe(true);
    expect(castableFromExile(chosen,{...future,activePlayer:'ai3'},'ai2')).toBe(false);
    expect(canCastNow(chosen,next,'ai2').ok).toBe(false);
    const cost=castCostUnderPermission(chosen,next,'ai2',parseManaCost('{2}{C}{W}'));
    expect(cost.generic).toBe(3);expect(cost.pips.C).toBe(1);
  });
  it.each(['foreign','flashback','copy'])('the human continuation preserves %s spell disposal',kind=>{
    const s=cast(setup('player',true),'player','ai3');
    if(kind==='foreign')s.stack[0].card.owner='ai2';
    if(kind==='flashback')s.stack[0].exileOnResolve=true;
    if(kind==='copy')s.stack[0].card.isCopy=true;
    const r=resolve(s),next=resumeRequest(r.state,JSON.parse(JSON.stringify(r.requests[0])),0).state;
    expect(next.stack).toHaveLength(0);
    expect(next.ai2Graveyard.some(c=>c.name===name)).toBe(kind==='foreign');
    expect(next.playerExile.some(c=>c.name===name)).toBe(kind==='flashback');
    expect(next.playerGraveyard).toHaveLength(0);
  });
  it('Break Their Chains destroys just the chosen artifact without exiling library cards',()=>{
    const s=setup();s.ai3Battlefield=[card('Sol Ring','ai3')];const next=resolve(cast(s,'ai2','ai3_Sol Ring',0)).state;
    expect(next.ai3Graveyard[0].name).toBe('Sol Ring');expect(next.ai3Library).toHaveLength(4);expect(next.ai3Exile).toHaveLength(0);
  });
  it('practice AI can select the decision mode when there is no artifact to destroy',()=>{
    const s=setup('ai'),a=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');
    expect(a).toMatchObject({chosenModes:[1],targetCardIds:[expect.any(String)]});
    expect(validateAiAction(s,a).ok).toBe(true);expect(a.targetCardIds[0]).not.toBe('ai');
    for(const side of seats)s[side+'Library']=[];
    expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL')).toBe(false);
  });
  it.each(seats)('%s plays a foreign exiled land and triggers Prosper once',side=>{
    const target=seats.find(x=>x!==side),s=setup(side);s[target+'Library']=[card('Forest',target)];
    s[side+'Battlefield']=[card('Prosper, Tome-Bound',side)];const next=resolve(cast(s,side,target)).state;
    const a={type:'PLAY_LAND',cardId:target+'_Forest'};
    expect(validateAiAction(viewFor(next,side),swapAction(a,side,'ai')).ok).toBe(true);
    expect(generateDummyActions(viewFor(next,side)).actions).toContainEqual(swapAction(a,side,'ai'));
    const played=execute(next,side,a);expect(played[target+'Exile']).toHaveLength(0);
    const land=played[side+'Battlefield'].find(c=>c.name==='Forest');expect(land.owner).toBe(target);expect(land.castPermission).toBeUndefined();
    expect(played.landsPlayedThisTurn).toBe(1);
    expect(played[side+'Battlefield'].filter(c=>c.isToken && c.typeLine.includes('Treasure')).length + played.stack.filter(i=>i.card.originalCard?.name==='Prosper, Tome-Bound').length).toBe(1);
  });
  it.each(['otherTurn','endStep','stack','noPermission','castOnly','secondLand'])('cannot play a granted land under %s',reason=>{
    const s=setup();s.ai3Library=[card('Forest','ai3')];const next=resolve(cast(s,'ai2','ai3')).state;
    if(reason==='otherTurn')next.activePlayer='ai3';
    if(reason==='endStep')next.currentPhase='end';
    if(reason==='stack')next.stack=[{instanceId:'spell',controller:'ai3',card:card('Explore','ai3')}];
    if(reason==='noPermission')delete next.ai3Exile[0].castPermission;
    if(reason==='castOnly')next.ai3Exile[0].castPermission.includeLands=false;
    if(reason==='secondLand')next.landsPlayedThisTurn=1;
    const done=execute(next,'ai2',{type:'PLAY_LAND',cardId:'ai3_Forest'});
    expect(done.ai3Exile).toHaveLength(1);expect(done.ai2Battlefield).toHaveLength(0);
  });
  it('does not classify multi-mode or triggered variants as having a working continuation',()=>{
    const c=card(name);expect(modalTargetSpecs(c)[1]).toMatchObject({zone:'players',opponentOnly:true});
    expect(soleModalClause({...c,rulesText:c.rulesText.replace('Choose one','Choose one or more')})).toBeNull();
  });
});
