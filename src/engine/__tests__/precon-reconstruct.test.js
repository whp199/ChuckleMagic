import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {groupedTargetSpecs,chooseGroupedTargets} from '../groupedTargets';
import {compiledSpellEffects,compileAbilities,soleModalClause} from '../abilities';

const names=['Sol Ring','Black Market','Fact or Fiction','Chain Reaction','Daretti, Scrap Savant'];
const setup=(side='ai')=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Hand']=[card('Reconstruct History',side)];s[side+'ManaPool']={W:1,R:1,C:2};
  s[side+'Graveyard']=names.map(n=>card(n,side));return s;
};
const groups=side=>names.map((n,group)=>({group,targetId:side+'_'+n}));
const action=(side,targets=groups(side))=>({type:'CAST_SPELL',cardId:side+'_Reconstruct History',targetGroups:targets});
const cast=(s,side='ai',targets=groups(side))=>fromView(applyAiAction(viewFor(s,side),swapAction(action(side,targets),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe('Reconstruct History announces optional graveyard targets by category',()=>{
  it.each(seats)('%s returns five cards and self-exiles after a real paid cast',side=>{
    const s=setup(side),paid=cast(s,side);
    expect(paid.stack).toHaveLength(1);expect(paid.stack[0].targetGroups).toEqual(groups(side));
    expect(paid.stack[0].card.targetGroups).toBeUndefined();expect(paid[side+'ManaPool']).toMatchObject({W:0,R:0,C:0});
    const done=resolve(JSON.parse(JSON.stringify(paid)));
    expect(done[side+'Hand'].map(c=>c.name)).toEqual(names);expect(done[side+'Graveyard']).toEqual([]);
    expect(done[side+'Exile'].map(c=>c.name)).toEqual(['Reconstruct History']);
  });
  it('allows zero targets, including an empty graveyard',()=>{
    const s=setup();s.aiGraveyard=[];
    expect(validateAiAction(s,action('ai',[])).ok).toBe(true);
    const done=resolve(cast(s,'ai',[]));expect(done.aiExile[0].name).toBe('Reconstruct History');expect(done.aiHand).toEqual([]);
  });
  it.each(['missing selection','duplicate group','wrong category','opponent graveyard','missing card','invalid group'])('refuses %s without spending mana',reason=>{
    const s=setup();let targets=groups('ai');
    if(reason==='missing selection')targets=null;
    if(reason==='duplicate group')targets[1].group=0;
    if(reason==='wrong category')targets[0].targetId='ai_Black Market';
    if(reason==='opponent graveyard'){s.ai3Graveyard=[card('Sol Ring','ai3')];targets[0].targetId='ai3_Sol Ring';}
    if(reason==='missing card')s.aiGraveyard.shift();
    if(reason==='invalid group')targets[0].group=5;
    expect(validateAiAction(s,action('ai',targets)).ok).toBe(false);
    const done=cast(s,'ai',targets);expect(done.stack).toEqual([]);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.aiHand).toEqual(s.aiHand);
  });
  it('allows the same multitype card in separate groups, returning it once',()=>{
    const s=setup();s.aiGraveyard=[{...card('Sol Ring','ai'),typeLine:'Artifact Enchantment'}];
    const done=resolve(cast(s,'ai',[{group:0,targetId:'ai_Sol Ring'},{group:1,targetId:'ai_Sol Ring'}]));
    expect(done.aiHand.map(c=>c.name)).toEqual(['Sol Ring']);expect(done.aiExile).toHaveLength(1);
  });
  it('keeps legal targets when others disappear and does not select replacements',()=>{
    const s=cast(setup());s.aiGraveyard=s.aiGraveyard.filter(c=>c.name!=='Sol Ring');s.aiGraveyard.push(card('Arcane Signet','ai'));
    const done=resolve(s);expect(done.aiHand.map(c=>c.name)).toEqual(names.slice(1));
    expect(done.aiGraveyard.map(c=>c.name)).toEqual(['Arcane Signet']);expect(done.aiExile).toHaveLength(1);
  });
  it('checks each original category again instead of reassigning changed types',()=>{
    const s=cast(setup(),'ai',groups('ai').slice(0,2));
    s.aiGraveyard=s.aiGraveyard.map(c=>c.name==='Sol Ring'?{...c,typeLine:'Enchantment'}:c.name==='Black Market'?{...c,typeLine:'Artifact'}:c);
    const done=resolve(s);expect(done.aiHand).toEqual([]);expect(done.aiExile).toEqual([]);
    expect(done.aiGraveyard.at(-1).name).toBe('Reconstruct History');
  });
  it.each(['counter','all targets gone'])('does not self-exile or rebound after %s; flashback still exiles',reason=>{
    for(const flashback of [false,true]){
      const s=cast(setup());if(reason==='counter')s.stack[0].countered=true;else s.aiGraveyard=[];
      s.stack[0].card.rulesText+='\nRebound';s.stack[0].exileOnResolve=flashback;
      const done=resolve(s);expect(done.aiExile.some(c=>c.name==='Reconstruct History')).toBe(flashback);
      expect(done.aiGraveyard.some(c=>c.name==='Reconstruct History')).toBe(!flashback);
      expect(done.pendingRebounds||[]).toEqual([]);
    }
  });
  it('preserves targets on spell copies and never places the copy in exile',()=>{
    let s=cast(setup());s=applyMutations(s,[{type:'COPY_SPELL',stackItemId:s.stack[0].instanceId}],'ai');
    expect(s.stack).toHaveLength(2);expect(s.stack[1].targetGroups).toEqual(groups('ai'));
    s=resolve(s);expect(s.aiHand).toHaveLength(5);expect(s.aiExile).toEqual([]);
    s=resolve(s);expect(s.aiGraveyard.map(c=>c.name)).toEqual(['Reconstruct History']);
  });
  it('disposes a borrowed spell to its owner’s exile',()=>{
    const s=cast(setup());s.stack[0].card.owner='ai3';
    const done=resolve(s);expect(done.aiExile).toEqual([]);expect(done.ai3Exile[0].name).toBe('Reconstruct History');
  });
  it('practice AI announces category assignments and prefers distinct cards',()=>{
    const s=setup();s.aiGraveyard[0].typeLine='Artifact Enchantment';
    expect(chooseGroupedTargets(s,s.aiHand[0],'ai')).toEqual(groups('ai'));
    const a=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(a.targetGroups).toEqual(groups('ai'));
    expect(validateAiAction(s,a).ok).toBe(true);
  });
  it('does not classify the categories as modes or claim an unserved rider',()=>{
    const c=card('Reconstruct History');expect(soleModalClause(c)).toBeNull();expect(groupedTargetSpecs(c)).toHaveLength(5);
    expect(compiledSpellEffects(c)).toHaveLength(2);
    const unsupported={...c,rulesText:c.rulesText+'\nDraw a card.'};expect(compileAbilities(unsupported).length).toBeGreaterThan(2);expect(compiledSpellEffects(unsupported)).toEqual([]);
  });
});
