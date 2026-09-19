// CR 122.1b / 613.7c: same-kind counters share the newest placement timestamp.
export const KEYWORD_COUNTERS = new Set(['flying','first strike','double strike','deathtouch','decayed','exalted','haste','hexproof','indestructible','lifelink','menace','reach','shadow','trample','vigilance']);
export const counterKeywordsOf = card => Object.entries(card?.counters||{}).filter(([kind,n])=>n>0&&KEYWORD_COUNTERS.has(kind)).map(([kind])=>kind);
