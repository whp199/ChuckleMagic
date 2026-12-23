// The remark an AI seat makes with its decision, or '' when the remark gives
// away a card only that seat can see: its hand, a card it hid face down, its
// library.
//
// The line is dropped whole. Rewriting it to "my card" would tell the table a
// real name had been there.
//
// A claim is dropped whether it is true or not. "I have Counterspell ready"
// used to be dropped only when the seat held one, so every such line that did
// reach the table was a bluff, and everyone could know it.
//
// `view` is the seat's own view, in which it is the seat "ai" (`viewFor`).

import { validateAiAction } from './aiValidation';
import { applyAiAction } from '../engine/aiExecutor';
import { refusedOnly } from '../engine/tapPlan';
import { hiddenCardsIn, namesAny, publicNamesIn, secretNames, tableNames } from './hiddenInfo';

// The board once the seat has made its first play that goes through. That card
// is on the stack or the battlefield for everyone to read, so the seat may
// announce it. Later plays wait for the first to resolve and may yet be
// refused, so they are not public.
const afterFirstPlay = (view, actions, ctx) => {
  let state = view;
  for (const action of actions || []) {
    if (!action || action.type === 'PASS_PHASE') continue;
    const checked = validateAiAction(state, action);
    if (!checked.ok) continue;
    const result = applyAiAction(state, checked.action, ctx);
    if (!result?.state || refusedOnly(state, result)) continue;
    state = result.state;
    if (action.type !== 'TAP_CARD' && action.type !== 'PLAY_LAND') break;
  }
  return state;
};

// ─── A claim to have a card ─────────────────────────────────────────────────

// No list of every card's name is at hand, so a name is a run of capitalised
// words: "Counterspell", "Swords to Plowshares", "Ashnod's Altar".
const NAME = String.raw`["'*]*(\p{Lu}[\p{L}'-]*(?:,?\s+(?:(?:of|the|and|to|in|for|a|from|with|at|on|by)\s+){0,2}\p{Lu}[\p{L}'-]*)*)`;
const FILL = String.raw`(?:(?:a|an|the|one|two|three|four|another|more|only|just|still|got|my|this|that|your|no|not|even|also|both|real|second|spare|copy|copies|of|card|called|named|hand|full|with|up|on|onto|back)\s+){0,4}`;
const HAVE = String.raw`(?:have|had|hold|held|holding|keep|kept|keeping|got|draw|drew|drawn|cast|casting|play|playing|find|found|need|want|topdeck(?:ed)?|represent(?:ing)?|untap)`;
const CLAIMS = [
  // "I have Counterspell", "I do not have Counterspell", "I will cast Murder".
  String.raw`(?<![\p{L}])(?:I|I'm|I've|I'd|I'll|[Ww]e|[Ww]e've)\s+(?:[a-z']+\s+){0,3}?${HAVE}\s+${FILL}${NAME}`,
  String.raw`(?<![\p{L}])(?:I've|I'd|I'll)\s+${FILL}${NAME}`,
  // "Mind my Lightning Bolt", "My next draw is Murder", "In my hand: Murder".
  String.raw`(?<![\p{L}])[Mm]y\s+(?:[a-z]+\s+){0,2}?${NAME}`,
  String.raw`(?<![\p{L}])[Mm]y\s+(?:[a-z]+\s+)?(?:hand|grip|draw|card|cards|deck|library)\b[^.!?]*?\s${NAME}`,
  // "Counterspell is in my hand", "Murder awaits", "Settle the Wreckage up my sleeve".
  String.raw`(?<![\p{L}])${NAME}["'*]*\s+(?:[a-z]+\s+){0,3}?(?:my (?:hand|grip|sleeve|deck|library)|in hand|awaits?|waits|waiting|ready|next|coming)(?![\p{L}])`,
  // The same without its "I": "Holding Counterspell.", "Here comes Murder", "Next turn: Damnation", "Walk into Fog", "Is it Counterspell?"
  String.raw`(?:^|[.!?;:,\u2013\u2014-]\s+)(?:(?:[Ss]till |[Jj]ust |[Aa]nd |[Bb]ut )?(?:[Hh]olding|[Gg]ot|[Hh]ave|[Dd]rew|[Kk]eeping|[Rr]epresenting)|[Hh]ere comes|[Tt]ime for|[Nn]ext(?: turn| up)?[:,]|[Ww]alk into|[Ii]s it|[Dd]o you (?:smell|fear)|[Yy]ou fear|[Pp]laying around|[Tt]hink)\s+${FILL}${NAME}`,
  // "Counterspell? I wish I had one."
  String.raw`(?<![\p{L}])${NAME}["'*]*[.!?,;:—–-]+\s*(?:I|I'm|I've|I'd|I'll)\s+(?:[a-zI']+\s+){0,3}?${HAVE}\s+(?:one|two|another|some|none|any)(?=\s*[.!?,]|\s+(?:ready|waiting|in|here|for)\b)`
].map(source => new RegExp(source, 'gu'));
const NOT_A_NAME = /^(?:I|I'm|I've|I'd|I'll|My|We|You|Your|They|He|She|The|A|An|And|But|So|No|Not|Yes|This|That|These|Those|It|If|What|Now|Then|Here|There|All|Good|Fine|Go|Come|Death|Everything|Everyone|Nothing|Something|Patience|Commander|Planeswalkers?|Combat|Priority|Mana|Upkeep)$/;

const words = (text) => ` ${String(text).toLowerCase().replace(/'s(?![\p{L}])/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** Does the line say the seat has, wants or lacks a named card that nobody can see? `known`: every name on the table. */
const claimsCard = (line, known) => {
  const text = line.replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"');
  const seen = [...known].map(words);
  const open = (name) => NOT_A_NAME.test(name) || seen.some(n => n.includes(words(name)));
  return CLAIMS.some(re => [...text.matchAll(re)].some(m => {
    const name = m[1].replace(/^(?:I|I'm|I've|And|But|So|The|A|An|No|Yes|Then|Now)\s+(?=\p{Lu})/u, '');
    return !open(name) && !name.split(/\s+and\s+|,\s+/).every(open);
  }));
};

export const seatRemark = (view, text, actions = [], ctx = {}) => {
  const line = String(text ?? '').trim();
  if (!line || !view) return line;
  const own = hiddenCardsIn(view).filter(({ card, seat, zone }) => (zone === 'Exile'
    ? card.hiddenBy === 'ai' || card.castPermission?.by === 'ai'
    : seat === 'ai')).map(h => h.card);
  const secret = secretNames(view, own), people = tableNames(view);
  const gives = (known) => namesAny(line, secret.filter(n => !known.has(n.toLowerCase()))) || claimsCard(line, [...known, ...people]);
  if (!gives(publicNamesIn(view))) return line;
  try {
    return gives(publicNamesIn(afterFirstPlay(view, actions, ctx))) ? '' : line;
  } catch {
    return '';
  }
};
