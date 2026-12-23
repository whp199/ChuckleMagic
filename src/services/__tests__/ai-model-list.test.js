// 0.101: what setup offers, and what it says about a saved model that has gone.
import { describe, expect, it } from 'vitest';
import { DEFAULT_GEMINI_MODEL, DEFAULT_OPENROUTER_MODEL } from '../aiConfig';
import { findModel, GEMINI_SHORTLIST, modelNotice, offered, OPENROUTER_SHORTLIST, readModels } from '../aiModelList';

const listed = (...ids) => readModels({ data: ids.map(id => ({ id })) });

describe('the shortlists', () => {
  it('offer the defaults, and none of the ids that have gone', () => {
    expect(OPENROUTER_SHORTLIST[0].id).toBe(DEFAULT_OPENROUTER_MODEL);
    expect(GEMINI_SHORTLIST[0].id).toBe(DEFAULT_GEMINI_MODEL);
    const ids = [...OPENROUTER_SHORTLIST, ...GEMINI_SHORTLIST].map(({ id }) => id);
    // Absent from OpenRouter's public list on 2026-12-22, or leaving it.
    for (const gone of ['openai/gpt-5.2-mini', 'meta-llama/llama-3.3-70b-instruct:free', 'google/gemini-3.7-flash', 'gemini-3.7-flash']) expect(ids).not.toContain(gone);
  });
  it('leave out what the provider no longer lists, and stay whole when it did not say', () => {
    expect(offered(OPENROUTER_SHORTLIST, listed('moonshotai/kimi-k3', 'other/model')).map(({ id }) => id)).toEqual(['moonshotai/kimi-k3']);
    for (const unknown of [null, []]) expect(offered(OPENROUTER_SHORTLIST, unknown)).toHaveLength(OPENROUTER_SHORTLIST.length);
  });
});

describe('the provider\'s list', () => {
  it('is read once per id, sorted, with OpenRouter\'s end date', () => {
    expect(readModels({ data: [{ id: 'b', expiration_date: '2027-01-28' }, { id: 'a' }, { id: 'a' }, { id: 7 }, null, { id: ' ' }] }))
      .toEqual([{ id: 'a', expires: null }, { id: 'b', expires: '2027-01-28' }]);
    for (const odd of [null, {}, { data: 'no' }]) expect(readModels(odd)).toEqual([]);
  });
  it('finds Ollama\'s ":latest" and OpenRouter\'s routing suffixes, but not a missing ":free"', () => {
    expect(findModel(listed('llama3.2:latest'), 'llama3.2')).toBeTruthy();
    expect(findModel(listed('llama3.2:latest'), 'llama3.2:70b')).toBeUndefined();
    expect(findModel(listed('openai/gpt-6.1-terra'), 'openai/gpt-6.1-terra:nitro')).toBeTruthy();
    expect(findModel(listed('openai/gpt-6.1-terra'), 'openai/gpt-6.1-terra:free')).toBeUndefined();
  });
});

describe('what setup says about the model it holds', () => {
  const say = (provider, model, models) => modelNotice({ provider, model, models });
  it('names a saved model that has gone', () => {
    expect(say('openrouter', 'openai/gpt-5.2-mini', listed('a/b'))).toEqual({ gone: true, text: 'OpenRouter no longer has openai/gpt-5.2-mini. Choose another model.' });
    expect(say('gemini', 'gemini-2.0-flash', [])).toMatchObject({ gone: true });
    expect(say('custom', 'llama3.2', [])).toMatchObject({ gone: true, text: expect.stringContaining('Your server does not list a model named llama3.2.') });
  });
  it('gives the date of one that is leaving, and says what Google did with 3.7', () => {
    expect(say('openrouter', 'a/b', [{ id: 'a/b', expires: '2027-01-28' }])).toMatchObject({ gone: false, text: expect.stringContaining('2027-01-28') });
    expect(say('gemini', 'gemini-3.7-flash', null)).toMatchObject({ gone: false, text: expect.stringContaining('gemini-3.8-flash') });
  });
  it('says nothing when it does not know, or when the model is there', () => {
    expect(say('openrouter', 'a/b', null)).toBe(null);
    expect(say('openrouter', 'a/b', [])).toBe(null);
    expect(say('openrouter', '@preset/mine', listed('a/b'))).toBe(null);
    expect(say('custom', 'a', null)).toBe(null);
    expect(say('custom', '', listed('a'))).toBe(null);
    expect(say('openrouter', 'a/b', listed('a/b'))).toBe(null);
  });
});
