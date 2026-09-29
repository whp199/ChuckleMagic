import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-veil-208.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { computeStatics } from '../statics';
import { canTarget } from '../targeting';
import { legalPlayerTargets, clearPlayerHexproof, stampPlayerProtection } from '../playerProtection';
import { zoneTargetCandidates } from '../zoneTargets';
import { applyMutations } from '../mutations';
import { stripUntilEndOfTurn } from '../temporary';
import { spellCantBeCountered } from '../uncounterable';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';
let seq=0;
const card=(name,owner,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${owner}_veil_${++seq}`,owner,...extra});
const stack=(name,who,extra={})=>({instanceId:'stack_'+(++seq),controller:who,card:card(name,who),...extra});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const veil=(s,who)=>resolve({...s,stack:[...s.stack,stack('Veil of Summer',who)]});
describe('Veil of Summer',()=>{
 it.each(SEATS)('%s gets conditional draw, player and permanent hexproof, and the spell shield',who=>{
  let s=fourSeatState({activePlayer:who});s[who+'Battlefield']=[card('Grizzly Bears',who)];s[who+'Library']=[card('Forest',who)];const other=SEATS.find(x=>x!==who);
  s=pushSpellToStack(s,stack('Duress',other,{targetCardId:who})).state;s=veil(s,who);
  expect(s[who+'Hand']).toHaveLength(1);expect(legalPlayerTargets(s,other,card('Duress',other))).not.toContain(who);
  expect(legalPlayerTargets(s,other,card('Lightning Bolt',other))).toContain(who);expect(legalPlayerTargets(s,who,card('Duress',who))).toContain(who);
  const bear=s[who+'Battlefield'][0],map=computeStatics(s);
  expect(canTarget(card('Doom Blade',other),other,bear,who,map)).toBe(false);expect(canTarget(card('Lightning Bolt',other),other,bear,who,map)).toBe(true);
  expect(spellCantBeCountered(s,stack('Sol Ring',who))).toMatchObject({reason:'turn'});
  expect(resolve(s)[who+'Hand']).toHaveLength(1);
 });
 it('does not draw for its own colored spell or an opponent’s red spell, but always grants protection',()=>{
  let s=fourSeatState({aiLibrary:[card('Forest','ai')]});s=pushSpellToStack(s,stack('Counterspell','ai')).state;s=pushSpellToStack(s,stack('Lightning Bolt','ai2')).state;s=veil(s,'ai');
  expect(s.aiHand).toHaveLength(0);expect(s.playerProtection.ai.hexproofColors).toEqual(['blue','black']);
  expect(compiledSpellEffects(card('Veil of Summer','ai')).flatMap(a=>a.effects).map(e=>e.kind)).toEqual(['drawIfOpponentColors','uncounterableThisTurn','colorHexproof']);
 });
 it('filters cast-time player targets by source, including abilities’ original source colors',()=>{
  const s=veil(fourSeatState(),'ai2');const blue=card('Counterspell','ai',{rulesText:'Target player draws two cards.'});
  expect(zoneTargetCandidates(s,compiledSpellTargetSpec(blue),'ai').map(c=>c.instanceId)).not.toContain('ai2');
  expect(legalPlayerTargets(s,'ai',{isAbility:true,originalCard:blue})).not.toContain('ai2');
 });
 it('protects only the permanents present on resolution, and cleanup or blink removes their grant',()=>{
  let s=fourSeatState({ai2Battlefield:[card('Grizzly Bears','ai2')]});s=veil(s,'ai2');const old=s.ai2Battlefield[0],fresh=card('Grizzly Bears','ai2');s={...s,ai2Battlefield:[old,fresh]};const blade=card('Doom Blade','ai');
  expect(canTarget(blade,'ai',fresh,'ai2',computeStatics(s))).toBe(true);expect(canTarget(blade,'ai',stripUntilEndOfTurn(old),'ai2')).toBe(true);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:old.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:old.instanceId,to:'battlefield',controller:'ai2'}],'ai2');
  expect(s.ai2Battlefield.find(c=>c.instanceId===old.instanceId).tempHexproofColors).toBeUndefined();
  s=stampPlayerProtection(s,'ai2',{lifeLock:true});s=clearPlayerHexproof(s);expect(s.playerProtection.ai2.lifeLocked).toBe(true);expect(s.playerProtection.ai2.hexproofColors).toBeUndefined();
 });
 it('a stack copy does not count as a cast, while a cast copy does; colorless sources remain legal',()=>{
  const copy={...stack('Counterspell','ai3'),card:card('Counterspell','ai3',{isCopy:true})};let s=pushSpellToStack(fourSeatState(),copy).state;
  expect(s.spellsCastThisTurn?.ai3?.colors).toBeUndefined();s=pushSpellToStack(s,{...copy,instanceId:'cast_copy',castFrom:'exile'}).state;
  expect(s.spellsCastThisTurn.ai3.colors).toEqual(['blue']);s={...s,ai2Library:[card('Forest','ai2')]};s=veil(s,'ai2');expect(legalPlayerTargets(s,'ai3',{name:'Colorless source',colors:[]})).toContain('ai2');
 });
 it('preserves color history and grants through seat views and saved matches',async()=>{
  let s=pushSpellToStack(fourSeatState({ai2Library:[card('Forest','ai2')]}),stack('Duress','ai3')).state;s=veil(s,'ai2');
  for(const who of SEATS)expect(fromView(viewFor(s,who),who)).toEqual(s);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);
  expect(saved.state.spellsCastThisTurn.ai3.colors).toEqual(['black']);expect(saved.state.playerProtection.ai2.hexproofColors).toEqual(['blue','black']);
 });
});
