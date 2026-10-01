import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LATENCY_BANK_KEY, LATENCY_BANK_SIZE, readLatencyBank, writeLatencyBank, pokerFaceDelay } from '../aiTurnSkip';

// 0.51.0 — the poker face's first pauses of a match. Before the table has
// seen a real decision, a guessed 1.5–4.5 s pause would stand out against a
// model that really takes twenty seconds; the real latencies are kept
// across matches per provider, model and endpoint.
const memoryStorage = (seed = {}) => {
  const data = { ...seed };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

describe('the latency bank', () => {
  it('keeps each model\'s real latencies, newest last, capped', () => {
    const storage = memoryStorage();
    for (let i = 0; i < LATENCY_BANK_SIZE + 5; i += 1) writeLatencyBank(storage, 'openrouter|m|', 1000 + i);
    writeLatencyBank(storage, 'gemini|g|', 20000);
    const bank = readLatencyBank(storage, 'openrouter|m|');
    expect(bank).toHaveLength(LATENCY_BANK_SIZE);
    expect(bank.at(-1)).toBe(1000 + LATENCY_BANK_SIZE + 4);
    expect(readLatencyBank(storage, 'gemini|g|')).toEqual([20000]);
    expect(readLatencyBank(storage, 'nobody|x|')).toEqual([]);
  });

  it('ignores junk and survives blocked or corrupt storage', () => {
    expect(readLatencyBank(memoryStorage({ [LATENCY_BANK_KEY]: '{not json' }), 'k')).toEqual([]);
    expect(readLatencyBank(memoryStorage({ [LATENCY_BANK_KEY]: '[1,2]' }), 'k')).toEqual([]);
    expect(readLatencyBank(null, 'k')).toEqual([]);
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(() => writeLatencyBank(blocked, 'k', 500)).not.toThrow();
    const storage = memoryStorage();
    writeLatencyBank(storage, 'k', -3);
    writeLatencyBank(storage, 'k', Number.NaN);
    writeLatencyBank(storage, '', 500);
    expect(storage.data[LATENCY_BANK_KEY]).toBeUndefined();
  });

  it('feeds the first pause of a match the model\'s real pace, not the guess', () => {
    const storage = memoryStorage();
    [18000, 21000, 24000].forEach(ms => writeLatencyBank(storage, 'k', ms));
    const ms = pokerFaceDelay(readLatencyBank(storage, 'k'), 3000, () => 0.5);
    expect(ms).toBeGreaterThan(15000);
  });

  it('is read by the table before it falls back to a guess, and written by real decisions', () => {
    const src = readFileSync(new URL('../../components/Tabletop.jsx', import.meta.url), 'utf8');
    expect(src).toContain('if (seatHasModel(seat)) writeLatencyBank(localStorage, modelKeyOf(seat), ms);');
    expect(src).toContain('const history = seen.length || !model ? seen : readLatencyBank(localStorage, modelKeyOf(seat));');
    // The drivers' "no refusal" checks read the private refusals off the dev mirror.
    expect(src).toContain('state: refused.length ? { ...gameState, devRefusals: [...refused] } : gameState');
  });
});
