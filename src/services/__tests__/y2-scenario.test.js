import {sharedExileKey} from '../../engine/sharedExileShape';
import {castableFromExile} from '../../engine/abilities';
import {turnOrdinal} from '../../engine/phases';
// 0.4.2 Y2a — scenarios: author a board state instead of playing to it.
//
// The two properties that matter most here are the ones that came from real
// pain, not from design taste:
//
//   - a scenario names cards and NEVER carries oracle text, so it cannot
//     carry WRONG oracle text (PROJECT_STATE §6: a fixture written from
//     memory reproduces the assumption rather than the card)
//   - the loader mints every instanceId, so two entries can never collide —
//     hand-forged ids produced duplicate React keys that polluted an entire
//     debugging session

import { describe, it, expect, vi, beforeEach } from 'vitest';
import precons from '../../engine/__tests__/fixtures/included-precons.json';
import {archiveKey} from '../../engine/sacrificeArchiveShape';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

// Real Scryfall-shaped data, keyed by name. The loader must go through this
// path rather than accepting text from the spec.
const CARDS = {
  'Share the Spoils': precons.cards.find(c=>c.name==='Share the Spoils'),
  'Bag of Devouring': precons.cards.find(c=>c.name==='Bag of Devouring'),
  'Grizzly Bears': {
    name: 'Grizzly Bears', typeLine: 'Creature — Bear', manaCost: '{1}{G}',
    power: 2, toughness: 2, rulesText: '', cmc: 2
  },
  'Llanowar Elves': {
    name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', manaCost: '{G}',
    power: 1, toughness: 1, rulesText: '{T}: Add {G}.', cmc: 1
  },
  'Counterspell': {
    name: 'Counterspell', typeLine: 'Instant', manaCost: '{U}{U}',
    rulesText: 'Counter target spell.', cmc: 2
  },
  'Lightning Greaves': {
    name: 'Lightning Greaves', typeLine: 'Artifact — Equipment', manaCost: '{2}',
    rulesText: 'Equipped creature has haste and shroud.\nEquip {0}', cmc: 2
  },
  'Forest': { name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', cmc: 0 },
  'Cavern of Souls': {
    name: 'Cavern of Souls', typeLine: 'Land',
    rulesText: 'As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\u2019t be countered.',
    cmc: 0
  },
  'Lathril, Blade of the Elves': {
    name: 'Lathril, Blade of the Elves', typeLine: 'Legendary Creature — Elf Noble',
    manaCost: '{2}{B}{G}', power: 2, toughness: 3, rulesText: 'Menace', cmc: 4
  }
};

vi.mock('../scryfall', () => ({
  fetchCardDetails: vi.fn(async (name) => CARDS[name] || {
    name, typeLine: 'Unknown', rulesText: 'Card details could not be retrieved.', cmc: 0
  }),
  fetchTokenDetails: vi.fn(async () => null)
}));

const { loadScenario, toScenario } = await import('../scenario');
const { fetchCardDetails } = await import('../scryfall');

beforeEach(() => { store.clear(); vi.clearAllMocks(); });

describe('Y2a — the loader builds a real gameState', () => {
  it.each([false,true])('preserves blocking requirements and only a live replacement chooser: expired=%s',async expired=>{
    const {state}=await loadScenario({name:'frenzy',player:{battlefield:[{name:'Grizzly Bears',mustBlockThisTurn:2}]}});
    state.blockChooser={controller:'ai',sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(state)-(expired?1:0)};
    state.blockTaxes=[{controller:'ai',sourceName:'War Cadence',amount:3,untilTurn:turnOrdinal(state)-(expired?1:0)}];
    const restored=(await loadScenario(toScenario(state))).state;
    expect(restored.playerBattlefield[0].mustBlockThisTurn).toBe(2);
    expect(restored.blockChooser?.controller).toBe(expired?undefined:'ai');
    expect(restored.blockTaxes?.[0]?.amount).toBe(expired?undefined:3);
  });
  it.each(['live','used','expired'])('preserves a shared exile pool and its allowance: %s',async kind=>{
    const {state}=await loadScenario({name:'shared-pool',player:{battlefield:['Share the Spoils'],exile:['Grizzly Bears']}});
    const source=state.playerBattlefield[0];state.playerExile[0].castPermission={sharedSource:sharedExileKey(source),sourceName:source.name,exileId:'visit',anyColor:true,includeLands:true};
    if(kind==='used')source.sharedExilePlayedTurn=turnOrdinal(state);
    if(kind==='expired')state.playerBattlefield=[];
    const named=toScenario(state);if(kind==='expired')named.player.battlefield=['Share the Spoils'];
    const restored=(await loadScenario(named)).state;
    expect(castableFromExile(restored.playerExile[0],restored,'player')).toBe(kind==='live');
    if(kind==='used')expect(castableFromExile(restored.playerExile[0],{...restored,turnNumber:restored.turnNumber+1},'player')).toBe(true);
  });

  it.each([false,true])('preserves a Bag archive without reconnecting an expired link: expired=%s',async expired=>{
    const {state}=await loadScenario({name:'bag-link',player:{battlefield:['Bag of Devouring'],exile:['Grizzly Bears']}});
    const source=state.playerBattlefield[0];state.playerExile[0].sacrificeArchive={key:archiveKey(source),sourceName:source.name,exileId:'first-exile'};
    if(expired)state.playerBattlefield=[];
    const named=toScenario(state);if(expired)named.player.battlefield=['Bag of Devouring'];
    const restored=(await loadScenario(named)).state;
    expect(restored.playerExile[0].sacrificeArchive.sourceName).toBe('Bag of Devouring');
    expect(restored.playerExile[0].sacrificeArchive.key===archiveKey(restored.playerBattlefield[0])).toBe(!expired);
  });
  it('preserves Lorcan’s granted Warlock type through a named scenario round trip', async () => {
    const {state}=await loadScenario({name:'collected-warlock',player:{battlefield:[{name:'Grizzly Bears',permanentAddedTypes:['Warlock']}]}});
    const restored=await loadScenario(toScenario(state));
    expect(restored.state.playerBattlefield[0].permanentAddedTypes).toEqual(['Warlock']);
  });
  it('preserves a creature’s Suspend haste through a named scenario round trip', async () => {
    const {state}=await loadScenario({name:'suspend-haste',player:{battlefield:[{name:'Grizzly Bears',suspendHaste:{controller:'player'},summoningSickness:true}]}});
    const restored=await loadScenario(toScenario(state));
    expect(restored.state.playerBattlefield[0]).toMatchObject({suspendHaste:{controller:'player'},summoningSickness:true});
  });
  it('places cards by name into the right zones', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { hand: ['Counterspell'], battlefield: ['Grizzly Bears'], library: ['Forest'] },
      ai: { battlefield: ['Llanowar Elves'] }
    });
    expect(state.playerHand.map(c => c.name)).toEqual(['Counterspell']);
    expect(state.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(state.playerLibrary.map(c => c.name)).toEqual(['Forest']);
    expect(state.aiBattlefield.map(c => c.name)).toEqual(['Llanowar Elves']);
  });

  it('resolves oracle text through the real card path, never from the spec', async () => {
    const { state } = await loadScenario({ name: 't', player: { battlefield: ['Llanowar Elves'] } });
    expect(state.playerBattlefield[0].rulesText).toBe('{T}: Add {G}.');
    expect(fetchCardDetails).toHaveBeenCalledWith('Llanowar Elves');
  });

  it('fetches each distinct name exactly once even when it appears repeatedly', async () => {
    await loadScenario({
      name: 't',
      player: { hand: ['Forest', 'Forest'], battlefield: ['Forest'], library: ['Forest'] }
    });
    const forestCalls = fetchCardDetails.mock.calls.filter(([n]) => n === 'Forest');
    expect(forestCalls).toHaveLength(1);
  });

  it('stamps owner and mints a unique instanceId for every card', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { hand: ['Forest', 'Forest'], battlefield: ['Forest'] },
      ai: { battlefield: ['Forest'] }
    });
    const all = [...state.playerHand, ...state.playerBattlefield, ...state.aiBattlefield];
    const ids = all.map(c => c.instanceId);
    expect(new Set(ids).size).toBe(ids.length);          // no collisions
    expect(state.playerHand.every(c => c.owner === 'player')).toBe(true);
    expect(state.aiBattlefield.every(c => c.owner === 'ai')).toBe(true);
  });

  it('ignores an instanceId supplied by the spec', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { battlefield: [{ name: 'Forest', instanceId: 'collide' }, { name: 'Grizzly Bears', instanceId: 'collide' }] }
    });
    const ids = state.playerBattlefield.map(c => c.instanceId);
    expect(ids).not.toContain('collide');
    expect(new Set(ids).size).toBe(2);
  });

  it('applies card modifiers', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: {
        battlefield: [
          { name: 'Llanowar Elves', tapped: true },
          { name: 'Grizzly Bears', attacking: true, counters: 2 }
        ]
      }
    });
    const [elves, bears] = state.playerBattlefield;
    expect(elves.tapped).toBe(true);
    expect(bears.attacking).toBe(true);
    expect(bears.counters).toBe(2);
  });

  it('defaults a placed permanent to no summoning sickness', async () => {
    const { state } = await loadScenario({ name: 't', player: { battlefield: ['Grizzly Bears'] } });
    expect(state.playerBattlefield[0].summoningSickness).toBe(false);
  });
});

describe('Y2a — turn structure and priority', () => {
  it('carries phase, active player, priority and the pass count', async () => {
    const { state } = await loadScenario({
      name: 't', turn: 5, phase: 'declareBlockers',
      activePlayer: 'ai', priority: 'player', passedInSuccession: 1
    });
    expect(state.currentPhase).toBe('declareBlockers');
    expect(state.activePlayer).toBe('ai');
    expect(state.priorityPlayer).toBe('player');
    expect(state.passedInSuccession).toBe(1);
    expect(state.turnNumber).toBe(5);
  });

  it('defaults priority to the active player when the key is absent', async () => {
    const { state } = await loadScenario({ name: 't', activePlayer: 'ai' });
    expect(state.priorityPlayer).toBe('ai');
  });

  it('honours an EXPLICIT null priority — untap grants none (CR 117.5)', async () => {
    const { state } = await loadScenario({ name: 't', activePlayer: 'ai', priority: null });
    expect(state.priorityPlayer).toBeNull();
  });

  it('never loads into the mulligan phase, which looks like a hang', async () => {
    const { state } = await loadScenario({ name: 't' });
    expect(state.mulliganPhase).toBe(false);
  });

  it('falls back to main1 for an unknown phase', async () => {
    const { state } = await loadScenario({ name: 't', phase: 'nonsense' });
    expect(state.currentPhase).toBe('main1');
  });
});

describe('Y2a — the stack', () => {
  it('builds stack items with their controller', async () => {
    const { state } = await loadScenario({
      name: 't',
      stack: [{ card: 'Lightning Greaves', controller: 'ai' }]
    });
    expect(state.stack).toHaveLength(1);
    expect(state.stack[0].card.name).toBe('Lightning Greaves');
    expect(state.stack[0].controller).toBe('ai');
    expect(state.stack[0].instanceId).toMatch(/^stack_/);
  });

  it('resolves a target by NAME against the minted battlefield ids', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { battlefield: ['Grizzly Bears'] },
      stack: [{ card: 'Counterspell', controller: 'ai', target: 'Grizzly Bears' }]
    });
    expect(state.stack[0].targetCardId).toBe(state.playerBattlefield[0].instanceId);
  });

  it('warns instead of silently dropping an unresolvable target', async () => {
    const { warnings } = await loadScenario({
      name: 't',
      stack: [{ card: 'Counterspell', controller: 'ai', target: 'Nonexistent Bear' }]
    });
    expect(warnings.join(' ')).toMatch(/Nonexistent Bear/);
  });
});

describe('Y2a — the inverse, for capturing a board', () => {
  it('round-trips a board back into a loadable spec', async () => {
    const { state } = await loadScenario({
      name: 't', turn: 3, phase: 'main2', activePlayer: 'ai',
      player: { life: 32, battlefield: [{ name: 'Llanowar Elves', tapped: true }], hand: ['Counterspell'] },
      ai: { life: 40, commander: 'Lathril, Blade of the Elves' }
    });
    const spec = toScenario(state, { name: 'captured' });

    expect(spec.turn).toBe(3);
    expect(spec.phase).toBe('main2');
    expect(spec.activePlayer).toBe('ai');
    expect(spec.player.life).toBe(32);
    expect(spec.player.hand).toEqual(['Counterspell']);
    expect(spec.player.battlefield).toEqual([{ name: 'Llanowar Elves', tapped: true }]);
    expect(spec.ai.commander).toBe('Lathril, Blade of the Elves');

    // and the captured spec loads again
    const { state: again } = await loadScenario(spec);
    expect(again.playerBattlefield[0].tapped).toBe(true);
    expect(again.playerLife).toBe(32);
  });

  it('carries no oracle text into the captured spec', async () => {
    const { state } = await loadScenario({ name: 't', player: { battlefield: ['Llanowar Elves'] } });
    expect(JSON.stringify(toScenario(state))).not.toMatch(/Add \{G\}/);
  });
});

// 0.4.3 Z2 — declared blocks. `attacking` lives on the attacker, but
// `blockedBy` is a list of the OTHER side's minted instanceIds, so it can only
// be resolved after both battlefields exist. Without it a multi-block board
// could only be reached by driving the AI's blocker heuristic, which is the
// nondeterminism scenarios exist to remove.
describe('Z2 — blockedBy, by name like everything else', () => {
  it('resolves blocker NAMES to the minted ids on the other battlefield', async () => {
    const { state, warnings } = await loadScenario({
      name: 't',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true, blockedBy: ['Llanowar Elves'] }] },
      ai: { battlefield: ['Llanowar Elves'] }
    });
    const attacker = state.playerBattlefield[0];
    expect(attacker.attacking).toBe(true);
    expect(attacker.blockedBy).toEqual([state.aiBattlefield[0].instanceId]);
    expect(warnings).toEqual([]);
  });

  it('keeps the declared ORDER, which is the whole point for CR 510.1c', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true, blockedBy: ['Forest', 'Llanowar Elves'] }] },
      ai: { battlefield: ['Llanowar Elves', 'Forest'] }
    });
    const [forestId, elvesId] = [
      state.aiBattlefield.find(c => c.name === 'Forest').instanceId,
      state.aiBattlefield.find(c => c.name === 'Llanowar Elves').instanceId
    ];
    expect(state.playerBattlefield[0].blockedBy).toEqual([forestId, elvesId]);
  });

  it('WARNS about a blocker that is not on the board rather than silently dropping it', async () => {
    const { state, warnings } = await loadScenario({
      name: 't',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true, blockedBy: ['Nonesuch'] }] },
      ai: { battlefield: ['Llanowar Elves'] }
    });
    expect(state.playerBattlefield[0].blockedBy).toEqual([]);
    expect(warnings.join(' ')).toMatch(/Nonesuch/);
  });

  it('leaves blockedBy alone when the scenario does not mention it', async () => {
    const { state } = await loadScenario({
      name: 't',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true }] },
      ai: { battlefield: ['Llanowar Elves'] }
    });
    expect(state.playerBattlefield[0].blockedBy).toBeUndefined();
  });
});

// 0.5.1 — found by the architecture review: the loader mints straight onto
// the battlefield without enterBattlefield, so B2's invariant ("an as-enters
// permanent is never on the battlefield without its choice", CR 614.12) has
// to be enforced here too. An unstamped Cavern refuses every coloured cast
// with no log line, which reads as a mana-payment bug in the exact tool that
// exists to speed up mana-payment investigations.
describe('as-enters choices survive the loader (0.5.1)', () => {
  it('an unstated choice gets the default, and a warning says so', async () => {
    const { state, warnings } = await loadScenario({
      player: { battlefield: ['Cavern of Souls', 'Llanowar Elves'] },
      ai: {}
    });
    const cavern = state.playerBattlefield.find(c => c.name === 'Cavern of Souls');
    expect(cavern.chosenType).toBeTruthy();
    expect(warnings.join(' ')).toMatch(/as-enters choice/);
  });

  it('a stated choice is kept and produces no warning', async () => {
    const { state, warnings } = await loadScenario({
      player: { battlefield: [{ name: 'Cavern of Souls', chosenType: 'Elf' }] },
      ai: {}
    });
    expect(state.playerBattlefield[0].chosenType).toBe('Elf');
    expect(warnings.join(' ')).not.toMatch(/as-enters choice/);
  });

  it('capture-and-reload keeps the choice — the round trip is lossless here', async () => {
    const { state } = await loadScenario({
      player: { battlefield: [{ name: 'Cavern of Souls', chosenType: 'Elf' }] },
      ai: {}
    });
    const spec = toScenario(state);
    const cavernEntry = spec.player.battlefield.find(e => (e.name || e) === 'Cavern of Souls');
    expect(cavernEntry.chosenType).toBe('Elf');
    const { state: reloaded, warnings } = await loadScenario(spec);
    expect(reloaded.playerBattlefield.find(c => c.name === 'Cavern of Souls').chosenType).toBe('Elf');
    expect(warnings.join(' ')).not.toMatch(/as-enters choice/);
  });
});

describe('an impulse stamp survives the loader (0.7.2 R3)', () => {
  it('capture-and-reload keeps castPermission — a ghost-hand board reproduces', async () => {
    // Same failure class as the as-enters choice above: capture a live
    // impulse-window board (Villainous Wealth just resolved), reload it, and
    // without the stamp the ghost hand is empty and the bug board is gone.
    const stamp = { by: 'player', free: true, maxMv: 3, sourceName: 'Villainous Wealth' };
    const { state } = await loadScenario({
      player: { exile: [{ name: 'Grizzly Bears', castPermission: stamp }] },
      ai: {}
    });
    expect(state.playerExile[0].castPermission).toEqual(stamp);
    const spec = toScenario(state);
    const entry = spec.player.exile.find(e => (e.name || e) === 'Grizzly Bears');
    expect(entry.castPermission).toEqual(stamp);
    const { state: reloaded } = await loadScenario(spec);
    const back = reloaded.playerExile.find(c => c.name === 'Grizzly Bears');
    expect(back.castPermission).toEqual(stamp);
    // Copied, never shared — two loads of one spec must not alias one stamp.
    expect(back.castPermission).not.toBe(stamp);
  });
});
