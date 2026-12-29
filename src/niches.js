// Ideas that fit what a server is about: rules, a welcome text and channel topics. "English|French". The dashboard page uses this file too.
const BASE = [
  'Be kind. No insults, hate or harassment.|Sois gentil. Pas d\'insultes, de haine ni de harcèlement.',
  'No spam, ads or invites to other servers without permission.|Pas de messages répétés, de publicité ni d\'invitations vers d\'autres serveurs sans permission.',
  'Keep it safe for everyone. No sexual, violent or illegal content.|Garde un contenu adapté à tous. Rien de sexuel, de violent ou d\'illégal.',
  'Never share private details, yours or someone else\'s.|Ne partage jamais d\'informations privées, les tiennes ou celles des autres.',
];
const LAST = 'Listen to the team. If something is wrong, tell them in private.|Écoute l\'équipe. En cas de problème, parle-lui en privé.';
const OWN = {
  community: ['Use each channel for what it is made for.|Utilise chaque salon pour ce qu\'il est.', 'Disagree with ideas, not with people.|Critique les idées, pas les personnes.'],
  support: ['Look at the FAQ before you ask. Your answer may already be there.|Regarde la FAQ avant de demander. Ta réponse y est peut-être déjà.', 'Say what you did, what you expected and what happened. A screenshot helps.|Dis ce que tu as fait, ce que tu attendais et ce qui s\'est passé. Une capture d\'écran aide.', 'One problem, one ticket. Don\'t message the team in private unless they ask.|Un problème, un ticket. N\'écris pas à l\'équipe en privé sauf si elle te le demande.', 'Never post passwords, codes or tokens. The team will never ask for them.|Ne publie jamais de mots de passe, de codes ni de jetons. L\'équipe ne t\'en demandera jamais.', 'Be patient. Real people answer, and they sleep sometimes.|Sois patient. De vraies personnes répondent, et elles dorment parfois.'],
  gaming: ['No cheats, hacks or account selling.|Pas de triche, de piratage ni de vente de comptes.', 'Win or lose, stay a good sport.|Que tu gagnes ou que tu perdes, reste bon joueur.', 'Hide spoilers for new games.|Cache les révélations sur les nouveaux jeux.', 'In voice, watch your volume and let others talk.|En vocal, surveille ton volume et laisse parler les autres.'],
  friends: ['What is said here stays here.|Ce qui se dit ici reste ici.', 'Ask before you share a photo of someone.|Demande avant de partager la photo de quelqu\'un.', 'Ask the group before you invite someone new.|Demande au groupe avant d\'inviter quelqu\'un.'],
  study: ['Help others understand. Don\'t just give the answers.|Aide les autres à comprendre. Ne donne pas seulement les réponses.', 'No cheating, and no sharing of exams.|Pas de triche, et pas de partage d\'examens.', 'Say where your sources come from.|Dis d\'où viennent tes sources.', 'Keep the study rooms quiet.|Garde le calme dans les salles d\'étude.'],
  faith: ['Respect every person, whatever they believe.|Respecte chaque personne, quelles que soient ses croyances.', 'Prayer requests are personal. Don\'t share them outside.|Les demandes de prière sont personnelles. Ne les partage pas ailleurs.', 'Talk about faith with love. Don\'t argue to win.|Parle de foi avec amour. Ne débats pas pour gagner.'],
  business: ['Ask about your order in the support channel or a ticket, never with your address or card number in public.|Parle de ta commande dans le salon d\'assistance ou un ticket, jamais avec ton adresse ou ton numéro de carte en public.', 'Write honest reviews, about things you really bought.|Écris des avis honnêtes, sur ce que tu as vraiment acheté.', 'Don\'t sell your own things here without permission.|Ne vends pas tes propres produits ici sans permission.'],
};
export const NICHES = Object.keys(OWN);
const choose = (text, lang) => text.split('|')[lang === 'fr' ? 1 : 0];
export const rulesFor = (niche, lang) => [...BASE.slice(0, 1), ...(OWN[niche] ?? OWN.community), ...BASE.slice(1), LAST].map((x) => choose(x, lang)).join('\n');

const HELLO = {
  community: 'Welcome {user}! You are member number {count} of **{server}**. Say hi, we don\'t bite. 👋|Bienvenue {user} ! Tu es le membre numéro {count} de **{server}**. Dis bonjour, on ne mord pas. 👋',
  support: 'Hello {user}, welcome to **{server}**. Got a question? You are in the right place. 🆘|Bonjour {user}, bienvenue sur **{server}**. Une question ? Tu es au bon endroit. 🆘',
  gaming: 'Player {count} has joined: {user}! Welcome to **{server}**. 🎮|Le joueur {count} est arrivé : {user} ! Bienvenue sur **{server}**. 🎮',
  friends: '{user} is here! Now **{server}** is complete. 🛋️|{user} est là ! **{server}** est au complet. 🛋️',
  study: 'Welcome {user} to **{server}**. Grab a seat and a pen. 📚|Bienvenue {user} sur **{server}**. Prends une chaise et un stylo. 📚',
  faith: 'Welcome {user}! We are glad you are part of **{server}**. 🕊️|Bienvenue {user} ! Nous sommes heureux de t\'avoir dans **{server}**. 🕊️',
  business: 'Welcome {user} to **{server}**! Have a look around, and ask us anything. 💼|Bienvenue {user} chez **{server}** ! Fais le tour, et pose-nous tes questions. 💼',
};
export const welcomeFor = (niche, lang) => choose(HELLO[niche] ?? HELLO.community, lang);
export const goodbyeFor = (lang) => choose('**{name}** has left. Take care! 👋|**{name}** est parti. Prends soin de toi ! 👋', lang);

// Topics: words in the channel name, then ideas. An idea that starts with "gaming:" only shows there, and comes first.
const TOPICS = [
  ['welcome bienvenue arrivals', ['New here? Say hello and look around.|Nouveau ici ? Dis bonjour et fais le tour.', 'support:Start here. Read the rules, then ask away.|Commence ici. Lis les règles, puis pose tes questions.']],
  ['verify verification', ['Press the button to open the rest of the server.|Appuie sur le bouton pour ouvrir le reste du serveur.']],
  ['rules regles reglement', ['Read these first. They keep this place nice.|À lire d\'abord. Elles gardent cet endroit agréable.']],
  ['announcements annonces news nouvelles', ['The important news, straight from the team.|Les nouvelles importantes, directement de l\'équipe.', 'business:New products, offers and opening hours.|Nouveaux produits, offres et horaires.', 'gaming:Tournaments, updates and game nights.|Tournois, mises à jour et soirées jeux.', 'faith:Service times, events and news of the group.|Horaires, événements et nouvelles du groupe.']],
  ['updates mises a jour', ['What is new, version by version.|Les nouveautés, version après version.']],
  ['general discussion chat', ['Talk about anything and everything.|Parle de tout et de rien.', 'support:Chat with others who use it too. For problems, open a ticket.|Discute avec les autres utilisateurs. Pour un problème, ouvre un ticket.', 'gaming:Games, stories and trash talk, the friendly kind.|Jeux, anecdotes et provocations, mais gentilles.', 'study:Breaks, questions and encouragement.|Pauses, questions et encouragements.', 'faith:Share your day and encourage each other.|Raconte ta journée et encouragez-vous.', 'friends:The living room.|Le salon de la maison.', 'business:Talk with us and other customers.|Discute avec nous et les autres clients.']],
  ['help aide questions assistance support', ['Ask your question here. Give details, and be patient.|Pose ta question ici. Donne des détails, et sois patient.', 'support:Say what you did and what happened. A screenshot helps.|Dis ce que tu as fait et ce qui s\'est passé. Une capture d\'écran aide.', 'study:Stuck on homework? Show what you tried.|Bloqué sur un devoir ? Montre ce que tu as essayé.', 'business:Questions before or after you buy. No card numbers here.|Questions avant ou après l\'achat. Pas de numéro de carte ici.']],
  ['faq', ['Quick answers to the questions people ask most.|Des réponses rapides aux questions les plus posées.']],
  ['bug bugs problemes reports', ['Something broken? Say how to make it happen again.|Quelque chose ne marche pas ? Dis comment le reproduire.']],
  ['suggestions ideas idees', ['Your ideas to make this place better.|Tes idées pour améliorer cet endroit.', 'support:What should we build next?|Que devrions-nous créer ensuite ?']],
  ['tiktok videos video', ['New videos land here first.|Les nouvelles vidéos arrivent ici en premier.']],
  ['photos photo pictures images', ['Share your best pictures. Ask before you post someone else.|Partage tes plus belles photos. Demande avant de publier quelqu\'un d\'autre.']],
  ['events evenements plans sorties', ['What is coming up, and who is in.|Ce qui arrive, et qui participe.']],
  ['showcase vitrine', ['Show what you made.|Montre ce que tu as créé.']],
  ['clips', ['Your best moments, short and sweet.|Tes meilleurs moments, en version courte.']],
  ['team equipe squad', ['Looking for players? Say the game, the time and your level.|Tu cherches des joueurs ? Donne le jeu, l\'heure et ton niveau.']],
  ['memes', ['Jokes only. Keep them kind.|Que des blagues. Reste gentil.']],
  ['homework devoirs', ['Help each other understand, step by step.|Entraidez-vous, étape par étape.']],
  ['resources ressources', ['Useful links, notes and files.|Liens, notes et fichiers utiles.']],
  ['prayer priere requests', ['Share what is on your heart. What is said here stays here.|Partage ce que tu as sur le cœur. Ce qui se dit ici reste ici.']],
  ['verse verset', ['A verse for each day, and what it means to you.|Un verset par jour, et ce qu\'il te dit.']],
  ['testimonies temoignages', ['Good things that happened, big or small.|Les bonnes choses vécues, grandes ou petites.']],
  ['reviews avis', ['Tell others what you think, honestly.|Dis aux autres ce que tu en penses, honnêtement.']],
  ['music musique', ['Songs you can\'t stop playing.|Les chansons que tu écoutes en boucle.']],
  ['birthday birthdays anniversaire anniversaires', ['Wishes, cake and surprises.|Des vœux, du gâteau et des surprises.']],
  ['ticket tickets', ['Open a ticket and the team answers you in private.|Ouvre un ticket et l\'équipe te répond en privé.']],
  ['giveaway giveaways concours', ['Press the button to take part. Good luck!|Appuie sur le bouton pour participer. Bonne chance !']],
  ['staff', ['Only the team sees this.|Seule l\'équipe voit ce salon.']],
  ['logs log journal', ['What Haki did and noticed.|Ce que Haki a fait et remarqué.']],
];
const words = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const ANY = { community: 'A place to talk about {n}.|Un endroit pour parler de {n}.', support: 'Questions and help about {n}.|Questions et aide sur {n}.', gaming: '{n}: tips, teams and good games.|{n} : astuces, équipes et bonnes parties.', friends: 'Everything about {n}, just for us.|Tout sur {n}, rien que pour nous.', study: 'Learn about {n} together.|Apprendre ensemble : {n}.', faith: 'Grow together in {n}.|Grandir ensemble : {n}.', business: 'Ask us about {n}.|Demande-nous tout sur {n}.' };
export function topicsFor(name, niche, lang) {
  const said = words(name);
  if (!said.length) return [];
  const own = []; const all = [];
  for (const [keys, ideas] of TOPICS) {
    if (!keys.split(' ').some((k) => said.includes(k))) continue;
    for (const idea of ideas) { const m = idea.match(/^([a-z]+):(?=\S)/); if (!m) all.push(idea); else if (m[1] === niche) own.push(idea.slice(m[0].length)); }
  }
  const plain = name.replace(/[-_]+/g, ' ').trim();
  return [...own, ...all, ...(own.length + all.length ? [] : [ANY[niche] ?? ANY.community])].map((x) => choose(x, lang).replace('{n}', plain)).slice(0, 3);
}
