import { askEachSeat, ask } from './requests';
import { registerResumer } from './resumers';
import { liveSeats, seatIsHuman, zoneKey, labelFor, isEliminated } from './seats';
import { applyMutations } from './mutations';
import { runStateBasedActions } from './sba';
import { evaluateCondition, modalMutations, soleModalClause } from './abilities';

const KEY = 'handRenewal';
// EDHREC cluster 278 — Moon-Circuit Hacker's discard happens "unless this
// creature entered this turn" (the shape's `discardIf`, read as it resolves).
const lootDiscards = (state, item, shape) => !shape.discardIf ||
  evaluateCondition(state, shape.discardIf, item.controller, item.card.originalCard || item.card);
const callbacks = (item, shape, ctx) => ({
  decide: (state, seat) => {
    const size = (state[zoneKey(seat, 'Hand')] || []).length;
    const count = shape.draw === 'discarded' ? Math.max(0, size - (shape.drawMinus || 0)) : shape.draw;
    // EDHREC — Wheel of Fortune: nobody is asked; every seat discards and draws.
    if (shape.mandatory) return 0;
    if (!seatIsHuman(state, seat)) {
      const librarySize = (state[zoneKey(seat, 'Library')] || []).length;
      // EDHREC cluster 423 — Kwain's draw takes no discard: a seat draws while
      // its library keeps a card back.
      if (shape.drawOnly) return librarySize > count ? 0 : 1;
      return count > 0 && librarySize >= count && (shape.loot || count >= size) ? 0 : 1;
    }
    return ask({ type:'chooseOne', who:seat, audience:seat, controller:item.controller,
      sourceCardName:item.card.originalCard?.name || item.card.name, min:1, max:1,
      labels:shape.drawOnly ? [`Draw ${count === 1 ? 'a card' : `${count} cards`}${shape.gain ? ` and gain ${shape.gain} life` : ''}`, 'Do not draw'] :
        shape.loot ? [`Draw ${count === 1 ? 'a card' : `${count} cards`}${lootDiscards(state, item, shape) ? ', then discard a card' : ''}`, 'Do not draw'] :
        [`Discard your hand (${size}) and draw ${count} card${count === 1 ? '' : 's'}`, 'Keep your hand'],
      resumeKey:KEY, remainingSeats:[], answers:[], payload:{ item, shape } });
  },
  settle: (state, answers) => {
    const selected = answers.filter(a => a.answer === 0 && !isEliminated(state, a.seat)).map(a => ({
      // EDHREC cluster 181 — Dark Deal: "that many cards minus one".
      controller:a.seat, amount:shape.draw === 'discarded' ? Math.max(0, (state[zoneKey(a.seat, 'Hand')] || []).length - (shape.drawMinus || 0)) : shape.draw
    }));
    const popped = { ...state, stack:(state.stack || []).filter(i => i.instanceId !== item.instanceId),
      logHistory:[...(state.logHistory || []), ...answers.map(a =>
        `[Choice] ${labelFor(a.seat)} ${a.answer === 0 ? (shape.drawOnly ? 'draws' : shape.loot ? 'draws then discards' : shape.mandatory ? `discards their hand and draws ${shape.draw === 'discarded' ? `that many${shape.drawMinus ? ` minus ${shape.drawMinus}` : ''}` : shape.draw}` : 'discards and redraws') : 'keeps their hand'} for "${item.card.originalCard?.name || item.card.name}".`)] };
    // EDHREC — a SPELL (Wheel of Fortune) is filed as it resolves; a trigger
    // or ability item has nothing to file, as before.
    const resolvingCard = item.card?.isTrigger || item.card?.isAbility ? null : item.card;
    if (shape.loot) {
      // EDHREC — the draw is the shape's (Mask of Memory draws two); the
      // discard is always one card.
      // EDHREC cluster 534 — The Celestus's life comes first, drawn or not.
      const next = applyMutations(popped, [
        ...(shape.gainFirst ? [{ type:'CHANGE_LIFE', target:item.controller, amount:shape.gainFirst }] : []),
        ...(selected.length ? [
          { type:'DRAW_CARDS', controller:item.controller, amount:shape.draw },
          ...(lootDiscards(state, item, shape) ? [{ type:'DISCARD', controller:item.controller, amount:1 }] : [])
        ] : [])
      ], item.controller, { ...ctx, resolvingCard:null, deferStateBasedActions:true });
      if (next.pendingDiscardRequest) return { ...next, pendingDiscardRequest:{ ...next.pendingDiscardRequest,
        sourceName:item.card.originalCard?.name || item.card.name, audience:item.controller,
        remainingSeats:[], answers:[], resumeKey:'optionalLootDiscard', payload:{ controller:item.controller } } };
      return runStateBasedActions(next);
    }
    // EDHREC cluster 423 — Kwain, Itinerant Meddler: each player who chose
    // draws, then each of them gains the life.
    if (shape.drawOnly) return runStateBasedActions(applyMutations(popped, [
      ...selected.filter(r => r.amount > 0).map(r => ({ type:'DRAW_CARDS', ...r })),
      ...(shape.gain ? selected.map(({ controller }) => ({ type:'CHANGE_LIFE', target:controller, amount:shape.gain })) : [])
    ], item.controller, { ...ctx, resolvingCard, deferStateBasedActions:true }));
    // All choices precede all discards. Draws then happen in APNAP order;
    // state-based losses wait for the whole resolving ability to finish.
    // EDHREC cluster 423 — Snort: then its damage to each opponent who
    // discarded their hand this way.
    const source = item.card.originalCard || item.card;
    // EDHREC cluster 423 — Will of the Jeskai: the later chosen modes, after
    // the renewal and before the spell is filed.
    const modal = shape.thenModes?.length ? soleModalClause(item.card) : null;
    return runStateBasedActions(applyMutations(popped, [
      { type:'DISCARD_HANDS', subjects:selected.map(({ controller }) => ({ controller })) },
      ...selected.filter(r => r.amount > 0).map(r => ({ type:'DRAW_CARDS', ...r })),
      ...(modal ? modalMutations(modal, shape.thenModes, { controller:item.controller, sourceCard:item.card, state:popped }) : []),
      ...(shape.damageRenewers ? selected.filter(r => r.controller !== item.controller).map(r => ({ type:'CHANGE_LIFE', target:r.controller,
        amount:-shape.damageRenewers, isDamage:true, sourceCard:source, sourceSide:item.controller })) : [])
    ], item.controller, { ...ctx, resolvingCard, deferStateBasedActions:true }));
  }
});

registerResumer(KEY, (request, ctx) => callbacks(request.payload.item, request.payload.shape, ctx));
registerResumer('optionalLootDiscard', (request, ctx) => ({
  decide:() => [],
  settle:(state, answers) => {
    const controller = request.payload.controller;
    const hand = state[zoneKey(controller, 'Hand')] || [];
    const ids = [...new Set(answers.flatMap(a => a.answer || []))];
    if (ids.length !== Math.min(1, hand.length) || ids.some(id => !hand.some(c => c.instanceId === id))) {
      return { ...state, pendingDiscardRequest:request };
    }
    return applyMutations(state, [{ type:'DISCARD', controller, amount:1, cardIds:ids }], controller, ctx);
  }
}));

export const resolveHandRenewal = (state, item, shape, ctx = {}) => {
  const walk = askEachSeat(state, shape.audience === 'all' ? liveSeats(state) : [item.controller], {
    ...callbacks(item, shape, ctx), resumeKey:KEY, controller:item.controller
  });
  return walk.request ? { handled:true, requests:[walk.request] } : { handled:true, state:walk.state };
};
