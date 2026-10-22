// The order an engine seat sheds the cards of its hand in, least useful
// first: surplus lands once it has enough, then the most expensive spells
// (least likely to be castable soon), then the lands it still needs. Mirrors
// the mulligan bottoming logic. Moved out of mutations.js's DISCARD applier
// (EDHREC cluster 528) so a discard COST that leaves a choice among cards of
// one mana value (Kozilek, the Great Distortion) gives up the same card a
// forced discard would.
import { zoneKey } from './seats';

const isLand = (c) => (c.typeLine || '').toLowerCase().includes('land');

export const shedOrder = (state, side, hand) => {
  const landsInPlay = (state?.[zoneKey(side, 'Battlefield')] || []).filter(isLand).length;

  // 0.4.4 A2 — surplus is measured against the HAND as well as the
  // board. The old rule was board-only ("shed lands once you have
  // 5+ in play, otherwise keep every land"), which was harmless
  // while this only ran on a forced discard, and became visibly
  // wrong the moment the cleanup discard made it run every turn: an
  // AI holding one land in play, seven lands in hand and three
  // spells pitched all three spells and kept all seven lands.
  //
  // A land you cannot play for four more turns is not a resource,
  // it is a card. Keep enough to hit the next few drops — the ones
  // already in play count toward that — and everything past that is
  // surplus, shed before any spell.
  // A straight partition rather than a comparator, because the rule
  // is an ORDER of three groups and not a per-pair comparison —
  // expressing it as a sort needed a cap and a concat to stop a
  // flooded hand pitching its whole mana base.
  const lands = hand.filter(isLand);
  const spells = hand.filter(c => !isLand(c));

  // How many lands are worth holding: enough to keep hitting drops,
  // counting what is already in play. Nothing, once flooded.
  const landsWanted = landsInPlay >= 5 ? 0 : Math.max(0, 4 - landsInPlay);
  const surplusLands = lands.slice(0, Math.max(0, lands.length - landsWanted));
  const keptLands = lands.slice(surplusLands.length);

  return [
    ...surplusLands,                                       // shed first
    ...[...spells].sort((a, b) => (b.cmc || 0) - (a.cmc || 0)),
    ...keptLands                                           // last resort
  ];
};
