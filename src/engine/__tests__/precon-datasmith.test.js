import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {stampPlayerProtection} from '../playerProtection';
import {canTarget,protectionFrom} from '../targeting';
import {computeStatics} from '../statics';
import {blockPairError} from '../../services/combat';
import {replaceDamageAmount} from '../replacements';

const name='Cybernetica Datasmith';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side)];s[side+'ManaPool']={U:1};for(const seat of seats)s[seat+'Library']=[card('Forest',seat)];return s;};
const action=(side,ids)=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+name,targetCardIds:ids});
const use=(s,side,ids)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(side,ids),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};

describe('Cybernetica Datasmith distinct announced player targets',()=>{
  it.each(seats)('%s pays U and tap, draws for the first player, then makes a Robot for the second',side=>{
    const other=seats.find(id=>id!==side),s=use(setup(side),side,[side,other]);
    expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardIds).toEqual([side,other]);expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'ManaPool'].U||0).toBe(0);
    expect(s[side+'Hand']).toEqual([]);expect(s[other+'Battlefield']).toEqual([]);
    const done=resolve(s);expect(done[side+'Hand'][0].name).toBe('Forest');const robot=done[other+'Battlefield'][0];
    expect(robot).toMatchObject({owner:other,isToken:true,name:'Robot Token',typeLine:'Token Artifact Creature — Robot'});expect(Number(robot.power)).toBe(4);expect(Number(robot.toughness)).toBe(4);
    expect(blockPairError(creature('attacker'),robot,computeStatics(done))).toMatch(/can't block/i);expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
  });
  it('can give the draw to an opponent and the Robot to its own controller',()=>{
    const done=resolve(use(setup(),'ai2',['ai3','ai2']));expect(done.ai3Hand).toHaveLength(1);expect(done.ai2Hand).toEqual([]);expect(done.ai2Battlefield[1].name).toBe('Robot Token');
  });
  it.each([[],['ai'],['ai','ai'],['ai','ai2','ai3'],['ai','not_a_seat']])('rejects invalid targets %j without charging costs',ids=>{
    const s=setup('ai');expect(validateAiAction(s,action('ai',ids)).ok).toBe(false);const done=use(s,'ai',ids);
    expect(done.stack).toEqual([]);expect(done.aiBattlefield[0].tapped).toBeFalsy();expect(done.aiManaPool).toEqual({U:1});
  });
  it('rejects a protected player before payment',()=>{
    const s=stampPlayerProtection(setup('ai'),'ai3',{everything:true});expect(validateAiAction(s,action('ai',['ai','ai3'])).ok).toBe(false);expect(use(s,'ai',['ai','ai3']).stack).toEqual([]);
  });
  it.each(['first','second','both'])('resolves only the surviving legal targets when %s become protected',which=>{
    let s=use(setup(),'ai2',['ai2','ai3']);if(which!=='second')s=stampPlayerProtection(s,'ai2',{everything:true});if(which!=='first')s=stampPlayerProtection(s,'ai3',{everything:true});
    const done=resolve(s);expect(done.ai2Hand).toHaveLength(which==='second'?1:0);expect(done.ai3Battlefield).toHaveLength(which==='first'?1:0);expect(done.stack).toEqual([]);
  });
  it('still draws when the token recipient leaves and still resolves after the source leaves',()=>{
    let s=use(setup(),'ai2',['ai2','ai3']);s.seats.ai3.eliminated=true;s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'}],'ai2');const done=resolve(s);
    expect(done.ai2Hand).toHaveLength(1);expect(done.ai3Battlefield).toEqual([]);
  });
  it('countering preserves paid mana and tap without either effect',()=>{
    const s=use(setup(),'ai2',['ai2','ai3']);s.stack[0].countered=true;const done=resolve(s);expect(done.ai2Hand).toEqual([]);expect(done.ai3Battlefield).toEqual([]);expect(done.ai2Battlefield[0].tapped).toBe(true);
  });
  it('practice AI supplies two legal player ids in printed order',()=>{
    const s=setup('ai'),a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.targetCardIds).toHaveLength(2);expect(a.targetCardIds[0]).toBe('ai');expect(a.targetCardIds[1]).not.toBe('ai');expect(validateAiAction(s,a).ok).toBe(true);
  });
});

describe('protection from a creature type',()=>{
  it.each(['Robot','changeling'])('prevents targeting, damage, and blocking by a %s',type=>{
    const s=setup(),target=s.ai2Battlefield[0],source=creature('opposing',{owner:'ai3',typeLine:'Artifact Creature — '+(type==='Robot'?'Robot':'Shapeshifter'),keywords:type==='changeling'?['Changeling']:[]});s.ai3Battlefield=[source];const st=computeStatics(s);
    expect(protectionFrom(target,st)).toContain('creature type:Robot');expect(canTarget(source,'ai3',target,'ai2',st)).toBe(false);
    expect(blockPairError(target,source,st)).toMatch(/protection from Robot/);expect(replaceDamageAmount(s,{amount:8,targetCard:target,targetSide:'ai2',sourceCard:source,sourceSide:'ai3',isCombat:true}).amount).toBe(0);
  });
  it('uses current source creature types and permits ordinary Humans',()=>{
    const s=setup(),target=s.ai2Battlefield[0],source=creature('human',{owner:'ai3',typeLine:'Creature — Human'});s.ai3Battlefield=[source];let st=computeStatics(s);expect(canTarget(source,'ai3',target,'ai2',st)).toBe(true);
    const animated=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['human'],power:4,toughness:4,subtypes:['Robot'],flags:[]}],'ai3');st=computeStatics(animated);expect(canTarget(animated.ai3Battlefield[0],'ai3',target,'ai2',st)).toBe(false);
    expect(replaceDamageAmount(animated,{amount:2,targetCard:target,targetSide:'ai2',sourceCard:animated.ai3Battlefield[0],sourceSide:'ai3'}).amount).toBe(0);
  });
  it('ability loss removes printed protection and untargeted destruction still works',()=>{
    const s=setup(),target=s.ai2Battlefield[0],robot=creature('robot',{typeLine:'Artifact Creature — Robot'});
    expect(canTarget(robot,'ai3',target,'ai2',new Map([[target.instanceId,{losesAbilities:true}]]))).toBe(true);
    const done=applyMutations(s,[{type:'MOVE_CARD',cardId:target.instanceId,to:'graveyard',destroy:true}],'ai3');expect(done.ai2Graveyard[0].name).toBe(name);
  });
});
