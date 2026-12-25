// What a mana ability's sentence says beyond the plain "Add {G}": an amount
// the game sets, an "instead" with its condition, the colours it may be, and
// what else the ability does (CR 605.1a: an activated ability that could add
// mana and has no target is a mana ability, whatever else it does).
//
// A LEAF: imports nothing. services/rules.js asks it for every option it
// mints, the statics scan for what it must stamp, and the compiler for which
// lines are mana abilities.

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const NUMBER = Object.keys(WORDS).join('|');
/** A line without its reminder text (a line cut at its last ")" leaves one open). */
export const withoutReminder = (text) => String(text || '').replace(/[‘’]/g, "'").replace(/\s*\([^)]*\)/g, '').replace(/\s*\([^)]*$/, '').trim();

const INSTEAD = /^add ([^.]+)\. if ([^.]+?), (?:instead add ([^.]+)|add ([^.]+?) instead)(?:\.|$)\s*(.*)$/i;
/**
 * "Add {C}. If you control an Urza's Mine and an Urza's Power-Plant, add
 * {C}{C}{C} instead." → { base, condition, instead, rest }: two whole effects
 * and the condition that picks one, or null.
 */
export const manaInstead = (effect) => {
  const m = withoutReminder(effect).match(INSTEAD);
  if (!m) return null;
  const whole = clause => `Add ${clause}.${m[5] ? ` ${m[5]}` : ''}`;
  // "add two mana of any one color instead" of one of any type names that type.
  return { base: whole(m[1]), condition: m[2].trim(), instead: whole(m[3] || m[4]), rest: m[5] };
};

// Sentences that limit the ability or its mana, not something it does.
const LIMITS = [
  /^spend this mana only\b/i, /^this mana can't be spent to cast (?:a )?non[a-z]+ spells?$/i, /^activate (?:only|no more than)\b/i,
  /^(?:if|when) (?:any of )?(?:that|this) mana is spent\b/i, /^(?:if|when) you spend this mana\b/i,
  /^until end of turn, you don't lose this mana\b/i
];
const PAIN = /^this (?:artifact|land|creature|permanent) deals \d+ damage to you$/i;
const SHED = /^remove an? [\w+/-]+ counter from this (?:artifact|land|creature|permanent)$/i;
// "Put a charge counter on this artifact. Add X mana …" (Empowered Autogenerator).
const COUNTER_FIRST = /^put an? ([\w+/-]+) counter on this (?:artifact|land|creature|permanent)\.\s+(?=add\b)/i;

/** The counter an ability puts on its own source before it adds, and the text from "Add" on. */
export const counterBeforeMana = (effect) => {
  const text = withoutReminder(effect), m = text.match(COUNTER_FIRST);
  return m ? { counter: m[1].toLowerCase(), sentence: m[0].trim(), effect: text.slice(m[0].length) } : null;
};

/**
 * What the ability does besides adding mana ("You gain 2 life.", "Put a nest
 * counter on this creature."), or ''. Damage to its controller and a counter
 * taken off the source have their own place on a mana option (`pain`, `shed`).
 */
export const manaRiderText = (effect) => {
  const first = counterBeforeMana(effect);
  const text = first ? first.effect : withoutReminder(effect);
  if (!/^add\b/i.test(text)) return first ? first.sentence : '';
  const instead = manaInstead(text);
  const tail = instead ? instead.rest : text.replace(/^add [^.]*(?:\.|$)\s*/i, '');
  const kept = [];
  let limit = false;
  tail.split(/(?<=\.)\s+/).map(s => s.trim()).filter(Boolean).forEach(sentence => {
    const bare = sentence.replace(/\.$/, '');
    // "… copy that spell. You may choose new targets for the copy." is one rider of the spent mana.
    if (limit && /^you may choose new targets for the copy$/i.test(bare)) return;
    limit = LIMITS.some(re => re.test(bare));
    if (!limit && !PAIN.test(bare) && !SHED.test(bare)) kept.push(sentence);
  });
  return [first?.sentence, ...kept].filter(Boolean).join(' ');
};

/** The amount a mana sentence leaves to the game ("where X is …", "for each …", "equal to …"), or null. */
export const manaAmountDefinition = (clause) => {
  const text = withoutReminder(clause).replace(/\.$/, '');
  const m = text.match(/\bwhere x is (.+)$/i) || text.match(/^(?:add )?\{[wubrgc]\} (for each .+)$/i) ||
    text.match(/^(?:add )?an amount of \{[wubrgc]\} equal to (.+)$/i);
  return m ? m[1].replace(/^for each /i, '').trim().toLowerCase() : null;
};

/**
 * The colours a mana sentence allows: { n, palette | among, different } for
 * "two mana in any combination of {U}, {B}, and/or {R}", "two mana of
 * different colors" and "one mana of any color among legendary creatures and
 * planeswalkers you control"; null for any other sentence.
 */
export const manaPalette = (clause) => {
  const text = withoutReminder(clause).replace(/\.$/, '');
  const combination = text.match(new RegExp(`^(${NUMBER}|\\d+) mana in any combination of (colou?rs|(?:\\{[wubrg]\\}, )*\\{[wubrg]\\},? and/or \\{[wubrg]\\})$`, 'i'));
  if (combination) return { n: WORDS[combination[1].toLowerCase()] ?? Number(combination[1]),
    palette: /^colou?rs$/i.test(combination[2]) ? ['W', 'U', 'B', 'R', 'G'] : combination[2].match(/[wubrg](?=\})/gi).map(c => c.toUpperCase()) };
  if (/^two mana of different colou?rs$/i.test(text)) return { n: 2, palette: ['W', 'U', 'B', 'R', 'G'], different: true };
  const among = text.match(/^one mana of any colou?r among (.+)$/i);
  if (among) return { n: 1, among: among[1].toLowerCase() };
  return null;
};

/**
 * Does the printed line say it uses the stack all the same? "(Activate only as
 * an instant.)" is the reminder of an ability that adds mana and is no mana
 * ability (Chromatic Sphere, Millikin): it moves a card nobody has seen.
 */
export const usesStackAnyway = (card, clause, strip) => String(card?.rulesText || '').split('\n')
  .some(line => STACK_REMINDER.test(line) && strip(line) === clause);
export const STACK_REMINDER = /\(activate only as an instant\b/i;
