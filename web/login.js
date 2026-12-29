// The key sits after the # in the link, so it is never part of a web address the server or a preview sees.
const fr = (localStorage.lang ?? navigator.language).startsWith('fr');
const say = (en, french) => (fr ? french.replace(/ (?=[?!:;»])|(?<=«) /g, '\u00a0') : en);
const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
const asked = new URLSearchParams(location.search);
history.replaceState(null, '', location.pathname);
document.documentElement.lang = fr ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
// The team signs in on /dev, and keeps seeing its own page until they are in.
const team = location.pathname === '/dev' || (sessionStorage.dev === '1' && (asked.has('second') || asked.has('failed')));
if (team) { sessionStorage.dev = '1'; document.querySelector('h1').textContent = 'Havi Dev'; document.title = 'Havi Dev'; } else { delete sessionStorage.dev; document.title = say('Sign in to Havi', 'Se connecter à Havi'); }
// Discord messages about a ticket link here.
if (location.pathname === '/tickets') sessionStorage.tickets = '1';
const home = team ? '/?page=dev' : sessionStorage.tickets ? '/?page=support' : '/';
const link = say('You can also use /dashboard in your server, or write "dashboard" to Havi in a Discord DM, to get a private link.', 'Tu peux aussi utiliser /dashboard sur ton serveur, ou écrire « tableau de bord » à Havi en message privé sur Discord, pour recevoir un lien privé.');
const only = say('To sign in, use /dashboard in your server, or write "dashboard" to Havi in a Discord DM. You get a private link.', 'Pour te connecter, utilise /dashboard sur ton serveur, ou écris « tableau de bord » à Havi en message privé sur Discord. Tu reçois un lien privé.');
const away = say('Havi can\'t be reached. Try again.', 'Impossible de joindre Havi. Réessaie.');
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

$('go').textContent = say('Sign in', 'Se connecter');
$('discord').textContent = say('Continue with Discord', 'Continuer avec Discord');
$('ask').textContent = say('Code from your authenticator app', 'Code de ton application d\'authentification');
$('enter').textContent = say('Confirm', 'Confirmer');

$('askLogin').textContent = say('Login', 'Identifiant'); $('login').placeholder = say('name@havi.team', 'nom@havi.team');
$('askPassword').textContent = say('Password', 'Mot de passe'); $('doorGo').textContent = say('Sign in', 'Se connecter');
$('askNext').textContent = say('New password (at least 12 characters)', 'Nouveau mot de passe (12 caractères au moins)');
$('askAgain').textContent = say('Type it again', 'Tape-le encore une fois'); $('renewGo').textContent = say('Save and go on', 'Enregistrer et continuer');
const PROBLEMS = {
  wrong_password: say('That login or password isn\'t right.', 'Cet identifiant ou ce mot de passe n\'est pas bon.'),
  too_many_passwords: say('Too many wrong passwords. Try again in 15 minutes, or write "dashboard" to Havi in a Discord DM.', 'Trop de mots de passe faux. Réessaie dans 15 minutes, ou écris « tableau de bord » à Havi en message privé sur Discord.'),
  short_password: say('Use at least 12 characters.', 'Utilise au moins 12 caractères.'), long_password: say('That password is too long.', 'Ce mot de passe est trop long.'),
  weak_password: say('That password is too easy to guess.', 'Ce mot de passe est trop facile à deviner.'), same_password: say('Choose a password that differs from the old one.', 'Choisis un mot de passe différent de l\'ancien.'),
};
// Sends a form of this page. Returns the answer, or null after showing what is wrong.
async function submit(e, button, wrong, url, body) {
  e.preventDefault(); $(button).disabled = true; $(wrong).hidden = true;
  let problem = away;
  try {
    const res = await post(url, body); const answer = await res.json().catch(() => ({}));
    if (res.ok) return answer;
    if (answer.code === 'session') { location.replace('/dev'); return null; }
    problem = PROBLEMS[answer.code] ?? away;
  } catch { /* can't be reached */ }
  $(wrong).textContent = problem; $(wrong).hidden = false; $(button).disabled = false;
  return null;
}
// Havi made the first password. People can choose their own right away, or go on and do it later.
let made = null;
function goOn() { if (made) askPassword(true); else location.replace(home); }
function askPassword(optional = false) {
  for (const id of ['go', 'discord', 'door', 'second', 'fresh']) $(id).hidden = true;
  if (!optional) made = null;
  $('later').hidden = !optional; $('later').textContent = say('Not now', 'Plus tard'); $('later').onclick = () => location.replace(home);
  $('text').textContent = optional ? say('You\'re in! Havi made your password. Want to choose your own?', 'C\'est bon ! Havi a créé ton mot de passe. Tu veux choisir le tien ?') : say('Your password is a month old. Choose a new one to go on.', 'Ton mot de passe a un mois. Choisis-en un nouveau pour continuer.');
  $('more').textContent = ''; $('renew').hidden = false; $('next').focus();
}
$('door').onsubmit = async (e) => {
  const answer = await submit(e, 'doorGo', 'doorWrong', '/api/devlogin', { login: $('login').value, password: $('password').value });
  if (!answer) { $('password').select(); return; }
  made = answer.made && !answer.change ? $('password').value : null;
  $('password').value = '';
  if (answer.second) askCode(); else if (answer.change) askPassword(); else goOn();
};
$('renew').onsubmit = async (e) => {
  if ($('next').value !== $('again').value) { e.preventDefault(); $('renewWrong').textContent = say('The two passwords are not the same.', 'Les deux mots de passe ne sont pas les mêmes.'); $('renewWrong').hidden = false; return; }
  if (await submit(e, 'renewGo', 'renewWrong', '/api/password', { next: $('next').value, ...(made ? { password: made } : {}) })) location.replace(home);
};
function askCode() {
  for (const id of ['go', 'discord', 'door', 'fresh']) $(id).hidden = true;
  $('text').textContent = say('One more step: two-factor sign-in.', 'Encore une étape : la double authentification.');
  $('more').textContent = say('No phone? Type one of your recovery codes instead. If you have none, write "lost phone" to Havi in a Discord DM.', 'Pas de téléphone ? Tape un de tes codes de secours. Si tu n\'en as pas, écris « téléphone perdu » à Havi en message privé sur Discord.');
  $('second').hidden = false; $('code').focus();
}
$('second').onsubmit = async (e) => {
  e.preventDefault(); $('enter').disabled = true; $('wrong').hidden = true;
  try {
    const res = await post('/api/second', { code: $('code').value });
    if (res.ok) { if ((await res.json()).change) askPassword(); else goOn(); return; }
    if (res.status === 401) { location.replace(team ? '/dev' : '/login'); return; }
    const { code } = await res.json().catch(() => ({}));
    $('wrong').textContent = code === 'too_many_codes' ? say('Too many wrong codes. Try again in 15 minutes.', 'Trop de codes faux. Réessaie dans 15 minutes.') : say('That code isn\'t right. Each code works only once.', 'Ce code n\'est pas bon. Chaque code ne marche qu\'une fois.');
  } catch { $('wrong').textContent = away; }
  $('wrong').hidden = false; $('enter').disabled = false; $('code').select();
};
$('go').onclick = async () => {
  $('go').disabled = true;
  try {
    const res = await post('/api/login', { token });
    if (res.ok) { if ((await res.json()).second) askCode(); else location.replace(home); return; }
    $('text').textContent = `${say('This link has expired or was already used.', 'Ce lien a expiré ou a déjà servi.')} ${only}`;
    $('go').hidden = true;
  } catch { $('text').textContent = away; $('go').disabled = false; }
};
// The way in for someone who has never used Havi. Without the Discord button, the account comes with their server.
function newcomer(discord) {
  $('freshTitle').textContent = say('New here?', 'Nouveau ici ?');
  $('freshText').textContent = discord ? say('The Discord button creates your account. Then add Havi to your server:', 'Le bouton Discord crée ton compte. Ajoute ensuite Havi à ton serveur :') : say('There is no form to fill in. Your account comes with your server:', 'Aucun formulaire à remplir. Ton compte arrive avec ton serveur :');
  $('freshSteps').replaceChildren(...(discord ? [say('Press "Add Havi to Discord" and choose your server.', 'Appuie sur « Ajouter Havi à Discord » et choisis ton serveur.'), say('Come back here and press "Continue with Discord".', 'Reviens ici et appuie sur « Continuer avec Discord ».')]
    : [say('Press the button and choose your server. You need to be its owner or an admin.', 'Appuie sur le bouton et choisis ton serveur. Il faut en être propriétaire ou admin.'), say('Write /dashboard in your server.', 'Écris /dashboard sur ton serveur.'), say('Open the private link Havi gives you. You\'re in!', 'Ouvre le lien privé que Havi te donne. C\'est bon !')])
    .map((x) => Object.assign(document.createElement('li'), { textContent: x })));
  $('add').textContent = say('Add Havi to Discord', 'Ajouter Havi à Discord'); if (discord) $('add').classList.remove('main');
  if (!discord) $('text').textContent = say('Already have Havi? Use /dashboard in your server, or write "dashboard" to Havi in a Discord DM. You get a private link that signs you in.', 'Tu as déjà Havi ? Utilise /dashboard sur ton serveur, ou écris « tableau de bord » à Havi en message privé sur Discord. Tu reçois un lien privé qui te connecte.');
  $('fresh').hidden = false;
}
if (asked.has('second')) askCode();
else if (token) { $('text').textContent = team ? say('Open the dev portal?', 'Ouvrir le portail développeur ?') : say('Open the dashboard of your server?', 'Ouvrir le tableau de bord de ton serveur ?'); $('go').hidden = false; }
else {
  $('text').textContent = team ? say('For the Havi team.', 'Pour l\'équipe de Havi.') : only;
  if (team) {
    $('door').hidden = false; $('login').focus();
    $('more').textContent = say('No password, or lost it? Write "password" to Havi in a Discord DM. With "dashboard" you get a private link instead.', 'Pas de mot de passe, ou perdu ? Écris « mot de passe » à Havi en message privé sur Discord. Avec « tableau de bord », tu reçois un lien privé à la place.');
  }
  // The Discord button shows only when the person who runs Havi has set it up.
  fetch('/api/signin').then((r) => r.json()).then((r) => {
    if (!team && r.open) newcomer(r.discord);
    if (!r.discord) return;
    $('discord').hidden = false; if (team) $('discord').classList.remove('main');
    $('text').textContent = asked.has('failed') ? say('Discord sign-in didn\'t work. Try again.', 'La connexion avec Discord n\'a pas marché. Réessaie.') : team ? say('For the Havi team.', 'Pour l\'équipe de Havi.') : say('Sign in or create your account with Discord. No password needed.', 'Connecte-toi ou crée ton compte avec Discord. Sans mot de passe.');
    if (!team) $('more').textContent = `${say('Havi only learns who you are on Discord, not your email or messages.', 'Havi apprend seulement qui tu es sur Discord, pas ton adresse e-mail ni tes messages.')} ${link}`;
  }).catch(() => {});
}
