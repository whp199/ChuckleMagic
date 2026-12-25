import {counterStorageShape} from './counterStorageShape';
import {triggerModeSource,usedTriggerModes,rememberTriggerMode} from './triggerModeHistory';
import {targetedCopySpec} from './targetedCopyShape';
import {randomDiscardSpec} from './randomDiscardShape';
import {entryAttachmentShape} from './entryAttachmentShape';
import {cycleCounterShape} from './cycleCounterShape';
import {drawAfterTargetSpec} from './drawAfterShape';
import {isUnearthAbility} from './unearthShape';
import {borrowedArtifactSpec} from './borrowedAbilities';
import {targetRedirectionSpec} from './targetRedirectionSpec';
import { isSeatId, liveSeats, opponentsOf, seatIsHuman, zoneKey, labelFor, findPermanent } from './seats';
import { hauntExileTargetSpec } from './haunt';
import { counterTargetSpec, matchesCounterFilter } from './counterTargets';
import { legalPlayerTargets } from './playerProtection';
import { effectiveStats, computeStatics, currentNames } from './statics';
import { effectiveTypeLine } from './replacements';
import { cardColors } from './colors';
import { canTarget } from './targeting';
import { observeTargetEvents } from './targetEvents';
import { aimedPolarity, POLARITY } from './polarity';
import { spellDivisionShape,spellDivisionAmount,compiledSpellEffects,graveyardVariableSpec } from './abilities';
import { copyTargetSlots } from './copyTargets';
import { triggerTargetSpec,sacrificePool,carriedReturn,payGateAim,soleAnyTargetDamage,playerOrWalkerDamage,soleDamageScryX,collapsedModeAbility,distributeCountersSpec,chosenManaPlayerSpec,offeredDrawPlayerSpec,searchPlayerSpec,soleTargetPlayersEach,anyTargetShieldSpec, compiledSpellTargetSpec } from './abilities';
import {linkedControlShape} from './linkedControl';
import {creatureTypeNames} from './creatureTypeEffects';
import {dividedDamageShape,dividedCountersShape,lockDamageDivision,validDamageDivision} from './damageDivision';
import {matchesFilter} from './abilityCosts';
import {normalizeCounters} from '../services/rules';
import {graveyardReturnTargetSpec} from './graveyardReturns';
import {playerCountersOf} from './playerCounters';
import {millDamageTargetSpec} from './punisherShape';
import {opponentSequenceTargetSpec} from './opponentSequenceShape';
import {revealedHandTargetSpec} from './revealedHandShape';
import {opponentReanimateTargetSpec} from './opponentReanimationShape';
import { perOpponentTargetsOk, onePerController, perOpponentRefs } from './fixedTargets';
import { graveyardTypeOk } from './perOpponentGraveyard';
import { spellManaValue } from './delayedMana';
import { chooseOpponent } from './threat';
import { putIntoGraveyardThisTurn } from './graveyardArrivalLedger';
import { protectionAim } from './shieldAim';
import { returnAttachedAim, attachMoveTargetSpec, attachPairSpec, attachPairSpecs, attachPairPolicy } from './attachMoveShape';
import { provokeTargetSpec, rankProvokeTargets } from './provoke';
import { sharedDrawTargetSpec } from './sharedDrawShape';

// EDHREC cluster 63 — mentor (Legion Warboss): "put a +1/+1 counter on target
// attacking creature with lesser power", the power compared as it stands.
export const mentorTargetSpec = (ability, sourceCard) => {
  if (!ability?.mentor) return null;
  return { zone: 'battlefield', sourceCard, hint: 'attacking creature with lesser power',
    legal: (card, statics, state) => {
      if (!card?.attacking || card.phasedOut || !state) return false;
      const source = findPermanent(state, sourceCard?.instanceId)?.card || sourceCard;
      return Number(effectiveStats(state, card).power) < Number(effectiveStats(state, source).power);
    } };
};

// EDHREC cluster 328 — a trigger's counters on each of its targets, then
// an untargeted rest (Summon: Ixion's "You gain 2 life."), read after them.
const COUNTER_REST = new Set(['life', 'draw', 'ringTempts', 'scry']);
const counterRest = ability => {
  const [first, ...rest] = ability?.effects || [];
  return first?.kind === 'fixedTargets' && first.action === 'counter' && Number.isFinite(first.max) && rest.length &&
    rest.every(e => COUNTER_REST.has(e.kind) && !e.target && (e.kind !== 'life' || e.who === 'you') && (e.kind !== 'draw' || !e.who || e.who === 'you')) ? rest : null;
};
export const fixedAbilityTargets = ability => counterRest(ability) ? { ...ability.effects[0], zone: 'battlefield', hint: ability.effects[0].types.join(' or '), beneficialTarget: true, rest: counterRest(ability) } :
  ability?.effects?.length === 1 && ability.effects[0].kind === 'fixedTargets'
  // EDHREC cluster 276 — a per-opponent target in a graveyard (Sepulchral Primordial).
  // EDHREC cluster 408 — or in its controller's own, with a power cap (Reveillark, Smile at Death).
  ? ability.effects[0].zone === 'graveyard' ? ability.effects[0].attachToHost
    // EDHREC cluster 540 — the controller's own Aura and Equipment cards,
    // any number of them (Mantle of the Ancients); an engine seat aims at
    // what the enchanted creature can wear (`aim`, engine/attachMoves.js).
    ? { ...ability.effects[0], zone:'graveyard', ownSideOnly:true, beneficialTarget:true, hint:'Aura and/or Equipment cards in your graveyard',
      legal:card=>graveyardTypeOk(ability.effects[0],card), aim:returnAttachedAim }
    : ability.effects[0].ownGraveyard
    ? { ...ability.effects[0], zone:'graveyard', ownSideOnly:true, beneficialTarget:true,
      hint:`${ability.effects[0].types.join(' or ')} card with power ${ability.effects[0].powerMax} or less in your graveyard`,
      legal:card=>graveyardTypeOk(ability.effects[0],card)&&Number(card?.power)<=ability.effects[0].powerMax }
    // EDHREC cluster 529 — or in any graveyard, the targets' total mana value capped (Ancient Brass Dragon).
    : ability.effects[0].anyGraveyard
    ? { ...ability.effects[0], zone:'graveyard', beneficialTarget:true,
      hint:`${ability.effects[0].types.join(' or ')} cards with total mana value ${ability.effects[0].totalManaValueMax} or less in graveyards`,
      legal:card=>graveyardTypeOk(ability.effects[0],card)&&graveyardManaValue(card)<=ability.effects[0].totalManaValueMax }
    : { ...ability.effects[0], zone:'graveyard', hint:`${ability.effects[0].types.join(' or ')} card in an opponent's graveyard`,
    legal:card=>graveyardTypeOk(ability.effects[0],card) }
  // EDHREC cluster 400 — damage at "any target" (Drakuseth) names players too.
  : ability.effects[0].anyTarget ? { ...ability.effects[0], zone:'damageTargets',
    hint:ability.effects[0].amounts ? `any target (${ability.effects[0].amounts[0]} damage to the first, ${ability.effects[0].amounts.at(-1)} to each other)` : 'any targets' }
  // EDHREC cluster 62 — a blink or a phase-out of one's own permanents is a
  // benefit, so the practice seat picks its own (Brago, Guardian of Faith).
  // EDHREC cluster 557 — an airbend of one's own (Appa): an engine seat takes
  // back only what is worth casting again for {2} (airbendAim).
  : ability.effects[0].airbend ? { ...ability.effects[0], zone:'battlefield', hint:ability.effects[0].types.join(' or '), beneficialTarget:true, aim:airbendAim }
  : { ...ability.effects[0], zone:'battlefield', hint:ability.effects[0].types.join(' or '),beneficialTarget:['counter','blink','blinkEndStep','phaseOut','doubleCounters','untap'].includes(ability.effects[0].action) } : null;
// EDHREC cluster 557 — a permanent of its own an engine seat airbends: a
// nontoken one with an entry trigger that costs more than {2} to cast again.
function airbendAim(state, item, c) {
  return !c.isToken && (Number(c.cmc) || 0) > 2 && String(c.rulesText || '').split('\n').some(line => /^(?:when|whenever) [^,]*\benters\b/i.test(line.trim()));
}

// EDHREC cluster 529 — a session capped by its targets' total mana value
// (Ancient Brass Dragon): a card's mana value in a graveyard (its X is 0),
// whether the picks fit, and an engine seat's picks — the greatest mana
// values that fit, in the order it ranked them.
const graveyardManaValue = card => spellManaValue({ ...card, xValue: 0 });
export const withinTotalManaValue = (spec, cards) => !Number.isFinite(spec?.totalManaValueMax) ||
  cards.reduce((n, c) => n + graveyardManaValue(c), 0) <= spec.totalManaValueMax;
const fitTotalManaValue = (spec, ranked) => ranked.reduce((picks, c) => withinTotalManaValue(spec, [...picks, c]) ? [...picks, c] : picks, []);

// EDHREC cluster 276 — the refs a fixed-target item follows its targets by:
// a permanent by its entry, and a per-opponent one by the seat it was chosen
// from; a graveyard card by this visit to the graveyard (its object id).
const fixedTargetsRefs = (state, spec, ids, stackItemId) => {
  if (spec.zone !== 'graveyard') return { state, refs: perOpponentRefs(state, spec, ids) };
  const refs = [];
  for (const cardId of ids) {
    const seat = liveSeats(state).find(side => (state[zoneKey(side,'Graveyard')]||[]).some(c => c.instanceId === cardId)) || null;
    const remembered = rememberGraveyardTarget(state, cardId, stackItemId);
    state = remembered.state;
    refs.push({ cardId, seat, graveyardObjectId: remembered.objectId });
  }
  return { state, refs };
};

export const conditionalRemovalTarget = (ability, sourceCard) => ability?.effects?.length === 1 && ability.effects[0].kind === 'destroyOrExileType'
  ? {...triggerTargetSpec(ability),zone:'battlefield',sourceCard} : null;

export const goadTargetSpec = (ability,sourceCard) => ability?.effects?.length===1 &&
  ability.effects[0].kind==='goad' && ability.effects[0].target
  // EDHREC cluster 302 — a PLAYER whose creatures are goaded (Geode Rager).
  ? ability.effects[0].targetPlayer ? {...triggerTargetSpec(ability),sourceCard}
    : {...triggerTargetSpec(ability),zone:'battlefield',sourceCard,entryIdentity:true} : null;

// EDHREC cluster 546 — Emeritus of Truce: the tokens, "Then if an opponent
// controls more creatures than you, this creature becomes prepared." — the
// rider the rung applies after the tokens (a seat aims the Inkling at itself).
export const playerTokenRider = ability => { const rider = ability?.effects?.length===2 && ability.effects[0].kind==='targetPlayerTokens' ? ability.effects[1] : null;
  return rider?.kind==='conditional' && rider.live===true && rider.condition?.kind==='opponentHasMore' && (rider.then||[]).length===1 && rider.then[0].kind==='becomePrepared' ? rider : null; };
// "Target opponent creates a token that's a copy of it" (Wedding Ring) names
// its player the same way.
const givesOwnCopy = ability => ability?.effects?.length===1 && ability.effects[0].kind==='tokenCopyOfSelf' && ability.effects[0].forTargetOpponent===true;
export const playerTokenTarget = ability => givesOwnCopy(ability) ? {zone:'players',opponentOnly:true,hint:'opponent'}
  : ability?.effects?.[0]?.kind==='targetPlayerTokens' && (ability.effects.length===1 || playerTokenRider(ability))
  ? {zone:'players',opponentOnly:ability.effects[0].opponentOnly,hint:ability.effects[0].opponentOnly?'opponent':'player',...(playerTokenRider(ability)?{beneficialTarget:true}:{})} : null;

// EDHREC cluster 257 — and the grant form (Savage Alliance's "Creatures
// target player controls gain trample until end of turn").
export const playerBoardPumpSpec = ability => ability?.effects?.length === 1 &&
  (['massPump', 'massGrant'].includes(ability.effects[0].kind) && ability.effects[0].targetPlayer ||
    // EDHREC cluster 348 — a target player's creatures lose all abilities (Sudden Spoiling).
    ability.effects[0].kind === 'loseAbilities' && ability.effects[0].scope === 'targetPlayer')
  ? {zone:'players',hint:ability.effects[0].opponentOnly?'opponent':'player',...(ability.effects[0].opponentOnly?{opponentOnly:true}:{}),legal:()=>false} : null;

export const playerCreatureCounterSpec = ability => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'playerCreatureCounters'
  ? {zone:'players',hint:'player',legal:()=>false} : null;

const modalTargetSpec = (ability, sourceCard) => {
  const player=playerBoardPumpSpec(ability)||playerCreatureCounterSpec(ability);if(player)return player;
  const spec = triggerTargetSpec(ability);
  return spec ? {...spec,zone:'battlefield',sourceCard} : null;
};

// EDHREC cluster 469 — and Jace, the Mind Sculptor's −12, a player-aimed library exile.
// "Target player mills two cards. You gain 2 life." (Watcher of the Wayside)
// aims at that one player as well; the life is its controller's.
export const playerMillTargetSpec = ability => ability?.effects?.length > 0 &&
  ability.effects.slice(1).every(e => ability.kind === 'triggered' && e.kind === 'life' && e.who === 'you') &&
  // EDHREC cluster 547 — and Nicol Bolas, the Arisen's −12, all but the bottom card.
  ['millPlayer', 'exileLibraryShuffleHand', 'exileLibraryAllButBottom'].includes(ability.effects[0].kind) &&
  // EDHREC cluster 553 — each opponent's is aimed at no one (Jace, Reality Sculptor's 0).
  !ability.effects[0].each
  // EDHREC cluster 149 — "target opponent mills …" (Overture).
  ? {zone:'players',hint:ability.effects[0].target==='opponent'?'opponent':'player',
    ...(ability.effects[0].target==='opponent'?{opponentOnly:true}:{}),legal:()=>false} : null;

// EDHREC cluster 120 — Endurance's entry: up to one target player's
// graveyard to the bottom of their library. The engine seat aims it at the
// fullest graveyard it may target (an opponent's first).
export const graveyardBottomTargetSpec = ability => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'graveyardToBottom'
  ? {zone:'players',min:0,max:1,hint:'player',preferGraveyardSize:true,legal:()=>false} : null;

export const sacrificeOrDamageTargetSpec = ability => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'damageUnlessSacrifice'
  ? {zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false} : null;

// Scourge of Valkas's X: the number of creatures of the trigger's type (the
// rung counts them), so only the X form of the damage takes this route.
export const entryDamageTargetSpec = (ability, sourceCard = null) => ability?.entrySelfOrType &&
  ability.effects?.length === 1 && ability.effects[0].kind === 'damage' && ability.effects[0].target === 'any target' && ability.effects[0].amount === 'X'
  ? {zone:'damageTargets',hint:'any target',sourceCard,legal:()=>false} : null;

// Play report 2026-11-29 — "deals N damage to target opponent or
// planeswalker" / "target player or planeswalker" on an activated or loyalty
// ability (Theater of Horrors, Chakram Slinger, Chandra Nalaar's +1, Sorin,
// Vengeful Bloodlord's +2): a face or a planeswalker, aimed as the ability is
// activated — the spell form's spec (cluster 385). It had none, so a model
// seat's player target read as a departed permanent and every activation
// aimed at a face fizzled. Only a printed amount: an X form stays as it was.
export const walkerDamageTargetSpec = (ability,sourceCard=null) => {
  const walker=playerOrWalkerDamage(ability),atom=ability?.effects?.[0];
  if(!walker||atom.optional||!Number.isFinite(Number(atom.amount))||!(Number(atom.amount)>0))return null;
  return {zone:'damageTargets',hint:walker.opponent?'opponent or planeswalker':'player or planeswalker',planeswalkersOnly:true,
    ...(walker.opponent?{opponentFaces:true}:{}),sourceCard,legal:()=>false,walkerDamage:true};
};

// "This creature deals 2 damage to target player or planeswalker" on a
// trigger (Viashino Pyromancer, Sunscorched Desert): a face, its own
// controller's too, or a planeswalker, aimed as it goes on the stack
// (CR 603.3d). "You may have it deal …" asks as it resolves (offeredWalkerDamage).
export const triggeredWalkerDamageSpec = (ability,sourceCard=null) => {
  if(ability?.kind!=='triggered'||ability.reflexive||ability.modes?.length)return null;
  // "You gain 1 life and Axelrod Gunnarson deals 1 damage to …": the life first.
  const effects=ability.effects||[],burn=effects.length===2&&effects[0].kind==='life'&&effects[0].who==='you'&&Number.isFinite(effects[0].amount)?effects.slice(1):effects;
  const walker=burn[0]?.optional?null:playerOrWalkerDamage({...ability,effects:burn});
  return walker?{zone:'damageTargets',hint:walker.opponent?'opponent or planeswalker':'player or planeswalker',planeswalkersOnly:true,
    ...(walker.opponent?{opponentFaces:true}:{}),sourceCard,entryIdentity:true,preferSeat:'damage',legal:()=>false}:null;
};

export const activatedDamageTargetSpec = (ability,sourceCard=null) =>
  !['activated','loyalty'].includes(ability?.kind) ? null
    : soleAnyTargetDamage(ability) ? {zone:'damageTargets',hint:'any target',sourceCard,legal:()=>false}
    : walkerDamageTargetSpec(ability,sourceCard);

export const triggeredFlatDamageTargetSpec = (ability,sourceCard=null) => {
  const atom=ability?.kind==='triggered'&&!ability.entrySelfOrType&&soleAnyTargetDamage(ability);
  if(atom?.before)return triggeredFlatDamageTargetSpec({...ability,effects:ability.effects.slice(atom.before.length)},sourceCard);
  // EDHREC cluster 158 — or sized by the cast spell's mana value (Kaervek).
  // EDHREC cluster 285 — "any target that isn't a commander" (Lozhan).
  // EDHREC cluster 286 — or by a count of the board (Smaug's Treasures).
  // EDHREC cluster 294 — or by the creature a reflexive gate sacrificed (Ziatora).
  return atom&&!ability.effects[0].optional&&(Number.isFinite(atom.amount)||atom.subjectMv||atom.xCount||(ability.reflexive&&(atom.fromCost||atom.eventAmount)))
    ? {zone:'damageTargets',hint:ability.effects[0].nonCommander?'any target that isn\'t a commander':'any target',sourceCard,entryIdentity:true,legal:()=>false,
      ...(/\bother\b/i.test(ability.effects[0].target)&&sourceCard?{excludeIds:[sourceCard.instanceId],hint:'any other target'}:{}),
      ...(ability.effects[0].nonCommander?{excludeCommanders:true}:{})}:null;
};

export const damageScryTargetSpec=(ability,sourceCard=null)=>ability?.kind==='triggered'&&soleDamageScryX(ability)
  ? {zone:'damageTargets',hint:'any target',sourceCard,entryIdentity:true,legal:()=>false}:null;

export const graveyardSpellShape = ability => {
  const effects = ability?.effects || [];
  return effects.length === 1 && effects[0].kind === 'graveyardSpell' ? effects[0] : null;
};

export const graveyardCopyShape = ability => {
  const effects = ability?.effects || [];
  return effects.length === 1 && effects[0].kind === 'graveyardTokenCopy' ? effects[0] : null;
};

/**
 * EDHREC cluster 60 — a typed graveyard exile with riders (Deathrite Shaman's
 * three abilities, Scavenging Ooze). The first atom is `exileTarget` in the
 * graveyard zone; every atom after it is a rider the graveyard-exile rung
 * settles once the card is exiled: a life change, a fixed or any-colour mana
 * add, or a conditional on the exiled card's type whose consequences are
 * counters and life. The PLAIN single-atom form ("exile target card from a
 * graveyard", Soul-Guide Lantern's entry trigger) is not this shape and keeps
 * its inline emitter. Returns { exile, riders } or null.
 */
const plainMint = e => e.kind === 'token' && Number.isFinite(e.amount) && e.amount > 0 && !e.xFrom && !e.who && !e.target;
export const graveyardExileRiderShape = (ability) => {
  const effects = ability?.effects || [];
  // What is printed in front of the exile (Restless Cottage's Food) is done first.
  const first = effects.findIndex(e => !(plainMint(e) || e.kind === 'life' && Number.isFinite(e.amount)));
  const before = ability?.kind === 'triggered' ? effects.slice(0, Math.max(0, first)) : [];
  const exile = effects[before.length];
  if (!exile || exile.kind !== 'exileTarget' || exile.zone !== 'graveyard') return null;
  const riders = effects.slice(before.length + 1);
  if (!before.length && !riders.length && !exile.cardTypes?.length && !exile.audience) return null;
  // EDHREC cluster 533 — "with mana value X" (Lazotep Quarry) is read only
  // where the activation's own {X} is that card's mana value.
  if (exile.mvX && !(ability.kind === 'activated' && (ability.costs || []).some(c => c.kind === 'mana' && c.cost?.x > 0))) return null;
  // A SPELL with the any-colour rider would raise the colour question for a
  // real card; no printed spell does, and the chooseOne intake's disposal is
  // pinned to wrappers (impulse-exile-cluster.test.js), so it refuses here.
  if (ability.kind === 'spell' && riders.some(e => e.kind === 'mana' && e.anyColor)) return null;
  // EDHREC cluster 161 — The Scarab God's "Create a token that's a copy of
  // it": the rung hands the rider the exiled card as its subject.
  // EDHREC cluster 387 — and a plain token mint after it (The Ooze's Mutagen).
  // EDHREC cluster 533 — and the exile of the other tokens of a type behind
  // that copy (Abyssal Harvester's Nightmares).
  // What can follow without another target or question: life, a plain token,
  // damage to each opponent, a counter on the source — alone, or for the card
  // of one type and otherwise (Klothys, God of Destiny).
  const selfCounter = e => e.kind === 'counter' && /^this (?:creature|permanent|artifact)$/i.test(String(e.target || ''));
  const asked = e => e.kind === 'mana' && ability.kind === 'triggered' && Array.isArray(e.choice) && e.choice.every(c => /^\{[WUBRG]\}$/.test(c));
  const plain = e => e.kind === 'life' || (e.kind === 'draw' && Number.isFinite(e.amount) && e.who === 'you' && !e.optional) || (e.kind === 'subjectControllerLifeLoss' && !e.optional) || selfCounter(e) || plainMint(e) || asked(e) || (e.kind === 'damage' && e.target === 'each opponent' && Number.isFinite(e.amount));
  const riderOk = (e, i) => e.kind === 'life' || (selfCounter(e) && Number.isFinite(e.amount)) || e.kind === 'tokenCopyOfSubject' || (['exileOtherTokens', 'grantItUntilNextTurn'].includes(e.kind) && riders[i - 1]?.kind === 'tokenCopyOfSubject') ||
    (e.kind === 'mana' && (e.anyColor || e.produces) && !e.variable && !e.choice) ||
    // "Then populate" (Selesnya Eulogist) asks nothing before the exile either.
    plainMint(e) || e.kind === 'populate' ||
    // EDHREC cluster 546 — "If no cards are in that graveyard, flip this
    // creature." (Nezumi Graverobber): the rung reads the graveyard after the exile.
    (e.kind === 'conditional' && e.condition?.kind === 'thatGraveyardEmpty' && (e.then || []).length === 1 && e.then[0].kind === 'flipSelf') ||
    (e.kind === 'conditional' && !e.reflexive && e.condition?.kind === 'exiledCardType' && (e.then || []).length > 0 &&
      [...e.then, ...(e.otherwise || [])].every(plain)) ||
    // EDHREC cluster 416 — the reflexive counter on a creature its controller
    // controls (Agatha's Soul Cauldron), stacked by the rung with its target.
    (e.kind === 'conditional' && e.reflexive && e.condition?.kind === 'exiledCardType' && (e.then || []).length === 1 &&
      e.then[0].kind === 'counter' && /^target creature you control$/i.test(String(e.then[0].target || '')));
  return riders.every(riderOk) ? { exile, riders, before } : null;
};

export const graveyardTargetSpec = (ability,triggerContext=null) => {
  const back=carriedReturn(ability);
  const returning=graveyardReturnTargetSpec(back||ability,triggerContext);if(returning)return back?{...returning,graveyardReturn:false}:returning;
  // The Beamtown Bullies — the card the opponent whose turn it is will take.
  const donated=opponentReanimateTargetSpec(ability);if(donated)return donated;
  const exileShape=graveyardExileRiderShape(ability);
  if(exileShape){
    const {cardTypes=[],cardColors:colors,audience,putThisTurn}=exileShape.exile;
    const typeWords=(colors?colors.join(' or ')+' ':'')+(cardTypes.length?cardTypes.join(' or ')+' card':'card');
    return {zone:'graveyard',ownSideOnly:audience==='own',opponentOnly:audience==='opponent',
      ...(audience==='named'?{targetSeat:ability.targetSeat||null}:{}),
      // EDHREC cluster 167 — "up to one" (Lord Skitter). A "you may exile"
      // (Zombie Cannibal) is declined the same way, by choosing no card.
      ...(exileShape.exile.targetMin===0||exileShape.exile.optional?{min:0,max:1}:{}),
      // A card exiled for its own sake is an opponent's, for an engine seat.
      ...(ability.kind==='triggered'&&!audience&&!exileShape.riders.some(e=>e.kind==='tokenCopyOfSubject')&&!exileShape.exile.castWindow?{othersFirst:true}:{}),
      hint:`${typeWords} in ${audience==='own'?'your':audience==='opponent'?"an opponent's":audience==='named'?"that player's":'a'} graveyard${exileShape.exile.mvX?' (X is its mana value)':putThisTurn?' that was put there this turn':''}`,
      // EDHREC cluster 323 — "permanent card" is any permanent type (Savvy Trader).
      // EDHREC cluster 533 — "that was put there this turn" (Abyssal Harvester).
      legal:(card,statics,state)=>(!colors||colors.some(color=>cardColors(card).has(color)))&&(!cardTypes.length||cardTypes.some(type=>type==='permanent'?/\b(?:artifact|creature|enchantment|land|planeswalker|battle)\b/i.test(card?.typeLine||'')
        :new RegExp(`\\b${type}\\b`,'i').test(card?.typeLine||'')))&&(!putThisTurn||(!!state&&putIntoGraveyardThisTurn(state,card)))};
  }
  // EDHREC cluster 395 — the plain trigger "exile (up to one) target card from
  // a graveyard" (Veteran Survivor; Soul-Guide Lantern's entry): announced as
  // the typed forms are, so an engine seat aims it at an opponent's card
  // rather than declining it at resolution for want of a target.
  { const plain=ability?.kind==='triggered'&&ability.effects?.length===1?ability.effects[0]:null;
    if(plain?.kind==='exileTarget'&&plain.zone==='graveyard'&&!plain.cardTypes?.length&&!plain.audience)
      return {zone:'graveyard',othersFirst:true,...(plain.targetMin===0||plain.optional?{min:0,max:1}:{}),hint:'card in a graveyard',legal:()=>true}; }
  // EDHREC cluster 533 — Likeness Looter's creature card, announced as the
  // ability is activated (its mana value is the {X} paid).
  { const copy=ability?.kind==='activated'&&ability.effects?.length===1&&ability.effects[0].kind==='becomeCopyFromGraveyard'&&ability.effects[0].mvX?ability.effects[0]:null;
    if(copy)return {zone:'graveyard',ownSideOnly:true,hint:`${copy.filter} card in your graveyard (X is its mana value)`,
      legal:card=>new RegExp(`\\b${copy.filter}\\b`,'i').test(card?.typeLine||'')}; }
  if(ability?.effects?.length===1&&ability.effects[0].kind==='exileGraveyardCopySelf')return {
    zone:'graveyard',opponentOnly:true,min:0,max:1,graveyardIdentity:true,
    hint:"creature card in an opponent's graveyard",legal:card=>/\bcreature\b/i.test(card?.typeLine||'')};
  if(ability?.effects?.length===1&&ability.effects[0].kind==='sacrificeReanimate'){
    const type=ability.effects[0].cardType;return {zone:'graveyard',ownSideOnly:true,hint:`${type} card in your graveyard`,legal:card=>new RegExp(`\\b${type}\\b`,'i').test(card?.typeLine||'')};
  }
  const shape = graveyardSpellShape(ability) || graveyardCopyShape(ability);
  if (!shape) return null;
  const creature = shape.kind === 'graveyardTokenCopy';
  // EDHREC cluster 532 — "target nonland permanent card from that player's
  // graveyard" (Tinybones, the Pickpocket): the graveyard of the seat the
  // event named (events.js binds `targetSeat`), the card followed by that
  // visit to it, the one its controller can pay for now first.
  if (shape.nonlandPermanent) return { zone:'graveyard', graveyardIdentity:true, preferAffordable:true,
    ...(shape.audience==='damaged'?{targetSeat:ability.targetSeat||null}:{}), hint:"nonland permanent card in that player's graveyard",
    legal:card=>/\b(?:artifact|creature|enchantment|planeswalker|battle)\b/i.test(card?.typeLine||'')&&!/\bland\b/i.test(card?.typeLine||'') };
  // EDHREC cluster 133 — a narrower printed type list (Torrential Gearhulk: "instant card").
  const types = !creature && Array.isArray(shape.types) && shape.types.length ? shape.types : null;
  const typeRe = creature ? /\bcreature\b/i : types ? new RegExp(`\\b(?:${types.join('|')})\\b`, 'i') : /\b(?:instant|sorcery)\b/i;
  return { zone:'graveyard', ...(shape.action==='copyCast'?{graveyardIdentity:true}:{}),
    // EDHREC cluster 133 — Snapcaster's grant is worth most on a card its controller can pay for now.
    ...(shape.action==='grantFlashback'?{preferAffordable:true}:{}), ownSideOnly:shape.audience==='own', opponentOnly:shape.audience==='opponent',
    hint:`${creature?'creature':types?types.join(' or '):'instant or sorcery'} card in ${shape.audience==='own'?'your':shape.audience==='opponent'?"an opponent's":'a'} graveyard`,
    legal:card=>typeRe.test(card?.typeLine||'') };
};

/**
 * The graveyard card a spell or an activated ability was aimed at, while it is
 * still one it may target (CR 601.2c, 608.2b); null for a trigger, or with no
 * target announced. Its rung then asks nothing.
 */
export const announcedGraveCard = (state,item) => announcedIn(state,item,'graveyard');
/** And the player it was aimed at, while that player may still be targeted. */
export const announcedSeat = (state,item) => announcedIn(state,item,'players')?.instanceId||null;
const announcedIn = (state,item,zone) => {
  if(!item?.targetCardId||!item.card||item.card.isTrigger||isSeatId(item.targetCardId)!==(zone==='players'))return null;
  const source=item.card.originalCard||item.card,spec=item.card.isAbility?item.card.ability&&triggerTargetSpec(item.card.ability,source):compiledSpellTargetSpec(item.card);
  return spec?.zone===zone?zoneTargetCandidates(state,{...spec,sourceCard:source},item.controller).find(c=>c.instanceId===item.targetCardId)||null:null;
};

export const sameNameTargetSpec = (ability,sourceCard) => ability?.effects?.length===1 && ability.effects[0].kind==='destroySameName'
  ? {zone:'battlefield',min:0,max:1,sourceCard,sameName:true,hint:'other creature with the same name',legal:(card,statics,state)=>{
    const live=findPermanent(state,sourceCard?.instanceId)?.card;
    const source=live && live.enteredAt===sourceCard?.enteredAt ? live : sourceCard;
    return !(card.instanceId===sourceCard?.instanceId && card.enteredAt===sourceCard?.enteredAt) &&
      (names => names(card)===names(source))(currentNames(state)) && /\bcreature\b/i.test(effectiveTypeLine(card,statics));
  }} : null;

// "Return target spell or permanent to its owner's hand" (Venser, Shaper
// Savant): of a trigger, one object of the stack or of the battlefield.
export const spellOrPermanentBounceSpec = (ability, stackItemId = null, sourceCard = null) => {
  const back = ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'bounce' ? ability.effects[0] : null;
  const kind = back && /^spell or (permanent|nonland permanent|creature)$/i.exec(back.target || '');
  return kind ? {zone:'spellOrPermanent',types:[kind[1].toLowerCase()],hint:back.target,sourceCard,excludeStackId:stackItemId,entryIdentity:true,legal:()=>false,
    ...(back.optional||back.targetMin===0?{min:0,max:1}:{})} : null;
};

export const announcedTargetSpec = (ability, stackItemId = null, sourceCard = null, triggerContext = null) =>
  spellOrPermanentBounceSpec(ability,stackItemId,sourceCard) ||
  (counterStorageShape(ability)?.kind==='moveSelfCounters'?{...triggerTargetSpec(ability),zone:'battlefield',sourceCard,entryIdentity:true,beneficialTarget:true}:null) ||
  // EDHREC cluster 298 — a trigger's distribution (Court of Garenbrig): up to
  // two creatures, chosen as it goes on the stack.
  (ability?.kind==='triggered'&&distributeCountersSpec(ability)?{...distributeCountersSpec(ability),sourceCard,entryIdentity:true,beneficialTarget:true}:null) ||
  (cycleCounterShape(ability)?{...triggerTargetSpec(ability),zone:'battlefield',sourceCard,entryIdentity:true,beneficialTarget:true}:null) ||
  // EDHREC cluster 388 — the entering creature itself (scope subjectHost:
  // Hero's Blade, Sword of the Squeak, Shielded by Faith) is no target.
  (entryAttachmentShape(ability)&&entryAttachmentShape(ability).scope!=='subjectHost'?{...triggerTargetSpec(ability),zone:'battlefield',sourceCard,entryIdentity:true,
    legal:(card,statics)=>/\bcreature\b/i.test(effectiveTypeLine(card,statics))&&(!entryAttachmentShape(ability).legendary||/\blegendary\b/i.test(effectiveTypeLine(card,statics)))}:null) ||
  goadTargetSpec(ability,sourceCard) ||
  // EDHREC cluster 540 — Ardenn's permanent or player (engine/attachMoveShape.js).
  attachMoveTargetSpec(ability,sourceCard) ||
  // EDHREC cluster 529 — a d20 table's roll line that chooses a target first
  // (Delina, Wild Mage's "choose target creature you control, then roll a
  // d20"): aimed as the trigger goes on the stack; an engine seat takes its
  // creature of the greatest power.
  (ability?.kind==='triggered'&&(ability.effects||[]).some(e=>e.kind==='rollDice'&&e.target)&&triggerTargetSpec(ability,sourceCard)
    ?{...triggerTargetSpec(ability,sourceCard),zone:'battlefield',sourceCard,entryIdentity:true,beneficialTarget:true,preferPower:true}:null) ||
  targetRedirectionSpec(ability,stackItemId) || targetedCopySpec(ability,stackItemId) ||
  // EDHREC cluster 307 — "one, two, or three targets" (Inferno Titan); "your opponents control" (Dragonlord Atarka).
  (dividedDamageShape(ability)?{zone:'damageTargets',min:dividedDamageShape(ability).minTargets??0,max:dividedDamageShape(ability).maxTargets??dividedDamageShape(ability).amount,sourceCard,
    ...(dividedDamageShape(ability).opponentOnly?{opponentOnly:true}:{}),
    dividedDamage:dividedDamageShape(ability).amount,hint:dividedDamageShape(ability).permanentsOnly?'creatures and/or planeswalkers':'any targets',
    ...(dividedDamageShape(ability).permanentsOnly?{permanentsOnly:true}:{})}:null) ||
  // EDHREC cluster 110 — Forgotten Ancient's counter division: the other
  // creatures, up to one per counter the source carries; the amount rides
  // the same `dividedDamage` field every branch of the session reads, with
  // `dividedCounters` naming the currency. No counters, no session.
  dividedCountersSpec(ability,sourceCard) ||
  (ability?.optionalOtherCounter?{zone:'battlefield',min:0,max:1,sourceCard,entryIdentity:true,hint:'up to one other creature',
    legal:(card,statics)=>card.instanceId!==sourceCard?.instanceId&&/\bcreature\b/i.test(effectiveTypeLine(card,statics))}:null) ||
  borrowedArtifactSpec(ability,sourceCard) ||
  sameNameTargetSpec(ability,sourceCard) ||
  triggeredFlatDamageTargetSpec(ability,sourceCard) || triggeredWalkerDamageSpec(ability,sourceCard) ||
  damageScryTargetSpec(ability,sourceCard) ||
  // EDHREC cluster 560 — provoke: target creature defending player controls.
  provokeTargetSpec(ability, sourceCard, triggerContext) ||
  // EDHREC cluster 63 — mentor: an attacking creature with lesser power than the source, now.
  (ability?.mentor ? mentorTargetSpec(ability, sourceCard) : null) ||
  millDamageTargetSpec(ability) ||
  opponentSequenceTargetSpec(ability) ||
  revealedHandTargetSpec(ability) ||
  activatedDamageTargetSpec(ability,sourceCard) ||
  // EDHREC cluster 536 — a trigger's shield on any target (Dawnfluke), aimed as it goes on the stack.
  (ability?.kind==='triggered'&&anyTargetShieldSpec(ability,sourceCard)?{...anyTargetShieldSpec(ability,sourceCard),entryIdentity:true}:null) ||
  (linkedControlShape(ability)?{zone:'battlefield',opponentOnly:true,sourceCard,hint:`opponent's ${linkedControlShape(ability).creatureType} or ${linkedControlShape(ability).cardType}`,
    legal:(card,statics)=>new RegExp(`\\b${linkedControlShape(ability).cardType}\\b`,'i').test(effectiveTypeLine(card,statics))||
      creatureTypeNames(card,statics).includes(linkedControlShape(ability).creatureType)}:null) ||
  (ability?.imprintCharacteristics?{...triggerTargetSpec(ability),zone:'battlefield',sourceCard}:null) ||
  // EDHREC cluster 343 — several target players (Court of Cunning, Priest of
  // Forgotten Gods, Gleaming Splendor): a draw is a gift, anything else harm.
  // EDHREC cluster 346 — or opponents (Tinybones Joins Up's discard, Communal Brewing's draws).
  (soleTargetPlayersEach(ability)?{zone:'players',min:soleTargetPlayersEach(ability).min,max:soleTargetPlayersEach(ability).max,sourceCard,
    hint:soleTargetPlayersEach(ability).opponentOnly?'opponents':soleTargetPlayersEach(ability).min===2?'two players':'players',
    ...(soleTargetPlayersEach(ability).opponentOnly?{opponentOnly:true}:{}),
    ...(!soleTargetPlayersEach(ability).opponentOnly&&soleTargetPlayersEach(ability).each.every(e=>e.kind==='draw'||e.kind==='tutorTop')?{beneficialTarget:true}:{})}:null) ||
  // EDHREC cluster 342 — a gate's targeted payoff (Masked Vandal), aimed as the trigger goes on the stack.
  (ability?.kind==='triggered'&&ability.effects?.length===1&&ability.effects[0].kind==='sacrificeGate'&&ability.effects[0].targeted&&triggerTargetSpec(ability)
    ?{...triggerTargetSpec(ability),zone:'battlefield',sourceCard}:null) ||
  // … and a price's (Frenzied Goblin, Kalastria Highborn).
  gatedAimSpec(ability,stackItemId,sourceCard,triggerContext) ||
  // Flumph, a trigger's "you and target opponent each draw a card": the
  // opponent is named as it goes on the stack (CR 603.3d), a gift like any draw.
  (ability?.kind==='triggered'&&sharedDrawTargetSpec(ability)?{...sharedDrawTargetSpec(ability),sourceCard}:null) ||
  randomDiscardSpec(ability) || playerTokenTarget(ability) || chosenManaPlayerSpec(ability) || offeredDrawPlayerSpec(ability) || searchPlayerSpec(ability) ||
  // EDHREC cluster 547 — the opponent, or their creature or planeswalker, a
  // returning Aura is put onto (Accursed Witch, Radiant Grace, Vengeful
  // Strangler): aimed as the death trigger goes on the stack.
  (ability?.kind==='triggered'&&ability.effects?.length===1&&ability.effects[0].kind==='returnSelfTransformedAttached'&&triggerTargetSpec(ability)
    ?{...triggerTargetSpec(ability),...(ability.effects[0].player?{}:{zone:'battlefield'}),sourceCard}:null) ||
  conditionalRemovalTarget(ability,sourceCard) ||
  // EDHREC cluster 561 — targeted haunted-creature-dies triggers (Blind Hunter, Cry of Contrition, Seize the Soul, etc.).
  (ability?.hauntedDies && triggerTargetSpec(ability, sourceCard) ? (() => { const s = triggerTargetSpec(ability, sourceCard); return { ...s, zone: s.zone || 'battlefield', sourceCard }; })() : null) ||
  // EDHREC cluster 400 — Star Athlete's target permanent, aimed as the trigger goes on the stack.
  // EDHREC cluster 402 — and a target player (Rakdos, Patron of Chaos; Indulgent Tormentor).
  (ability?.kind==='triggered'&&ability.effects?.length===1&&ability.effects[0].kind==='punisher'&&['targetPermanentController','target'].includes(ability.effects[0].who)&&triggerTargetSpec(ability)
    ?{...triggerTargetSpec(ability),...(ability.effects[0].who==='target'?{}:{zone:'battlefield'}),sourceCard}:null) ||
  (fixedAbilityTargets(ability) ? {...fixedAbilityTargets(ability),sourceCard} : null) ||
  drawAfterTargetSpec(ability) || graveyardTargetSpec(ability,triggerContext) || counterTargetSpec(ability, stackItemId) || playerMillTargetSpec(ability) || graveyardBottomTargetSpec(ability) || playerBoardPumpSpec(ability) || playerCreatureCounterSpec(ability) || sacrificeOrDamageTargetSpec(ability) || entryDamageTargetSpec(ability,sourceCard) ||
  eldraziPlayerTargetSpec(ability) || triggeredPlayerTargetSpec(ability,sourceCard);

// Any other trigger that aims at a player ("target opponent sacrifices a
// creature", Trial of Ambition) names that player as it goes on the stack too
// (CR 603.3d).
function triggeredPlayerTargetSpec(ability,sourceCard) {
  const spec=ability?.kind==='triggered'?triggerTargetSpec(ability,sourceCard):null;
  if(spec?.zone!=='players')return null;
  const edict=ability.effects.find(e=>e.kind==='keepSacrifice'&&e.targetPlayer);
  return {...spec,sourceCard,...(edict?{victimOf:edict}:{})};
}
// EDHREC cluster 155 — a targeted edict (Liliana of the Veil's −2): the
// opponent with the fewest candidates, so the one they lose hurts most.
export const edictVictim=(state,edict,seats,staticsMap=null)=>{
  const statics=staticsMap||computeStatics(state);
  return seats.map(seat=>({seat,n:sacrificePool(state[zoneKey(seat,'Battlefield')]||[],edict.filter||'creature',{nontoken:!!edict.nontoken,staticsMap:statics}).length}))
    .filter(p=>p.n>0).sort((a,b)=>a.n-b.n)[0]?.seat||null;
};

// The one target of what a trigger's price buys (abilities.js payGateAim).
function gatedAimSpec(ability,stackItemId,sourceCard,triggerContext) {
  const aim=payGateAim(ability);
  if(!aim)return null;
  const spec=announcedTargetSpec(aim,stackItemId,sourceCard,triggerContext)||triggerTargetSpec(aim,sourceCard);
  return spec?{...spec,zone:spec.zone||'battlefield',sourceCard,entryIdentity:true,
    ...(aimedPolarity(aim.effects)===POLARITY.GIFT||aim.effects.some(e=>e.kind==='tapTarget'&&(e.untap||e.toggle))?{beneficialTarget:true}:{})}:null;
}

// EDHREC cluster 128 — the Eldrazi's player targets, asked as the trigger is
// put on the stack: Ulamog, the Defiler's "target opponent" and Emrakul, the
// World Anew's "target player".
const ELDRAZI_PLAYER_KINDS = ['exileTopHalfTarget', 'gainControlAllOfPlayer'];
function eldraziPlayerTargetSpec(ability) {
  if (!(ability?.effects || []).some(e => ELDRAZI_PLAYER_KINDS.includes(e.kind))) return null;
  const spec = triggerTargetSpec(ability);
  return spec?.zone === 'players' ? spec : null;
}

// Mode choices belong to trigger announcement, before any player responds.
// They use the same pending announcement channel without recording a target.
const dividedCountersSpec=(ability,sourceCard)=>{
  const shape=dividedCountersShape(ability);
  if(!shape)return null;
  const have=normalizeCounters(sourceCard||{})[shape.counterType]||0;
  if(have<=0)return null;
  return {zone:'battlefield',min:0,max:have,sourceCard,dividedDamage:have,dividedCounters:shape.counterType,atMost:!!shape.atMost,
    excludeSelf:true,beneficialTarget:true,hint:'other creatures',
    legal:(card,statics)=>card.instanceId!==sourceCard?.instanceId&&/\bcreature\b/i.test(effectiveTypeLine(card,statics))};
};

// EDHREC cluster 135 — the engine seat's preferred mode for a collapsed modal
// trigger, registered by engine/fight.js (which imports this file, so the hook
// runs the other way). A test that loads only this file falls back to the
// printed-order rule below.
// A function declaration, hoisted: fight.js may run before this module's body
// in an import cycle, and the hook lives on the function itself for that reason.
export function setAnnouncedModePreference(fn) { setAnnouncedModePreference.fn = fn; }
// The chosen mode becomes the trigger: its ability, its text, no chosenModes.
export const collapseAnnouncedMode = (item, index) => {
  const ability = collapsedModeAbility(item.card.ability, index);
  return { ...item, announcedMode: index, awaitingZoneTarget: false, card: { ...item.card, ability, rulesText: ability.effectText } };
};
// A collapsed mode's own target, required unless optional or "up to one".
const modeTargetSpecOf = (ability, index, source) => {
  const mode = collapsedModeAbility(ability, index);
  // A mode that returns a card from the graveyard needs one there (CR 603.3c).
  if (mode?.effects.length === 1 && mode.effects[0].kind === 'regrowth') {
    const filter = mode.effects[0].filter;
    return { zone: 'graveyard', ownSideOnly: true, legal: card => !filter || matchesFilter(card, filter, source) };
  }
  const spec = triggerTargetSpec(mode, source) || announcedTargetSpec(mode, null, source);
  return spec ? { ...spec, zone: spec.zone || 'battlefield', sourceCard: source } : null;
};

export const announcedTriggerSpec = item => {
  const ability = item?.card?.ability;
  // Nothing is announced for a trigger nobody can read (abilityTriggers.js settleTrigger).
  if (ability?.unreadTrigger) return null;
  const division=dividedDamageShape(ability);
  if(division&&item.damageTargetsDraft)return {zone:'damageDivision',amount:division.amount,targets:item.damageTargetsDraft};
  // EDHREC cluster 110 — the counters division step: the source's counters
  // as announced, "any number" of them.
  const counters=dividedCountersShape(ability);
  if(counters&&item.damageTargetsDraft){
    const source=item.triggerContext?.sourceLastKnown||item.card?.originalCard;
    return {zone:'damageDivision',amount:normalizeCounters(source||{})[counters.counterType]||0,targets:item.damageTargetsDraft,
      atMost:!!counters.atMost,noun:`${counters.counterType} counter`};
  }
  if (ability?.announcedModes) {
    if (!Array.isArray(item.chosenModes)) {
      const source = item.triggerContext?.sourceLastKnown || item.card.originalCard;
      return {zone:'modes',hint:'choose one mode',modes:ability.modes.map(m=>m.text),...(ability.modeOncePerTurn?{modeSource:triggerModeSource(item)}:{}),
        ...(ability.collapseModes ? { modeTargetSpecs: ability.modes.map((_, i) => modeTargetSpecOf(ability, i, source)) } : {})};
    }
    const mode = ability.modes[item.chosenModes[0]];
    return mode && modalTargetSpec(mode,item.triggerContext?.sourceLastKnown || item.card.originalCard);
  }
  if (item?.card?.ability?.attackOrOpponentSpellTargeted && !Array.isArray(item.chosenModes)) return {
    zone:'modes',hint:'choose one mode',modes:[
      'Deal 3 damage to each opponent',
      'Exile two cards and choose one to play through your next turn'
    ]
  };
  // EDHREC cluster 561 — Haunt exile trigger ("exile it haunting target creature").
  if (item?.card?.hauntTrigger) return hauntExileTargetSpec(item.card.originalCard || item.card);
  // EDHREC cluster 540 — an attach with two targets (Halvar, Blacksmith's
  // Talent): the Aura or Equipment, then the creature (engine/attachMoveShape.js).
  const attachPair=attachPairSpec(item);
  if(attachPair)return attachPair;
  return announcedTargetSpec(item?.card?.ability,item?.instanceId,item?.triggerContext?.sourceLastKnown||item?.card?.originalCard,item?.triggerContext);
};

const creatureCount=(state,side)=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(c.typeLine||'')).length;
// EDHREC cluster 309 — the lands of a basic type a player controls (Carpet of Flowers' Islands).
const landTypeCount=(state,side,type)=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut&&new RegExp(`\\b${type}\\b`,'i').test(c.typeLine||'')).length;
export const zoneTargetCandidates = (state,spec,controller) => {
  if (spec?.zone === 'modes') {
    const spent=spec.modeSource?usedTriggerModes(state,spec.modeSource):[];
    // EDHREC cluster 135 — a collapsed mode whose required target has no
    // candidate cannot be chosen (CR 603.3c).
    const aimable=index=>{const own=spec.modeTargetSpecs?.[index];
      return !own||own.min===0||own.optional||zoneTargetCandidates(state,own,controller).length>0;};
    return spec.modes.map((name,index)=>({instanceId:`mode_${index}`,name,typeLine:'Mode',modeIndex:index})).filter(c=>!spent.includes(c.modeIndex)&&aimable(c.modeIndex));
  }
  // EDHREC cluster 521 — "target spell or nonland permanent" (Commit's
  // picker and its copy's new target): the spells on the stack, never an
  // ability (each marked `onStack`), then the permanents of `types`.
  if (spec?.zone === 'spellOrPermanent') return [
    ...zoneTargetCandidates(state,{...spec,zone:'stack',legal:item=>(!spec.opponentOnly||item.controller!==controller)&&matchesCounterFilter(item,{any:true})},controller).map(c=>({...c,onStack:true})),
    ...zoneTargetCandidates(state,{...spec,zone:'battlefield'},controller)];
  if (spec?.zone === 'battlefield') {
    const statics=computeStatics(state),found=findPermanent(state,spec.sourceCard?.instanceId)?.card;
    const source=found&&(found.enteredAt??null)===(spec.sourceCard?.enteredAt??null)?found:spec.sourceCard;
    // EDHREC cluster 62 — "nonland permanent" / "permanent" type words and
    // "other" (the multi-target blink and phase-out on a trigger).
    const admitsType=(card,type)=>type==='permanent'?true:type==='nonland permanent'?!/\bland\b/i.test(effectiveTypeLine(card,statics))
      :type==='noncreature permanent'?!/\bcreature\b/i.test(effectiveTypeLine(card,statics)):new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(card,statics));
    // EDHREC cluster 302 — and only the seat the event named ("target creature that player controls", Alela).
    const legal=liveSeats(state).filter(side=>(!spec.opponentOnly||side!==controller)&&(!spec.ownSideOnly||side===controller)&&(!spec.targetSeat||side===spec.targetSeat)).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[]).filter(card=> !card.phasedOut &&
      !(spec.excludeSelf&&spec.sourceCard?.instanceId&&card.instanceId===spec.sourceCard.instanceId) &&
      (spec.sharedCreatureType||!spec.excludeIds?.includes(card.instanceId)) &&
      (spec.types ? spec.types.some(type=>admitsType(card,type)) : spec.legal(card,statics,state,controller,source)) &&
      // EDHREC cluster 276 — "with an even mana value" (zero is even; face down is zero).
      (!spec.evenManaValue||(card.faceDown||card.isFaceDown?0:spellManaValue({...card,xValue:0}))%2===0) &&
      // "a permanent that's one or more colors" (Ugin, Eye of the Storms): never a colorless one.
      (!spec.colored||cardColors(card,statics).size>0) &&
      canTarget(source,controller,card,side,statics)).map(card=>({...card,owner:side})));
    // EDHREC cluster 512 — "that share a creature type" (Secret Tunnel): with
    // picks made (`excludeIds`), a creature sharing a type with each of them;
    // before any, one sharing a type with another candidate.
    if(!spec.sharedCreatureType)return legal;
    const picks=(spec.excludeIds||[]).map(id=>findPermanent(state,id)?.card).filter(Boolean);
    const typeSets=new Map(),typesOf=c=>typeSets.get(c.instanceId)||typeSets.set(c.instanceId,new Set(creatureTypeNames(c,statics))).get(c.instanceId);
    const shares=(a,b)=>{const theirs=typesOf(b);return [...typesOf(a)].some(type=>theirs.has(type));};
    return legal.filter(card=>!spec.excludeIds?.includes(card.instanceId)&&(picks.length?picks.every(pick=>shares(card,pick)):legal.some(other=>other.instanceId!==card.instanceId&&shares(card,other))));
  }
  if (spec?.zone === 'damageTargets') {
    const statics = computeStatics(state);
    const live = findPermanent(state,spec.sourceCard?.instanceId)?.card;
    const source = live&&(live.enteredAt??null)===(spec.sourceCard?.enteredAt??null)?live:spec.sourceCard;
    // EDHREC cluster 120 — Fury's division names creatures and planeswalkers only.
    // EDHREC cluster 257 — "target opponent or planeswalker" (Collective
    // Defiance): opponents' faces and planeswalkers only.
    return [...(spec.permanentsOnly?[]:legalPlayerTargets(state,controller,spec.sourceCard).filter(side=>(!spec.opponentFaces||side!==controller)&&!spec.excludeIds?.includes(side))).map(side=>({instanceId:side,owner:side,name:labelFor(side),typeLine:'Player',isPlayerTarget:true})),
      // EDHREC cluster 307 — only the opponents' permanents (Dragonlord Atarka).
      // EDHREC cluster 554 (review) — "any other target" (Self-Destruct): not the creature already chosen (`excludeIds`).
      ...liveSeats(state).filter(side=>!spec.facesOnly&&(!spec.opponentOnly||side!==controller)).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[]).filter(card=>!card.phasedOut && !(spec.excludeCommanders&&card.isCommander) && !spec.excludeIds?.includes(card.instanceId) &&
        // EDHREC cluster 540 — "target permanent or player" (Ardenn): every permanent.
        // EDHREC cluster 544 — "any target" is a creature, player, planeswalker
        // or battle (CR 115.4); "creatures and/or planeswalkers" names no battle.
        (spec.anyPermanent||(spec.planeswalkersOnly?/\bplaneswalker\b/i:spec.creaturesOnly?/\bcreature\b/i:spec.permanentsOnly?/\b(?:creature|planeswalker)\b/i:/\b(?:creature|planeswalker|battle)\b/i).test(effectiveTypeLine(card,statics))) && canTarget(source,controller,card,side,statics))
        .map(card=>({...card,owner:side})))];
  }
  if (spec?.zone === 'players') return legalPlayerTargets(state,controller,spec.sourceCard)
    .filter(side => !spec.excludeIds?.includes(side) && (!spec.opponentOnly || side !== controller) && (!spec.ownSideOnly || side === controller) && (!spec.attackedThisTurn || Number(state.attackedWithThisTurn?.[side]) > 0))
    .map(side => ({instanceId:side,owner:side,name:labelFor(side),typeLine:'Player',isPlayerTarget:true}));
  if (spec?.zone === 'stack') return (state.stack || []).filter(item => item.instanceId !== spec.excludeStackId && (!spec.ownSideOnly || item.controller === controller) && (!spec.opponentOnly || item.controller !== controller) && spec.legal(item,null,state,controller))
    .map(item => ({ ...item.card, instanceId:item.instanceId, owner:item.controller }));
  if (spec?.zone !== 'graveyard') return [];
  // EDHREC cluster 532 — "that player's graveyard" (Tinybones, the
  // Pickpocket): only the seat the event named; with none named, no graveyard.
  const sides=spec.targetSeat!==undefined?liveSeats(state).filter(side=>side===spec.targetSeat):spec.ownSideOnly?[controller]:spec.opponentOnly?opponentsOf(state,controller):liveSeats(state);
  // EDHREC cluster 109 — a session that has already taken a card offers it no
  // more (`excludeIds`, the distinct grouped return and the graveyard X session).
  // CR 601.2a — a spell cast from the graveyard has left it before its targets
  // are chosen (601.2c): Dryad's Revival never returns itself.
  const spell=/\b(?:instant|sorcery)\b/i.test(spec.sourceCard?.typeLine||'')?spec.sourceCard.instanceId:null;
  return sides.flatMap(side=>(state[zoneKey(side,'Graveyard')]||[]).filter(card=>(!spell||card.instanceId!==spell)&&!spec.excludeIds?.includes(card.instanceId)&&spec.legal(card,null,state,controller)));
};
export const zoneTargetLegal = (state,spec,controller,id) =>
  zoneTargetCandidates(state,spec,controller).some(card=>card.instanceId===id);

// EDHREC cluster 512 — one creature type every permanent in `ids` has (a
// Changeling has each, CR 702.73a), read on the board as it is now.
export const shareCreatureType = (state,ids,statics=computeStatics(state)) => {
  const cards=ids.map(id=>findPermanent(state,id)?.card);
  return cards.length>0&&cards.every(Boolean)&&creatureTypeNames(cards[0],statics).some(type=>cards.every(c=>creatureTypeNames(c,statics).includes(type)));
};
// EDHREC cluster 512 — the human's two picks for Secret Tunnel, one at a time
// (the zone choice's sequenced session): the second spec is read with the
// first pick as its `excludeIds`.
export const sharedTypeTargetSteps = spec => [{...spec,min:1,max:1,hint:`${spec.hint} (1/2)`},
  {...spec,min:1,max:1,hint:'creature you control that shares a creature type with the first (2/2)'}];

// Give a graveyard card an object identity when an effect needs to follow
// that exact visit to the zone. Leaving the graveyard clears this stamp.
export const rememberGraveyardTarget=(state,id,stackItemId)=>{
  for(const side of liveSeats(state)){
    const key=zoneKey(side,'Graveyard'),target=state[key]?.find(c=>c.instanceId===id);
    if(!target)continue;
    const objectId=target.graveyardObjectId||`${stackItemId}:graveyard`;
    return {state:target.graveyardObjectId?state:{...state,[key]:state[key].map(c=>c===target?{...c,graveyardObjectId:objectId}:c)},objectId};
  }
  return {state,objectId:null};
};

// Targets are chosen before activation costs. Preserve this graveyard visit
// before a sacrifice/exile payment or any resulting trigger can move cards.
export const rememberAbilityGraveyardTarget=(state,item)=>{
 if(isUnearthAbility(item.card?.ability)){
  const remembered=rememberGraveyardTarget(state,item.card.originalCard.instanceId,item.instanceId);
  return {state:remembered.state,item:{...item,sourceGraveyardObjectId:remembered.objectId}};
 }
 if(!announcedTriggerSpec(item)?.graveyardIdentity)return {state,item};
 const remembered=rememberGraveyardTarget(state,item.targetCardId,item.instanceId);
 return {state:remembered.state,item:{...item,targetGraveyardObjectId:remembered.objectId}};
};

// These targets are announced while triggers are put on the stack, before
// priority. A required target with no candidates removes the trigger (603.3d).
// EDHREC cluster 413 — a divided-damage SPELL (Forked Bolt, Rolling Thunder,
// Fire Covenant) announces its targets and their division as it goes on the
// stack, the session a trigger's division uses (CR 601.2c-d: chosen as it is
// cast, before any player has priority). Its X is known by then.
const spellDivisionSpec = item => {
  if (!item?.card || item.card.isTrigger || item.card.isAbility) return null;
  const shape = spellDivisionShape(item.card);
  if (!shape) return null;
  const amount = spellDivisionAmount(shape, item.card), d = shape.division;
  if (item.damageTargetsDraft) return {zone:'damageDivision',amount,targets:item.damageTargetsDraft};
  return {zone:'damageTargets',min:Math.min(d.minTargets??1,amount),max:Math.min(d.maxTargets??amount,amount),sourceCard:item.card,dividedDamage:amount,
    hint:d.creaturesOnly?'creatures':d.permanentsOnly?'creatures and/or planeswalkers':'any targets',
    ...(d.permanentsOnly?{permanentsOnly:true}:{}),...(d.creaturesOnly?{creaturesOnly:true}:{})};
};
// A spell or an activated ability that waits in a saved match without the
// target it needs (savedAbilities.js): what its copy would be aimed at
// (copyTargets.js), one target or a fixed number of them.
const lateSpec = item => {
  const card=item.card,source=card.originalCard||card;
  const slots=copyTargetSlots({...item,targetCardId:null,targetCardIds:null,unannouncedTargetCount:1}),several=card.isAbility?null:graveyardVariableSpec(card);
  const spec=several?.min===several?.max&&several?.max>0?several:slots.length===1?slots[0].spec:null;
  if(!spec)return null;
  const effects=card.ability?.effects||compiledSpellEffects(card).flatMap(a=>a.effects||[]);
  return {...spec,zone:spec.zone||'battlefield',excludeStackId:item.instanceId,sourceCard:Number.isInteger(source.xValue)?{...source,xChosen:true}:source,...(aimedPolarity(effects)===POLARITY.GIFT?{beneficialTarget:true}:{})};
};
/** The announced session of a stack item: a trigger's, a divided-damage spell's, or that of one aimed late. */
export const announcedItemSpec = item => item?.card?.isTrigger ? announcedTriggerSpec(item) : spellDivisionSpec(item) || (item?.aimedLate ? lateSpec(item) : null);

export const announceZoneTargets = state => {
  // A spell is still resolving (`aimAfterSpell`): its triggers are aimed after it.
  if (state.spellResolving) return observeTargetEvents(state);
  if (!state.pendingZoneTarget && !(state.stack||[]).some(i=>!i.zoneTargetAnnounced&&announcedItemSpec(i))) return observeTargetEvents(state);
  const stack=[],unannounced=new Map();
  // Play report 2026-10-27 — a trigger removed here (CR 603.3c: no mode can
  // be chosen; 603.3d: no legal target) left without a word: the log said
  // Meren's end-step trigger was "pushed onto the Stack", and then the stack
  // was empty and nothing resolved. Each removal now says so as it happens;
  // a removed item is gone, so it is said once.
  const removed=[];
  const sourceName=item=>item.card?.originalCard?.name||item.card?.name;
  for (let item of state.stack||[]) {
    let spec=announcedItemSpec(item);
    if(spec?.zone==='damageDivision'){stack.push({...item,awaitingZoneTarget:true});continue;}
    if (spec?.zone === 'modes') {
      const legalModes=zoneTargetCandidates(state,spec,item.controller).map(c=>c.modeIndex);
      if(!legalModes.length){removed.push(`[Trigger] "${sourceName(item)}" has no legal mode and is removed from the Stack.`);continue;}
      if (seatIsHuman(state,item.controller)) {stack.push({...item,awaitingZoneTarget:true});continue;}
      const collapse=!!item.card.ability.collapseModes;
      // The preference may carry its target ({index,targetCardId}): a fight
      // mode is locked to the creature it was chosen for.
      const preferred=collapse&&setAnnouncedModePreference.fn?setAnnouncedModePreference.fn(state,item,legalModes):null;
      const preferredIndex=Number.isInteger(preferred)?preferred:preferred?.index;
      let modeIndex=Number.isInteger(preferredIndex)&&legalModes.includes(preferredIndex)?preferredIndex:item.card.ability.announcedModes ? item.card.ability.modes.findIndex((_,index)=>{
        if(!legalModes.includes(index))return false;
        const candidateSpec=collapse?spec.modeTargetSpecs?.[index]:announcedTriggerSpec({...item,chosenModes:[index]});
        return !candidateSpec || zoneTargetCandidates(state,candidateSpec,item.controller).some(c=>c.owner!==item.controller);
      }) : 0;
      // Only its own permanents to aim at (Hivespine Wolverine alone): a mode is chosen all the same (CR 603.3c).
      if (modeIndex<0) modeIndex=legalModes.find(index=>{const own=spec.modeTargetSpecs?.[index];return own?.prefersOwn||own?.beneficialTarget;})??legalModes[0];
      state=rememberTriggerMode(state,item,modeIndex);
      if(collapse){
        state={...state,logHistory:[...state.logHistory,`[Mode] ${labelFor(item.controller)} chooses “${item.card.ability.modes[modeIndex].text}” for "${item.card.originalCard?.name||item.card.name}".`]};
        item=collapseAnnouncedMode(item,modeIndex);
        const locked=preferredIndex===modeIndex&&preferred?.targetCardId?findPermanent(state,preferred.targetCardId)?.card:null;
        if(locked)item={...item,targetCardId:locked.instanceId,targetEnteredAt:locked.enteredAt??null};
      }else item={...item,chosenModes:[modeIndex],awaitingZoneTarget:false};
      spec=announcedTriggerSpec(item);
    }
    if (!spec || item.targetCardId || item.zoneTargetAnnounced) {stack.push(item);continue;}
    const candidates=zoneTargetCandidates(state,spec,item.controller);
    // "Exile two target permanents" with one on the battlefield cannot be put on the stack (CR 603.3d).
    if (!candidates.length||spec.min>candidates.length&&!spec.perOpponent&&spec.dividedDamage===undefined) {
      if(spec.dividedDamage!==undefined){stack.push(lockDamageDivision(item,[],spec.dividedDamage));continue;}
      if (spec.min===0) stack.push({...item,targetCardIds:[],zoneTargetAnnounced:true,awaitingZoneTarget:false});
      else {
        unannounced.set(item.instanceId,{...item,unannouncedTargetCount:spec.min??1});
        removed.push(`[Trigger] "${sourceName(item)}" has no legal target and is removed from the Stack.`);
      }
      continue;
    }
    if (seatIsHuman(state,item.controller)) stack.push({...item,awaitingZoneTarget:true});
    // EDHREC cluster 540 — an engine seat names both targets of an attach at once (attachPairPolicy).
    else if (spec.attachStep==='piece') {
      const hosts=zoneTargetCandidates(state,attachPairSpecs(item)[1],item.controller);
      stack.push({...item,...attachPairPolicy(state,item,candidates,hosts),zoneTargetAnnounced:true,awaitingZoneTarget:false});
    }
    else {
      // EDHREC cluster 133 — a flashback grant: the biggest card the seat can pay for now first.
      const budget=spec.preferAffordable?(state[zoneKey(item.controller,'Battlefield')]||[]).filter(c=>!c.tapped&&!c.phasedOut&&/\bland\b/i.test(c.typeLine||'')).length+
        Object.values(state[zoneKey(item.controller,'ManaPool')]||{}).reduce((n,v)=>n+(Number(v)||0),0):0;
      const fits=c=>Number((c.cmc||0)<=budget);
      // EDHREC cluster 245 — a tap (Elder Deep-Fiend) is wasted on a tapped permanent.
      // EDHREC cluster 424 — Meren of Clan Nel Toth: a card its counters return to the battlefield first.
      const counted=spec.elseHandOverCounters?Number(playerCountersOf(state,item.controller)[spec.elseHandOverCounters])||0:null;
      const returnsToField=c=>Number(counted!==null&&(c.cmc||0)<=counted);
      // EDHREC cluster 538 — a second soulshift of one death (Forked-Branch Garami) aims past the card its first took.
      const siblingAimed=item.card?.ability?.keyword==='soulshift'?new Set(stack.filter(i=>i.card?.ability?.keyword==='soulshift'&&
        i.card.originalCard?.instanceId===item.card.originalCard?.instanceId).map(i=>i.targetCardId)):null;
      // The seat an engine seat would burn (Viashino Pyromancer), as when a player alone is named.
      const face=spec.victimOf?edictVictim(state,spec.victimOf,candidates.map(c=>c.instanceId).filter(id=>id!==item.controller)):spec.preferSeat?chooseOpponent(state,item.controller,{purpose:spec.preferSeat,candidates:candidates.map(c=>c.instanceId).filter(id=>isSeatId(id)&&id!==item.controller)}):null;
      // A saved spell aimed late: the opponent such a spell would take as it resolves (`opponentsByPreference`), then turn order.
      const seats=item.aimedLate&&spec.zone!=='graveyard'?[chooseOpponent(state,item.controller,{purpose:'wipe'}),...opponentsOf(state,item.controller)]:null;
      const ranked = spec.provoke
        ? rankProvokeTargets(state, item, candidates)
        : [...candidates].sort((a,b)=>(face?Number(b.instanceId===face)-Number(a.instanceId===face):0)||(siblingAimed?Number(siblingAimed.has(a.instanceId))-Number(siblingAimed.has(b.instanceId)):0)||(counted!==null?returnsToField(b)-returnsToField(a):0)||(spec.preferAffordable?fits(b)-fits(a):0)||(spec.action==='tap'?Number(!!a.tapped)-Number(!!b.tapped):0)||
        (['stack','damageTargets','battlefield','players','spellOrPermanent'].includes(spec.zone)||spec.othersFirst?(spec.beneficialTarget?-1:1)*(Number(a.owner===item.controller)-Number(b.owner===item.controller)):0)||
        (seats?seats.indexOf(a.owner)-seats.indexOf(b.owner):0)||
        // EDHREC cluster 302 — the opponent with the most creatures (Geode Rager's goad).
        (spec.preferCreatures?creatureCount(state,b.owner)-creatureCount(state,a.owner):0)||
        (spec.preferLandType?landTypeCount(state,b.owner,spec.preferLandType)-landTypeCount(state,a.owner,spec.preferLandType):0)||(spec.preferHandSize?(state[zoneKey(b.owner,'Hand')]||[]).length-(state[zoneKey(a.owner,'Hand')]||[]).length:0)||(spec.preferGraveyardSize?(state[zoneKey(b.owner,'Graveyard')]||[]).length-(state[zoneKey(a.owner,'Graveyard')]||[]).length:0)||
        // EDHREC cluster 529 — the creature of the greatest power (Delina's copy attacks).
        (spec.preferPower?(Number(effectiveStats(state,b).power)||0)-(Number(effectiveStats(state,a).power)||0):0)||(b.cmc||0)-(a.cmc||0));
      // Round-3 game (2026-09-18) — the target a model seat named at cast
      // time for this entry trigger (the executor's entry hint) comes first
      // when it is a legal candidate; the policy's ranking decides the rest.
      const hint=item.triggerContext?.payload?.entryTargetHint;
      const hinted=hint?ranked.find(c=>c.instanceId===hint):null;
      const ordered=hinted?[hinted,...ranked.filter(c=>c!==hinted)]:ranked;
      // EDHREC cluster 139 — Terastodon: each target put into a graveyard
      // becomes its controller's 3/3 Elephant, so an opponent's land or cheap
      // permanent is a gift; only a nonland worth more than the token (mana
      // value 4 or more) is aimed at.
      const worthTargeting=c=>!spec.perCasualtyToken||(!/\bland\b/i.test(c.typeLine||'')&&(c.cmc||0)>=4);
      const aimed=spec.min===0 ? ordered.filter(c=>c===hinted||(worthTargeting(c)&&(spec.beneficialTarget?c.owner===item.controller:c.owner!==item.controller))) : ordered;
      // EDHREC cluster 276 — for each opponent, that opponent's best one.
      // EDHREC cluster 400 — past the targets it must choose, the "up to" ones
      // are aimed at the opposition only (Drakuseth's other two).
      // EDHREC cluster 413 — and a division's: never the seat's own beyond what it must choose.
      // EDHREC cluster 529 — under a total mana value cap, from any graveyard.
      // EDHREC cluster 536 — a shield on any target: what is about to die, else the seat's own face.
      // EDHREC cluster 540 — and only what the session's own policy would take (`aim`).
      const picks=spec.shieldTarget?[protectionAim(state,item.controller,candidates)].filter(Boolean):Number.isFinite(spec.totalManaValueMax)?fitTotalManaValue(spec,ordered)
        :(spec.perOpponent?onePerController(aimed):spec.aim?aimed.filter(c=>spec.aim(state,item,c)):aimed).slice(0,spec.max??1).filter((c,i)=>!(spec.amounts||spec.dividedDamage!==undefined&&!spec.dividedCounters)||i<(spec.min??1)||c.owner!==item.controller);
      // EDHREC cluster 110 — counters go to ONE creature, the seat's most
      // valuable other one (the ranking above), every counter on it.
      if(spec.dividedCounters){stack.push(lockDamageDivision(item,divisionTargets(picks.slice(0,1)),spec.dividedDamage));continue;}
      if(spec.dividedDamage!==undefined){const targets=divisionTargets(picks);stack.push(lockDamageDivision(item,targets,spec.dividedDamage,policyDamageDivision(state,targets,spec.dividedDamage)));continue;}
      const remembered=spec.graveyardIdentity?rememberGraveyardTarget(state,picks[0]?.instanceId,item.instanceId):{state};
      state=remembered.state;
      const fixedRefs=spec.kind==='fixedTargets'?fixedTargetsRefs(state,spec,picks.map(c=>c.instanceId),item.instanceId):null;
      if(fixedRefs)state=fixedRefs.state;
      stack.push({...item,targetCardId:picks[0]?.instanceId??null,...(spec.max!=null?{targetCardIds:picks.map(c=>c.instanceId)}:{}),
        ...(fixedRefs?{fixedTargetRefs:fixedRefs.refs}:{}),
        ...(spec.graveyardIdentity?{targetGraveyardObjectId:remembered.objectId}:{}),
        ...(spec.sameName||spec.entryIdentity?{targetEnteredAt:picks[0]?.enteredAt??null}:{}),zoneTargetAnnounced:true});
    }
  }
  const pending=stack.find(item=>item.awaitingZoneTarget);
  // CR 603.3d removes an ability lacking required targets, but abilities
  // caused by it triggering still use its last known information (608.2h).
  const remembered=stack.map(item=>{
    const instruction=item.card?.copyInstruction,original=unannounced.get(instruction?.original.instanceId);
    return original?{...item,card:{...item.card,copyInstruction:{...instruction,original}}}:item;
  });
  if(removed.length)state={...state,logHistory:[...(state.logHistory||[]),...removed]};
  return observeTargetEvents({...state,stack:remembered,pendingZoneTarget:pending?{
    controller:pending.controller,stackItemId:pending.instanceId,
    sourceCardName:pending.card.originalCard?.name||pending.card.name
  }:null});
};

export const chooseZoneTriggerTarget = (state,selection) => {
  const ids=Array.isArray(selection)?selection:[selection],id=ids[0];
  const pending=state.pendingZoneTarget;
  const item=(state.stack||[]).find(i=>i.instanceId===pending?.stackItemId);
  const spec=item&&announcedItemSpec(item);
  if(spec?.zone==='damageDivision')return state;
  if (!item || ids.length < (spec?.min??1) || ids.length > (spec?.max??1) || new Set(ids).size!==ids.length ||
      !ids.every(id=>zoneTargetLegal(state,spec,item.controller,id)) ||
      !perOpponentTargetsOk(state,spec,ids,zoneTargetCandidates(state,spec,item.controller).map(c=>c.owner)) ||
      !withinTotalManaValue(spec,zoneTargetCandidates(state,spec,item.controller).filter(c=>ids.includes(c.instanceId)))) return state;
  const target=zoneTargetCandidates(state,spec,item.controller).find(c=>c.instanceId===id);
  if(spec.dividedDamage!==undefined){
    const candidates=zoneTargetCandidates(state,spec,item.controller),targets=divisionTargets(ids.map(id=>candidates.find(c=>c.instanceId===id)));
    return announceZoneTargets({...state,stack:state.stack.map(i=>i!==item?i:targets.length>1?
      {...i,damageTargetsDraft:targets,awaitingZoneTarget:true}:lockDamageDivision(i,targets,spec.dividedDamage))});
  }
  // EDHREC cluster 540 — the first of an attach's two targets: kept on the
  // item, and the creature is asked next.
  if(spec.attachStep==='piece')return announceZoneTargets({...state,stack:state.stack.map(i=>i===item?{...i,attachPiece:{cardId:id,enteredAt:target?.enteredAt??null},awaitingZoneTarget:false}:i),
    logHistory:[...state.logHistory,`[Target] ${labelFor(item.controller)} targets "${target.name}" on the battlefield with "${pending.sourceCardName}".`]});
  const remembered=spec.graveyardIdentity?rememberGraveyardTarget(state,id,item.instanceId):{state};
  state=remembered.state;
  const fixedRefs=spec.kind==='fixedTargets'?fixedTargetsRefs(state,spec,ids,item.instanceId):null;
  if(fixedRefs)state=fixedRefs.state;
  if (spec.zone === 'modes') return announceZoneTargets({...rememberTriggerMode(state,item,target.modeIndex),stack:state.stack.map(i=>i===item?
    (i.card.ability?.collapseModes?collapseAnnouncedMode(i,target.modeIndex):{...i,chosenModes:[target.modeIndex],awaitingZoneTarget:false})
  :i),logHistory:[...state.logHistory,`[Mode] ${labelFor(item.controller)} chooses “${target.name}” for "${pending.sourceCardName}".`]});
  return announceZoneTargets({...state,stack:state.stack.map(i=>i===item?{
    ...i,targetCardId:id??null,...(spec.max!=null?{targetCardIds:ids}:{}),
    ...(fixedRefs?{fixedTargetRefs:fixedRefs.refs}:{}),
    ...(spec.graveyardIdentity?{targetGraveyardObjectId:remembered.objectId}:{}),
    ...(spec.sameName||spec.entryIdentity?{targetEnteredAt:target?.enteredAt??null}:{}),zoneTargetAnnounced:true,awaitingZoneTarget:false
  }:i),logHistory:[...state.logHistory,spec.max!=null
    ? `[Target] ${labelFor(item.controller)} chooses ${ids.length ? ids.map(id=>zoneTargetCandidates(state,spec,item.controller).find(c=>c.instanceId===id)?.name).join(', ') : 'no targets'} for "${pending.sourceCardName}".`
    : `[Target] ${labelFor(item.controller)} targets "${target.name}"${['players','damageTargets'].includes(spec.zone)?'':spec.zone==='stack'?' on the stack':spec.zone==='battlefield'?' on the battlefield':' in the graveyard'} with "${pending.sourceCardName}".`]});
};

export const linkedExileKey = source => `${source?.instanceId}:${source?.enteredAt??'initial'}`;

const divisionTargets = cards => cards.map(card=>({targetId:card.instanceId,name:card.name,controller:card.owner,
  isPlayerTarget:!!card.isPlayerTarget,targetEnteredAt:card.enteredAt??null}));

// EDHREC cluster 413 — an engine seat's division: each creature or
// planeswalker it aimed at gets what kills it, in the order it ranked them,
// and every target at least 1; what is left goes to a player, else the first.
const policyDamageDivision = (state,targets,amount) => {
  if(!targets.length)return [];
  const statics=computeStatics(state);
  const lethal=t=>{
    if(t.isPlayerTarget)return Infinity;
    const card=findPermanent(state,t.targetId)?.card;
    if(!card)return 1;
    if(/\bcreature\b/i.test(effectiveTypeLine(card,statics)))return Math.max(1,effectiveStats(state,card).toughness-(Number(card.damageMarked)||0));
    return Math.max(1,Number(normalizeCounters(card).loyalty)||1);
  };
  const out=targets.map(t=>({targetId:t.targetId,amount:1}));
  let left=amount-targets.length;
  targets.forEach((t,i)=>{if(!t.isPlayerTarget&&left>0){const more=Math.min(left,lethal(t)-1);out[i].amount+=more;left-=more;}});
  if(left>0){const sink=targets.findIndex(t=>t.isPlayerTarget);out[sink>=0?sink:0].amount+=left;}
  return out;
};

export const chooseDamageDivision = (state,answers) => {
  const req=state.pendingZoneTarget,item=state.stack?.find(i=>i.instanceId===req?.stackItemId),spec=item&&announcedItemSpec(item);
  if(spec?.zone!=='damageDivision'||!validDamageDivision(spec.targets,spec.amount,answers,{atMost:!!spec.atMost}))return state;
  const next=lockDamageDivision(item,spec.targets,spec.amount,answers);
  return announceZoneTargets({...state,stack:state.stack.map(i=>i===item?next:i),logHistory:[...state.logHistory,
    `[${spec.noun?'Counter':'Damage'} division] "${item.card.originalCard?.name||item.card.name}": ${answers.map(a=>`${a.amount} to ${spec.targets.find(t=>t.targetId===a.targetId).name}`).join(', ')}.`]});
};

/**
 * What triggers while an instant or sorcery resolves is put on the stack, and
 * aimed, once the spell has finished: the card is in its owner's graveyard by
 * then (CR 603.3, 608.2n), so Archaeomancer returned by Ghostly Flicker may
 * aim at the Flicker. `resolve` runs on a state that says so and gives back a
 * state; the outermost call aims what waits.
 */
export const aimAfterSpell = (state, card, resolve, { defer = false } = {}) => {
  if (!state || state.spellResolving || !card || card.isTrigger || card.isAbility || !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '')) return resolve(state);
  const open = { ...state, spellResolving: true }, after = resolve(open);
  if (after === open || !after?.spellResolving) return after === open ? state : after;
  const done = { ...after };
  delete done.spellResolving;
  // Its own triggers' order is asked first; the answer aims them (triggerOrder.js).
  return defer || done.pendingResolutionChoice?.resumeKey === 'triggerOrder' ? done : announceZoneTargets(done);
};
