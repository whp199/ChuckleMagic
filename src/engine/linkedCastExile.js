// A card paid as an exile cost is linked to one cast, never to a reused
// physical instance id. Leaving exile removes the link from that object.
import {allOf} from './seats';

export const linkedCastCard = (state,source) => source?.exileCostLink
  ? allOf(state||{},'Exile').find(c=>c.castCostExile===source.exileCostLink)||null : null;
