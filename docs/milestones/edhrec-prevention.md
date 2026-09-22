# EDHREC cluster 118 — the prevention family

Second cluster past the fixed top 1,000, from the live top-3,000 survey:
damage prevention beyond Fog. Everything meets damage in the one replacement
layer (`replaceDamageAmount`), combat and noncombat alike, so marked damage,
life totals, lifelink and the damage triggers all read the prevented amount.

**Static lines** (`STATIC_PREVENTION` in replacements.js, collected like
Losheel's and known to `hasReplacementEffect`, so the audit credits them):

- "Prevent all damage that would be dealt to attacking creatures you control"
  (Iroas, God of Victory) and its combat-only form (Dolmen Gate);
- "Prevent all damage that would be dealt to you" (Glacial Chasm);
- "Prevent all noncombat damage that would be dealt to other creatures you
  control" (Crystal Barricade);
- "Prevent all combat damage that would be dealt to and dealt by this
  creature" (Fog Bank), and the to-only form;
- "Combat damage can't be prevented" (Frenzied Baloth) and "Combat damage that
  would be dealt by creatures you control can't be prevented" (Questing
  Beast), beside the existing "Damage can't be prevented" (Sunspine Lynx, now
  credited).

**This-turn spells** (the resolved prevention records learn "all damage" and
a source filter):

- "Prevent all damage that would be dealt this turn by creatures your
  opponents control" (Obscuring Haze);
- "Prevent all combat damage that would be dealt this turn by non-Spider /
  non-Elf creatures" (Arachnogenesis, Galadhrim Ambush — a changeling counts as
  every type), with their token counts: "the number of creatures attacking you"
  and "the number of attacking creatures" join the X vocabulary;
- "Prevent all damage that would be dealt to you this turn" (Riot Control,
  Selfless Squire's entry).

Thirteen tests (`src/engine/__tests__/edhrec-prevention.test.js`, fixture
`edhrec-prevention.json`; all thirteen fail on the previous source): each
static line's scope and its limits (a blocker, another creature, the
noncombat side), Fog Bank in a real combat damage step, the two "can't be
prevented" lines against Fog Bank, each spell cast by an engine seat through
the executor, and Riot Control's prevention reaching a real damage mutation.

Driven in the browser through the real combat controls
(`scripts/drive-prevention.mjs`, `scenarios/prevention.json`), two scenes,
three runs: the human blocks an engine seat's Shivan Dragon with Fog Bank and
neither takes damage; a Dragon attacks the human, who confirms no blocks and
casts Riot Control in the window after blocks — three life, and no damage.

Audits: the fixed top 1,000, the presets and the corpus are unchanged with no
regressions; the live top 3,000 gains 11 cards and 14 rows (2,226/3,000,
4,381/5,971). Left in the family: Selfless Squire's counters for damage
prevented (no prevention event yet), Dawn Charm (its counter-that-targets-you
mode), Mutational Advantage, Deflecting Palm and Comeuppance (prevention that
redirects), Vigor and The Mindskinner (prevention that replaces), Caduceus's
conditional grant.
