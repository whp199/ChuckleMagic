// Golbez, Crystal Collector — three independent gates, all reported in one
// live game (debug-2026-09-01T02-55-31-251Z):
//
//   1. "Whenever an artifact you control enters, surveil 1." never fired.
//      observesEtb's article alternation `(?:a|an|...)` matched only the "a"
//      of "an", captured the noun "n artifact", and the word check ("n")
//      refused every type line ever printed.
//
//   2. Myr Battlesphere's four tokens were minted as plain
//      "Token Creature — Myr" — TOKEN_NOISE strips "artifact" from the
//      subtype and nothing carried it into the type line — so even a fixed
//      observer, and Golbez's own four/eight-artifact counts, could not see
//      them.
//
//   3. The end-step half resolved through the recursion-to-hand registry
//      entry, which never read "if you control four or more artifacts" at
//      all (CR 603.4's resolution-time re-check did not exist on that rung).

import { describe, it, expect } from 'vitest';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {chooseZoneTriggerTarget} from '../zoneTargets';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {viewFor,fromView} from '../mirror';
import { emitEvent } from '../events';
import { parseTokenSpec, toMutations, compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const GOLBEZ_TEXT = 'Whenever an artifact you control enters, surveil 1.\nAt the beginning of your end step, if you control four or more artifacts, return target creature card from your graveyard to your hand. Then if you control eight or more artifacts, each opponent loses life equal to that card\'s power.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `gz_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '2', toughness: over.toughness ?? '3',
  counters: 0, tapped: false, cmc: 2, ...over
});

const golbez = (over = {}) => card('Golbez, Crystal Collector',
  'Legendary Creature — Human Wizard', GOLBEZ_TEXT, { instanceId: 'gz_golbez', ...over });

const artifact = (n) => card(`Trinket ${n}`, 'Artifact', '', { instanceId: `gz_art${n}`, power: null, toughness: null });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'end',
  activePlayer: 'player', turnNumber: 4,
  ...over
});

describe('gate 1 — "an <type>" is a readable article', () => {
  it('fires Golbez when an artifact he watches enters', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '',
      { instanceId: 'gz_sphere', power: '4', toughness: '7' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez(), sphere] }),
      { type: 'etb', controller: 'player', subject: sphere }
    );
    expect(res.fired.length + res.stacked.length).toBeGreaterThan(0);
  });

  it('stays silent for an opponent\'s artifact ("you control")', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '',
      { instanceId: 'gz_sphere2', owner: 'ai', power: '4', toughness: '7' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez()], aiBattlefield: [sphere] }),
      { type: 'etb', controller: 'ai', subject: sphere }
    );
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });

  it('stays silent for a non-artifact creature entering', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'gz_bear' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez(), bear] }),
      { type: 'etb', controller: 'player', subject: bear }
    );
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });
});

describe('gate 2 — token type lines keep their card types', () => {
  it('parseTokenSpec carries "artifact" into an explicit type line', () => {
    const spec = parseTokenSpec('create four 1/1 colorless Myr artifact creature tokens');
    expect(spec).toBeTruthy();
    expect(spec.subtype).toBe('Myr');
    expect(spec.typeLine).toBe('Token Artifact Creature — Myr');
    expect(spec.amount).toBe(4);
  });

  it('a plain creature token gets no synthesized type line', () => {
    const spec = parseTokenSpec('create two 1/1 white Soldier creature tokens');
    expect(spec).toBeTruthy();
    expect(spec.typeLine).toBeUndefined();
  });

  it('predefined artifact tokens are untouched', () => {
    const spec = parseTokenSpec('create two Treasure tokens');
    expect(spec.typeLine).toBe('Token Artifact — Treasure');
  });

  it('the CREATE_TOKEN mutation carries the artifact type line', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct',
      'When this creature enters, create four 1/1 colorless Myr artifact creature tokens.',
      { instanceId: 'gz_sphere3', power: '4', toughness: '7' });
    const ability = compileAbilities(sphere).find(a => (a.effects || []).some(e => e.kind === 'token'));
    expect(ability).toBeDefined();
    const muts = toMutations(ability, { controller: 'player', sourceCard: sphere, state: baseState() });
    const tok = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(tok.typeLine).toBe('Token Artifact Creature — Myr');
  });
});

describe('gate 3 — announced return and the eight-artifact life-loss rider', () => {
  const setup=(side='ai2',n=8)=>fourSeatState({activePlayer:side,priorityPlayer:side,
    [side+'Battlefield']:[golbez({owner:side}),...Array.from({length:n},(_,i)=>({...artifact(i),owner:side}))],
    [side+'Graveyard']:[card('Thought Monitor','Artifact Creature — Bird','Flying',{owner:side,power:'2',toughness:'2'})]});
  const trigger=s=>emitEvent(s,{type:'endStep',controller:s.activePlayer}).state;
  const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
  it.each(SEATS)('%s announces a creature target, returns it, and drains every rival at eight artifacts',side=>{
    let s=trigger(setup(side));expect(s.stack).toHaveLength(1);
    expect(s.stack[0].targetCardId).toBe(s[side+'Graveyard'][0].instanceId);
    expect(s.stack[0].targetGraveyardObjectId).toBe(s[side+'Graveyard'][0].graveyardObjectId);
    s=resolve(s);expect(s[side+'Hand'][0].name).toBe('Thought Monitor');expect(s[side+'Graveyard']).toEqual([]);
    for(const who of SEATS)expect(s[who+'Life']).toBe(who===side?40:38);
  });
  it('does not stack below four artifacts, or without a legal target',()=>{
    expect(trigger(setup('ai2',3)).stack).toEqual([]);
    expect(trigger({...setup(),ai2Graveyard:[]}).stack).toEqual([]);
  });
  it('rechecks both artifact thresholds during resolution',()=>{
    for(const count of [3,7,8]){
      let s=trigger(setup());s={...s,ai2Battlefield:s.ai2Battlefield.slice(0,count+1)};s=resolve(s);
      expect(s.ai2Hand.length).toBe(count<4?0:1);expect(s.playerLife).toBe(count<8?40:38);
    }
  });
  it('does not count phased artifacts or artifacts controlled by a rival',()=>{
    const s=setup('ai2',3);s.ai2Battlefield.push({...artifact(4),phasedOut:true});s.aiBattlefield=[artifact(5)];
    expect(trigger(s).stack).toEqual([]);
  });
  it('does not repick or drain if the target leaves and returns in response',()=>{
    let s=trigger(setup());const id=s.stack[0].targetCardId;
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'exile'}],'ai2');
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],'ai2');s=resolve(s);
    expect(s.ai2Hand).toEqual([]);expect(s.playerLife).toBe(40);
  });
  it('the source can leave after announcement, and an existing copy cannot return the card twice',()=>{
    let s=trigger(setup());s.stack.push({...s.stack[0],instanceId:'copied_trigger'});
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'gz_golbez',to:'exile'}],'ai2');s=resolve(resolve(s));
    expect(s.ai2Hand).toHaveLength(1);expect(s.playerLife).toBe(38);expect(s.aiLife).toBe(38);
  });
  it('reads card power in hand rather than old counters or temporary battlefield buffs',()=>{
    const s=setup();s.ai2Graveyard[0]={...s.ai2Graveyard[0],counters:{'+1/+1':8},tempPower:9};
    expect(resolve(trigger(s)).playerLife).toBe(38);
  });
  it('a human chooses before priority and the announced target survives capture and every seat view',async()=>{
    let s=setup('player');s.seats.player.kind='human';s=trigger(s);expect(s.pendingZoneTarget.controller).toBe('player');
    expect(canRestorePendingRequests(s)).toBe(true);
    const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
    for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
    s=chooseZoneTriggerTarget(s,s.playerGraveyard[0].instanceId);expect(s.pendingZoneTarget).toBeNull();
    s=resolve(s);expect(s.playerHand[0].name).toBe('Thought Monitor');expect(s.ai3Life).toBe(38);
  });
});
