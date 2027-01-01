import assert from 'node:assert/strict';
import test from 'node:test';
import { grouped, matching } from '../web/menus.js';

const rows = [{ label: 'general', group: 'Chat' }, { label: 'None' }, { label: 'Événements', group: 'News', sub: 'Everyone can write' }, { label: 'gaming', group: 'Chat' }];
test('a list keeps its groups together, and the choices without one come first', () => {
  assert.deepEqual(grouped(rows).map(([name, list]) => [name, list.map((r) => r.label)]), [['', ['None']], ['Chat', ['general', 'gaming']], ['News', ['Événements']]]);
});
test('the search finds names, lines and groups, without accents or capitals', () => {
  const find = (words) => matching(rows, words).map((r) => r.label);
  assert.deepEqual([find('evene'), find('CHAT gam'), find('write'), find('zzz')], [['Événements'], ['gaming'], ['Événements'], []]);
});
