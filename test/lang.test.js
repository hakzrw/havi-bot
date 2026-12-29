import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { commands } from '../src/commands.js';
import { FR, langIn, langOfGuild, langOfUser, setUserLang, teller, translate, useSettings } from '../src/lang.js';
import { featuresMessage } from '../src/whats-new.js';

const files = fs.readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js') && !['lang.js', 'assistant.js'].includes(f));
const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// Reads a template from just after its opening quote: the key, with {0} for each value.
function keyFrom(source, at) {
  let key = ''; let n = 0;
  for (let i = at; i < source.length; i += 1) {
    if (source[i] === '\\') { key += { n: '\n' }[source[i + 1]] ?? source[i + 1]; i += 1; continue; }
    if (source[i] === '`') return key;
    if (source[i] === '$' && source[i + 1] === '{') {
      let depth = 0; let inside = 0;
      for (i += 1; i < source.length; i += 1) { if (source[i] === '`') inside += 1; if (source[i] === '{') depth += 1; if (source[i] === '}') { depth -= 1; if (!depth) break; } }
      key += `{${n}}`; n += 1; continue;
    }
    key += source[i];
  }
  return key;
}

test('everything Haki writes on Discord has a French version', () => {
  const missing = []; let count = 0;
  for (const file of files) {
    const source = read(file);
    for (const m of source.matchAll(/(?:\b[tw]|\bteller\([^`\n]*?\)|\bin(?:Guild|Interaction)\([^()]*(?:\([^()]*\))?[^()]*\))`/g)) {
      const key = keyFrom(source, m.index + m[0].length); count += 1;
      if (!Object.hasOwn(FR, key)) missing.push(`${file}: ${key}`);
    }
  }
  assert.deepEqual(missing, []);
  assert.ok(count > 150, `found ${count}`);
});

test('errors that people can meet on Discord have a French version', () => {
  const missing = [];
  // The website shows its own words for these, by code. Without a code, or in a message, the text itself is shown.
  for (const file of files) {
    const source = read(file);
    for (const m of source.matchAll(/new UserError\((['"`])/g)) {
      const at = m.index + m[0].length; const quote = m[1];
      const text = quote === '`' ? keyFrom(source, at) : JSON.parse(`"${source.slice(at).match(quote === "'" ? /^(?:\\.|[^'\\])*/ : /^(?:\\.|[^"\\])*/)[0].replace(/\\'/g, "'").replace(/(?<!\\)"/g, '\\"')}"`);
      const coded = new RegExp(`^(?:\\\\.|[^${quote}\\\\])*${quote}, '`).test(source.slice(at));
      if (!coded && !Object.hasOwn(FR, text) && !text.startsWith('Write it like this: `{0}')) missing.push(`${file}: ${text}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('slash commands are described in both languages', () => {
  const visit = (x) => {
    assert.ok(x.description_localizations.fr, x.description);
    assert.ok(x.description_localizations.fr.length <= 100, x.description);
    if (x.name_localizations) assert.match(x.name_localizations.fr, /^[\p{Ll}\p{N}_-]{1,32}$/u);
    for (const c of x.choices ?? []) assert.ok(c.name_localizations.fr, c.name);
    if (x.type === 1) assert.equal(x.name_localizations, undefined);
    (x.options ?? []).forEach(visit);
    if ((x.options ?? []).some((o) => o.type > 2)) for (const o of x.options) assert.ok(o.name_localizations.fr, o.name);
  };
  for (const c of commands) visit(c.toJSON());
});

test('values keep their place, and finished errors are translated', () => {
  assert.equal(teller('fr')`${'Ana'} cleared ${3} messages in <#${9}> from <@${7}>.`, 'Ana a effacé 3 messages de <@7> dans <#9>.');
  assert.equal(teller('en')`Deleted ${3} messages.`, 'Deleted 3 messages.');
  assert.equal(translate('I can\'t find a member called "Bob".', 'fr'), 'Je ne trouve pas de membre nommé « Bob ».');
  assert.equal(translate('Pick a number from 1 to 5.', 'fr'), 'Choisis un nombre de 1 à 5.');
  assert.equal(translate('Anything', 'en'), 'Anything');
});

test('the language follows the message, the person, then the server', () => {
  assert.equal(langIn('créer 🎬 soirée film'), 'fr');
  assert.equal(langIn('tableau de bord'), 'fr');
  assert.equal(langIn('lock general'), 'en');
  assert.equal(langIn('dashboard'), null);
  const file = { data: {}, save() {} }; useSettings(file);
  const guild = { id: '1', ownerId: '2', preferredLocale: 'en-US' };
  assert.equal(langOfGuild(guild), 'en');
  setUserLang('2', 'fr'); setUserLang('2', 'xx');
  assert.equal(langOfGuild(guild), 'fr'); assert.equal(langOfUser('2'), 'fr');
  assert.equal(langOfUser('3', { ...guild, ownerId: '4', preferredLocale: 'fr' }), 'fr');
  file.data['1'] = { lang: 'en' };
  assert.equal(langOfGuild(guild), 'en');
  useSettings(null);
});

test('the French /new message holds no English', () => {
  const text = JSON.stringify(featuresMessage({ lang: 'fr', url: 'https://x.example' }).embeds.map((e) => e.toJSON()));
  assert.doesNotMatch(text, /\b(?:the|your|what's|and|with|open)\b/i);
});
