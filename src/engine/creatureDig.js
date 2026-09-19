import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { seatIsHuman, zoneKey, labelFor, findPermanent } from './seats';
import { CREATURE_TYPES, creatureTypeNames, creatureCardHasType } from './creatureTypeEffects';
import { registerResumer } from './resumers';

const kindredCounts = (state, controller) => {
  const statics = computeStatics(state);
  const counts = new Map();
  for (const card of state[zoneKey(controller, 'Battlefield')] || []) {
    if (card.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(card, statics))) continue;
    for (const type of creatureTypeNames(card, statics)) counts.set(type, (counts.get(type) || 0) + 1);
  }
  return counts;
};

const hornTop = (state, item) => {
  const snapshot = item.card.originalCard;
  const source = findPermanent(state, snapshot?.instanceId)?.card || item.triggerContext?.sourceLastKnown || snapshot;
  const top = state[zoneKey(item.controller, 'Library')]?.[0];
  return { top, matches: !!source?.chosenType && creatureCardHasType(top, [source.chosenType],computeStatics(state)) };
};

const finish = (state, item, kind, choice, ctx) => {
  let mutations = [];
  let description = 'declines';
  if (kind === 'kindredSummons' && CREATURE_TYPES.includes(choice)) {
    mutations = [{type:'REVEAL_CREATURE_TYPES', controller:item.controller, creatureTypes:[choice],
      amount:kindredCounts(state, item.controller).get(choice) || 0, to:'battlefield', shuffleLibrary:true}];
    description = `chooses ${choice}`;
  } else if (kind === 'revealSharedCreatureType' && choice === 0) {
    const subject = item.triggerContext?.subjectLastKnown || item.triggerContext?.subject;
    mutations = [{type:'REVEAL_CREATURE_TYPES', controller:item.controller, creatureTypes:creatureTypeNames(subject,computeStatics(state)),
      amount:1, to:'hand'}];
    description = 'reveals cards';
  } else if (kind === 'lookTopChosenCreature') {
    const { top, matches } = hornTop(state, item);
    description = 'looks at the top card and leaves it there';
    if (matches && choice === 0) {
      mutations = [{type:'MOVE_CARD',cardId:top.instanceId,to:'hand'}];
      description = `reveals ${top.name} and puts it into their hand`;
    }
  }
  const sourceName = item.card.originalCard?.name || item.card.name;
  return applyMutations({...state, stack:(state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory:[...state.logHistory, `[Choice] ${labelFor(item.controller)} ${description} for "${sourceName}".`]},
  mutations, item.controller, {...ctx, resolvingCard:item.card});
};

registerResumer('creatureDig', (request, ctx) => ({
  decide:() => null,
  settle:(state, answers) => {
    const index = answers.at(-1)?.answer;
    return finish(state, request.payload.item, request.payload.kind,
      request.payload.kind === 'kindredSummons' ? request.labels[index] : index, ctx);
  }
}));

export const resolveCreatureDig = (state, item, kind, ctx = {}) => {
  if (kind === 'lookTopChosenCreature' && !hornTop(state, item).top)
    return { handled: true, state: finish(state,item,kind,1,ctx) };
  if (!seatIsHuman(state, item.controller)) {
    const counts = kindredCounts(state, item.controller);
    const type = kind === 'kindredSummons' ? [...CREATURE_TYPES].sort((a,b) =>
      (counts.get(b)||0)-(counts.get(a)||0) || a.localeCompare(b))[0] : 0;
    return {handled:true, state:finish(state,item,kind,type,ctx)};
  }
  return {handled:true, requests:[{type:'chooseOne',who:item.controller,audience:item.controller,controller:item.controller,
    sourceCardName:item.card.originalCard?.name || item.card.name,min:1,max:1,
    ...(kind === 'kindredSummons' ? {choiceKind:'creatureType'} : {}),
    labels:kind === 'kindredSummons' ? CREATURE_TYPES : kind === 'lookTopChosenCreature'
      ? (hornTop(state,item).matches ? [`Reveal ${hornTop(state,item).top.name} and put it into your hand`, 'Leave it on top']
        : [`Leave ${hornTop(state,item).top.name} on top (not a creature of the chosen type)`])
      : ['Reveal cards for a matching creature', 'Do not reveal'],
    resumeKey:'creatureDig',remainingSeats:[],answers:[],payload:{item,kind}}]};
};
