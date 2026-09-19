import {chooseZoneTriggerTarget} from '../zoneTargets';
import {resolveScriptedItem} from '../resolution';
// 0.8.2 S13 — devotion and colours-among mana (Nykthos, Three Tree City,
// Faeburrow Elder), the mana-tap riders (City of Brass, Forbidden Orchard),
// the Wild Growth bonus, the Swords' granted protection, and the channel for
// a granted quoted trigger (Bear Umbra, Combat Research, the Swords).

import { describe, it, expect } from 'vitest';
import { getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { computeStatics } from '../statics';
import { applyTapPlanSacrifices } from '../mutations';
import { compileAbilities, toMutations } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { canTarget, protectionFrom } from '../targeting';
import { blockPairError } from '../../services/combat';
import { declareAttackers } from '../attackers';

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over });
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [card('p_lib1', 'Card', 'Instant', ''), card('p_lib2', 'Card', 'Instant', '')], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', turnNumber: 4, ...over
});
const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

describe('S13 — mana read off the board', () => {
  it('Nykthos adds devotion of the chosen colour for {2}', () => {
    const nyx = card('p_nyx', 'Nykthos, Shrine to Nyx', 'Legendary Land', '{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color.');
    const field = [nyx, card('p_a', 'A', 'Creature', '', { manaCost: '{1}{G}{G}' }), card('p_b', 'B', 'Enchantment', '', { manaCost: '{G}{W}' })];
    const opts = getManaProduction(nyx, { battlefield: field }).options;
    expect(opts.find(o => o.bundle.G === 3)).toMatchObject({ cost: 2 });
    expect(opts.find(o => o.bundle.W === 1)).toMatchObject({ cost: 2 });
    expect(opts.some(o => o.bundle.U > 0)).toBe(false);
    expect(opts.find(o => o.bundle.C === 1).cost).toBe(0);
  });
  it('Three Tree City counts creatures of the chosen type', () => {
    const city = card('p_city', 'Three Tree City', 'Legendary Land', 'As Three Tree City enters, choose a creature type.\n{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to the number of creatures you control of the chosen type.', { chosenType: 'Elf' });
    const field = [city, card('p_e1', 'Elf', 'Creature — Elf Druid', ''), card('p_e2', 'Elf', 'Creature — Elf Warrior', ''), card('p_bear', 'Bear', 'Creature — Bear', '')];
    const opts = getManaProduction(city, { battlefield: field }).options;
    expect(opts.find(o => o.bundle.G === 2)).toMatchObject({ cost: 2 });
  });
  it('Faeburrow Elder taps for one of each colour among your permanents', () => {
    const elder = card('p_elder', 'Faeburrow Elder', 'Creature — Treefolk Druid', 'Vigilance\nThis creature gets +1/+1 for each color among permanents you control.\n{T}: For each color among permanents you control, add one mana of that color.', { colors: ['G', 'W'] });
    const field = [elder, card('p_r', 'Red', 'Creature', '', { colors: ['R'] })];
    const opts = getManaProduction(elder, { battlefield: field }).options;
    expect(opts).toEqual([expect.objectContaining({ bundle: expect.objectContaining({ G: 1, W: 1, R: 1, U: 0, B: 0 }), cost: 0 })]);
  });
});

describe('S13 — tap riders and the Wild Growth bonus', () => {
  it('City of Brass mana has no immediate damage rider; its tap trigger owns damage', () => {
    const city = card('p_cob', 'City of Brass', 'Land', 'Whenever this land becomes tapped, it deals 1 damage to you.\n{T}: Add one mana of any color.');
    const opts = getManaProduction(city, {}).options;
    expect(opts.length).toBe(5);
    expect(opts.every(o => !o.pain)).toBe(true);
  });
  it("Forbidden Orchard's targeted Spirit trigger waits on the stack when it pays", () => {
    const orchard = card('p_orch', 'Forbidden Orchard', 'Land', '{T}: Add one mana of any color.\nWhenever you tap this land for mana, target opponent creates a 1/1 colorless Spirit creature token.');
    const payment = solveManaPayment(parseManaCost('{G}'), emptyPool(), [orchard], 0, {});
    expect(payment.tapPlan[0].riders).toBeUndefined();
    let after = applyTapPlanSacrifices(base({ playerBattlefield: [orchard] }), payment.tapPlan, 'player', { tokensData: [] });after=chooseZoneTriggerTarget(after,'ai');
    expect(after.aiBattlefield).toHaveLength(0);expect(after.stack).toHaveLength(1);expect(after.stack[0].targetCardId).toBe('ai');
    expect(resolveScriptedItem(after,after.stack[0]).state.aiBattlefield.map(c => c.name)).toEqual(['Spirit Token']);
  });
  it('Wild Growth adds {G} to the enchanted land, Utopia Sprawl the chosen colour', () => {
    const forest = card('p_forest', 'Forest', 'Basic Land — Forest', '');
    const growth = card('p_growth', 'Wild Growth', 'Enchantment — Aura', 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.', { attachedTo: 'p_forest' });
    const sprawl = card('p_sprawl', 'Utopia Sprawl', 'Enchantment — Aura', 'Enchant Forest\nAs this Aura enters, choose a color.\nWhenever enchanted Forest is tapped for mana, its controller adds an additional one mana of the chosen color.', { attachedTo: 'p_forest', chosenColor: 'Blue' });
    const s = base({ playerBattlefield: [forest, growth, sprawl] });
    const statics = computeStatics(s);
    expect(statics.get('p_forest').manaBonus).toEqual({ G: 1, U: 1 });
    const opts = getManaProduction(forest, { battlefield: s.playerBattlefield, staticsMap: statics }).options;
    expect(opts).toEqual([expect.objectContaining({ bundle: expect.objectContaining({ G: 2, U: 1 }) })]);
    const payment = solveManaPayment(parseManaCost('{2}{U}'), emptyPool(), s.playerBattlefield, 0, { staticsMap: statics });
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan.map(t => t.name)).toEqual(['Forest']);
    expect(compileAbilities(growth).find(a => /tapped for mana/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
  });
});

describe('S13 — the Swords', () => {
  const SWORD = 'Equipped creature gets +2/+2 and has protection from black and from green.\nWhenever equipped creature deals combat damage to a player, that player discards a card and you untap all lands you control.\nEquip {2}';
  it('grants protection the targeting and blocking halves both read', () => {
    const host = card('p_host', 'Knight', 'Creature — Human Knight', '', { power: '2', toughness: '2' });
    const sword = card('p_sword', 'Sword of Feast and Famine', 'Artifact — Equipment', SWORD, { attachedTo: 'p_host' });
    const s = base({ playerBattlefield: [host, sword] });
    const statics = computeStatics(s);
    expect(statics.get('p_host').keywordParams.protection).toEqual(['black', 'green']);
    expect(protectionFrom(host, statics)).toEqual(['black', 'green']);
    const doom = card('ai_doom', 'Doom Blade', 'Instant', 'Destroy target nonblack creature.', { colors: ['B'], manaCost: '{1}{B}' });
    const bolt = card('ai_bolt', 'Lightning Bolt', 'Instant', '', { colors: ['R'], manaCost: '{R}' });
    expect(canTarget(doom, 'ai', host, 'player', statics)).toBe(false);
    expect(canTarget(bolt, 'ai', host, 'player', statics)).toBe(true);
    const greenBlocker = card('ai_bear', 'Bear', 'Creature — Bear', '', { colors: ['G'], manaCost: '{1}{G}' });
    expect(blockPairError({ ...host, attacking: true }, greenBlocker, statics)).toMatch(/protection from green/);
  });
  it('its trigger discards for the damaged player and untaps every land', () => {
    const sword = card('p_sword', 'Sword of Feast and Famine', 'Artifact — Equipment', SWORD);
    const trig = compileAbilities(sword).find(a => a.kind === 'triggered');
    // 3D — the Sword's "THAT player discards a card" is the seat the combat
    // damage was dealt to: the additive `scope: 'damaged'`.
    expect(trig.effects).toEqual([
      expect.objectContaining({ kind: 'discard', amount: 1, who: 'opponent', scope: 'damaged' }),
      expect.objectContaining({ kind: 'untapLands', amount: 'all' })
    ]);
    const s = base({ playerBattlefield: [sword, card('p_l1', 'Forest', 'Basic Land — Forest', '', { tapped: true }), card('p_l2', 'Island', 'Basic Land — Island', '', { tapped: true })] });
    const muts = toMutations(trig, { controller: 'player', sourceCard: sword, state: s });
    expect(muts.filter(m => m.type === 'TAP_UNTAP_CARD').length).toBe(2);
  });
});

describe('S13 — a granted quoted trigger', () => {
  const UMBRA = 'Enchant creature\nEnchanted creature gets +2/+2 and has "Whenever this creature attacks, untap all lands you control."\nUmbra armor (If enchanted creature would be destroyed, instead remove all damage from it and destroy this Aura.)';
  it('compiles as a derived, host-scoped triggered ability of the Aura', () => {
    const umbra = card('p_umbra', 'Bear Umbra', 'Enchantment — Aura', UMBRA);
    const derived = compileAbilities(umbra).find(a => a.derived);
    expect(derived).toMatchObject({ kind: 'triggered', scope: 'host', confidence: 'parsed', trigger: 'Whenever this creature attacks' });
    expect(derived.effects).toEqual([expect.objectContaining({ kind: 'untapLands', amount: 'all' })]);
  });
  it("fires for the HOST's attack and untaps the lands on resolution", () => {
    const bear = card('p_bear', 'Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' });
    const umbra = card('p_umbra', 'Bear Umbra', 'Enchantment — Aura', UMBRA, { attachedTo: 'p_bear' });
    const lands = [card('p_l1', 'Forest', 'Basic Land — Forest', '', { tapped: true }), card('p_l2', 'Forest', 'Basic Land — Forest', '', { tapped: true })];
    const s = base({ playerBattlefield: [bear, umbra, ...lands], aiBattlefield: [card('ai_x', 'Wall', 'Creature — Wall', '')] });
    // Bear Umbra's attack trigger is registry-known and applies inline at the
    // declaration (`fired`); the derived compiled ability is what the REPORT
    // and any non-registry quoted trigger resolve through.
    const declared = declareAttackers(s, 'player', [{ cardId: 'p_bear' }], { tokensData: [] });
    expect(declared.fired).toContain('Bear Umbra');
    expect(declared.state.playerBattlefield.filter(c => /Land/.test(c.typeLine)).every(c => !c.tapped)).toBe(true);
    expect(matchTriggeredAbilities(umbra, 'attack', { controller: 'player', subjectController: 'player', subject: bear, state: s }).length).toBe(1);
    // and NOT for another creature's attack
    const other = card('p_other', 'Elf', 'Creature — Elf', '', { power: '1', toughness: '1' });
    const s2 = base({ playerBattlefield: [bear, umbra, other, ...lands], aiBattlefield: [] });
    const notHost = declareAttackers(s2, 'player', [{ cardId: 'p_other' }], { tokensData: [] });
    expect(notHost.fired).not.toContain('Bear Umbra');
    expect(notHost.state.playerBattlefield.filter(c => /Land/.test(c.typeLine)).every(c => c.tapped)).toBe(true);
    expect(matchTriggeredAbilities(umbra, 'attack', { controller: 'player', subjectController: 'player', subject: other, state: s2 }).length).toBe(0);
  });
  it('Combat Research draws on the host\'s combat damage', () => {
    const research = card('p_cr', 'Combat Research', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has "Whenever this creature deals combat damage to a player, draw a card."\nAs long as enchanted creature is legendary, it gets +1/+1 and has ward {1}.', { attachedTo: 'p_bear' });
    const derived = compileAbilities(research).find(a => a.derived);
    expect(derived).toMatchObject({ scope: 'host', confidence: 'parsed' });
    expect(derived.effects).toEqual([expect.objectContaining({ kind: 'draw', amount: 1 })]);
    const bear = card('p_bear', 'Grizzly Bears', 'Creature — Bear', '');
    const hits = matchTriggeredAbilities(research, 'combatDamageToPlayer', { controller: 'player', subjectController: 'player', subject: bear, state: base({ playerBattlefield: [bear, research] }) });
    expect(hits.length).toBe(1);
  });
});
