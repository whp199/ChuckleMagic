// Triggers with a module of their own: each reads its whole phrase by its own
// shape, sees what it waits for itself, and puts the ability on the stack. The
// event bus must not fire them a second time, and the trigger-phrase check
// (abilityTriggers.js unreadTriggerWords) has nothing left to ask of them.
import {selfTapDamage,selfTapAbility,selfManaTapToken,selfManaTapAbility,observedTapType,manaTapWatcher,attachedTapType,attachedManaTapType,emblemTapType} from './tappedTriggerShape';
import {sharedExileAbility} from './sharedExileShape';
import {suspendGraveyardObserver} from './suspend';
import {graveyardCollectorAbility} from './graveyardCollectorShape';
import {graveyardArrivalEffect} from './graveyardTriggerShape';
import {sacrificeArchiveAbility} from './sacrificeArchiveShape';
import {equippedAbilityCopyOf,activationCopyOf,hasOpposingEntryCopy} from './stackCopies';
import {ROOM_TRIGGER} from './dungeons';

/** Is this ability put on the stack by a module of its own, never by the bus? */
export const deliveredElsewhere = (card, ability) => {
  // Tap records capture this compiled ability through every payment and tap path.
  if(selfTapDamage(ability)||selfTapAbility(ability,card)||selfManaTapToken(ability)||selfManaTapAbility(ability)||observedTapType(ability)||manaTapWatcher(ability)||attachedTapType(ability)||attachedManaTapType(ability))return true;
  if(ability.sacrificeReturn)return true;
  if(ability.graveyardPile)return true;
  if(ability.firstDrawReveal)return true;
  if(ability.sharedExileTop&&sharedExileAbility(card))return true;
  if(ability.suspendGraveyard&&suspendGraveyardObserver(card))return true;
  if(ability.graveyardCollector&&graveyardCollectorAbility(card))return true;
  if(graveyardArrivalEffect(ability))return true;
  // EDHREC cluster 127 — a card's own "put into a graveyard from anywhere" trigger (observeGraveyardArrivals).
  if(ability.selfGraveyardArrival)return true;
  if(ability.sacrificeArchive&&sacrificeArchiveAbility(card))return true;
  if(hasOpposingEntryCopy(ability?.raw))return true;
  if(equippedAbilityCopyOf(ability?.raw))return true;
  if(activationCopyOf(ability?.raw))return true;
  return false;
};

/** Is every word of its phrase claimed by the module it belongs to (a dungeon's room, an emblem's tap watch)? */
export const phraseOfItsOwn = (card, ability) => ability?.trigger === ROOM_TRIGGER || !!emblemTapType(ability) || deliveredElsewhere(card, ability);
