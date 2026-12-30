// The public front page, for people who aren't signed in. Anyone can read it, so it never says how Haki works inside.
import { scene } from '/scene.js';
import { FAQ } from '/faq-text.js';
import { PICKED, SETUPS, WORDS } from '/welcome-text.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.includes('-') || k === 'role') el.setAttribute(k, v); else el[k] = v;
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined).map((x) => (typeof x === 'string' && lang === 'fr' ? x.replace(/ (?=[?!:»])/g, '\u00a0').replaceAll('« ', '«\u00a0') : x)));
  return el;
};
let lang = (localStorage.lang ?? navigator.language).startsWith('fr') ? 'fr' : 'en';
let discord = false; let open = null; let legal = false; // not known yet
let setup = 'community'; let feature = 'listen';
const pick = (text) => text.split('|')[lang === 'fr' ? 1 : 0];
const setTheme = (name) => { document.documentElement.dataset.theme = name; };
setTheme(localStorage.theme === 'light' ? 'light' : 'dark');
const storm = scene({ h, label: (paused) => (paused ? WORDS[lang].play : WORDS[lang].pause) });
$('window').append(storm.el);

// One row of tabs with one panel. The arrow keys move between the tabs.
function tabs({ id, label, list, now, choose, panel }) {
  const box = h('div', { className: 'panel', id: `${id}-panel`, role: 'tabpanel', tabIndex: 0 });
  const buttons = list.map(([key, icon, text]) => h('button', { type: 'button', id: `${id}-${key}`, role: 'tab', 'aria-controls': box.id, onclick: () => show(key) }, h('span', { 'aria-hidden': 'true' }, icon), text));
  function show(key) {
    choose(key);
    list.forEach(([k], n) => { buttons[n].setAttribute('aria-selected', String(k === key)); buttons[n].tabIndex = k === key ? 0 : -1; });
    box.setAttribute('aria-labelledby', `${id}-${key}`);
    box.replaceChildren(...panel(key));
  }
  const row = h('div', { className: 'choices', role: 'tablist', 'aria-label': label }, buttons);
  row.onkeydown = (e) => {
    const at = buttons.indexOf(document.activeElement); const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault(); const next = (to + buttons.length) % buttons.length; show(list[next][0]); buttons[next].focus();
  };
  show(now);
  return [row, box];
}

const pic = (who) => (who === 'haki' ? h('img', { src: '/icon.svg', alt: '', width: 38, height: 38 }) : h('span', { className: `pic ${who === 'team' ? 'crewPic' : ''}`, 'aria-hidden': 'true' }, who === 'team' ? '🔨' : who[0]));
const says = (who, name, ...body) => h('div', { className: 'line' }, pic(who), h('div', {}, h('b', {}, name, who === 'haki' ? h('span', { className: 'app' }, WORDS[lang].setups.app) : null), ...body));
const p = (...kids) => h('p', {}, ...kids);
const tagged = (text) => text.split(/(@\w+)/).map((x) => (x.startsWith('@') ? h('span', { className: 'ping' }, x) : x));
const chip = (text, kind = '') => h('span', { className: `fake ${kind}` }, text);

// A server the way Discord shows it: its rooms, and what Haki says when they are ready.
function serverOf(key) {
  const w = WORDS[lang].setups; const s = SETUPS[key]; let n = 0;
  const rooms = s.rooms.map(([name, list]) => h('div', { className: 'rooms' }, h('h3', {}, pick(name)), h('ul', {}, list.map(([kind, emoji, room]) => {
    const row = h('li', { className: kind }, h('span', { 'aria-hidden': 'true' }, emoji), pick(room)); row.style.setProperty('--n', n += 1); return row;
  }))));
  const hello = pick(s.hello).replace('{count}', '12').split(/(\{user\}|\*\*[^*]+\*\*)/).map((x) => (x === '{user}' ? h('span', { className: 'ping' }, w.who) : x.startsWith('**') ? h('b', {}, x.slice(2, -2)) : x));
  const fill = (text) => text.replace('{c}', s.channels).replace('{r}', s.roles);
  const { sam } = WORDS[lang].demo;
  return [h('div', { className: 'mock server' },
    h('div', { className: 'side' }, h('p', { className: 'serverName' }, h('span', { 'aria-hidden': 'true' }, s.emoji), w.name), rooms),
    h('div', { className: 'chat' }, says('haki', w.bot, p(w.done), h('ul', { className: 'ticks' }, w.list.map((x) => h('li', {}, fill(x))))), says('haki', w.bot, h('p', { className: 'quote' }, ...hello)), says(sam, sam, p(w.wow))))];
}

// The door really works: find the picture that belongs to the word.
const PICTURES = ['🐘', '🎸', '🌵', '🐢', '🦋'];
function doorDemo() {
  const d = WORDS[lang].demo; const box = h('div', { className: 'mock talkBox' });
  const start = () => {
    const right = Math.floor(Math.random() * PICTURES.length); const order = PICTURES.map((x, n) => [x, n]).sort(() => Math.random() - 0.5);
    const answer = h('p', { className: 'answer', role: 'status' });
    const row = h('div', { className: 'pictures' }, order.map(([x, n]) => h('button', { type: 'button', 'aria-label': d.pictures[n], onclick: (e) => {
      if (n !== right) { e.currentTarget.disabled = true; answer.textContent = d.wrong; return; }
      answer.textContent = d.right; row.replaceChildren(h('button', { type: 'button', className: 'againBtn', onclick: () => { start(); box.querySelector('button').focus(); } }, d.again)); row.firstChild.focus();
    } }, x)));
    box.replaceChildren(says('haki', 'Haki', p(d.check), h('p', { className: 'word' }, d.pictures[right]), row, answer));
  };
  start(); return box;
}
const DEMOS = {
  listen: (d) => h('div', { className: 'mock talkBox' }, says(d.sam, d.sam, p(d.ask)), says('haki', 'Haki', p(d.made, ' ', h('span', { className: 'ping' }, d.room), '.'), p(d.locks))),
  door: doorDemo,
  protect: (d) => h('div', { className: 'mock talkBox' }, says('haki', 'Haki', h('div', { className: 'caseCard' }, h('b', {}, `🕵️ ${d.scam}`), p(d.scamText), h('div', { className: 'hiddenPic' }, d.gone)), h('div', { className: 'fakes' }, chip(`🔨 ${d.ban}`, 'red'), chip(`✅ ${d.fine}`)))),
  party: (d) => h('div', { className: 'mock talkBox' }, says('haki', 'Haki', p('🎂 ', ...tagged(d.cake))), says('haki', 'Haki', p('🎉 ', ...tagged(d.level))), says('haki', 'Haki', h('div', { className: 'caseCard gold' }, h('b', {}, `🎁 ${d.gift}`), p(d.giftText)), h('div', { className: 'fakes' }, chip(`🎉 ${d.enter}`, 'gold')))),
  team: (d) => h('div', { className: 'mock talkBox' }, h('p', { className: 'only' }, `🔒 ${d.only}`), says(d.sam, d.sam, p(d.member)), says('team', d.team, p(d.staff)), says(d.sam, d.sam, p(d.memberThanks))),
  backup: (d) => h('ul', { className: 'mock saves' }, d.saves.map(([day, why]) => h('li', {}, h('span', { 'aria-hidden': 'true' }, '💾'), h('div', {}, h('b', {}, day), h('small', {}, why)), chip(d.restore)))),
};

const title = (w) => h('div', { className: 'partHead' }, h('h2', {}, w.title), w.text ? p(w.text) : null);
const addButton = (w) => (open ? h('a', { className: 'btn main big', href: '/invite' }, w.add) : discord || open === false ? h('a', { className: 'btn main big', href: '/login' }, w.sign) : null);

function draw() {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = `Haki · ${w.title.replace(/\.$/, '')}`;
  for (const id of ['title', 'intro', 'add', 'join', 'sign']) $(id).textContent = w[id];
  $('lang').textContent = w.other; $('lang').lang = lang === 'fr' ? 'en' : 'fr';
  $('links').setAttribute('aria-label', w.sections);
  $('links').replaceChildren(...Object.entries(w.nav).map(([id, text]) => h('a', { href: `#${id}` }, text)));
  $('setups').replaceChildren(title(w.setups), ...tabs({ id: 'setup', label: w.setups.kinds, list: Object.entries(SETUPS).map(([k, s]) => [k, s.emoji, pick(s.name)]), now: setup, choose: (k) => { setup = k; }, panel: serverOf }));
  $('start').replaceChildren(title(w.start), h('ul', { className: 'paths' }, w.start.list.map(([icon, name, text]) => h('li', {}, h('span', { 'aria-hidden': 'true' }, icon), h('div', {}, h('h3', {}, name), p(text))))));
  $('features').replaceChildren(title(w.features), ...tabs({ id: 'feature', label: w.features.kinds, list: Object.entries(w.features.list).map(([k, f]) => [k, f.icon, f.tab]), now: feature, choose: (k) => { feature = k; },
    panel: (k) => [h('div', { className: 'tell' }, h('h3', {}, w.features.list[k].title), p(w.features.list[k].text)), DEMOS[k](w.demo)] }));
  $('why').replaceChildren(title(w.why), h('div', { className: 'reasons' }, w.why.list.map(([name, text]) => h('div', {}, h('h3', {}, name), p(text)))));
  $('how').replaceChildren(title(w.how), h('ol', { className: 'walk' }, w.how.list.map(([name, text]) => h('li', { className: 'card' }, h('h3', {}, name), p(text)))));
  const at = PICKED.map((q) => FAQ.en.findIndex(([x]) => x === q)).filter((n) => n >= 0);
  $('faq').replaceChildren(title(w.faq), h('div', { className: 'asked' }, at.map((n) => h('details', { className: 'card' }, h('summary', {}, FAQ[lang][n][0]), p(FAQ[lang][n][1]))), h('a', { className: 'btn', href: '/faq' }, w.faq.all)));
  $('end').replaceChildren(...[h('h2', {}, w.end.title), p(open === false ? w.end.textClosed : w.end.text), h('div', { className: 'cta' }, ...[addButton(w), h('a', { className: 'btn big', href: '/tickets' }, w.end.ticket)].filter(Boolean))]);
  const light = document.documentElement.dataset.theme === 'light';
  $('foot').replaceChildren(p(w.foot), h('div', {}, ...[h('a', { href: '/faq' }, w.nav.faq), legal && h('a', { href: '/privacy' }, w.privacy), legal && h('a', { href: '/terms' }, w.terms)].filter(Boolean),
    h('button', { type: 'button', id: 'shadeBtn', onclick: () => { localStorage.theme = light ? 'dark' : 'light'; setTheme(localStorage.theme); draw(); $('shadeBtn').focus(); } }, light ? w.dark : w.light)));
  known(); storm.show();
}
// What depends on the answer of the server.
function known() {
  const w = WORDS[lang];
  $('add').hidden = $('how').hidden = !open;
  document.querySelector('#links a[href="#how"]').hidden = !open;
  $('join').hidden = !discord;
  $('note').hidden = open === null; $('note').textContent = open ? w.note : w.closed;
}
$('lang').onclick = () => { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; draw(); };
draw();
// The parts are made here, so the browser couldn't go to one on its own yet.
const jump = () => { if (location.hash.length > 1) $(location.hash.slice(1))?.scrollIntoView(); };
fetch('/api/signin').then((r) => r.json()).then((r) => { open = r.open; discord = r.discord; legal = r.legal; }).catch(() => { open = true; }).then(() => { draw(); jump(); });
