// A process that does nothing but save, for safe-store-kill.test.js to kill:
// a match of about 3 MB and a library of twelve decks, over and over, through
// the store the app ships. After each pair is on the disk it prints its number.
const fs = require('fs');
const { makeStores, matchText, libraryText } = require('./save-stores.cjs');

const { match, decks } = makeStores(process.argv[2]);

(async () => {
  const before = await match.read();
  let n = before.contents ? JSON.parse(before.contents).number : 0;
  fs.writeSync(1, 'ready\n');
  for (;;) {
    n += 1;
    const done = await Promise.all([match.write(matchText(n)), decks.write(libraryText(n))]);
    if (done.some(one => !one.ok)) throw new Error(done.map(one => one.error).join(' / '));
    fs.writeSync(1, `${n}\n`);
  }
})().catch(err => {
  fs.writeSync(2, `${err.stack}\n`);
  process.exit(1);
});
