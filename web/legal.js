import { DATE, LEGAL } from '/legal-text.js';

const page = location.pathname === '/terms' ? 'terms' : 'privacy'; const other = page === 'terms' ? 'privacy' : 'terms';
const $ = (id) => document.getElementById(id); const el = (tag, text) => Object.assign(document.createElement(tag), text ? { textContent: text } : {});
let lang = (localStorage.lang ?? navigator.language).startsWith('fr') ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
const who = await fetch('/api/legal').then((r) => r.json());
const fill = (text) => text.replace(/\{(who|mail|country)\}/g, (_, k) => who[k]);
function draw() {
  const x = LEGAL[lang][page]; document.documentElement.lang = lang; document.title = `Haki · ${x.title}`;
  $('title').textContent = x.title; $('intro').textContent = x.intro; $('lang').textContent = lang === 'fr' ? 'English' : 'Français';
  $('other').textContent = { en: { privacy: 'Privacy', terms: 'Terms' }, fr: { privacy: 'Confidentialité', terms: 'Conditions' } }[lang][other]; $('other').href = `/${other}`;
  $('date').textContent = `${lang === 'fr' ? 'En vigueur depuis le' : 'In effect since'} ${new Date(`${DATE}T12:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  $('list').replaceChildren(...x.parts.map(([title, texts]) => { const s = el('section'); s.className = 'card'; s.append(el('h2', title), ...texts.map((text) => el('p', fill(text)))); return s; }));
}
$('lang').onclick = () => { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; draw(); };
draw();
