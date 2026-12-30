// The public front page, for people who aren't signed in. Anyone can read it, so it never says how Haki works inside.
import { scene } from '/scene.js';

const WORDS = {
  en: {
    title: 'Your Discord server, without the headache.', intro: 'Running a server should feel like hosting a party. Haki does the boring part, and you get the party. 🎉',
    add: 'Add Haki to Discord', join: 'Create your account', sign: 'Sign in', faq: 'FAQ', privacy: 'Privacy', terms: 'Terms', other: 'Français', pause: 'Pause the scene', play: 'Play the scene', closed: 'Haki isn\'t open to new servers right now.', note: 'You need to be the owner or an admin of the server.',
    points: [['🏗️', 'Builds', 'your server in minutes.'], ['💬', 'Listens.', 'Just say what you want.'], ['⏳', 'Cleans up', 'after the party.'], ['🛡️', 'Guards the door', 'while you sleep.']],
    how: 'Three steps and you\'re in', steps: ['Press "Add Haki to Discord" and choose your server.', 'Write /dashboard in your server.', 'Open the private link Haki gives you. That\'s your account. Have fun!'],
  },
  fr: {
    title: 'Ton serveur Discord, sans prise de tête.', intro: 'Gérer un serveur devrait ressembler à une fête. Haki s\'occupe de la partie ennuyeuse, et toi, tu profites de la fête. 🎉',
    add: 'Ajouter Haki à Discord', join: 'Créer ton compte', sign: 'Se connecter', faq: 'FAQ', privacy: 'Confidentialité', terms: 'Conditions', other: 'English', pause: 'Mettre la scène en pause', play: 'Relancer la scène', closed: 'Haki n\'accepte pas de nouveaux serveurs pour le moment.', note: 'Il faut être propriétaire ou admin du serveur.',
    points: [['🏗️', 'Il construit', 'ton serveur en quelques minutes.'], ['💬', 'Il écoute.', 'Dis simplement ce que tu veux.'], ['⏳', 'Il range', 'après la fête.'], ['🛡️', 'Il garde la porte', 'pendant que tu dors.']],
    how: 'Trois étapes et c\'est parti', steps: ['Appuie sur « Ajouter Haki à Discord » et choisis ton serveur.', 'Écris /dashboard sur ton serveur.', 'Ouvre le lien privé que Haki te donne. C\'est ton compte. Amuse-toi bien !'],
  },
};
const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.includes('-')) el.setAttribute(k, v); else el[k] = v;
  el.append(...kids.flat());
  return el;
};
let lang = (localStorage.lang ?? navigator.language).startsWith('fr') ? 'fr' : 'en';
let discord = false; let open = null; // not known yet
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
const storm = scene({ h, label: (paused) => (paused ? WORDS[lang].play : WORDS[lang].pause) });
$('window').append(storm.el);

function draw() {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = `Haki · ${w.title.replace(/\.$/, '')}`;
  for (const id of ['title', 'intro', 'add', 'join', 'sign', 'faq', 'privacy', 'terms']) $(id).textContent = w[id];
  $('lang').textContent = w.other; $('lang').lang = lang === 'fr' ? 'en' : 'fr';
  $('howTitle').textContent = w.how;
  $('points').replaceChildren(...w.points.map(([icon, name, text]) => h('li', { className: 'card' }, h('span', { 'aria-hidden': 'true' }, icon), h('p', {}, h('b', {}, name), ` ${text}`))));
  $('steps').replaceChildren(...w.steps.map((s) => h('li', {}, s)));
  $('add').hidden = $('how').hidden = !open;
  $('join').hidden = !discord;
  $('note').hidden = open === null; $('note').textContent = open ? w.note : w.closed;
  storm.show();
}
$('lang').onclick = () => { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; draw(); };
draw();
fetch('/api/signin').then((r) => r.json()).then((r) => { open = r.open; discord = r.discord; $('legal').hidden = !r.legal; draw(); }).catch(() => { open = true; draw(); });
