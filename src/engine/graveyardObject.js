// EDHREC cluster 133 — a card that leaves a graveyard is a new object (CR
// 400.7): the stamps that belonged to its time there come off — its
// graveyard identity, a flashback granted until end of turn (Snapcaster Mage,
// Past in Flames) and a cast window from the graveyard (Emry). One helper, so
// every departure (a move, a mass return, a shuffle, a tuck) strips the same
// set; a stale stamp would otherwise let the card be cast again later.
export const leaveGraveyard = card => {
  if (!card) return card;
  const clean = { ...card };
  delete clean.graveyardObjectId;
  delete clean.graveyardArrivalId;
  delete clean.graveyardFromBattlefieldTurn;
  delete clean.flashbackGrant;
  // EDHREC cluster 242 — mayhem's discard stamp is this graveyard object's.
  delete clean.discardedTurn;
  if (clean.castPermission?.zone === 'graveyard') delete clean.castPermission;
  return clean;
};
