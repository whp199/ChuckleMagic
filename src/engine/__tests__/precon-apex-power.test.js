import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {resumeRequest} from '../requests';
import {castableFromExile} from '../abilities';
const setup=side=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card('Apex of Power',side)];s[side+'ManaPool']={R:3,C:7};
 s[side+'Library']=['Forest','Sol Ring','Anger','Swamp','Phyrexian Rager','Island','Mountain','Plains'].map(n=>card(n,side));
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Apex of Power'},side,'ai')).state,side);
};
describe('Apex of Power',()=>{
 it.each(seats)('%s pays ten, exiles seven and gains ten mana of one color from a hand cast',side=>{
  const s=setup(side);expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool']).toMatchObject({R:0,C:0});
  const next=resolveScriptedItem(s,s.stack[0]).state;expect(next.stack).toHaveLength(0);expect(next[side+'Exile']).toHaveLength(7);
  expect(Object.entries(next[side+'ManaPool']).filter(([,n])=>typeof n==='number'&&n>0)).toHaveLength(1);
  expect(Object.values(next[side+'ManaPool']).filter(n=>typeof n==='number').reduce((a,b)=>a+b,0)).toBe(10);
  expect(next[side+'Graveyard'][0].name).toBe('Apex of Power');
  for(const c of next[side+'Exile'])expect(castableFromExile(c,next,side)).toBe(!/Land/.test(c.typeLine));
 });
 it('the human sees seven exiled cards before choosing among five colors, then resumes without exiling more',()=>{
  const s=setup('player');s.seats.player.kind='human';const result=resolveScriptedItem(s,s.stack[0]);
  expect(result.state.playerExile).toHaveLength(7);expect(result.state.playerLibrary).toHaveLength(1);expect(result.requests[0].labels).toHaveLength(5);
  const next=resumeRequest(JSON.parse(JSON.stringify(result.state)),JSON.parse(JSON.stringify(result.requests[0])),1).state;
  expect(next.playerManaPool.U).toBe(10);expect(next.playerExile).toHaveLength(7);expect(next.playerLibrary).toHaveLength(1);expect(next.stack).toHaveLength(0);
 });
 it.each(['exile','graveyard',undefined])('a cast from %s exiles seven but gives no mana',castFrom=>{
  const s=setup('ai2');s.stack[0].castFrom=castFrom;const next=resolveScriptedItem(s,s.stack[0]).state;
  expect(next.ai2Exile).toHaveLength(7);expect(Object.values(next.ai2ManaPool).some(n=>typeof n==='number'&&n>0)).toBe(false);
 });
 it('the human continuation uses the spell owner and its flashback destination',()=>{
  const s=setup('player');s.seats.player.kind='human';s.stack[0].card.owner='ai3';s.stack[0].exileOnResolve=true;
  const result=resolveScriptedItem(s,s.stack[0]);const next=resumeRequest(result.state,result.requests[0],0).state;
  expect(next.playerGraveyard).toHaveLength(0);expect(next.ai3Exile.map(c=>c.name)).toEqual(['Apex of Power']);expect(next.playerExile).toHaveLength(7);
 });
 it('a copied spell does not receive hand-cast mana or become a graveyard card',()=>{
  const s=setup('ai2');s.stack[0].card.isCopy=true;delete s.stack[0].castFrom;
  const next=resolveScriptedItem(s,s.stack[0]).state;expect(next.ai2Graveyard).toHaveLength(0);expect(next.ai2Exile).toHaveLength(7);
 });
});
