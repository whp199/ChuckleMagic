// The mana cost an exile cast permission charges INSTEAD of the card's mana
// cost, or null for the printed cost: a foretold card's foretell cost (EDHREC
// cluster 212) and an airbended card's {2} (cluster 216, `altCost`). A leaf,
// read by both cast paths, the priority scan, the practice AI and the prompt.
export const AIRBEND_COST = '{2}';

export const permissionCastCost = card => card?.castPermission?.foretell || card?.castPermission?.altCost || null;
