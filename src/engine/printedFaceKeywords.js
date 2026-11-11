// Scryfall keywords describe the whole card. Remove keywords positively
// identified only on another face, preserving keywords with no printed name.
export const keywordsForFace = (raw,index=0) => {
  const all=raw.keywords || [];
  if (!raw.card_faces?.length) return all;
  const mentions=(text,word)=>new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'i').test(text || '');
  // EDHREC cluster 547 — a face that only names the keyword's COUNTER ("put a
  // lifelink counter on it", Sorin, Ravenous Neonate; "a deathtouch counter",
  // Grist, the Plague Swarm) does not have the keyword its other face prints.
  const own=(raw.card_faces[index]?.oracle_text || '').replace(/\b([a-z]+(?: [a-z]+)?) counters?\b/gi,' ');
  const other=raw.card_faces.filter((_,i)=>i!==index).map(f=>f.oracle_text || '').join('\n');
  return all.filter(word=>!mentions(other,word)||mentions(own,word));
};
