// The key sits after the # in the link, so it is never part of a web address the server or a preview sees.
const fr = (localStorage.lang ?? navigator.language).startsWith('fr');
const say = (en, french) => (fr ? french.replace(/ (?=[?!:;»])|(?<=«) /g, '\u00a0') : en);
const $ = (id) => document.getElementById(id);
delete sessionStorage.place; // what the dashboard kept for a refresh
const token = location.hash.slice(1);
const asked = new URLSearchParams(location.search);
history.replaceState(null, '', location.pathname);
document.documentElement.lang = fr ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
// The team signs in on /dev, and keeps seeing its own page until they are in.
const team = location.pathname === '/dev' || (sessionStorage.dev === '1' && (asked.has('second') || asked.has('failed')));
if (team) { sessionStorage.dev = '1'; document.querySelector('h1').textContent = 'Haki Dev'; document.title = 'Haki Dev'; } else { delete sessionStorage.dev; document.title = say('Sign in to Haki', 'Se connecter à Haki'); }
// Discord messages about a ticket link here.
if (location.pathname === '/tickets') sessionStorage.tickets = '1';
const home = team ? '/?page=dev' : sessionStorage.tickets ? '/?page=support' : '/';
const link = say('You can also use /dashboard in your server, or write "dashboard" to Haki in a Discord DM, to get a private link.', 'Tu peux aussi utiliser /dashboard sur ton serveur, ou écrire « tableau de bord » à Haki en message privé sur Discord, pour recevoir un lien privé.');
const only = say('To sign in, use /dashboard in your server, or write "dashboard" to Haki in a Discord DM. You get a private link.', 'Pour te connecter, utilise /dashboard sur ton serveur, ou écris « tableau de bord » à Haki en message privé sur Discord. Tu reçois un lien privé.');
const away = say('Haki can\'t be reached. Try again.', 'Impossible de joindre Haki. Réessaie.');
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

$('go').textContent = say('Sign in', 'Se connecter');
$('discord').textContent = say('Continue with Discord', 'Continuer avec Discord');
$('ask').textContent = say('Code from your authenticator app', 'Code de ton application d\'authentification');
$('enter').textContent = say('Confirm', 'Confirmer');

$('askLogin').textContent = say('Your login', 'Ton identifiant'); $('login').placeholder = say('name@haki.team', 'nom@haki.team'); $('doorGo').textContent = say('Send me a code', 'M\'envoyer un code');
$('askOtp').textContent = say('The code from your Discord DM', 'Le code reçu en message privé sur Discord'); $('onceGo').textContent = say('Sign in', 'Se connecter');
for (const id of ['other', 'back']) $(id).textContent = say('Other login', 'Autre identifiant');
$('appGo').textContent = say('Use my authenticator app', 'Utiliser mon application d\'authentification'); $('swap').textContent = say('Get a Discord code instead', 'Recevoir plutôt un code Discord');
const PROBLEMS = {
  wrong_otp: say('That code isn\'t right.', 'Ce code n\'est pas bon.'),
  wrong_app: say('That login and code don\'t go together. Each code works only once. After several wrong ones, or without an app, use a Discord code.', 'Cet identifiant et ce code ne vont pas ensemble. Chaque code ne marche qu\'une fois. Après plusieurs erreurs, ou sans application, utilise un code Discord.'),
  code_over: say('That code no longer works. Ask for a new one.', 'Ce code ne marche plus. Demandes-en un nouveau.'),
};
// Sends a form of this page. Returns the answer, or null after showing what is wrong.
async function submit(button, wrong, url, body) {
  $(button).disabled = true; $(wrong).hidden = true;
  let problem = away;
  try {
    const res = await post(url, body); const answer = await res.json().catch(() => ({}));
    if (res.ok) return answer;
    problem = PROBLEMS[answer.code] ?? away;
  } catch { /* can't be reached */ } finally { $(button).disabled = false; }
  $(wrong).textContent = problem; $(wrong).hidden = false;
  return null;
}
// The team: the login name first, then a code that works once.
let ask = null; let wait = null; let app = false;
function pause() {
  let left = 30; clearInterval(wait); const label = say('New code', 'Nouveau code');
  const show = () => { $('again').disabled = left > 0; $('again').textContent = left > 0 ? `${label} (${left})` : label; if (left <= 0) clearInterval(wait); left -= 1; };
  show(); wait = setInterval(show, 1000);
}
async function sendCode() {
  const [button, wrong] = app ? ['swap', 'wrong'] : $('once').hidden ? ['doorGo', 'doorWrong'] : ['onceGo', 'onceWrong'];
  const answer = await submit(button, wrong, '/api/devcode', { login: $('login').value });
  if (!answer) return;
  ask = answer.ask; localStorage.devLogin = $('login').value.trim(); app = false;
  $('door').hidden = true; $('second').hidden = true; $('discord').hidden = true; $('once').hidden = false; $('onceWrong').hidden = true; $('otp').value = ''; $('otp').focus(); pause();
  $('text').textContent = say('Haki sent a code to your Discord DMs. It works once, for 10 minutes.', 'Haki a envoyé un code dans tes messages privés Discord. Il marche une seule fois, pendant 10 minutes.');
  $('more').textContent = say('No code? Check your login, or ask the owner of the team: they can see it in their portal.', 'Pas de code ? Vérifie ton identifiant, ou demande au propriétaire de l\'équipe : le code s\'affiche dans son portail.');
}
$('door').onsubmit = (e) => { e.preventDefault(); sendCode(); };
$('again').onclick = sendCode;
$('other').onclick = $('back').onclick = () => { location.replace('/dev'); };
// Or a code from their authenticator app, which is enough by itself.
$('appGo').onclick = () => {
  if (!$('door').reportValidity()) return;
  app = true; localStorage.devLogin = $('login').value.trim();
  for (const id of ['door', 'discord']) $(id).hidden = true;
  for (const id of ['second', 'swap', 'back']) $(id).hidden = false;
  $('text').textContent = say('Open your authenticator app and type the 6 numbers for Haki.', 'Ouvre ton application d\'authentification et tape les 6 chiffres pour Haki.');
  $('more').textContent = say('No app yet? Sign in with a Discord code, then add one under Your account.', 'Pas encore d\'application ? Connecte-toi avec un code Discord, puis ajoute-la sous Ton compte.');
  $('code').focus();
};
$('swap').onclick = sendCode;
$('once').onsubmit = async (e) => {
  e.preventDefault();
  const answer = await submit('onceGo', 'onceWrong', '/api/devlogin', { ask, code: $('otp').value });
  if (!answer) { $('otp').select(); return; }
  location.replace(home);
};
function askCode() {
  for (const id of ['go', 'discord', 'door', 'once', 'fresh', 'staff']) $(id).hidden = true;
  $('text').textContent = say('One more step: two-factor sign-in.', 'Encore une étape : la double authentification.');
  $('more').textContent = say('No phone? Type one of your recovery codes instead. If you have none, write "lost phone" to Haki in a Discord DM.', 'Pas de téléphone ? Tape un de tes codes de secours. Si tu n\'en as pas, écris « téléphone perdu » à Haki en message privé sur Discord.');
  $('second').hidden = false; $('code').focus();
}
$('second').onsubmit = async (e) => {
  e.preventDefault();
  if (app) { if (await submit('enter', 'wrong', '/api/devapp', { login: $('login').value, code: $('code').value })) location.replace(home); else $('code').select(); return; }
  $('enter').disabled = true; $('wrong').hidden = true;
  try {
    const res = await post('/api/second', { code: $('code').value });
    if (res.ok) { location.replace(home); return; }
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
// The way in for someone who has never used Haki. Without the Discord button, the account comes with their server.
function newcomer(discord) {
  $('freshTitle').textContent = say('New here?', 'Nouveau ici ?');
  $('freshText').textContent = discord ? say('The Discord button creates your account. Then add Haki to your server:', 'Le bouton Discord crée ton compte. Ajoute ensuite Haki à ton serveur :') : say('There is no form to fill in. Your account comes with your server:', 'Aucun formulaire à remplir. Ton compte arrive avec ton serveur :');
  $('freshSteps').replaceChildren(...(discord ? [say('Press "Add Haki to Discord" and choose your server.', 'Appuie sur « Ajouter Haki à Discord » et choisis ton serveur.'), say('Come back here and press "Continue with Discord".', 'Reviens ici et appuie sur « Continuer avec Discord ».')]
    : [say('Press the button and choose your server. You need to be its owner or an admin.', 'Appuie sur le bouton et choisis ton serveur. Il faut en être propriétaire ou admin.'), say('Write /dashboard in your server.', 'Écris /dashboard sur ton serveur.'), say('Open the private link Haki gives you. You\'re in!', 'Ouvre le lien privé que Haki te donne. C\'est bon !')])
    .map((x) => Object.assign(document.createElement('li'), { textContent: x })));
  $('add').textContent = say('Add Haki to Discord', 'Ajouter Haki à Discord'); if (discord) $('add').classList.remove('main');
  if (!discord) $('text').textContent = say('Already have Haki? Use /dashboard in your server, or write "dashboard" to Haki in a Discord DM. You get a private link that signs you in.', 'Tu as déjà Haki ? Utilise /dashboard sur ton serveur, ou écris « tableau de bord » à Haki en message privé sur Discord. Tu reçois un lien privé qui te connecte.');
  $('fresh').hidden = false;
}
if (asked.has('second')) askCode();
else if (token) { $('text').textContent = team ? say('Open the dev portal?', 'Ouvrir le portail développeur ?') : say('Open the dashboard of your server?', 'Ouvrir le tableau de bord de ton serveur ?'); $('go').hidden = false; }
else {
  $('text').textContent = team ? say('Sign in to the team portal.', 'Connecte-toi au portail de l\'équipe.') : only;
  if (team) {
    $('steps').replaceChildren(...[say('Type your login', 'Tape ton identifiant'), say('Choose: a code from Discord, or from your authenticator app', 'Choisis : un code reçu sur Discord, ou celui de ton application d\'authentification'), say('Type the code, and you\'re in', 'Tape le code, et c\'est bon')].map((x) => Object.assign(document.createElement('li'), { textContent: x })));
    $('door').hidden = false; $('login').value = localStorage.devLogin ?? ''; $('login').focus();
    $('more').textContent = say('Don\'t know your login? Write "login" to Haki in a Discord DM.', 'Tu ne connais pas ton identifiant ? Écris « identifiant » à Haki en message privé sur Discord.');
  } else { $('staff').textContent = say('Haki team sign-in', 'Connexion de l\'équipe Haki'); $('staff').hidden = false;
  }
  // The Discord button shows only when the person who runs Haki has set it up.
  fetch('/api/signin').then((r) => r.json()).then((r) => {
    $('legal').hidden = team || !r.legal; $('privacy').textContent = say('Privacy', 'Confidentialité'); $('terms').textContent = say('Terms', 'Conditions');
    if (!team && r.open) newcomer(r.discord);
    if (!r.discord) return;
    $('discord').hidden = false; if (team) $('discord').classList.remove('main');
    if (!$('once').hidden || !$('second').hidden) { $('discord').hidden = true; return; }
    $('text').textContent = asked.has('failed') ? say('Discord sign-in didn\'t work. Try again.', 'La connexion avec Discord n\'a pas marché. Réessaie.') : team ? say('Sign in to the team portal.', 'Connecte-toi au portail de l\'équipe.') : say('Sign in or create your account with Discord. No password needed.', 'Connecte-toi ou crée ton compte avec Discord. Sans mot de passe.');
    if (!team) $('more').textContent = `${say('Haki only learns who you are on Discord, not your email or messages.', 'Haki apprend seulement qui tu es sur Discord, pas ton adresse e-mail ni tes messages.')} ${link}`;
  }).catch(() => {});
}
