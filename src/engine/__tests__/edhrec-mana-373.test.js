import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mana-373.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_mn_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const token = (owner, typeLine, rulesText) => ({ name: `${typeLine.split('— ')[1] || 'Artifact'} Token`, typeLine, rulesText, isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, power: '1', toughness: '1' });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
// Each tap option as its mana symbols ("G", "CC").
const options = (s, c) => (getManaProduction(c, { staticsMap: computeStatics(s) })?.options || [])
  .map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([k, n]) => k.repeat(n)).join(''));

describe('mana grants and echoes (EDHREC cluster 373)', () => {
  it.each(ENGINE)("%s: Tyvar Kell gives its controller's Elves {T}: Add {B}, no one else's", who => {
    const [foe] = foesOf(who), elf = card('Llanowar Elves', who), bears = card('Grizzly Bears', who), theirs = card('Llanowar Elves', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Tyvar Kell', who), elf, bears], [foe + 'Battlefield']: [theirs] });
    expect(options(s, elf).sort()).toEqual(['B', 'G']);
    expect(options(s, bears)).toEqual([]);
    expect(options(s, theirs)).toEqual(['G']);
  });

  it.each(ENGINE)('%s: Joraga Treespeaker at level 5 gives Elves {T}: Add {G}{G}', who => {
    const elf = card('Llanowar Elves', who);
    const at = level => board(who, { [who + 'Battlefield']: [card('Joraga Treespeaker', who, { counters: { level } }), elf] });
    expect(options(at(1), elf)).toEqual(['G']);
    expect(options(at(5), elf).sort()).toEqual(['G', 'GG']);
  });

  it.each(ENGINE)('%s: Brightcap Badger gives each Fungus and Saproling {T}: Add {G}', who => {
    const thallid = card('Thallid', who), saproling = token(who, 'Token Creature — Saproling', ''), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [card('Brightcap Badger // Fungus Frolic', who), thallid, saproling, bears] });
    expect(options(s, thallid)).toEqual(['G']);
    expect(options(s, saproling)).toEqual(['G']);
    expect(options(s, bears)).toEqual([]);
  });

  it.each(ENGINE)('%s: Path of Annihilation gives Eldrazi {T}: Add one mana of any color', who => {
    const spawn = token(who, 'Token Creature — Eldrazi Spawn', 'Sacrifice this token: Add {C}.'), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [card('Path of Annihilation', who), spawn, bears] });
    expect(options(s, spawn)).toEqual(expect.arrayContaining(['W', 'U', 'B', 'R', 'G']));
    expect(options(s, bears)).toEqual([]);
  });

  it.each(ENGINE)('%s: Ultima adds another {C} for a land tapped for {C}, not for other mana or other permanents', who => {
    const wastes = card('Wastes', who), forest = card('Forest', who), ring = card('Sol Ring', who);
    const s = board(who, { [who + 'Battlefield']: [card('Ultima, Origin of Oblivion', who), wastes, forest, ring] });
    expect(options(s, wastes)).toEqual(['CC']);
    expect(options(s, forest)).toEqual(['G']);
    expect(options(s, ring)).toEqual(['CC']);
  });

  it.each(ENGINE)('%s: Roxanne echoes the mana its controller\'s artifact tokens produce, not a nontoken artifact\'s', who => {
    const meteorite = token(who, 'Token Artifact', '{T}: Add one mana of any color.'), ring = card('Sol Ring', who);
    const s = board(who, { [who + 'Battlefield']: [card('Roxanne, Starfall Savant', who), meteorite, ring] });
    expect(options(s, meteorite)).toEqual(expect.arrayContaining(['WW', 'GG']));
    expect(options(s, ring)).toEqual(['CC']);
  });

  it.each(ENGINE)('%s: Zhur-Taa Druid deals 1 damage to each opponent when tapped for mana', who => {
    const druid = card('Zhur-Taa Druid', who);
    const s = board(who, { [who + 'Battlefield']: [druid] });
    const tapped = drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'TAP_CARD', cardId: druid.instanceId, addMana: 'G' }, who, 'ai')).state, who));
    expect(tapped[who + 'ManaPool'].G).toBe(1);
    for (const f of foesOf(who)) expect(tapped[f + 'Life']).toBe(39);
    expect(tapped[who + 'Life']).toBe(40);
  });
});
