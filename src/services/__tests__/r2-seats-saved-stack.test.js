// A match saved by another version goes on by the cards' printed words: what
// waited on the stack is compiled again when the match is loaded, with
// everything already said about it, and what cannot be read any more is told
// to the player instead of vanishing.

import { describe, it, expect, beforeEach } from 'vitest';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k),
  key: i => [...store.keys()][i], get length() { return store.size; } };

const { saveMatch, readMatch } = await import('../matchPersistence');
const { createCheckpointStore } = await import('../recoveryCheckpoints');
const { canRestorePendingRequests } = await import('../captureEligibility');
const { compileAbilities } = await import('../../engine/abilities');
const { chooseZoneTriggerTarget } = await import('../../engine/zoneTargets');
const { readAgain, readWaitingAgain, notedStamps } = await import('../../engine/savedAbilities');
const { twoSeatState, card, forest } = await import('./seats-prompts.fixture');

const druid = () => card('p_druid', 'player', 'Springbloom Druid', 'Creature — Elf Druid', { manaCost: '{2}{G}', cmc: 3, power: '1', toughness: '1',
  rulesText: 'When this creature enters, you may sacrifice a land. If you do, search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.' });
const presence = () => card('p_dread', 'player', 'Dread Presence', 'Creature — Nightmare', { manaCost: '{3}{B}', cmc: 4, power: '3', toughness: '3',
  rulesText: 'Whenever a Swamp you control enters, choose one —\n• You draw a card and you lose 1 life.\n• This creature deals 2 damage to any target and you gain 2 life.' });
const bolter = () => card('p_bolt', 'player', 'Brimstone Mage', 'Creature — Human Shaman', { manaCost: '{2}{R}', cmc: 3, power: '2', toughness: '2', rulesText: '{3}{R}, {T}: This creature deals 1 damage to any target.' });
const only = source => compileAbilities(source).find(a => ['triggered', 'activated'].includes(a.kind));
const item = (source, ability, more = {}) => ({ instanceId: `stk_${source.instanceId}`, controller: 'player', targetCardId: null, countered: false,
  ...(ability.kind === 'triggered' ? { isTrigger: true } : { isAbility: true }), ...more,
  card: { name: `${source.name} Ability`, typeLine: 'Triggered Ability', manaCost: '', cmc: 0, rulesText: ability.effectText || ability.raw, instanceId: `${source.instanceId}_ability`,
    ...(ability.kind === 'triggered' ? { isTrigger: true } : { isAbility: true }), originalCard: source, ability } });
// As the version before wrote the Druid's trigger: a sacrifice, then "if you do".
const oldDruid = () => ({ ...only(druid()), effects: [{ kind: 'keepSacrifice', sacrifice: 1, filter: 'land', scope: 'own', raw: 'sacrifice a land', optional: true },
  { kind: 'ifYouDo', then: [{ kind: 'search', filter: { types: ['land'], basicOnly: true }, destination: 'battlefield', tapped: true, amount: 2 }], raw: 'If you do, search your library' }] });
// And Dread Presence's, which asked for its mode only as it resolved.
const oldPresence = () => { const ability = { ...only(presence()) }; delete ability.announcedModes; delete ability.collapseModes; return ability; };
const table = stack => twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', stack, logHistory: ['Before.'],
  playerBattlefield: [druid(), presence(), bolter(), forest('f1', 'player')], playerHand: [], aiHand: [] });
const resumed = async state => { store.set('chucklemagic_save_v1', JSON.stringify({ app: 'ChuckleMagic', version: '0.101.0', schema: 1, gameState: state })); const read = await readMatch(); expect(read.status).toBe('ready'); return read.gameState; };

beforeEach(() => store.clear());

describe('what waits on the stack of a match that is loaded', () => {
  it('is compiled again: "you may sacrifice a land. If you do, …" is asked, not skipped', async () => {
    const state = await resumed(table([item(druid(), oldDruid())]));
    expect(state.stack[0].card.ability).toEqual(only(druid()));
    expect(state.stack[0].card.ability.effects).not.toEqual(oldDruid().effects);
    expect(state.logHistory).toEqual(['Before.']);
  });
  it('keeps what was already said about it: target, X, whose event it was', async () => {
    const bolt = { ...only(bolter()), effects: [{ kind: 'pingOfOld', amount: 1 }], targetSeat: 'ai', eventManaValue: 4 };
    const state = await resumed(table([item(bolter(), bolt, { targetCardId: 'ai', xValue: 3, announcedDamageTarget: true, costPaid: { tapped: ['p_bolt'] } })]));
    expect(state.stack[0]).toMatchObject({ targetCardId: 'ai', xValue: 3, announcedDamageTarget: true, costPaid: { tapped: ['p_bolt'] }, controller: 'player' });
    expect(state.stack[0].card.ability).toMatchObject({ targetSeat: 'ai', eventManaValue: 4, effects: only(bolter()).effects });
  });
  // CR 603.3c, 603.3d — the mode and then its target are chosen as the trigger goes on the stack.
  it('a trigger not yet asked for its mode is asked, and then for the target of that mode', async () => {
    const state = await resumed(table([item(presence(), oldPresence())]));
    expect(state.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Dread Presence' });
    expect(canRestorePendingRequests(state)).toBe(true);
    const damage = chooseZoneTriggerTarget(state, 'mode_1');
    expect(damage.stack[0]).toMatchObject({ announcedMode: 1, awaitingZoneTarget: true });
    const aimed = chooseZoneTriggerTarget(damage, 'ai');
    expect(aimed.stack[0]).toMatchObject({ targetCardId: 'ai', zoneTargetAnnounced: true });
    expect(aimed.pendingZoneTarget).toBeNull();
  });
  it('a mode chosen before stays chosen', async () => {
    const state = await resumed(table([item(presence(), oldPresence(), { chosenModes: [0] })]));
    expect(state.pendingZoneTarget ?? null).toBeNull();
    expect(state.stack[0].card.ability.effects.map(e => e.kind)).toEqual(['draw', 'life']);
  });
  it('is the same thing twice over: loading a match again changes nothing', async () => {
    const once = await resumed(table([item(druid(), oldDruid()), item(bolter(), only(bolter()), { targetCardId: 'ai' })]));
    expect(await resumed(once)).toEqual(once);
  });
});

describe('an ability this version cannot read the same way', () => {
  const lone = () => card('p_odd', 'player', 'Odd Relic', 'Artifact', { rulesText: 'When this artifact enters, juggle three cards.' });
  it('is not dropped in silence: it waits as unread, and the log says to follow the card', async () => {
    const [ability] = compileAbilities(lone()), old = { ...ability, confidence: 'parsed', unreadTrigger: undefined, effects: [{ kind: 'juggle', amount: 3 }] };
    const state = await resumed(table([item(lone(), JSON.parse(JSON.stringify(old)))]));
    expect(state.stack).toHaveLength(1);
    expect(state.stack[0].card.ability).toMatchObject({ confidence: 'unparsed', effects: [{ kind: 'unparsed' }] });
    expect(state.logHistory.at(-1)).toMatch(/ability of "Odd Relic" that was waiting .*do it by hand/);
    // Said once, not at every loading.
    expect((await resumed(state)).logHistory).toEqual(state.logHistory);
  });
  it('what an ability puts on the stack by itself is found inside it ("When a creature card is exiled this way, …")', () => {
    const cauldron = card('p_pot', 'player', "Agatha's Soul Cauldron", 'Legendary Artifact', { rulesText: '{T}: Exile target card from a graveyard. When a creature card is exiled this way, put a +1/+1 counter on target creature you control.' });
    const words = 'When a creature card is exiled this way, put a +1/+1 counter on target creature you control';
    const old = { kind: 'triggered', timing: 'triggered', trigger: 'When a creature card is exiled this way', effects: [{ kind: 'counterOfOld' }], raw: words, effectText: words, id: 'p_pot#reflexive.exiled', costs: [], confidence: 'parsed' };
    expect(readAgain(old, cauldron)).toEqual({ ...old, effects: [expect.objectContaining({ kind: 'counter', counterType: '+1/+1', target: 'target creature you control' })] });
    expect(readAgain({ ...old, raw: 'When a land card is exiled this way, draw a card' }, cauldron)).toBeNull();
  });
  it('one ability of a card is never taken for another', () => {
    const two = card('p_two', 'player', 'Two Bells', 'Artifact', { rulesText: 'When this artifact enters, draw a card.\nWhen this artifact enters, you gain 3 life.' });
    const [draw, life] = compileAbilities(two);
    expect(readAgain({ ...life, effects: [] }, two)).toEqual(life);
    expect(readAgain({ ...draw, raw: 'When this artifact enters, scry 9 and shout.' }, two)).toBeNull();
  });
});

describe('saves of later versions', () => {
  it('a save names what the table wrote on an ability, and the loader keeps it', async () => {
    const marked = item(druid(), { ...only(druid()), someLaterStamp: 7 });
    expect(notedStamps(table([marked]))).toContain('someLaterStamp');
    expect(notedStamps(table([item(druid(), only(druid()))]))).toBeNull();
    await saveMatch(table([marked]));
    expect((await readMatch()).gameState.stack[0].card.ability.someLaterStamp).toBe(7);
    // Without the note it is a word of the old version's own, and goes.
    expect(readWaitingAgain(table([marked])).state.stack[0].card.ability.someLaterStamp).toBeUndefined();
  });
  it('the earlier points on disk are read again too', async () => {
    const rows = new Map(), answer = work => { const request = {}; queueMicrotask(() => { request.result = work(); request.onsuccess?.(); }); return request; };
    const database = { createObjectStore() {}, transaction: () => { const t = { objectStore: () => ({ put: v => answer(() => rows.set(v.id, structuredClone(v))), getAll: () => answer(() => [...rows.values()]),
      getAllKeys: () => answer(() => [...rows.keys()]), delete: id => answer(() => rows.delete(id)), clear: () => answer(() => rows.clear()) }) }; setTimeout(() => t.oncomplete?.(), 0); return t; } };
    const points = createCheckpointStore(() => ({ open: () => answer(() => database) }));
    await points.write({ id: 1, state: table([item(druid(), oldDruid())]) });
    const [point] = await points.load();
    expect(point.id).toBe(1);
    expect(point.state.stack[0].card.ability).toEqual(only(druid()));
  });
});
