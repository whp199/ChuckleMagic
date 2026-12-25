// The person's window for "sacrifice …" offers what the card's words offer:
// "another permanent" never the source, "with the greatest power" only the
// greatest (CR 701.21a: the player chooses among the permanents described).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { table, spell, fires, resolve, names } from './r3-person.fixture';
import { parkedSacrifice } from '../sacrificeWindow';
import { sacrificePool } from '../abilities';
import { computeStatics } from '../statics';

/** What the window shows for the request the engine made. */
const offered = (state, request) => {
  const req = parkedSacrifice(request, 9);
  return names(sacrificePool(state.playerBattlefield, req.filter, { nontoken: !!req.nontoken, exceptId: req.exceptId || null, staticsMap: computeStatics(state), greatest: req.greatest, state }));
};

describe('the window for a sacrifice', () => {
  it('Korvold\'s "another permanent" leaves Korvold out', () => {
    const s = table({ player: { bf: ['Korvold, Fae-Cursed King', 'Forest', 'Grizzly Bears'] } });
    const request = resolve(fires(s, 'Korvold, Fae-Cursed King')).requests[0];
    expect(request).toMatchObject({ type: 'keepSacrifice', sacrifice: 1, filter: 'permanent' });
    expect(offered(s, request)).toEqual(['Forest', 'Grizzly Bears']);
  });
  it('"a creature with the greatest power" is no choice among smaller ones (Crackling Doom)', () => {
    const s = table({ player: { bf: ['Grizzly Bears', 'Craw Wurm', 'Hill Giant'] } });
    const asked = resolve({ state: s, item: spell('Crackling Doom', 'ai') }).state.pendingKeepSacrifice;
    expect(offered(s, asked)).toEqual(['Craw Wurm']);
  });
  it('a plain sacrifice still offers everything of its kind', () => {
    const s = table({ player: { bf: ['Grizzly Bears', 'Craw Wurm', 'Forest'] } });
    expect(offered(s, { sourceCardName: 'Probe', filter: 'creature', sacrifice: 1 })).toEqual(['Grizzly Bears', 'Craw Wurm']);
  });
  it('carries what is done afterwards, and never asks for more than is there', () => {
    const after = [{ kind: 'transformSelf' }], card = { name: 'Probe' }, returnAfter = { types: ['permanent'], another: true, optional: true };
    expect(parkedSacrifice({ sourceCardName: 'Probe', sacrifice: 3, payload: { after, returnAfter, controller: 'player' }, lifeLoss: 10, poison: 1, gainGreatestPower: true, gainController: 'ai' }, 2, card))
      .toEqual({ sourceCardName: 'Probe', filter: 'creature', keep: null, sacrifice: 2, lifeLoss: 10, poison: 1, gainGreatestPower: true, gainController: 'ai',
        payload: { resolvingCard: card, returnAfter, controller: 'player', after } });
    expect(parkedSacrifice({ sourceCardName: 'Probe', keep: 4 }, 2)).toEqual({ sourceCardName: 'Probe', filter: 'creature', keep: 2, sacrifice: null });
  });
  it('is what the table parks', () => {
    expect(readFileSync('src/components/Tabletop.jsx', 'utf8')).toContain('pendingKeepSacrifice: parkedSacrifice(activeReq, pool.length, keepResolvingCard),');
  });
});
