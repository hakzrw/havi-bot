// The key sits after the # in the link, so it is never part of a web address the server or a preview sees.
const fr = (localStorage.lang ?? navigator.language).startsWith('fr');
const say = (en, french) => (fr ? french : en);
const text = document.getElementById('text');
const go = document.getElementById('go');
const token = location.hash.slice(1);
history.replaceState(null, '', '/login');
document.documentElement.lang = fr ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
const help = say('To sign in, use /dashboard in your server, or write "dashboard" to Havi in a Discord DM. You get a private link.', 'Pour te connecter, utilise /dashboard sur ton serveur, ou écris « dashboard » à Havi en message privé sur Discord. Tu reçois un lien privé.');
text.textContent = token ? say('Open the dashboard of your server?', 'Ouvrir le tableau de bord de ton serveur ?') : help;
go.textContent = say('Sign in', 'Se connecter');
go.hidden = !token;
go.onclick = async () => {
  go.disabled = true;
  try {
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    if (res.ok) { location.replace('/'); return; }
    text.textContent = `${say('This link has expired or was already used.', 'Ce lien a expiré ou a déjà servi.')} ${help}`;
    go.hidden = true;
  } catch { text.textContent = say('Havi can\'t be reached. Try again.', 'Impossible de joindre Havi. Réessaie.'); go.disabled = false; }
};
// Shown only when the person who runs Havi has set up sign-in with Discord.
const discord = document.getElementById('discord');
discord.textContent = say('Sign in with Discord', 'Se connecter avec Discord');
if (!token) fetch('/api/signin').then((r) => r.json()).then((r) => { discord.hidden = !r.discord; }).catch(() => {});
