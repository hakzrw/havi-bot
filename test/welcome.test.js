import assert from 'node:assert/strict';
import test from 'node:test';
import { TEMPLATES } from '../src/templates.js';
import { FAQ } from '../web/faq-text.js';
import { PICKED, SETUPS, WORDS } from '../web/welcome-text.js';

test('the front page shows the real setups', () => {
  assert.deepEqual(Object.keys(SETUPS), Object.keys(TEMPLATES));
  for (const [key, plan] of Object.entries(TEMPLATES)) {
    const shown = SETUPS[key];
    assert.deepEqual([shown.emoji, shown.name, shown.roles, shown.channels], [plan.emoji, plan.name, plan.roles.length, plan.categories.reduce((n, c) => n + c[2].length, 0)], key);
    assert.deepEqual(shown.rooms, plan.categories.filter((c) => c[1] !== 'private').map(([name, , list]) => [name, list.map((c) => c.slice(0, 3))]), key);
  }
});

test('the front page says the same things in English and French, and its questions exist', () => {
  const shape = (x) => (typeof x === 'string' ? (assert.ok(x), 'text') : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])));
  assert.deepEqual(shape(WORDS.fr), shape(WORDS.en));
  assert.equal(FAQ.en.length, FAQ.fr.length);
  for (const q of PICKED) assert.ok(FAQ.en.some(([x]) => x === q), q);
});
