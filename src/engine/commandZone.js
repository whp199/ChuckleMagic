// The primary entry keeps the original save format. A second commander has
// its own presence and casting history; neither record is a battlefield copy.
export const commanderEntries = zone => zone
  ? [zone, ...(zone.additional || [])].filter(entry => entry.commander)
  : [];

export const commandersInZone = zone => commanderEntries(zone).filter(entry => entry.inZone);

export const commanderEntry = (zone, cardOrId) => {
  const id = typeof cardOrId === 'string' ? cardOrId : cardOrId?.instanceId;
  const name = typeof cardOrId === 'object' ? cardOrId?.name : null;
  return commanderEntries(zone).find(entry => id && entry.commander.instanceId === id)
    || (name ? commanderEntries(zone).find(entry => entry.commander.name === name) : null);
};

export const updateCommander = (zone, cardOrId, update) => {
  const entry = commanderEntry(zone, cardOrId);
  if (!entry) return zone;
  const changes = typeof update === 'function' ? update(entry) : update;
  if (entry === zone) return {...zone, ...changes};
  return {...zone, additional: zone.additional.map(other => other === entry ? {...other, ...changes} : other)};
};

export const commanderIdentity = zone => {
  const entries = commanderEntries(zone);
  if (!entries.length) return undefined;
  const colors = new Set(entries.flatMap(entry => entry.commander.colorIdentity || []));
  return ['W','U','B','R','G'].filter(color => colors.has(color));
};
