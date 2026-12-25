// The person's window for "sacrifice …": what the engine asked, parked on the
// game. The window reads its cards again from these fields, so whatever the
// asking read them with has to be here too — "another permanent" (Korvold,
// Fae-Cursed King) keeps the source out, "with the greatest power" (Crackling
// Doom) only the greatest in.
export const parkedSacrifice = (request, poolSize, resolvingCard = null) => {
  const { payload } = request, most = (n) => (Number.isFinite(n) ? Math.min(n, poolSize) : null);
  return {
    sourceCardName: request.sourceCardName,
    filter: request.filter || 'creature',
    // EDHREC — the nontoken pool (Accursed Marauder) and the parked
    // SPELL to file (Blasphemous Edict) travel with the request.
    ...(request.nontoken ? { nontoken: true } : {}),
    ...(request.exceptId ? { exceptId: request.exceptId } : {}),
    ...(request.greatest ? { greatest: request.greatest } : {}),
    // EDHREC cluster 480 — the life its controller gains from what was sacrificed.
    ...(request.gainGreatestPower ? { gainGreatestPower: true, gainController: request.gainController } : {}),
    // EDHREC cluster 316 — the riders the asked seat receives (Vraska's Fall, Ob Nixilis).
    ...(request.poison > 0 ? { poison: request.poison } : {}),
    ...(request.lifeLoss > 0 ? { lifeLoss: request.lifeLoss } : {}),
    ...(resolvingCard || payload?.after?.length || payload?.returnAfter ? { payload: {
      ...(resolvingCard ? { resolvingCard } : {}),
      // EDHREC cluster 139 — the return after it, and whose (Rise of the Witch-king).
      ...(payload?.returnAfter ? { returnAfter: payload.returnAfter, controller: payload.controller } : {}),
      // EDHREC cluster 136 — Kefka's transform after the sacrifice.
      ...(payload?.after?.length ? { after: payload.after } : {}) } } : {}),
    keep: most(request.keep),
    sacrifice: most(request.sacrifice)
  };
};
