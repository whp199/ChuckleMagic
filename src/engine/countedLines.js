// Where ten or more entries of the log say the same, one entry names their
// number: a thousand attackers of one name are not a thousand lines.

const MANY = 10;

/** `lines`, with ten or more in a row that say the same as one line and their number. */
export const countedLines = (lines) => {
  const out = [];
  for (let i = 0, end; i < lines.length; i = end) {
    end = i + 1;
    while (end < lines.length && lines[end] === lines[i]) end++;
    if (end - i >= MANY) out.push(`${lines[i]} (${end - i} times)`); else out.push(...lines.slice(i, end));
  }
  return out;
};

/** `names` for one line, in their order: one that is there ten times or more is there once, with its number. */
export const countedNames = (names) => {
  const times = new Map(), said = new Set();
  for (const name of names) times.set(name, (times.get(name) || 0) + 1);
  return names.filter(name => times.get(name) < MANY || !said.has(name) && said.add(name))
    .map(name => (times.get(name) < MANY ? name : `${times.get(name)} × ${name}`));
};
