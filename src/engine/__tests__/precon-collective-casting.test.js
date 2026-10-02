import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities,additionalCastCosts,escalateTapCost,castTapCandidates,castTapSelection,validateAdditionalCastPayment} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {solveManaPayment,parseManaCost} from '../../services/rules';
import {computeStatics} from '../statics';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {stackCopy} from '../stackCopies';

const name='Collective Effort';
const setup=(side='ai')=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={C:1,W:2};
  s[side+'Battlefield']=[creature(side+'_one',{owner:side,summoningSickness:true}),creature(side+'_two',{owner:side})];
  const opponent=side==='player'?'ai':'player';
  s[opponent+'Battlefield']=[creature(opponent+'_big',{owner:opponent,power:'5',toughness:'5'}),
    {instanceId:opponent+'_enchantment',owner:opponent,name:'Enchantment',typeLine:'Enchantment',rulesText:''}];
  return s;
};
const selection=(modes=[0,1],side='ai')=>{
  const opponent=side==='player'?'ai':'player';
  return {chosenModes:modes,tapIds:[side+'_one',side+'_two'].slice(0,Math.max(0,modes.length-1)),
    targetCardIds:modes.map(i=>i===0?opponent+'_big':i===1?opponent+'_enchantment':side)};
};
const act=(s,selected,side='ai',ctx={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,...selected},side,'ai'),ctx).state,side);
const validate=(s,selected,side='ai')=>validateAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,...selected},side,'ai'));

describe('Collective Effort escalate costs',()=>{
  it('compiles the complete printed keyword into a repeatable tap cost',()=>{
    expect(compileAbilities(card(name))[0]).toMatchObject({kind:'additionalCost',keyword:'escalate',effects:[],costs:[{kind:'tapOther',count:1,filter:'creature'}]});
    expect(escalateTapCost(card(name))).toEqual({kind:'tapOther',count:1,filter:'creature'});
    expect(additionalCastCosts(card(name),{},'ai',null,{chosenModes:[0]})).toEqual([]);
    expect(additionalCastCosts(card(name),{},'ai',null,{chosenModes:[0,1]})).toEqual([{kind:'tapOther',count:1,filter:'creature'}]);
    expect(additionalCastCosts({...card(name),chosenModes:[0,1,2]})).toEqual([{kind:'tapOther',count:2,filter:'creature'}]);
  });
  // EDHREC cluster 115 — the MANA form is served now (Collective Resistance):
  // an additional cost in mana, repeated per mode beyond the first, and never
  // a tap cost.
  it('compiles the mana form into a repeatable mana cost',()=>{
    const c={...card(name),rulesText:card(name).rulesText.replace(/^.*\n/,'Escalate {1}\n')};
    expect(escalateTapCost(c)).toBeNull();
    expect(compileAbilities(c)[0]).toMatchObject({kind:'additionalCost',keyword:'escalate',confidence:'exact',costs:[{kind:'mana'}]});
    expect(additionalCastCosts(c,{},'ai',null,{chosenModes:[0]})).toEqual([]);
    expect(additionalCastCosts(c,{},'ai',null,{chosenModes:[0,1,2]}).map(atom=>[atom.kind,atom.cost.generic])).toEqual([['mana',2]]);
  });
  // EDHREC cluster 257 — "Escalate—Discard a card." is now charged (edhrec-escalate-tribute-257).
  it.each(['Escalate—Tap two untapped creatures you control.',
    'Escalate—Tap an untapped artifact you control.','Escalate—Tap an untapped creature an opponent controls.',
    'Escalate—Tap an untapped creature you control and pay 2 life.'])('does not claim an unsupported escalate cost: %s',text=>{
    const c={...card(name),rulesText:card(name).rulesText.replace(/^.*\n/,text+'\n')};
    expect(escalateTapCost(c)).toBeNull();expect(compileAbilities(c)[0].confidence).toBe('unparsed');
  });
  it.each(seats)('%s pays zero, one, or two tap costs for one, two, or three modes',side=>{
    for(const modes of [[0],[0,1],[0,1,2]]){
      const s=setup(side),chosen=selection(modes,side);
      expect(validate(s,chosen,side).ok).toBe(true);
      const done=act(s,chosen,side);
      expect(done.stack).toHaveLength(1);expect(done.stack[0].chosenModes).toEqual(modes);
      expect(done[side+'Battlefield'].filter(c=>c.tapped).map(c=>c.instanceId)).toEqual(chosen.tapIds);
      expect(done[side+'ManaPool']).toMatchObject({C:0,W:0});expect(done[side+'Hand']).toEqual([]);
    }
  });
  it.each([undefined,null,[],[0,0],[0,1,2,3],[-1],[3],[1.5],['0'],'0'])('rejects malformed modes %j before any payment',modes=>{
    const s=setup(),chosen={chosenModes:modes,tapIds:[],targetCardIds:[]};
    expect(validateAdditionalCastPayment(s.aiHand[0],s,'ai',chosen).ok).toBe(false);
    const done=act(s,chosen);expect(done.aiHand).toEqual(s.aiHand);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.aiBattlefield).toEqual(s.aiBattlefield);expect(done.stack).toEqual([]);
  });
  it.each(['missing','duplicate','too few','too many','opponent','phased','tapped','noncreature','gone'])('rejects %s tap payment before spending mana or the spell',kind=>{
    const s=setup(),chosen=selection([0,1,2]);
    if(kind==='missing')delete chosen.tapIds;
    if(kind==='duplicate')chosen.tapIds=['ai_one','ai_one'];
    if(kind==='too few')chosen.tapIds=['ai_one'];
    if(kind==='too many'){s.aiBattlefield.push(creature('ai_three'));chosen.tapIds.push('ai_three');}
    if(kind==='opponent')chosen.tapIds=['player_big','ai_two'];
    if(kind==='phased')s.aiBattlefield[0].phasedOut=true;
    if(kind==='tapped')s.aiBattlefield[0].tapped=true;
    if(kind==='noncreature')s.aiBattlefield[0].typeLine='Artifact';
    if(kind==='gone')s.aiBattlefield.shift();
    expect(validate(s,chosen).ok).toBe(false);
    const done=act(s,chosen);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.aiHand).toEqual(s.aiHand);expect(done.aiBattlefield).toEqual(s.aiBattlefield);expect(done.stack).toEqual([]);
  });
  it('requires no tap when only one mode is selected and rejects extra tap IDs',()=>{
    const s=setup();s.aiBattlefield=[];const chosen=selection([0]);delete chosen.tapIds;
    expect(validate(s,chosen).ok).toBe(true);expect(act(s,chosen).stack).toHaveLength(1);
    expect(validate(setup(),{...selection([0]),tapIds:['ai_one']}).ok).toBe(false);
  });
  it('offers current untapped creature types, including animated lands and sick creatures',()=>{
    let s=setup();s.aiBattlefield.push(card('Island','ai'),creature('ai_phased',{phasedOut:true}),creature('ai_tapped',{tapped:true}));
    s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['ai_Island'],power:3,toughness:3}],'ai');
    const options=castTapSelection(s.aiHand[0],s,'ai',null,null,{chosenModes:[0,1,2]});
    expect(options.count).toBe(2);expect(options.ok).toBe(true);
    expect(castTapCandidates(s.aiHand[0],s,'ai',null,{chosenModes:[0,1]}).map(c=>c.instanceId)).toEqual(['ai_one','ai_two','ai_Island']);
    expect(validate(s,{...selection([0,1,2]),tapIds:['ai_one','ai_Island']}).ok).toBe(true);
  });
  it('can tap a creature whose own activated abilities are prohibited',()=>{
    const s=setup();s.playerBattlefield.push(card('Phyrexian Revoker','player',{chosenCardName:'ai_one'}));
    expect(validate(s,selection()).ok).toBe(true);expect(act(s,selection()).aiBattlefield[0].tapped).toBe(true);
  });
  it('revalidates a tap choice against the live battlefield before payment',()=>{
    const s=setup(),chosen=selection();expect(validate(s,chosen).ok).toBe(true);
    const changed={...s,aiBattlefield:s.aiBattlefield.map(c=>c.instanceId==='ai_one'?{...c,tapped:true}:c)};
    const done=act(changed,chosen);expect(done.stack).toEqual([]);expect(done.aiManaPool).toEqual(changed.aiManaPool);expect(done.aiHand).toEqual(changed.aiHand);
  });
  it('keeps the tap cost paid when the spell is countered',()=>{
    const paid=act(setup(),selection());paid.stack[0].countered=true;
    const done=resolveScriptedItem(paid,paid.stack[0]).state;
    expect(done.aiBattlefield[0].tapped).toBe(true);expect(done.aiGraveyard[0].name).toBe(name);expect(done.playerBattlefield).toHaveLength(2);
  });
  it('a free exile cast still pays the escalate cost',()=>{
    const s=setup(),c=s.aiHand[0];s.aiHand=[];s.aiManaPool={};s.aiExile=[{...c,castPermission:{by:'ai',free:true}}];
    const done=act(s,selection([0,1,2]));expect(done.stack).toHaveLength(1);expect(done.aiBattlefield.every(c=>c.tapped)).toBe(true);
    const refused=act(s,{...selection([0,1,2]),tapIds:[]});expect(refused.stack).toEqual([]);expect(refused.aiExile).toEqual(s.aiExile);
  });
  it('sandbox casting also pays the printed additional tap cost',()=>{
    const s=setup();s.aiManaPool={};
    expect(act(s,selection(), 'ai',{sandboxMode:true}).aiBattlefield[0].tapped).toBe(true);
    expect(act(s,{...selection(),tapIds:[]},'ai',{sandboxMode:true}).stack).toEqual([]);
  });
  it('copying a spell retains its modes without paying escalate again',()=>{
    const paid=act(setup(),selection()),original=paid.stack[0];
    const ready=applyMutations(paid,[{type:'TAP_UNTAP_CARD',cardId:'ai_one',tapped:false}],'ai');
    const copy=stackCopy(original,'ai','copy');ready.stack=[original,copy];
    const done=resolveScriptedItem(ready,copy).state;
    expect(done.aiBattlefield.every(c=>!c.tapped)).toBe(true);expect(done.aiManaPool).toEqual(paid.aiManaPool);
  });
});

describe('escalate and mana share one creature resource',()=>{
  const manaSetup=()=>{
    const s=setup();s.aiManaPool={W:2};s.aiBattlefield[0]={...s.aiBattlefield[0],summoningSickness:false,rulesText:'{T}: Add {C}.'};return s;
  };
  it('reserving the only mana creature prevents paying for mana and escalate with one tap',()=>{
    const s=manaSetup(),chosen=selection(),ctx={staticsMap:computeStatics(s),battlefield:s.aiBattlefield,reservedTapIds:chosen.tapIds};
    expect(solveManaPayment(parseManaCost('{1}{W}{W}'),s.aiManaPool,s.aiBattlefield,0,ctx).ok).toBe(false);
    const done=act(s,chosen);expect(done.stack).toEqual([]);expect(done.aiBattlefield).toEqual(s.aiBattlefield);expect(done.aiManaPool).toEqual(s.aiManaPool);
  });
  it('can instead tap another creature for escalate and the mana creature for mana',()=>{
    const s=manaSetup(),chosen={...selection(),tapIds:['ai_two']},done=act(s,chosen);
    expect(done.stack).toHaveLength(1);expect(done.aiBattlefield.every(c=>c.tapped)).toBe(true);expect(done.aiManaPool).toMatchObject({C:0,W:0});
  });
  it('rejects a supplied mana plan that taps or sacrifices the same creature again',()=>{
    const s=manaSetup(),chosen=selection();
    for(const tap of [{instanceId:'ai_one'},{instanceId:'ai_one',sacrifice:true},{instanceId:'ai_one',preFloated:true,sacrifice:true}]){
      expect(validateAdditionalCastPayment(s.aiHand[0],s,'ai',chosen,{payment:{tapPlan:[tap]}}).ok).toBe(false);
    }
  });
  it('can spend mana floated earlier and tap the now-untapped creature for escalate',()=>{
    const s=manaSetup();s.aiBattlefield[0].floatingFrom={C:1};s.aiManaPool={W:2,C:1};
    const chosen=selection(),payment=solveManaPayment(parseManaCost('{1}{W}{W}'),s.aiManaPool,s.aiBattlefield,0,
      {staticsMap:computeStatics(s),battlefield:s.aiBattlefield,reservedTapIds:chosen.tapIds});
    expect(payment.ok).toBe(true);expect(payment.tapPlan[0]).toMatchObject({instanceId:'ai_one',preFloated:true});
    expect(validateAdditionalCastPayment(s.aiHand[0],s,'ai',chosen,{payment}).ok).toBe(true);
    const done=act(s,chosen);expect(done.stack).toHaveLength(1);expect(done.aiBattlefield[0]).toMatchObject({tapped:true,floatingFrom:undefined});expect(done.aiManaPool).toMatchObject({C:0,W:0});
  });
});
