// EDHREC cluster 486 — the chosen colour for every creature its caster
// controls: Akroma's Blessing ("Choose a color. Creatures you control gain
// protection from the chosen color until end of turn.") and Brave the
// Elements ("… White creatures you control …"). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blessing-486.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, spell) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: spell.instanceId }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const protections = (s, who) => s[who + 'Battlefield'].filter(c => /Lions|Bears/.test(c.name))
  .map(c => [c.name, (c.tempKeywordGrants || []).map(g => g.keyword).filter(k => k.startsWith('protection:'))]);
const table = (who, spellName) => {
  const foe = SEATS.find(s => s !== who), spell = card(spellName, who);
  return { spell, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [card('Savannah Lions', who), card('Grizzly Bears', who)], [who + 'Hand']: [spell], [who + 'ManaPool']: pool({ W: 3 }),
    [foe + 'Battlefield']: [card('Shivan Dragon', foe)] } };
};

describe('the chosen colour for every creature (EDHREC cluster 486)', () => {
  it('reads both spells whole, the white filter on Brave the Elements', () => {
    expect(compileAbilities(card("Akroma's Blessing", 'ai')).find(a => a.kind === 'spell').effects).toMatchObject([{ kind: 'massChosenColorProtection' }]);
    expect(compileAbilities(card('Brave the Elements', 'ai'))[0].effects).toMatchObject([{ kind: 'massChosenColorProtection', color: 'white' }]);
  });

  it.each(ENGINE)("%s: Akroma's Blessing gives each of its creatures protection from red, the colour on the opponents' board", who => {
    const { s, spell } = table(who, "Akroma's Blessing");
    expect(protections(drain(cast(s, who, spell)), who)).toEqual([['Savannah Lions', ['protection:red']], ['Grizzly Bears', ['protection:red']]]);
  });

  it.each(ENGINE)('%s: Brave the Elements protects only the white creature', who => {
    const { s, spell } = table(who, 'Brave the Elements');
    expect(protections(drain(cast(s, who, spell)), who)).toEqual([['Savannah Lions', ['protection:red']], ['Grizzly Bears', []]]);
  });

  it('the human is asked the colour, red first', () => {
    const { s, spell } = table('player', 'Brave the Elements');
    const onStack = cast(human(s, 'player'), 'player', spell);
    const r = resolveScriptedItem(onStack, onStack.stack.at(-1));
    const ask = r.requests?.[0];
    expect([ask?.type, ask?.choiceKind, ask?.labels]).toEqual(['chooseOne', 'color', ['Red', 'White', 'Blue', 'Black', 'Green']]);
    const lions = onStack.playerBattlefield.find(c => c.name === 'Savannah Lions').instanceId;
    expect(ask.optionMutations[2]).toEqual([{ type: 'GRANT_TEMP', cardIds: [lions], flags: [], protection: ['blue'] }]);
  });
});
