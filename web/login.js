// The key sits after the # in the link, so it is never part of a web address the server or a preview sees.
const fr = (localStorage.lang ?? navigator.language).startsWith('fr');
const say = (en, french) => (fr ? french : en);
const text = document.getElementById('text');
const go = document.getElementById('go');
const token = location.hash.slice(1);
history.replaceState(null, '', '/login');
document.documentElement.lang = fr ? 'fr' : 'en';
document.documentElement.dataset.theme = localStorage.theme === 'dark' ? 'dark' : 'light';
const help = say('To sign in, write "dashboard" to Havi in a Discord DM. It sends you a private link.', 'Pour te connecter, écris « dashboard » à Havi en message privé sur Discord. Il t\'envoie un lien privé.');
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
