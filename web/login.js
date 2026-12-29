// The key sits after the # in the link, so it is never part of a web address the server or a preview sees.
const fr = (localStorage.lang ?? navigator.language).startsWith('fr');
const say = (en, french) => (fr ? french : en);
const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
const asked = new URLSearchParams(location.search);
history.replaceState(null, '', location.pathname);
document.documentElement.lang = fr ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
// The team signs in on /dev, and keeps seeing its own page until they are in.
const team = location.pathname === '/dev' || (sessionStorage.dev === '1' && (asked.has('second') || asked.has('failed')));
if (team) { sessionStorage.dev = '1'; document.querySelector('h1').textContent = 'Havi Dev'; document.title = 'Havi Dev'; } else delete sessionStorage.dev;
const home = team ? '/?page=dev' : '/';
const link = say('You can also use /dashboard in your server, or write "dashboard" to Havi in a Discord DM, to get a private link.', 'Tu peux aussi utiliser /dashboard sur ton serveur, ou écrire « dashboard » à Havi en message privé sur Discord, pour recevoir un lien privé.');
const only = say('To sign in, use /dashboard in your server, or write "dashboard" to Havi in a Discord DM. You get a private link.', 'Pour te connecter, utilise /dashboard sur ton serveur, ou écris « dashboard » à Havi en message privé sur Discord. Tu reçois un lien privé.');
const away = say('Havi can\'t be reached. Try again.', 'Impossible de joindre Havi. Réessaie.');
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

$('go').textContent = say('Sign in', 'Se connecter');
$('discord').textContent = say('Continue with Discord', 'Continuer avec Discord');
$('ask').textContent = say('Code from your authenticator app', 'Code de ton application d\'authentification');
$('enter').textContent = say('Confirm', 'Confirmer');

function askCode() {
  for (const id of ['go', 'discord']) $(id).hidden = true;
  $('text').textContent = say('One more step: two-factor sign-in.', 'Encore une étape : la double authentification.');
  $('more').textContent = say('No phone? Type one of your recovery codes instead. If you have none, write "lost phone" to Havi in a Discord DM.', 'Pas de téléphone ? Tape un de tes codes de secours. Si tu n\'en as pas, écris « téléphone perdu » à Havi en message privé sur Discord.');
  $('second').hidden = false; $('code').focus();
}
$('second').onsubmit = async (e) => {
  e.preventDefault(); $('enter').disabled = true; $('wrong').hidden = true;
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
if (asked.has('second')) askCode();
else if (token) { $('text').textContent = team ? say('Open the dev portal?', 'Ouvrir le portail dev ?') : say('Open the dashboard of your server?', 'Ouvrir le tableau de bord de ton serveur ?'); $('go').hidden = false; }
else {
  $('text').textContent = team ? say('For the Havi team. To sign in, write "dashboard" to Havi in a Discord DM. You get a private link.', 'Pour l\'équipe de Havi. Pour te connecter, écris « dashboard » à Havi en message privé sur Discord. Tu reçois un lien privé.') : only;
  // The Discord button shows only when the person who runs Havi has set it up.
  fetch('/api/signin').then((r) => r.json()).then((r) => {
    if (!r.discord) return;
    $('discord').hidden = false;
    $('text').textContent = asked.has('failed') ? say('Discord sign-in didn\'t work. Try again.', 'La connexion avec Discord n\'a pas marché. Réessaie.') : team ? say('For the Havi team. Sign in with Discord.', 'Pour l\'équipe de Havi. Connecte-toi avec Discord.') : say('Sign in or create your account with Discord. No password needed.', 'Connecte-toi ou crée ton compte avec Discord. Sans mot de passe.');
    $('more').textContent = `${say('Havi only learns who you are on Discord, not your email or messages.', 'Havi apprend seulement qui tu es sur Discord, pas ton email ni tes messages.')} ${link}`;
  }).catch(() => {});
}
