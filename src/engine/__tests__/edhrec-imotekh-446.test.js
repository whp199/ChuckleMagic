// EDHREC cluster 446 — Imotekh the Stormlord: "Phaeron — Whenever one or more
// artifact cards leave your graveyard, create two 2/2 black Necron Warrior
// artifact creature tokens." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-imotekh-446.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_im_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const warriors = (s, seat) => (s[seat + 'Battlefield'] || []).filter(c => /Necron Warrior/.test(c.name)).length;
const leave = (s, id, seat) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'hand' }], seat, {}));

describe('Imotekh the Stormlord (EDHREC cluster 446)', () => {
  it.each(ENGINE)('%s: an artifact card leaving its controller\'s graveyard makes two Necron Warriors; a creature card or an opponent\'s artifact does not', who => {
    const foe = foeOf(who), ring = card('Sol Ring', who), bears = card('Grizzly Bears', who), theirs = card('Sol Ring', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
      [who + 'Battlefield']: [card('Imotekh the Stormlord', who)], [who + 'Graveyard']: [ring, bears], [foe + 'Graveyard']: [theirs] };
    const creature = leave(s, bears.instanceId, who);
    expect(warriors(creature, who)).toBe(0);
    const artifact = leave(creature, ring.instanceId, who);
    expect(warriors(artifact, who)).toBe(2);
    expect((artifact[who + 'Battlefield'].find(c => /Necron Warrior/.test(c.name)) || {}).typeLine).toMatch(/Artifact Creature/);
    const opponents = leave(artifact, theirs.instanceId, foe);
    expect(warriors(opponents, who)).toBe(2);
  });
});
