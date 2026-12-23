// 0.7.16 ZO — classifying an AI backend failure, and saying something useful.
//
// Reported: "my appimage tried to connect to an instance of LM-Studio that was
// not running. Rather than warn me, it simply did not play the game." Nine
// actor failures in the attached capture, every one `TypeError: Failed to
// fetch`, and the whole of what the player was shown per turn was:
//
//     "AI entering MAIN1 Phase."  /  "AI passes priority."
//
// THE CLASSES HERE ARE MEASURED IN THE REAL CHROMIUM THE APP RUNS IN, by
// probing a closed port, a bad hostname and an aborted request from the running
// dev server. That measurement is the reason UNREACHABLE is one class and not
// three, and it is the single most important thing this file records.

import { describe, it, expect } from 'vitest';
import {
  AI_FAILURE, classifyAiFailure, describeAiFailure, endpointLabel, failureLogLine,
  freshAiHealth, aiFailed, aiSucceeded
} from '../aiHealth';

const lmStudio = { provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'gemma4', apiKey: '' };
const openrouter = { provider: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-3.7-flash', apiKey: 'sk-or-secret' };
const gemini = { provider: 'gemini', baseUrl: '', model: 'gemini-2.0-flash', apiKey: 'AIza-secret' };

describe('ZO — the measured classes', () => {
  it('a closed port is UNREACHABLE — the exact error from the reported game', () => {
    // Verbatim from debug-2026-08-31T03-05-02, entries 76/95/125/…
    expect(classifyAiFailure(new TypeError('Failed to fetch'))).toBe(AI_FAILURE.UNREACHABLE);
  });

  it('…and so are bad DNS and a CORS refusal, because they are INDISTINGUISHABLE', () => {
    // Probed in Chromium: closed port, unresolvable host and a cross-origin
    // refusal all reject with `TypeError: Failed to fetch` and a null cause.
    // A classifier that claimed to tell them apart would be guessing, and the
    // copy for this class must therefore not name one cause as fact.
    const refused = new TypeError('Failed to fetch');
    const dns = new TypeError('Failed to fetch');
    expect(classifyAiFailure(dns)).toBe(classifyAiFailure(refused));
  });

  it('other engines word it differently and still land in the same class', () => {
    expect(classifyAiFailure(new TypeError('NetworkError when attempting to fetch resource.')))
      .toBe(AI_FAILURE.UNREACHABLE);
    expect(classifyAiFailure(new TypeError('Load failed'))).toBe(AI_FAILURE.UNREACHABLE);
  });

  it('a timeout IS distinguishable — llmFetch converts the AbortError', () => {
    expect(classifyAiFailure(new Error('AI request timed out after 60s.'))).toBe(AI_FAILURE.TIMEOUT);
    const abort = new Error('signal is aborted without reason');
    abort.name = 'AbortError';
    expect(classifyAiFailure(abort)).toBe(AI_FAILURE.TIMEOUT);
  });

  it('reads the status out of a provider error, whichever provider wrote it', () => {
    const cases = [
      ['OpenAI-Compatible API returned status 401: {"error":"bad key"}', AI_FAILURE.AUTH],
      ['Gemini API returned status 403: forbidden', AI_FAILURE.AUTH],
      ['OpenAI-Compatible API returned status 404: model not found', AI_FAILURE.NOT_FOUND],
      ['Gemini API returned status 429: quota', AI_FAILURE.RATE_LIMIT],
      ['OpenAI-Compatible API returned status 503: overloaded', AI_FAILURE.SERVER],
    ];
    cases.forEach(([message, kind]) =>
      expect({ message, kind: classifyAiFailure(new Error(message)) }).toEqual({ message, kind }));
  });

  // 0.101: a 4xx is the provider saying no to what was sent. All of these read
  // as SERVER, whose notice blames the provider and advises trying again.
  it('tells a refused request from a provider that failed', () => {
    const cases = [
      ['OpenAI-Compatible API returned status 400: {"error":{"message":"Invalid request"}}', AI_FAILURE.REJECTED],
      ['OpenAI-Compatible API returned status 422: Unprocessable', AI_FAILURE.REJECTED],
      ['OpenAI-Compatible API returned status 402: ', AI_FAILURE.CREDIT],
      ['OpenAI-Compatible API returned status 429: {"error":{"code":"insufficient_quota"}}', AI_FAILURE.CREDIT],
      ['OpenAI-Compatible API returned status 400: prompt is too long: 250000 tokens > 200000 maximum', AI_FAILURE.TOO_LONG],
      ['OpenAI-Compatible API returned status 400: x/y is not a valid model ID', AI_FAILURE.NOT_FOUND],
      ['Gemini API returned status 400: API key not valid. Please pass a valid API key.', AI_FAILURE.AUTH],
      ['OpenAI-Compatible API returned status 408: ', AI_FAILURE.TIMEOUT],
    ];
    cases.forEach(([message, kind]) =>
      expect({ message, kind: classifyAiFailure(new Error(message)) }).toEqual({ message, kind }));
    for (const kind of [AI_FAILURE.REJECTED, AI_FAILURE.CREDIT, AI_FAILURE.TOO_LONG]) {
      const { title, detail } = describeAiFailure(kind, { provider: 'custom', baseUrl: 'https://api.example.com/v1' });
      expect(`${title} ${detail}`).not.toMatch(/failed on its side|Retrying may work/);
    }
  });

  it('knows the three shapes gemini.js throws by hand', () => {
    expect(classifyAiFailure(new Error('OpenAI-Compatible API returned an empty response.'))).toBe(AI_FAILURE.EMPTY);
    // Faceoff 2026-09-17 — a refusal comes back without content too, and is its own class.
    expect(classifyAiFailure(new Error('The model declined the request (content filter, refusal: I can\'t help with that.).'))).toBe(AI_FAILURE.REFUSAL);
    expect(describeAiFailure(AI_FAILURE.REFUSAL, { provider: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' }).title).toMatch(/declined/);
    expect(classifyAiFailure(new Error('Model response missing a valid "actions" array.'))).toBe(AI_FAILURE.MALFORMED);
    expect(classifyAiFailure(new Error('No AI provider configured. Open the setup wizard to connect one.'))).toBe(AI_FAILURE.UNCONFIGURED);
  });

  it('anything else is UNKNOWN rather than a guess', () => {
    expect(classifyAiFailure(new Error('something nobody has seen'))).toBe(AI_FAILURE.UNKNOWN);
    expect(classifyAiFailure(undefined)).toBe(AI_FAILURE.UNKNOWN);
    expect(classifyAiFailure(null)).toBe(AI_FAILURE.UNKNOWN);
  });
});

describe('ZO — a server that ANSWERED is never "unreachable"', () => {
  // The review caught this by execution and it is the sharpest defect in the
  // first cut: the network regexes ran BEFORE the status check, and the status
  // line is followed by up to 300 characters of provider BODY. A 502 whose body
  // says "Failed to fetch upstream" therefore told the player their local
  // server was probably not running — a confident wrong answer, which is worse
  // than the silence this module exists to end.
  it('reads the STATUS first, so a body cannot steer the class', () => {
    const cases = [
      ['OpenAI-Compatible API returned status 502: Failed to fetch upstream', AI_FAILURE.SERVER],
      ['Gemini API returned status 503: {"error":"failed to fetch model"}', AI_FAILURE.SERVER],
      ['OpenAI-Compatible API returned status 500: NetworkError talking to backend', AI_FAILURE.SERVER],
      ['OpenAI-Compatible API returned status 401: {"hint":"Failed to fetch"}', AI_FAILURE.AUTH],
      ['OpenAI-Compatible API returned status 404: load failed', AI_FAILURE.NOT_FOUND],
    ];
    cases.forEach(([message, kind]) =>
      expect({ message, kind: classifyAiFailure(new Error(message)) }).toEqual({ message, kind }));
  });

  it('a bare network failure with no status is still UNREACHABLE', () => {
    expect(classifyAiFailure(new TypeError('Failed to fetch'))).toBe(AI_FAILURE.UNREACHABLE);
  });

  it('an all-unknown action list is a FAILURE, not a pass', () => {
    // The most invisible failure of the lot, and it produced no error object at
    // all before: the model answers, every action is dropped by the schema
    // gate, PASS_PHASE is substituted, and the model's genuine dialogue is
    // preserved — so it read as a deliberate pass in the game AND in the debug
    // capture.
    expect(classifyAiFailure(new Error('Model reply had 2 action(s), none of a known type: SUMMON, MEDITATE')))
      .toBe(AI_FAILURE.MALFORMED);
  });

  it('names a bad JSON reply however V8 words it', () => {
    // `robustJsonParse` lets the engine's own wording through verbatim, and it
    // has at least five. Matching only "unexpected token" sent the rest to
    // UNKNOWN, whose copy tells the player to go read the log — for a failure
    // this can name precisely.
    ['Unexpected end of JSON input',
      "Expected property name or '}' in JSON at position 2",
      'Expected double-quoted property name in JSON at position 9',
      '"nope" is not valid JSON',
      'Unexpected token o in JSON at position 1']
      .forEach(message =>
        expect({ message, kind: classifyAiFailure(new Error(message)) })
          .toEqual({ message, kind: AI_FAILURE.MALFORMED }));
  });
});

describe('ZO — the copy leans on the CONFIG, which we do know', () => {
  it('a local backend gets the cause that is actually likely', () => {
    const { title, detail } = describeAiFailure(AI_FAILURE.UNREACHABLE, lmStudio);
    expect(title).toMatch(/localhost:1234/);
    expect(detail).toMatch(/not running/i);
  });

  it('a remote backend does NOT get told its server is down', () => {
    const { detail } = describeAiFailure(AI_FAILURE.UNREACHABLE, openrouter);
    expect(detail).not.toMatch(/not running/i);
    expect(detail).toMatch(/internet connection|base URL/i);
  });

  it('names WHERE it tried, so the player can check the right thing', () => {
    expect(endpointLabel(lmStudio)).toBe('localhost:1234');
    expect(endpointLabel(openrouter)).toBe('openrouter.ai');
    expect(endpointLabel(gemini)).toBe('Google Gemini');
    expect(endpointLabel(null)).toBeNull();
    expect(endpointLabel({ provider: 'custom', baseUrl: 'not a url' })).toBeNull();
  });

  it('a 404 on a LOCAL backend also suggests the model is not loaded', () => {
    // The failure this user hits next: LM-Studio running with no model loaded.
    expect(describeAiFailure(AI_FAILURE.NOT_FOUND, lmStudio).detail).toMatch(/actually loaded/i);
    expect(describeAiFailure(AI_FAILURE.NOT_FOUND, openrouter).detail).not.toMatch(/actually loaded/i);
  });

  it('every class has real copy — no class falls through to a stub', () => {
    Object.values(AI_FAILURE).forEach(kind => {
      const { title, detail } = describeAiFailure(kind, lmStudio);
      expect({ kind, hasTitle: title.length > 10, hasDetail: detail.length > 10 })
        .toEqual({ kind, hasTitle: true, hasDetail: true });
    });
  });
});

describe('ZO — what must never reach the screen', () => {
  // The Gemini endpoint carries the API key IN THE URL
  // (`…:generateContent?key=${key}`, gemini.js). The moment failure text is
  // surfaced to the player, anything that interpolates a URL is a key on
  // screen and in every screenshot.
  const configs = [lmStudio, openrouter, gemini];
  const secrets = ['sk-or-secret', 'AIza-secret'];

  it('no message contains an API key', () => {
    configs.forEach(config => Object.values(AI_FAILURE).forEach(kind => {
      const text = JSON.stringify(describeAiFailure(kind, config)) + failureLogLine(kind, config);
      secrets.forEach(s => expect({ kind, leaked: text.includes(s) }).toEqual({ kind, leaked: false }));
    }));
  });

  it('no message contains a path, a query string or a scheme', () => {
    configs.forEach(config => Object.values(AI_FAILURE).forEach(kind => {
      const text = `${describeAiFailure(kind, config).title} ${describeAiFailure(kind, config).detail}`;
      expect({ kind, bad: /https?:\/\/|\?key=|\/v1\b/.test(text) }).toEqual({ kind, bad: false });
    }));
  });

  it('never echoes the provider error BODY, which can carry anything', () => {
    const nasty = new Error('OpenAI-Compatible API returned status 401: {"key":"sk-or-secret","hint":"http://evil"}');
    const kind = classifyAiFailure(nasty);
    const text = failureLogLine(kind, openrouter);
    expect(text).not.toMatch(/sk-or-secret|evil/);
  });

  it('the log line is tagged so it is findable, and is not in character', () => {
    const line = failureLogLine(AI_FAILURE.UNREACHABLE, lmStudio);
    expect(line).toMatch(/^\[AI OFFLINE\]/);
    expect(line).not.toMatch(/aether|flicker/i);
  });
});

describe('ZO — down once, not once per failure', () => {
  const F = AI_FAILURE.UNREACHABLE;

  it('announces on the FIRST failure — the reported turn was turn one', () => {
    const a = aiFailed(freshAiHealth(), F, 1);
    expect(a.announce).toBe('wentDown');
    expect(a.health).toMatchObject({ down: true, kind: F, failures: 1, sinceTurn: 1 });
  });

  it('stays quiet for the rest of the outage, and keeps counting', () => {
    // The reported game: three actor calls per AI turn, three turns, nine
    // failures. Exactly one of them should shout.
    let h = freshAiHealth();
    const announces = [];
    for (let i = 0; i < 9; i++) {
      const r = aiFailed(h, F, 1 + Math.floor(i / 3));
      h = r.health;
      announces.push(r.announce);
    }
    expect(announces.filter(Boolean)).toEqual(['wentDown']);
    expect(h.failures).toBe(9);
    expect(h.sinceTurn).toBe(1);
  });

  it('a TIMEOUT does not declare an outage on ONE strike', () => {
    // A large local model on a COLD START can legitimately exceed llmFetch's
    // 60s on its first request and be fine on the second — which is exactly the
    // setup that reported this bug. Calling that "⚠ AI OFFLINE" against a
    // working backend is the same defect pointing the other way.
    const first = aiFailed(freshAiHealth(), AI_FAILURE.TIMEOUT, 1);
    expect(first.announce).toBeNull();
    expect(first.health.down).toBe(false);
    expect(first.health.failures).toBe(1);

    const second = aiFailed(first.health, AI_FAILURE.TIMEOUT, 1);
    expect(second.announce).toBe('wentDown');
    expect(second.health.down).toBe(true);
  });

  it('a single slow call followed by a success is a non-event', () => {
    const slow = aiFailed(freshAiHealth(), AI_FAILURE.TIMEOUT, 1);
    const ok = aiSucceeded(slow.health);
    expect(ok.announce).toBeNull();          // nothing was ever announced
    expect(ok.health).toEqual(freshAiHealth());
  });

  it('UNREACHABLE still fires on the first strike — llmFetch already retried', () => {
    // A connection refused is already a second opinion: two attempts, 2s apart,
    // have failed before this is reached. Waiting for a third would keep the
    // first turn silent, and the first turn is what was reported.
    expect(aiFailed(freshAiHealth(), AI_FAILURE.UNREACHABLE, 1).announce).toBe('wentDown');
  });

  it('a DIFFERENT class restarts the strike count', () => {
    const t = aiFailed(freshAiHealth(), AI_FAILURE.TIMEOUT, 1);
    const u = aiFailed(t.health, AI_FAILURE.UNREACHABLE, 1);
    expect(u.announce).toBe('wentDown');
    expect(u.health.strikes).toBe(1);
  });

  it('a one-off timeout DURING an outage does not re-announce', () => {
    // A booting server answers one slow request in the middle of being down.
    // That is not a new problem to tell the player about.
    const down = aiFailed(freshAiHealth(), AI_FAILURE.UNREACHABLE, 1).health;
    const slow = aiFailed(down, AI_FAILURE.TIMEOUT, 2);
    expect(slow.announce).toBeNull();
    // …but a SECOND consecutive timeout is a genuinely different problem.
    expect(aiFailed(slow.health, AI_FAILURE.TIMEOUT, 2).announce).toBe('changed');
  });

  it('speaks again when the REASON changes, because the fix changes', () => {
    const down = aiFailed(freshAiHealth(), AI_FAILURE.UNREACHABLE, 1).health;
    const r = aiFailed(down, AI_FAILURE.AUTH, 2);
    expect(r.announce).toBe('changed');
    expect(r.health).toMatchObject({ kind: AI_FAILURE.AUTH, failures: 2 });
  });

  it('announces recovery exactly once, then goes quiet', () => {
    const down = aiFailed(freshAiHealth(), F, 1).health;
    const up = aiSucceeded(down);
    expect(up.announce).toBe('recovered');
    expect(up.health).toEqual(freshAiHealth());
    expect(aiSucceeded(up.health).announce).toBeNull();
  });

  it('a success while healthy is not an event', () => {
    expect(aiSucceeded(freshAiHealth())).toEqual({ health: freshAiHealth(), announce: null });
  });

  it('tolerates a missing health object rather than throwing mid-turn', () => {
    expect(aiFailed(undefined, F, 3).announce).toBe('wentDown');
    expect(aiSucceeded(undefined).announce).toBeNull();
  });
});
