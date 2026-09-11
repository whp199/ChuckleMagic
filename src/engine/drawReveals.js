import {seatIsHuman, zoneKey, labelFor} from './seats';
import {computeStatics, hasLostAllAbilities} from './statics';
import {extraTriggerTimes} from './replacements';
import {afterStackPush} from './priorityCore';

export const MIRACLE_LINE = /^Miracle ((?:\{[^}]+\})+)\.?$/i;
export const EISENHORN_REVEAL = /^You may reveal the first card you draw each turn as you draw it\. Whenever you reveal an instant or sorcery card this way, create Cherubael, a legendary 4\/4 black Demon creature token with flying\.?$/i;
const lines = card => String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(s => s.trim());
export const miracleCost = card => lines(card).map(s => s.match(MIRACLE_LINE)?.[1]).find(Boolean) || null;
export const hasFirstDrawReveal = card => lines(card).some(s => EISENHORN_REVEAL.test(s));

// These offers are made while drawing, before any later draw or instruction.
// Their sources and trigger multipliers are captured at that moment.
export const firstDrawOffers = (state, controller, card, makeId) => {
  const statics = computeStatics(state), cost = miracleCost(card);
  return [
    ...(cost ? [{kind:'miracle', source:card, cost, copies:1}] : []),
    ...(state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut &&
      !hasLostAllAbilities(statics, c) && hasFirstDrawReveal(c)).map(source => ({
      kind:'eisenhorn', source, copies:1 + extraTriggerTimes(state, source, controller, {type:'reveal', controller}, statics)
    }))
  ].map(offer => ({...offer, triggerIds:Array.from({length:offer.copies}, () => makeId('draw_reveal'))}));
};

export const drawRevealRequest = data => {
  const offer = data.offers[data.index];
  return {type:'resolutionChoice', kind:'options', controller:data.controller, who:data.controller, audience:data.controller,
    sourceCardName:offer.source.name, choiceNote:`Your first draw this turn is ${data.card.name}.`,
    labels:[offer.kind === 'miracle' ? `Reveal ${data.card.name} for Miracle ${offer.cost}` : `Reveal ${data.card.name} for ${offer.source.name}`,
      'Keep the card private'], min:1, max:1, resumeKey:'firstDrawReveal', remainingSeats:[], answers:[], payload:data};
};

export const applyDrawRevealAnswer = (state, data, accept) => {
  const offer = data.offers[data.index], key = zoneKey(data.controller, 'Hand');
  const live = (state[key] || []).find(c => c.instanceId === data.card.instanceId && c.drawObjectId === data.card.drawObjectId);
  if (!live || !accept) return {...state, logHistory:[...(state.logHistory || []),
    `[Draw] ${labelFor(data.controller)} keeps their first draw private${offer.kind === 'miracle' ? '' : ` for "${offer.source.name}"`}.`]};
  const triggers = offer.kind === 'miracle' || /\b(?:instant|sorcery)\b/i.test(live.typeLine || '') ? offer.triggerIds.map(instanceId => ({
    instanceId, controller:data.controller, isTrigger:true,
    card:{instanceId:instanceId + '_card', name:`${offer.source.name} — ${offer.kind === 'miracle' ? 'Miracle' : 'Cherubael'}`,
      typeLine:'Triggered Ability', manaCost:'', isTrigger:true, originalCard:offer.source,
      rulesText:offer.kind === 'miracle' ? `You may cast the revealed card for its miracle cost ${offer.cost}.` :
        'Create Cherubael, a legendary 4/4 black Demon creature token with flying.',
      drawReveal:{kind:offer.kind, cardId:live.instanceId, drawObjectId:live.drawObjectId, cost:offer.cost || null}}
  })) : [];
  const next = {...state, [key]:state[key].map(c => c !== live ? c : {...c,
    drawRevealIds:[...(c.drawRevealIds || []), ...triggers.map(i => i.instanceId)]}),
    stack:[...(state.stack || []), ...triggers], logHistory:[...(state.logHistory || []),
      `[Draw] ${labelFor(data.controller)} reveals "${live.name}" for "${offer.source.name}"${triggers.length ? `; ${triggers.length} triggered ability(s) wait on the Stack` : ''}.`]};
  return triggers.length ? afterStackPush(next) : next;
};

export const offerFirstDraw = (state, controller, card, remainingDraws, makeId) => {
  const offers = firstDrawOffers(state, controller, card, makeId);
  if (!offers.length) return state;
  const key = zoneKey(controller, 'Hand');
  const drawn = {...card, drawObjectId:makeId('drawn')};
  let next = {...state, [key]:state[key].map(c => c === card ? drawn : c)};
  const data = {controller, card:drawn, offers, index:0, remainingDraws, continuations:[]};
  if (seatIsHuman(state, controller)) return {...next, pendingResolutionChoice:drawRevealRequest(data)};
  for (let index = 0; index < offers.length; index++) next = applyDrawRevealAnswer(next, {...data, index},
    offers[index].kind === 'miracle' || /\b(?:instant|sorcery)\b/i.test(card.typeLine || ''));
  return next;
};

export const sameDrawnCard = (state, controller, record) =>
  (state[zoneKey(controller, 'Hand')] || []).find(c => c.instanceId === record.cardId && c.drawObjectId === record.drawObjectId);

export const isDrawRevealed = (state, card) => (card?.drawRevealIds || []).some(id =>
  (state.stack || []).some(i => i.instanceId === id));
