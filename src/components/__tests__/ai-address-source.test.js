// 0.101: an API key belongs to the server it was typed for. Changing the
// address in either setup dialog kept the key, so a cloud key went to the next
// server as a Bearer token; and the setup wizard took an address with a
// password in it. There is no DOM runner here, so the wiring is read as text
// and the rules are called.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkedBaseUrl, normalizeSeatAiOverride, serverOf } from '../../services/aiConfig';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const WIZARD = read('../SetupWizard.jsx'), SEAT = read('../SeatAiModel.jsx');

describe('the server an address points at', () => {
  it('is scheme, host and port; a path or a trailing slash is the same server', () => {
    expect(serverOf('https://api.openai.com/v1')).toBe(serverOf(' https://API.openai.com/v1/ '));
    expect(serverOf('http://localhost:11434/v1')).not.toBe(serverOf('http://localhost:1234/v1'));
    expect(serverOf('https://api.openai.com/v1')).not.toBe(serverOf('http://api.openai.com/v1'));
    for (const typing of ['', null, undefined, 'http://', 'api.openai', 'localhost:11434']) expect(serverOf(typing)).toBeNull();
  });
});

describe('an address with a password in it', () => {
  it('is refused in words that do not repeat it, in both dialogs', () => {
    for (const address of ['http://me:hush@host/v1', 'http://me@host/v1', 'https://host/v1?key=hush', 'https://host/v1#hush', 'ftp://host/v1']) {
      let error; try { checkedBaseUrl(address); } catch (e) { error = e; }
      expect(error?.message, address).toMatch(/^Use an HTTP or HTTPS base URL/);
      expect(error.message).not.toMatch(/hush|me@/);
      expect(() => normalizeSeatAiOverride({ mode: 'connection', config: { provider: 'custom', baseUrl: address, model: 'm', apiKey: '' } })).toThrow('Put credentials in the API key field.');
    }
    expect(checkedBaseUrl(' http://localhost:11434/v1/ ')).toBe('http://localhost:11434/v1');
    expect(() => checkedBaseUrl('')).toThrow('Enter a valid base URL');
  });
  it('is checked by the wizard before Test and before Save', () => {
    const test = WIZARD.slice(WIZARD.indexOf('const finish = (state)'), WIZARD.indexOf('const handleSave')), save = WIZARD.slice(WIZARD.indexOf('const handleSave'));
    expect(test.indexOf('checkedBaseUrl(baseUrl)')).toBeGreaterThan(-1);
    expect(test.indexOf('checkedBaseUrl(baseUrl)')).toBeLessThan(test.indexOf('testAiConnection('));
    expect(save.indexOf('checkedBaseUrl(address)')).toBeGreaterThan(-1);
    expect(save.indexOf('checkedBaseUrl(address)')).toBeLessThan(save.indexOf('setAiConfig({'));
    expect(save.slice(0, save.indexOf('setAiConfig({'))).toMatch(/status: 'fail'[^\n]*return;/);
  });
});

describe('a new address does not keep the old key', () => {
  it.each([['the wizard', WIZARD, 'setBaseUrl'], ['a seat', SEAT, "field('baseUrl'"]])('%s: typing and both presets go through changeAddress', (_, src, raw) => {
    const form = src.slice(src.search(/\n {2}return (?:\(|<dialog)/));
    expect(form).not.toContain(raw);
    expect((form.match(/changeAddress\(/g) || [])).toHaveLength(3);
    expect(form).toContain("changeAddress('http://localhost:11434/v1')");
    expect(form).toContain("changeAddress('http://localhost:1234/v1')");
    expect(form).toContain('changeKey(e.target.value');
  });
  it('changeAddress clears the key when the server is another', () => {
    const body = (src) => src.slice(src.indexOf('const changeAddress ='), src.indexOf('const changeKey ='));
    expect(body(WIZARD)).toMatch(/serverOf\(address\) !== keyServerRef\.current\) \{ setApiKey\(''\); keyServerRef\.current = null; \}/);
    expect(body(SEAT)).toMatch(/serverOf\(baseUrl\) !== keyServerRef\.current/);
    expect(body(SEAT)).toMatch(/otherServer \? \{ apiKey: '' \}/);
  });
});
