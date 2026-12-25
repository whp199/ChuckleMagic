// Small things put right before a release: a price that can't be paid, a last life that isn't paid, and lines that say what happens.
import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import cards from './fixtures/effect-cards.json';
import locks from './fixtures/edhrec-player-locks-389.json';
import pitches from './fixtures/edhrec-pitch-costs.json';
import { answer, card, cast, commandZone, table, withPerson } from './r5-zones.fixture';
import { castForbiddenBySource } from '../statics';
import { printedCastTimingProblem } from '../castingTiming';
import { matchesFilter, validateCosts } from '../abilityCosts';
import { activatableAbilities } from '../abilities';
import { generateDummyResponse } from '../../services/dummyAi';
import { viewFor } from '../mirror';

for (const printed of [...locks.cards, ...pitches.cards]) if (!cards[printed.name]) cards[printed.name] = printed;

it("CR 118.3: Devoted Druid can't untap beside Solemnity, because the counter can't be put", () => {
  const ok = more => {
    const druid = card('Devoted Druid', 'ai', { tapped: true }), s = table({ ai: { bf: [druid, ...more] } });
    const { ability } = activatableAbilities(druid).map(a => ({ ability: a.ability || a })).find(a => /untap/i.test(a.ability.raw));
    return validateCosts(ability, druid, s, 'ai').ok;
  };
  expect([ok([]), ok(['Solemnity'])]).toEqual([true, false]);
});

it('a practice seat pays the life of Force of Will, but not its last (CR 119.4 lets it)', () => {
  const answers = life => {
    const s = { ...table({ ai: { hand: ['Force of Will', 'Divination'], life }, player: { bf: ['Hill Giant'] } }), aiManaPool: {} };
    const plan = generateDummyResponse(viewFor({ ...s, activePlayer: 'player', priorityPlayer: 'ai',
      stack: [{ instanceId: 'st1', card: card('Hill Giant', 'player'), controller: 'player', castBy: 'player' }] }, 'ai'));
    return (plan?.actions || []).some(a => a.type === 'CAST_SPELL' && a.pitched);
  };
  expect([answers(20), answers(2), answers(1)]).toEqual([true, true, false]);
});

it('a commander that goes home has one line in the log, without a rule number', () => {
  const mine = card('Karador, Ghost Chieftain', 'player', { isCommander: true });
  const s = withPerson(table({ ai: { hand: ['Unsummon'], lib: ['Forest'] }, player: { bf: [mine], lib: ['Island'] } }, { playerCommandZone: commandZone([mine]) }));
  const done = answer(cast(s, 'Unsummon', { targets: [mine.name] }), 0);
  expect(done.logHistory.filter(l => /Command Zone/.test(l))).toEqual(['"Karador, Ghost Chieftain" goes to the Command Zone instead of the hand.']);
});

it("Grafdigger's Cage names the zone it closes, Drannith Magistrate the hand it leaves", () => {
  const why = (name, from) => {
    const s = table({ ai: { hand: ['Shock'] }, ai2: { bf: [name] } });
    return printedCastTimingProblem(s.aiHand[0], s, 'ai', from);
  };
  expect(why("Grafdigger's Cage", 'library')).toMatch(/can't cast spells from your library\.$/);
  expect(why("Grafdigger's Cage", 'graveyard')).toMatch(/can't cast spells from a graveyard\.$/);
  expect(why('Drannith Magistrate', 'library')).toMatch(/from anywhere other than your hand\.$/);
  expect(castForbiddenBySource(table({ ai2: { bf: ["Grafdigger's Cage"] } }), 'ai', card('Shock', 'ai'), 'hand')).toBeNull();
});

it('Hold ends "Pass until resolved" at the table', () => {
  const table = readFileSync(new URL('../../components/Tabletop.jsx', import.meta.url), 'utf8');
  expect(table).toContain('onToggleHoldPriority={() => { setPassUntilEmpty(false); setGameState(');
});

it('Maestros Confluence returns a monocolored instant or sorcery card: the word goes for both', () => {
  const fits = (typeLine, colors, filter = 'monocolored instant or sorcery') => matchesFilter({ name: 'x', typeLine, colors, manaCost: colors.map(c => `{${c}}`).join('') }, filter, null);
  expect([fits('Instant', ['R']), fits('Sorcery', ['U']), fits('Instant', ['U', 'R']), fits('Sorcery', ['U', 'R']), fits('Sorcery', []), fits('Creature — Bear', ['G'])])
    .toEqual([true, true, false, false, false, false]);
  expect([fits('Sorcery', ['U'], 'red instant or sorcery'), fits('Sorcery', ['R'], 'red instant or sorcery'), fits('Sorcery', ['U'], 'instant or sorcery')]).toEqual([false, true, true]);
});
