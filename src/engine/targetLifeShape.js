export const targetLifeClause = (card, line) => {
  const name = String(card?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(line || '').trim().match(new RegExp(`^Spells your opponents cast that target (?:this creature|${name || '(?!)'}) cost an additional (\\d+) life to cast\\.?$`, 'i'));
  return match ? Number(match[1]) : null;
};
