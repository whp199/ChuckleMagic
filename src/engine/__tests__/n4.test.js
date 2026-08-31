import { describe, it, expect } from 'vitest';
import { enterBattlefield, fireUpkeepEndTriggers } from '../mutations';
import { matchEffect, getEffectTargetSpec } from '../effects';
import { resolveScriptedItem } from '../resolution';
import { fireTriggers } from '../../services/triggers';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W/g, '')}_${Math.random().toString(36).slice(2, 6)}`,
  name,
  typeLine: over.typeLine || 'Creature',
  rulesText: over.rulesText || '',
  power: over.power ?? '2',
  toughness: over.toughness ?? '2',
  cmc: over.cmc ?? 2,
  counters: 0,
  tapped: false,
  ...over
});

const stackItem = (c, controller = 'player', over = {}) => ({
  instanceId: `stack_${c.instanceId}`,
  card: c, controller, targetCardId: null, countered: false, ...over
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

// ---------- N4a: upkeep / end-step triggers ----------
describe('N4a upkeep/end-step triggers', () => {
  it('fireTriggers collects upkeep mutations for registry cards', () => {
    const arena = card('Phyrexian Arena', { typeLine: 'Enchantment' });
    const muts = fireTriggers('upkeep', { battlefield: [arena], controller: 'player' });
    expect(muts.some(m => m.type === 'DRAW_CARDS')).toBe(true);
    expect(muts.some(m => m.type === 'CHANGE_LIFE' && m.amount === -1)).toBe(true);
  });

  it('fireUpkeepEndTriggers auto-applies registry triggers and returns fired names', () => {
    const arena = card('Phyrexian Arena', { typeLine: 'Enchantment' });
    const lib = [card('Top', { typeLine: 'Sorcery' })];
    const s = baseState({ playerBattlefield: [arena], playerLibrary: lib });
    const { state, fired } = fireUpkeepEndTriggers(s, 'upkeep', 'player', {});
    expect(fired).toContain('Phyrexian Arena');
    expect(state.playerHand).toHaveLength(1);
    expect(state.playerLife).toBe(39);
  });

  it('unknown upkeep permanents push a stack trigger instead of auto-applying', () => {
    // The fixture used to say "you may draw a card", which 0.3.3 U4 taught the
    // compiler to read — so it stopped being an example of "unknown" and this
    // test started asserting the opposite of its own name. The text below is
    // genuinely unreadable; the behaviour under test is unchanged.
    const unknown = card('Mystic Confluence', {
      typeLine: 'Enchantment',
      rulesText: 'At the beginning of your upkeep, choose a creature at random and exile it face down.'
    });
    const s = baseState({ playerBattlefield: [unknown] });
    const { state, fired, stacked } = fireUpkeepEndTriggers(s, 'upkeep', 'player', {});
    expect(fired).toHaveLength(0);
    expect(stacked).toContain('Mystic Confluence');
    expect(state.stack.some(i => i.card.isTrigger)).toBe(true);
  });

  it('end-step uses the end-step oracle pattern', () => {
    const unknown = card('Endbringer Thing', {
      typeLine: 'Creature',
      rulesText: 'At the beginning of each end step, create a 1/1 token.'
    });
    const s = baseState({ playerBattlefield: [unknown] });
    const { stacked } = fireUpkeepEndTriggers(s, 'endStep', 'player', {});
    expect(stacked).toContain('Endbringer Thing');
  });
});

// ---------- N4b: board wipes / DESTROY_ALL ----------
describe('N4b DESTROY_ALL board wipes', () => {
  it('Wrath of God destroys all creatures on both sides', () => {
    const pBear = card('PBear', { typeLine: 'Creature — Bear' });
    const aBear = card('ABear', { typeLine: 'Creature — Bear' });
    const item = stackItem(card('Wrath of God', { typeLine: 'Sorcery', rulesText: 'Destroy all creatures. They can\'t be regenerated.' }), 'player');
    const s = baseState({ stack: [item], playerBattlefield: [pBear], aiBattlefield: [aBear] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.playerBattlefield).toHaveLength(0);
    expect(r.state.aiBattlefield).toHaveLength(0);
    expect(r.state.playerGraveyard.map(c => c.name)).toContain('PBear');
    expect(r.state.aiGraveyard.map(c => c.name)).toContain('ABear');
  });

  it('indestructible creatures survive; tokens cease to exist', () => {
    const ind = card('Darksteel Myr', { typeLine: 'Creature — Myr', indestructible: true });
    const tok = card('Elf Warrior', { typeLine: 'Token Creature — Elf Warrior', isToken: true });
    const item = stackItem(card('Damnation', { typeLine: 'Sorcery', rulesText: 'Destroy all creatures. They can\'t be regenerated.' }), 'player');
    const s = baseState({ stack: [item], playerBattlefield: [ind, tok] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.playerBattlefield.map(c => c.name)).toEqual(['Darksteel Myr']);
    expect(r.state.playerGraveyard.some(c => c.name === 'Elf Warrior')).toBe(false); // token ceased
  });

  it("In Garruk's Wake only hits the opponent's side", () => {
    const mine = card('MyBear', { typeLine: 'Creature — Bear' });
    const theirs = card('TheirBear', { typeLine: 'Creature — Bear' });
    const item = stackItem(card("In Garruk's Wake", { typeLine: 'Sorcery', rulesText: "Destroy all creatures you don't control." }), 'player');
    const s = baseState({ stack: [item], playerBattlefield: [mine], aiBattlefield: [theirs] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.playerBattlefield.map(c => c.name)).toEqual(['MyBear']);
    expect(r.state.aiBattlefield).toHaveLength(0);
  });

  it('Blasphemous Act kills toughness <= 13 only', () => {
    const small = card('Small', { typeLine: 'Creature', toughness: '5' });
    const huge = card('Huge', { typeLine: 'Creature', toughness: '15' });
    const item = stackItem(card('Blasphemous Act', { typeLine: 'Sorcery', rulesText: 'Blasphemous Act deals 13 damage to each creature.' }), 'player');
    const s = baseState({ stack: [item], aiBattlefield: [small, huge] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.aiBattlefield.map(c => c.name)).toEqual(['Huge']);
  });

  it('DESTROY_ALL validator bounds filter and accepts the mutation', async () => {
    const { validateEnactorMutations } = await import('../../services/aiValidation');
    const s = baseState();
    const { accepted, rejected } = validateEnactorMutations(s, [
      { type: 'DESTROY_ALL', filter: { types: ['Creature'], side: 'ai', toughnessMax: 99 } }
    ]);
    expect(rejected).toHaveLength(0);
    expect(accepted[0].filter.side).toBe('ai');
    expect(accepted[0].filter.toughnessMax).toBeLessThanOrEqual(20);
  });
});

// ---------- N4c: generalized targeted removal ----------
describe('N4c generalized targeted removal', () => {
  it('matches destroy/exile target oracle patterns', () => {
    expect(matchEffect(card('Doom Blade', { typeLine: 'Instant', rulesText: 'Destroy target nonblack creature.' }))?.id).toBe('generic-removal');
    expect(matchEffect(card('Path to Exile', { typeLine: 'Instant', rulesText: 'Exile target creature.' }))?.id).toBe('generic-removal');
  });

  it('does not steal named removal entries', () => {
    expect(matchEffect(card('Putrefy', { typeLine: 'Instant', rulesText: 'Destroy target creature or artifact.' }))?.id).toBe('putrefy');
    expect(matchEffect(card('Beast Within', { typeLine: 'Instant', rulesText: 'Destroy target permanent. Its controller creates a 3/3 token.' }))?.id).toBe('beast-within');
  });

  it('targetSpec enforces the nonblack modifier', () => {
    const doom = card('Doom Blade', { typeLine: 'Instant', rulesText: 'Destroy target nonblack creature.' });
    const spec = getEffectTargetSpec(doom);
    expect(spec).toBeTruthy();
    expect(spec.legal(card('White Bear', { typeLine: 'Creature — Bear', color: 'W', manaCost: '{1}{W}' }))).toBe(true);
    expect(spec.legal(card('Black Knight', { typeLine: 'Creature — Knight', color: 'B', manaCost: '{B}{B}' }))).toBe(false);
  });

  it('targetSpec enforces mana value modifier', () => {
    const fatal = card('Fatal Push', { typeLine: 'Instant', rulesText: 'Destroy target creature with mana value 2 or less.' });
    const spec = getEffectTargetSpec(fatal);
    expect(spec.legal(card('Cheap', { typeLine: 'Creature', cmc: 2 }))).toBe(true);
    expect(spec.legal(card('Pricey', { typeLine: 'Creature', cmc: 5 }))).toBe(false);
  });

  it('exile removal sends the target to exile, not graveyard', () => {
    const target = card('Victim', { typeLine: 'Creature — Bear' });
    const pte = card('Path to Exile', { typeLine: 'Instant', rulesText: 'Exile target creature.' });
    const item = stackItem(pte, 'player', { targetCardId: target.instanceId });
    const s = baseState({ stack: [item], aiBattlefield: [target] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.aiExile.map(c => c.name)).toContain('Victim');
    expect(r.state.aiGraveyard.map(c => c.name)).not.toContain('Victim');
  });

  it('destroy removal resolves against an AI-chosen target when none stored', () => {
    const target = card('Bear', { typeLine: 'Creature — Bear', power: '4', toughness: '4' });
    const doom = card('Doom Blade', { typeLine: 'Instant', rulesText: 'Destroy target nonblack creature.' });
    const item = stackItem(doom, 'ai');
    const s = baseState({ stack: [item], playerBattlefield: [target] });
    const r = resolveScriptedItem(s, item, {});
    expect(r.state.playerBattlefield).toHaveLength(0);
    expect(r.state.playerGraveyard.map(c => c.name)).toContain('Bear');
  });
});

// ---------- N4d: generalized landfall ----------
describe('N4d generalized landfall', () => {
  it('non-registry landfall permanents push a stack trigger when a land enters', () => {
    const cobra = card('Lotus Cobra', {
      typeLine: 'Creature — Snake',
      rulesText: 'Landfall — Whenever a land enters the battlefield under your control, you may add one mana of any color.'
    });
    const forest = card('Forest', { typeLine: 'Basic Land — Forest' });
    const s = baseState({ playerBattlefield: [cobra] });
    const next = enterBattlefield(s, forest, 'player', {});
    expect(next.stack.some(i => i.card.isTrigger && (i.card.name || '').includes('Landfall'))).toBe(true);
  });

  it('registry landfall cards (Aesi) still auto-apply without a stack trigger', () => {
    const aesi = card('Aesi, Tyrant of Gyre Strait', { typeLine: 'Legendary Creature — Serpent' });
    const forest = card('Forest', { typeLine: 'Basic Land — Forest' });
    const lib = [card('Top', { typeLine: 'Sorcery' })];
    const s = baseState({ aiBattlefield: [aesi], aiLibrary: lib, aiHand: [] });
    const next = enterBattlefield(s, forest, 'ai', {});
    expect(next.aiHand).toHaveLength(1); // drew a card
    expect(next.stack.filter(i => (i.card.name || '').includes('Landfall'))).toHaveLength(0);
  });

  it('non-landfall permanents do not trigger', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const forest = card('Forest', { typeLine: 'Basic Land — Forest' });
    const s = baseState({ playerBattlefield: [bear] });
    const next = enterBattlefield(s, forest, 'player', {});
    expect(next.stack).toHaveLength(0);
  });
});
