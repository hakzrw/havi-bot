import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badness, ERROR_KINDS, kindOf } from '../web/check-help.js';
import { EN, FR } from '../web/text.js';

test('recorded errors are explained in plain words', () => {
  const said = { allowed: 'Logs failed: DiscordAPIError[50013]: Missing Permissions', dm: 'DiscordAPIError[50007]: Cannot send messages to this user', late: 'DiscordAPIError[10062]: Unknown interaction', gone: 'DiscordAPIError[10003]: Unknown Channel', link: 'TypeError: fetch failed', busy: 'RateLimitError: slow down', disk: "Error: ENOSPC: no space left on device, write", key: 'Error [TokenInvalid]: An invalid token was provided.', ai: 'AuthenticationError: 401 invalid x-api-key', other: "TypeError: Cannot read properties of undefined (reading 'id')" };
  for (const [kind, text] of Object.entries(said)) assert.equal(kindOf(text), kind, text);
  assert.deepEqual(Object.keys(said).sort(), [...ERROR_KINDS].sort());
  const e = { text: said.other, n: 1, at: Date.now(), crash: false };
  assert.deepEqual([e, { ...e, crash: true }, { ...e, n: 12 }, { ...e, n: 12, at: Date.now() - 2 * 864e5 }, { ...e, text: said.key }].map((x) => badness(x)), ['fine', 'stopped', 'often', 'fine', 'serious']);
  // Each explanation has what it is, if it is bad, and at least one step. Both languages have the same number of steps.
  const keys = [...ERROR_KINDS.map((k) => `err_${k}`), 'link', 'storage', 'full', 'files', 'away', 'joins', 'reads', 'statuses', 'open', 'signIn', 'two', 'twoStorage', 'ai'];
  for (const k of keys) { const [en, fr] = [EN, FR].map((x) => x[`why_${k}`].split('|')); assert.ok(en.length >= 3 && en[0], k); assert.equal(en.length, fr.length, k); assert.equal(Boolean(en[1]), !k.startsWith('err_'), k); }
});
