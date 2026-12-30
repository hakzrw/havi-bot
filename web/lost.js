// The page for an address that doesn't exist. The English words are in the page itself.
document.documentElement.dataset.theme = localStorage.theme === 'light' ? 'light' : 'dark';
if ((localStorage.lang ?? navigator.language).startsWith('fr')) {
  document.documentElement.lang = 'fr'; document.title = 'Haki · Page introuvable';
  for (const [id, text] of [['title', 'Perdu en mer'], ['text', 'Cette page n\'existe pas, ou elle a changé d\'adresse. La lumière est allumée à la maison.'], ['back', 'Retour à Haki']]) document.getElementById(id).textContent = text;
}
