// EDHREC cluster 162 — a leaf registry. The mana reader (services/rules.js)
// asks a mana ability's board restriction ("Activate only if you control
// three or more artifacts") with the compiler and the activation gate, which
// abilities.js hands in as it loads. A leaf, so neither side's import changes
// the module graph's order (tests that mock the event bus depend on it), and
// either side may load first.
let readers = null;
export const setManaRestrictionReaders = next => { readers = next; };
export const manaRestrictionReaders = () => readers;
