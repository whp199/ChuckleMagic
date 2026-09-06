import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import * as gameEngine from '../../services/gameEngine';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,enterBattlefield} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {announceZoneTargets,chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {stampPlayerProtection} from '../playerProtection';
import {canTarget,protectionFrom} from '../targeting';
import {computeStatics} from '../statics';

afterEach(()=>vi.restoreAllMocks());
const purse="Bucknard's Everfull Purse";
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(purse,side)];s[side+'ManaPool']={C:1};return s;};
// The actual source identifier, including its seat prefix, is transposed with the view.
const usePurse=(s,side='ai2')=>{const v=viewFor(s,side);const c=v.aiBattlefield.find(c=>c.name===purse);return fromView(applyAiAction(v,{type:'ACTIVATE_ABILITY',cardId:c.instanceId}).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const tokens=(s,side)=>s[side+'Battlefield'].filter(c=>c.isToken);

describe('Bucknard’s Everfull Purse',()=>{
  it.each(seats)('%s rolls only on resolution, creates its own Treasures, and passes the tapped Purse right',side=>{
    const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([3]);const s=usePurse(setup(side),side);
    expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'ManaPool'].C||0).toBe(0);expect(spy).not.toHaveBeenCalled();
    const done=resolve(s),right=seats[(seats.indexOf(side)+3)%4];
    expect(spy).toHaveBeenCalledWith(1,4);expect(tokens(done,side)).toHaveLength(3);expect(tokens(done,side).every(c=>c.owner===side&&c.name==='Treasure Token')).toBe(true);
    expect(done[right+'Battlefield'][0]).toMatchObject({name:purse,owner:side,tapped:true});expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
    expect(done.logHistory.some(l=>l.includes('d4')&&l.includes('3'))).toBe(true);
  });
  it('keeps costs paid without rolling or passing if the ability is countered',()=>{
    const spy=vi.spyOn(gameEngine,'rollDice');const s=usePurse(setup());s.stack[0].countered=true;
    const done=resolve(s);expect(spy).not.toHaveBeenCalled();expect(done.ai2Battlefield[0].tapped).toBe(true);expect(tokens(done,'ai2')).toEqual([]);
  });
  it.each(['gone','phased out','new object'])('still makes Treasures when the source is %s without moving an unrelated object',reason=>{
    vi.spyOn(gameEngine,'rollDice').mockReturnValue([2]);let s=usePurse(setup());
    if(reason==='gone')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+purse,to:'exile'}],'ai2');
    if(reason==='phased out')s.ai2Battlefield[0].phasedOut=true;
    if(reason==='new object')s.ai2Battlefield[0].enteredAt=99;
    const done=resolve(s);expect(tokens(done,'ai2')).toHaveLength(2);expect(done.aiBattlefield).toEqual([]);
  });
  it('passes from the ability’s controller even if someone steals the Purse in response',()=>{
    vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);let s=usePurse(setup());
    s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+purse,controller:'ai3'}],'ai3');
    const done=resolve(s);expect(done.aiBattlefield[0].name).toBe(purse);expect(tokens(done,'ai2')).toHaveLength(1);expect(done.ai3Battlefield).toEqual([]);
  });
  it('skips departed seats and needs no target even for a protected player',()=>{
    vi.spyOn(gameEngine,'rollDice').mockReturnValue([4]);let s=setup();s.seats.ai.eliminated=true;s=stampPlayerProtection(s,'player',{everything:true});
    const done=resolve(usePurse(s));expect(done.playerBattlefield[0].name).toBe(purse);expect(tokens(done,'ai2')).toHaveLength(4);
  });
  it('applies live dice replacements and stacks Vrondiss after the full effect',()=>{
    const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1,4]);const s=setup();s.ai2Battlefield.push(card('Barbarian Class'),card('Vrondiss, Rage of Ancients'));
    const done=resolve(usePurse(s));expect(spy).toHaveBeenCalledWith(2,4);expect(tokens(done,'ai2')).toHaveLength(4);
    expect(done.stack).toHaveLength(1);expect(done.stack[0].card.originalCard.name).toBe('Vrondiss, Rage of Ancients');expect(done.aiBattlefield[0].name).toBe(purse);
  });
  it.each(['phased','lost abilities'])('ignores a dice replacement whose source is %s',reason=>{
    const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([2]);const s=setup();s.ai2Battlefield.push(card('Barbarian Class','ai2',{phasedOut:reason==='phased'}));
    if(reason==='lost abilities')s.ai2Battlefield.push({instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_Barbarian Class'});
    expect(tokens(resolve(usePurse(s)),'ai2')).toHaveLength(2);expect(spy).toHaveBeenCalledWith(1,4);
  });
  it('practice AI chooses a legal activation with available mana',()=>{
    const s=setup('ai');const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.cardId).toBe('ai_'+purse);expect(validateAiAction(s,a).ok).toBe(true);
  });
});

const enterHorror=side=>enterBattlefield(podState(),card('Hunted Horror',side),side,{});
describe('Hunted Horror targeted token recipient',()=>{
  it.each(seats)('%s announces an opponent and creates protected tokens only after priority',side=>{
    let s=announceZoneTargets(enterHorror(side));expect(s.stack).toHaveLength(1);expect(seats.flatMap(id=>tokens(s,id))).toEqual([]);
    const recipient=s.stack[0].targetCardId;expect(recipient).not.toBe(side);
    s=resolve(s);expect(tokens(s,recipient)).toHaveLength(2);const token=tokens(s,recipient)[0];
    expect(token.owner).toBe(recipient);expect(token.typeLine).toContain('Centaur');expect(Number(token.power)).toBe(3);expect(Number(token.toughness)).toBe(3);
    expect(protectionFrom(token,computeStatics(s))).toContain('black');
    expect(canTarget(card('Hunted Horror',side),side,token,recipient,computeStatics(s))).toBe(false);
    expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  });
  it('the human chooses any legal opponent before players can respond',()=>{
    let s=podState();s.seats.player.kind='human';s=enterBattlefield(s,card('Hunted Horror','player'),'player',{});s=announceZoneTargets(s);
    expect(s.pendingZoneTarget).toMatchObject({controller:'player'});const item=s.stack[0];
    expect(zoneTargetCandidates(s,announcedTriggerSpec(item),'player').map(c=>c.instanceId)).toEqual(['ai','ai2','ai3']);
    expect(chooseZoneTriggerTarget(s,'player')).toBe(s);s=chooseZoneTriggerTarget(s,'ai3');expect(s.pendingZoneTarget).toBeNull();
    expect(tokens(resolve(s),'ai3')).toHaveLength(2);
  });
  it.each(['countered','protected','departed'])('creates no tokens when the target is %s',reason=>{
    let s=announceZoneTargets(enterHorror('ai2'));const target=s.stack[0].targetCardId;
    if(reason==='countered')s.stack[0].countered=true;
    if(reason==='protected')s=stampPlayerProtection(s,target,{everything:true});
    if(reason==='departed')s.seats[target].eliminated=true;
    const done=resolve(s);expect(seats.flatMap(id=>tokens(done,id))).toEqual([]);expect(done.stack).toEqual([]);
  });
  it('survives the Horror leaving, without giving the caster the opponent’s tokens',()=>{
    let s=announceZoneTargets(enterHorror('ai2'));const target=s.stack[0].targetCardId;
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Hunted Horror',to:'exile'}],'ai2');const done=resolve(s);
    expect(tokens(done,target)).toHaveLength(2);expect(done.ai2Battlefield).toEqual([]);
  });
  it('cannot put its trigger on the stack when no opponent can be targeted',()=>{
    let s=podState();for(const side of ['player','ai','ai3'])s=stampPlayerProtection(s,side,{everything:true});
    s=announceZoneTargets(enterBattlefield(s,card('Hunted Horror'),'ai2',{}));expect(s.stack).toEqual([]);expect(s.ai2Battlefield[0].name).toBe('Hunted Horror');
  });
});
