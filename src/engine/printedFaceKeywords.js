// "Choose first strike, vigilance, or lifelink" (Angelic Skirmisher), "put a
// flying, lifelink, or +1/+1 counter on it" (Reluctant Role Model): a keyword
// the text names, but on no line that lists what the card has (CR 702.1),
// belongs to something else.
const NAMED_KEYWORDS=/^(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance|defender|shroud|fear|intimidate|skulk|shadow|horsemanship|wither|infect)$/i;
const withoutMentioned = (words,text) => {
  if (!words.some(word=>NAMED_KEYWORDS.test(word))) return words;
  const lines=(text || '').replace(/\([^)]*\)/g,'').split('\n').map(line=>line.split(/[,;]/).map(part=>part.trim().toLowerCase()));
  const starts=(part,word)=>part===word||part.startsWith(`${word} `);
  const listed=word=>lines.some(parts=>!parts[0].includes(' — ')&&(NAMED_KEYWORDS.test(parts[0])||words.some(first=>starts(parts[0],first.toLowerCase())))&&parts.some(part=>starts(part,word)));
  return words.filter(word=>!NAMED_KEYWORDS.test(word)||listed(word.toLowerCase())||
    !lines.some(parts=>parts.some(part=>new RegExp(`\\b${word}\\b`,'i').test(part))));
};

const GIVEN = new Set(['flying','first strike','double strike','deathtouch','haste','hexproof','indestructible','lifelink','menace','reach','shroud','trample','vigilance']);
// Scryfall keywords describe the whole card. Remove keywords positively
// identified only on another face, preserving keywords with no printed name.
export const keywordsForFace = (raw,index=0) => {
  const all=raw.keywords || [];
  if (!raw.card_faces?.length) return withoutMentioned(all,raw.oracle_text);
  const mentions=(text,word)=>new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'i').test(text || '');
  // EDHREC cluster 547 — a face that only names the keyword's COUNTER ("put a
  // lifelink counter on it", Sorin, Ravenous Neonate; "a deathtouch counter",
  // Grist, the Plague Swarm) does not have the keyword its other face prints.
  const own=(raw.card_faces[index]?.oracle_text || '').replace(/\b([a-z]+(?: [a-z]+)?) counters?\b/gi,' ');
  const other=raw.card_faces.filter((_,i)=>i!==index).map(f=>f.oracle_text || '').join('\n');
  // Nor does a face that gives the keyword to something else have it: "create a … Spider creature token with reach"
  // (Peter Parker), "Enchanted creature has lifelink" (Ancestor's Embrace). A creature's own stands in a keyword line.
  const prints=word=>own.replace(/\([^)]*\)/g,'').split('\n').some(line=>line.split(/[,;]/).some(part=>part.trim().replace(/^and /i,'').toLowerCase().startsWith(word.toLowerCase())));
  return withoutMentioned(all.filter(word=>!mentions(other,word)||(GIVEN.has(word.toLowerCase())?prints(word):mentions(own,word))),raw.card_faces[index]?.oracle_text);
};
