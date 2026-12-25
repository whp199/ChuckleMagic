// Triggers that were read whole and yet did nothing, without a word: whom "defending player", "it" and "its
// power" mean, and which creatures are "attacking modified creatures".
import { describe, it, expect } from 'vitest';
import { table, card, names, named, settle, cast, resolveSpell, size, human } from './r2-effects-table.fixture';
import { declareAttackers } from '../attackers';
import { applyMutations, fireUpkeepEndTriggers } from '../mutations';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { isUnreadItem } from '../unreadEffects';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { announceZoneTargets, announcedTriggerSpec, chooseZoneTriggerTarget, zoneTargetCandidates } from '../zoneTargets';
import { computeStatics, hasKeywordWithStatics } from '../statics';

const board = (bf, zones = {}, foe = {}, over = {}) => {
  const s = table({ ai: { bf, lib: ['Forest', 'Shock', 'Island'], ...zones }, ai2: { bf: ['Grizzly Bears', 'Wind Drake'], lib: ['Forest'], ...foe }, ai3: { bf: ['Hill Giant'], lib: ['Forest'] } }, over);
  s.aiBattlefield = s.aiBattlefield.map(c => ({ ...c, summoningSickness: false }));
  return s;
};
const attack = (s, ...at) => settle(declareAttackers({ ...s, currentPhase: 'declareAttackers' }, 'ai', at.map(i => ({ cardId: s.aiBattlefield[i].instanceId, defender: 'ai2' })), {}).state);
const hurt = (s, seat) => s[`${seat}Battlefield`].filter(c => c.damageMarked > 0).map(c => c.name).sort();
const dies = s => settle(applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.aiBattlefield[0].instanceId, to: 'graveyard', destroy: true }], 'ai', { forceStackTriggers: true }));

describe('each creature defending player controls (CR 508.5)', () => {
  it('Ronin Cliffrider hits those of the player attacked, and nobody else\'s', () => {
    const s = attack(board(['Ronin Cliffrider', 'Hill Giant']), 0);
    expect([hurt(s, 'ai2'), hurt(s, 'ai'), hurt(s, 'ai3')]).toEqual([['Grizzly Bears', 'Wind Drake'], [], []]);
  });
  it('Scalding Salamander spares the one that flies', () => {
    expect(hurt(attack(board(['Scalding Salamander']), 0), 'ai2')).toEqual(['Grizzly Bears']);
  });
  it('Gouged Zealot needs four card types in the graveyard', () => {
    const gy = ['Shock', 'Divination', 'Mind Stone', 'Hill Giant'];
    expect([hurt(attack(board(['Gouged Zealot'], { gy }), 0), 'ai2'), hurt(attack(board(['Gouged Zealot'], { gy: gy.slice(1) }), 0), 'ai2')]).toEqual([['Grizzly Bears', 'Wind Drake'], []]);
  });
});

describe('"shuffle it into its owner\'s library" when it dies', () => {
  it('Cavalier of Gales goes back, and its controller scries 2', () => {
    const s = dies(board(['Cavalier of Gales']));
    expect([names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Library').sort(), s.logHistory.some(l => /\[Scry\] AI looks at 2/.test(l))]).toEqual([[], ['Cavalier of Gales', 'Forest', 'Island', 'Shock'], true]);
  });
  it('not one that has left the graveyard before the ability resolves (CR 400.7)', () => {
    const s = board(['Cavalier of Gales']), id = s.aiBattlefield[0].instanceId;
    const dead = applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', destroy: true }], 'ai', { forceStackTriggers: true });
    const z = settle(applyMutations(dead, [{ type: 'MOVE_CARD', cardId: id, to: 'exile' }], 'ai', {}));
    expect([names(z, 'ai', 'Library').includes('Cavalier of Gales'), named(z, 'ai', 'Cavalier of Gales').length]).toEqual([false, 0]);
  });
});

describe('the attacker\'s own power, and what is modified', () => {
  it('Tanuki Transplanter adds {G} for each power of the creature that attacks: its own, or the equipped one\'s', () => {
    const green = s => s.aiManaPool.G;
    const alone = board(['Tanuki Transplanter']), worn = board(['Tanuki Transplanter', 'Hill Giant', 'Craw Wurm']);
    worn.aiBattlefield[0].attachedTo = worn.aiBattlefield[1].instanceId;
    expect([green(attack(alone, 0)) - green(alone), green(attack(worn, 1)) - green(worn), green(attack(worn, 2)) - green(worn)]).toEqual([2, 3, 0]);
  });
  it('War Machine gives double strike to an attacker with a counter, not to a plain one nor to one that stays home (CR 700.9)', () => {
    const s = board(['War Machine, Avenging Arsenal', 'Hill Giant', 'Craw Wurm', 'Goblin Piker']);
    for (const i of [1, 3]) s.aiBattlefield[i].counters = { '+1/+1': 1 };
    const z = attack(s, 0, 1, 2), statics = computeStatics(z);
    expect(['Hill Giant', 'Craw Wurm', 'Goblin Piker'].map(n => hasKeywordWithStatics(named(z, 'ai', n)[0], 'double strike', statics))).toEqual([true, false, false]);
  });
  it('Woodland Champion gets a counter for each token that enters, and none for an opponent\'s', () => {
    const s = board(['Woodland Champion'], { hand: ['Raise the Alarm'] }), foe = board(['Woodland Champion'], {}, { hand: ['Raise the Alarm'] }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    expect([size(cast(s, 'Raise the Alarm'), 'Woodland Champion'), size(resolveSpell(foe, 'Raise the Alarm', {}, 'ai2'), 'Woodland Champion')]).toEqual(['4/4', '2/2']);
  });
});

describe('"you may" that was taken, and then nothing came of it', () => {
  it('Orchard Warden gains the toughness of the Treefolk that entered, and nothing for another creature', () => {
    const after = c => { const s = board(['Orchard Warden'], { hand: [c] }); return cast(s, c).aiLife - s.aiLife; };
    expect([after('Bosk Banneret'), after('Hill Giant')]).toEqual([3, 0]);
  });
  it('Archon of Redemption gains the power of a creature with flying, itself included', () => {
    const after = (bf, c) => { const s = board(bf, { hand: [c] }); return cast(s, c).aiLife - s.aiLife; };
    expect([after(['Archon of Redemption'], 'Wind Drake'), after(['Archon of Redemption'], 'Hill Giant'), after([], 'Archon of Redemption')]).toEqual([2, 0, 3]);
  });
  it('Kor Outfitter puts an Equipment on a creature; without an Equipment nothing happens', () => {
    const s = cast(board(['Bonesplitter', 'Hill Giant'], { hand: ['Kor Outfitter'] }), 'Kor Outfitter');
    expect(size(s, 'Hill Giant')).toBe('5/3');
    expect(size(cast(board(['Hill Giant'], { hand: ['Kor Outfitter'] }), 'Kor Outfitter'), 'Hill Giant')).toBe('3/3');
  });
  it('a person names the Equipment, then the creature, and is asked whether to attach', () => {
    const start = human(table({ player: { bf: ['Bonesplitter', 'Loxodon Warhammer', 'Hill Giant'], lib: ['Forest'] }, ai2: { bf: ['Grizzly Bears', 'Mind Stone'], lib: ['Forest'] } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const kor = card('Kor Outfitter', 'player'), [splitter, , giant] = start.playerBattlefield;
    const s = applyMutations(emitEvent({ ...start, playerBattlefield: [...start.playerBattlefield, kor] }, { type: 'etb', controller: 'player', subject: kor }, {}).state, [], 'player', {});
    const offered = st => zoneTargetCandidates(st, announcedTriggerSpec(st.stack.at(-1)), 'player').map(c => c.name).sort();
    const first = announceZoneTargets(s), second = chooseZoneTriggerTarget(first, splitter.instanceId);
    expect([offered(first), offered(second)]).toEqual([['Bonesplitter', 'Loxodon Warhammer'], ['Hill Giant', 'Kor Outfitter']]);
    const asked = settle(chooseZoneTriggerTarget(second, giant.instanceId));
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', labels: ['Attach Bonesplitter', 'Leave as is'] });
    expect([0, 1].map(pick => named(answerResolutionChoice(asked, pick, {}), 'player', 'Bonesplitter')[0].attachedTo || null)).toEqual([giant.instanceId, null]);
  });
  it('Mana Echoes adds {C} for each creature you control that shares a type with the one that entered (CR 205.3m)', () => {
    const added = (bf, c) => { const s = board(['Mana Echoes', ...bf], { hand: [c] }), pay = board(bf, { hand: [c] }); return cast(s, c).aiManaPool.C - cast(pay, c).aiManaPool.C; };
    expect([added(['Goblin Piker', 'Hill Giant'], 'Goblin Piker'), added(['Goblin Piker', 'Hill Giant'], 'Wind Drake')]).toEqual([2, 1]);
  });
  it('Grave Venerations returns a creature card for the monarch, and nothing for anybody else', () => {
    const end = (s, monarch) => settle(fireUpkeepEndTriggers({ ...s, monarch, currentPhase: 'end' }, 'endStep', 'ai').state);
    const s = board(['Grave Venerations'], { gy: ['Craw Wurm', 'Shock'] });
    expect([names(end(s, 'ai'), 'ai', 'Graveyard'), names(end(s, 'ai2'), 'ai', 'Graveyard')]).toEqual([['Shock'], ['Craw Wurm', 'Shock']]);
    const mine = human(table({ player: { bf: ['Grave Venerations'], gy: ['Craw Wurm'], lib: ['Forest', 'Forest'] }, ai2: { lib: ['Forest'] } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const asked = settle(fireUpkeepEndTriggers({ ...mine, monarch: 'player', currentPhase: 'end' }, 'endStep', 'player').state);
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Grave Venerations' });   // the card is aimed at first (CR 603.3d)
  });
  it('a trigger with two targets nobody asks for counts as unread, and the table says so (Chromeshell Crab)', () => {
    const s = board(['Chromeshell Crab', 'Hill Giant']), crab = s.aiBattlefield[0], ability = compileAbilities(crab).find(a => a.kind === 'triggered');
    expect(decisionServedTrigger(ability)).toBe(false);
    const z = settle(emitEvent(s, { type: 'turnedFaceUp', controller: 'ai', subject: crab }, {}).state);
    expect([z.unread, isUnreadItem(z, z.stack[0])]).toEqual(['Chromeshell Crab', true]);
  });
});
