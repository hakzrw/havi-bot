import { FAQ } from '/faq-text.js';

const WORDS = {
  en: { title: 'Questions and answers', sign: 'Sign in', privacy: 'Privacy', terms: 'Terms', other: 'Français', moreTitle: 'Didn\'t find it?', more: 'Open a ticket and a real person answers. You sign in first.', ticket: 'Open a ticket' },
  fr: { title: 'Questions et réponses', sign: 'Se connecter', privacy: 'Confidentialité', terms: 'Conditions', other: 'English', moreTitle: 'Pas trouvé ?', more: 'Ouvre un ticket et une vraie personne te répond. Tu te connectes d\'abord.', ticket: 'Ouvrir un ticket' },
};
const $ = (id) => document.getElementById(id);
let lang = (localStorage.lang ?? navigator.language).startsWith('fr') ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
function draw() {
  document.documentElement.lang = lang;
  document.title = `Haki · ${WORDS[lang].title}`;
  for (const id of ['title', 'sign', 'moreTitle', 'more', 'ticket', 'privacy', 'terms']) $(id).textContent = WORDS[lang][id];
  $('lang').textContent = WORDS[lang].other;
  $('list').replaceChildren(...FAQ[lang].map(([q, a]) => {
    const item = document.createElement('details'); item.className = 'card'; const top = document.createElement('summary'); const text = document.createElement('p');
    top.textContent = q; text.textContent = a; item.append(top, text);
    return item;
  }));
}
$('lang').onclick = () => { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; draw(); };
draw();
fetch('/api/signin').then((r) => r.json()).then((r) => { $('legal').hidden = !r.legal; }).catch(() => {});
