import { hasKeyword } from '../services/rules';
import {splitSecondProblem} from './splitSecond';
import {combatDeclarationProblem} from './declarationWindow';
import { computeStatics, hasLostAllAbilities, castForbiddenBySource } from './statics';
import { effectiveTypeLine } from './replacements';
import { labelFor } from './seats';
import { zoneKey, liveSeats, opponentsOf } from './seats';
import {FRENZY_TIMING,BEFORE_BLOCKERS_CAST_TIMING,COMBAT_CAST_TIMING,BEFORE_COMBAT_DAMAGE_TIMING,OPPONENT_LOST_LIFE_CAST,DECLARE_BLOCKERS_CAST_TIMING,DECLARE_ATTACKERS_CAST_TIMING} from './frenzyShape';
import {normalizeStep,isCombatStep,turnOrdinal} from './phases';
import {printedFlashCost} from './flashCost';
import { printedFlashBehold, beholdCandidates } from './behold';
import {resolutionCastAllowed} from './resolutionCastPermission';
import { cardColors } from './colors';
import { sneakWindowOpen } from './sneak';
import { epicLockReason } from './epic';
import { offeringAvailable } from './offering';
import { rememberRules } from './rememberedReads';

// EDHREC — the three refusals castForbiddenBySource can name, as the rules
// line every cast site logs.
const castForbiddenReason=({name,controller,why,scope,self,mv,cardName,lands})=>{
 const who=labelFor(controller);
 // EDHREC cluster 505 — Reflector Mage's name lock.
 if(why==='nameLock')return `${who}'s ${name}: you can't cast spells named "${cardName}" until ${who}'s next turn.`;
 // EDHREC cluster 132 — the printed cast limits.
 if(why==='limit'&&scope==='nonartifact')return `${who}'s ${name}: you have cast a nonartifact spell this turn and can't cast another.`;
 if(why==='limit')return `${who}'s ${name}: you can't cast more than one ${scope==='noncreature'?'noncreature ':scope==='nonPhyrexian'?'non-Phyrexian ':''}spell each turn.`;
 if(why==='sorcery')return `${who}'s ${name}: you can cast spells only any time you could cast a sorcery (your own main phase, with an empty stack).`;
 if(why==='evenMv')return `${who}'s ${name}: you can't cast spells with even mana value (this one is ${mv}).`;
 // EDHREC cluster 522 — Lavinia, Azorius Renegade.
 if(why==='landMv')return `${who}'s ${name}: you can't cast noncreature spells with mana value greater than the number of lands you control (this one is ${mv}; you control ${lands}).`;
 // Grafdigger's Cage names the zones; Drannith Magistrate leaves only the hand.
 if(why==='zone'&&scope)return `${who}'s ${name}: you can't cast spells from ${scope==='library'?'your library':'a graveyard'}.`;
 if(why==='zone')return `${who}'s ${name}: you can't cast spells from anywhere other than your hand.`;
 // EDHREC cluster 260 — Megatron, Tyrant.
 if(why==='combat')return `${who}'s ${name}: you can't cast spells during combat.`;
 // EDHREC cluster 109 — the seat's own lock (Conduit of Worlds).
 if(why==='lock'&&self)return `${name}: you can't cast additional spells this turn.`;
 if(why==='lock')return `${who}'s ${name}: you can't cast ${scope==='noncreature'?'noncreature ':scope==='creature'?'creature ':''}spells this turn.`;
 return `${who}'s ${name}: you can't cast spells during ${who}'s turn.`;
};

// EDHREC cluster 549 — Open the Way: the X chosen may not exceed the players
// still in the game, checked as X is announced (CR 601.2b).
const X_PLAYERS_CAP=/^X can['’]t be greater than the number of players in the game\.?$/i;
export const xPlayersCapClause=card=>X_PLAYERS_CAP.test(String(card?.rulesText||'').trim());
// EDHREC cluster 550 — has `side` been attacked this step: a creature attacking
// that player, or a planeswalker that player controls (CR 506.3)? The record
// the declaration keeps (attackers.js attackedThisStep) answers even when the
// attacker has since left combat; a creature attacking now answers too.
const beingAttacked=(state,side)=>(state?.attackedThisStep?.turn===turnOrdinal(state)&&state.attackedThisStep.ordinal===(state.combatOrdinal||1)&&
 (state.attackedThisStep.attackedSeats||[]).includes(side))||liveSeats(state).some(seat=>(state[zoneKey(seat,'Battlefield')]||[]).some(c=>c?.attacking&&!c.phasedOut&&
 // An attack on a permanent is on its controller only for a planeswalker: a
 // battle's attacker carries its protector as `attackingPlayer`.
 (c.attackingWalkerId?(state[zoneKey(side,'Battlefield')]||[]).some(p=>p.instanceId===c.attackingWalkerId&&/\bplaneswalker\b/i.test(p.typeLine||'')):c.attackingPlayer===side)));
export const printedCastTimingProblem=(card,state,side=null,castFrom=null)=>{
 if(/\bland\b/i.test(card?.typeLine||''))return 'A land cannot be cast as a spell. Play it as a land instead.';
 if(side&&state){const epic=epicLockReason(state,side);if(epic)return epic;}
 // CR 205.4e — a legendary instant or sorcery needs a legendary creature or planeswalker of its caster's.
 if(side&&state&&/\blegendary\b.*\b(?:instant|sorcery)\b/i.test(card?.typeLine||'')){
  const statics=computeStatics(state);
  if(!(state[zoneKey(side,'Battlefield')]||[]).some(c=>!c.phasedOut&&/\blegendary\b/i.test(effectiveTypeLine(c,statics))&&/\b(?:creature|planeswalker)\b/i.test(effectiveTypeLine(c,statics))))
   return `"${card.name}" is legendary: you can cast it only if you control a legendary creature or planeswalker.`;
 }
 if(card?.xChosen&&state&&String(card.rulesText||'').split('\n').some(line=>X_PLAYERS_CAP.test(line.trim()))&&Number(card.xValue)>liveSeats(state).length)
  return `X can't be greater than the number of players in the game (${liveSeats(state).length}).`;
 const split=splitSecondProblem(state);if(split)return split;
 // Play report 2026-10-27 — CR 509.1: nothing is cast while a block
 // declaration is owed (engine/declarationWindow.js); a cast offered during
 // a resolution (cascade, discover) carries its own timing permission.
 const owed=combatDeclarationProblem(state,side);if(owed&&!resolutionCastAllowed(state,card,side))return owed;
 // EDHREC cluster 552 — a cast by sneak only in its caster's declare blockers step (engine/sneak.js).
 if(card?.sneaked&&state?.currentPhase&&!sneakWindowOpen(state,side))return 'Sneak: cast this spell for its sneak cost only during your declare blockers step, once blockers are declared.';
 // EDHREC — "Your opponents can't cast spells during your turn." (Kutzil,
 // Malamet Exemplar; Grand Abolisher's spell half), Drannith Magistrate's
 // hand-only rule and the turn's cast locks (Silence): asked of every cast
 // site that names its caster. A site that knows where the cast comes from
 // passes `castFrom`; the rest are answered from the card's zone.
 if(side){const forbid=castForbiddenBySource(state,side,card,castFrom);
  if(forbid)return castForbiddenReason(forbid);}
 // EDHREC cluster 436 — "unless an opponent lost life this turn" (Rakdos, Lord of Riots).
 if(side&&state&&String(card?.rulesText||'').split('\n').some(line=>OPPONENT_LOST_LIFE_CAST.test(line.trim()))&&
  !opponentsOf(state,side).some(seat=>(Number(state.lifeLostThisTurn?.[seat])||0)>0))
  return 'Cast this spell only if an opponent lost life this turn.';
 // EDHREC cluster 130 — "only during combat on your turn" (Savage Beating).
 const combatOnly=String(card?.rulesText||'').split('\n').map(line=>line.trim().match(COMBAT_CAST_TIMING)).find(Boolean);
 if(combatOnly&&state?.currentPhase){
  const own=/^your$/i.test(combatOnly[1]);
  if(!isCombatStep(normalizeStep(state.currentPhase))||(side&&(state.activePlayer===side)!==own))
   return `Cast this spell only during combat on ${own?'your':"an opponent's"} turn.`;
 }
 // EDHREC cluster 542 — Illusionist's Gambit: the declare blockers step of an opponent's turn.
 if(state?.currentPhase&&String(card?.rulesText||'').split('\n').some(line=>DECLARE_BLOCKERS_CAST_TIMING.test(line.trim()))&&
  (normalizeStep(state.currentPhase)!=='declareBlockers'||(side&&state.activePlayer===side)))
  return "Cast this spell only during the declare blockers step on an opponent's turn.";
 // EDHREC cluster 550 — the declare attackers step, and (Harsh Justice,
 // Heavy Fog) only while a creature attacks the caster or a planeswalker
 // the caster controls in it.
 const attackersOnly=String(card?.rulesText||'').split('\n').map(line=>line.trim().match(DECLARE_ATTACKERS_CAST_TIMING)).find(Boolean);
 if(attackersOnly&&state?.currentPhase){
  if(normalizeStep(state.currentPhase)!=='declareAttackers')return attackersOnly[1]?"Cast this spell only during the declare attackers step and only if you've been attacked this step.":'Cast this spell only during the declare attackers step.';
  if(attackersOnly[1]&&!(side&&beingAttacked(state,side)))return "Cast this spell only if you've been attacked this step.";
 }
 // EDHREC cluster 382 — Berserk: any step of the turn before its combat damage step.
 if(state?.currentPhase&&String(card?.rulesText||'').split('\n').some(line=>BEFORE_COMBAT_DAMAGE_TIMING.test(line.trim()))&&
  !['untap','upkeep','draw','main1','beginCombat','declareAttackers','declareBlockers'].includes(normalizeStep(state.currentPhase)))
  return 'Cast this spell only before the combat damage step.';
 if(!String(card?.rulesText||'').split('\n').some(line=>FRENZY_TIMING.test(line.trim())||BEFORE_BLOCKERS_CAST_TIMING.test(line.trim())))return null;
 return ['upkeep','draw','main1','beginCombat','declareAttackers'].includes(normalizeStep(state.currentPhase))?null:
  'Cast this spell before combat or during combat before the declare blockers step begins.';
};

// Standing permissions only. A triggered/activated permission has a duration
// and must be granted by its resolving ability instead of by this reader
// (the turn's grant is `state.flashThisTurn`, below). Returns the scope:
// 'spells', one type word ('creature', 'noncreature', 'artifact',
// 'enchantment'), or a list of type/subtype words joined by ' and ' any one
// of which the spell's type line must carry (Sigarda's Aid: 'aura and
// equipment').
export const flashPermissionClause = card => {
  // Reminder text may follow the sentence ("(You may cast them any time you could cast an instant.)", Hypersonic Dragon).
  const text = String(card?.rulesText || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  // EDHREC cluster 176 — and "colorless spells and artifact spells"
  // (Liberator), "legendary spells and artifact spells" (Gandalf the White).
  // EDHREC cluster 455 — a colour AND a type ("green creature spells", Yeva,
  // Nature's Herald): the scope "green+creature", both read.
  // EDHREC cluster 459 — "Creature cards you own that aren't on the
  // battlefield have flash." (Teferi, Mage of Zhalfir): its creature spells.
  if (/^Creature cards you own that aren'?t on the battlefield have flash\.$/i.test(text)) return 'creature';
  const colored = /^You may cast (white|blue|black|red|green) (creature|artifact|enchantment|instant|sorcery|planeswalker) spells as though they had flash\.$/i.exec(text);
  if (colored) return `${colored[1].toLowerCase()}+${colored[2].toLowerCase()}`;
  const match = /^You may cast (spells|(?:[\w-]+(?: spells)?(?:,? (?:and|or) )?)+ spells) (?:as though they had flash|any time you could cast an instant)\.$/i.exec(text);
  if (!match) return null;
  const words = match[1].toLowerCase().replace(/ spells/g, '').split(/,? (?:and|or) |, /).filter(w => w && w !== 'spells');
  return words.length ? words.join(' and ') : 'spells';
};

// EDHREC cluster 335 — "Any player may cast Sliver spells as though they had
// flash." (Quick Sliver): a permission for every player, read off any
// battlefield. Returns the creature type, lowercased.
export const anyPlayerFlashClause = card => {
  // EDHREC cluster 459 — and every spell (Tidal Barracuda): 'spells'.
  if (/^Any player may cast spells as though they had flash\.$/.test(String(card?.rulesText || '').trim())) return 'spells';
  const m = /^Any player may cast ([A-Z][a-z]+) spells as though they had flash\.$/.exec(String(card?.rulesText || '').trim());
  return m ? m[1].toLowerCase() : null;
};

// Does a permission scope admit a spell of this type line? A `non<word>`
// scope excludes that word; a list admits any of its words.
// EDHREC cluster 176 — "colorless" is read off the card's colours, not its type line.
const scopeAdmits = (scope, type, card = null) => scope === 'spells' || scope.split(' and ').some(word =>
  // EDHREC cluster 455 — "green+creature": a green creature spell.
  word.includes('+') ? word.split('+').every(part => ['white', 'blue', 'black', 'red', 'green'].includes(part)
    ? !!card && cardColors(card).has(part) : new RegExp(`\\b${part}\\b`, 'i').test(type))
  // CR 700.6: an object is historic if it is legendary, an artifact, or a Saga (Raff Capashen).
  : word === 'historic' ? /\b(?:legendary|artifact|saga)\b/i.test(type)
  : word === 'colorless' ? !!card && cardColors(card).size === 0
    : /^non/.test(word) ? !new RegExp(`\\b${word.slice(3)}\\b`, 'i').test(type) : new RegExp(`\\b${word}\\b`, 'i').test(type));

// EDHREC — Necromancy's "You may cast this spell as though it had flash."
// The second sentence, when printed, is the cleanup-step sacrifice a cast at
// a time a sorcery couldn't have been cast owes (castPayment.js stamps the
// timing, enterBattlefield records the departure, cleanupStep.js collects it).
export const SELF_FLASH_LINE = /^You may cast this spell as though it had flash\.(\s+If you cast it any time a sorcery couldn'?t have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step\.)?$/i;
export const selfFlashClause = card => {
  const line = String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(l => l.trim()).find(l => SELF_FLASH_LINE.test(l));
  return line ? { cleanupSacrifice: /sacrifices it at the beginning of the next cleanup step/i.test(line) } : null;
};
const flashPermissions = rememberRules(text => text.split('\n').map(line => flashPermissionClause({ rulesText: line })).filter(Boolean));
const anyPlayerFlashes = rememberRules(text => text.split('\n').map(line => anyPlayerFlashClause({ rulesText: line })).filter(Boolean));
export const hasInstantTimingPermission = (card, state, side) => {
  const type = String(card?.typeLine || '');
  if (/\bland\b/i.test(type)) return false;
  if (/\binstant\b/i.test(type) || hasKeyword(card, 'flash') || selfFlashClause(card)) return true;
  // EDHREC — Borne Upon a Wind / Emergence Zone: "You may cast spells this
  // turn as though they had flash." The applier's per-seat flag for the turn.
  if (state?.flashThisTurn?.[side]) return true;
  // EDHREC cluster 132 — Teferi, Time Raveler's +1, until the seat's next turn.
  if ((state?.flashUntilNextTurn || []).some(g => g.seat === side && scopeAdmits(g.scope, type))) return true;
  const sources = (state?.[zoneKey(side, 'Battlefield')] || []).filter(source =>
    !source.phasedOut && flashPermissions(source).some(scope => scopeAdmits(scope, type, card)));
  const shared = liveSeats(state || {}).flatMap(seat => state?.[zoneKey(seat, 'Battlefield')] || []).filter(source =>
    !source.phasedOut && anyPlayerFlashes(source).some(kind => kind === 'spells' || new RegExp(`\\b${kind}\\b`, 'i').test(type)));
  if (!sources.length && !shared.length) return false;
  const statics = computeStatics(state);
  return [...sources, ...shared].some(source => !hasLostAllAbilities(statics, source));
};

// EDHREC cluster 552 — and a cast by sneak, in its window, whatever its type.
// EDHREC cluster 562 — and a cast by offering (CR 702.48a: "as though it had flash").
export const canCastAtInstantSpeed=(card,state,side)=>hasInstantTimingPermission(card,state,side)||(!!card?.sneaked&&sneakWindowOpen(state,side))||
 (!!card?.offered&&offeringAvailable(card,state,side))||
 (!!printedFlashCost(card)||!!(printedFlashBehold(card)&&beholdCandidates(state,side,printedFlashBehold(card),{excludeCardId:card?.instanceId,statics:state?computeStatics(state):null}).all.length))&&!/\bland\b/i.test(card?.typeLine||'');

// Choose the ordinary cost whenever a separate timing permission suffices.
// A cast offered during resolution supplies its own timing permission.
export const requiredFlashCost=(card,state,side)=>{
 const extra=printedFlashCost(card);
 if(!extra||!state?.currentPhase||hasInstantTimingPermission(card,state,side)||resolutionCastAllowed(state,card,side))return null;
 const sorceryWindow=state.activePlayer===side&&['main1','main2'].includes(normalizeStep(state.currentPhase))&&!(state.stack||[]).length;
 return sorceryWindow?null:extra;
};

export const requiredFlashBehold=(card,state,side)=>{
 const flash=printedFlashBehold(card);
 if(!flash||!state?.currentPhase||hasInstantTimingPermission(card,state,side)||resolutionCastAllowed(state,card,side))return null;
 const sorceryWindow=state.activePlayer===side&&['main1','main2'].includes(normalizeStep(state.currentPhase))&&!(state.stack||[]).length;
 return sorceryWindow?null:flash;
};
