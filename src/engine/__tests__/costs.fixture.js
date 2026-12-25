// Shared by the costs-*.test.js files: real printed cards, a four-seat table and
// the seat-neutral way to act at it. Card texts are Scryfall's.
import { expect } from 'vitest';
import fixture from './fixtures/costs-cards.json';
import { fourSeatState } from './deckd.fixture';
import { manuallyActivatedAbilities, handActivatableAbilities, graveyardActivatableAbilities, manaAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics } from '../statics';
import { opponentsOf, zoneKey } from '../seats';
import { getManaProduction } from '../../services/rules';

let seq = 0;
export const card = (name, owner = 'ai', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  expect(printed, `missing fixture card: ${name}`).toBeTruthy();
  return { ...printed, instanceId: `${owner}_costs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
export const RICH = { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 };
/** Every seat played by the engine unless a test says otherwise, `who` on its own main phase. */
export const table = (who, over = {}) => fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', turnNumber: 6, ...over });
const ctx = { forceStackTriggers: true };
export const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
export const abilityWith = (c, text, zone = 'battlefield', state = null) => {
  const list = zone === 'hand' ? handActivatableAbilities(c) : zone === 'graveyard' ? graveyardActivatableAbilities(c)
    : [...manuallyActivatedAbilities(c, 'battlefield', state ? computeStatics(state) : undefined), ...manaAbilities(c)];
  return list.find(a => a.raw.includes(text));
};
export const activate = (s, who, c, text, extra = {}) => {
  const zone = ['Battlefield', 'Graveyard', 'Hand'].find(z => (s[zoneKey(who, z)] || []).some(x => x.instanceId === c.instanceId));
  const ability = abilityWith(c, text, zone.toLowerCase(), s);
  expect(ability, `"${c.name}" offers no ability "${text}"`).toBeTruthy();
  return act(s, who, { type: zone === 'Hand' ? 'CYCLE_CARD' : 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability.id, ...extra });
};
export const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1), ctx);
/** Resolves the stack, giving each question to `answer` (the first option by default). */
export const drain = (s, answer = r => r.options?.[0]?.id) => {
  let n = s;
  for (let i = 0; i < 40; i++) {
    if (n.pendingResolutionChoice) { n = answerResolutionChoice(n, answer(n.pendingResolutionChoice), ctx); continue; }
    if (!n.stack?.length) break;
    const r = resolveTop(n);
    if (!r.state) break;
    n = r.state;
  }
  return n;
};
export const names = list => (list || []).map(c => c.name);
export const lines = s => (s.logHistory || []).join('\n');
/** What tapping (or paying with) the permanent can add, one string an option: "G", "CC". */
export const manaOf = (s, who, c, extra = {}) => {
  const production = getManaProduction(c, { battlefield: s[zoneKey(who, 'Battlefield')], staticsMap: computeStatics(s), state: s, side: who,
    opponentBattlefields: opponentsOf(s, who).map(x => s[zoneKey(x, 'Battlefield')]), ...extra });
  return (production?.options || []).map(o => ['W', 'U', 'B', 'R', 'G', 'C'].map(k => k.repeat(o.bundle[k] || 0)).join(''));
};
