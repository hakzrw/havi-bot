// The words of the public front page. Anyone can read this, so it never says how Haki works inside.
export const WORDS = {
  en: {
    title: 'Your Discord server, without the headache.', intro: 'Running a server should feel like hosting a party. Haki does the boring part, and you get the party. 🎉',
    add: 'Add Haki to Discord', join: 'Create your account', sign: 'Sign in', privacy: 'Privacy', terms: 'Terms', other: 'Français', pause: 'Pause the scene', play: 'Play the scene', closed: 'Haki isn\'t open to new servers right now.', note: 'You need to be the owner or an admin of the server.',
    auto: 'Theme: like your device', light: 'Theme: light', dark: 'Theme: dark', sections: 'On this page',
    nav: { setups: 'Setups', features: 'What it does', how: 'How it works', faq: 'FAQ' },
    setups: { title: 'Pick a server. Watch it build itself.', text: 'Seven ready-made setups, with rooms, roles, rules and a warm welcome. Rename or remove anything later.', kinds: 'Kinds of server', name: 'Your server', bot: 'Haki', app: 'APP', done: 'Your server is ready. Here\'s what I put in:', list: ['{c} channels, sorted', '{r} roles, from Founder to newest member', 'Rules that suit the place', 'A welcome for everyone who joins'], wow: 'That was quick! It looks great in here.', who: '@Sam' },
    start: { title: 'Wherever you\'re starting from', list: [
      ['🌱', 'You have nothing yet', 'Choose a setup, and an empty server becomes a place people want to stay.'],
      ['🏠', 'You already have a server', 'Haki moves in without touching the furniture. Nothing is deleted or renamed.'],
      ['📦', 'You use another bot', 'Haki helps carry the boxes. Levels and warnings can come along.'],
      ['🚨', 'You\'ve had trouble', 'Raids, spam and scam pictures meet someone who doesn\'t sleep.']] },
    features: { title: 'One bot, the whole house', kinds: 'What Haki does', list: {
      listen: { tab: 'Listens', icon: '💬', title: 'Just say it', text: 'Nothing to memorize. Write to Haki the way you\'d write to a friend, and the channel is there. When the party is over, it tidies up by itself.' },
      door: { tab: 'Guards the door', icon: '🚪', title: 'Real people only', text: 'Newcomers show they\'re not a robot and accept your rules. Then the rest of the server opens. Go on, try the door.' },
      protect: { tab: 'Keeps watch', icon: '🛡️', title: 'Scams get shown the exit', text: 'Haki removes scam pictures and bad links, blocks bad words, and writes down what happened. When it isn\'t sure, your team decides.' },
      party: { tab: 'Throws parties', icon: '🎉', title: 'Something to come back for', text: 'Birthdays, giveaways, levels, polls and a wall of fame. It also tells everyone about your new TikToks, videos and streams.' },
      team: { tab: 'Passes messages', icon: '💌', title: 'A quiet word with your team', text: 'Members write to Haki in private, and your team answers from one private channel. Nobody has to ask for help in front of everyone.' },
      backup: { tab: 'Remembers', icon: '💾', title: 'Someone pressed the wrong button?', text: 'Haki remembers how your server looked. If something goes missing, its channels, roles and permissions can come back.' } } },
    demo: { sam: 'Sam', ask: 'create a channel for my birthday for 24 hours', made: 'Done! I created', room: '🎂 birthday', locks: 'It locks tomorrow, and its messages stay.',
      check: 'Quick check: press this picture.', wrong: 'Not that one. Have another look.', right: 'You\'re in. Welcome! 🎉', again: 'Try again', pictures: ['elephant', 'guitar', 'cactus', 'turtle', 'butterfly'],
      scam: 'Is this a scam picture?', scamText: 'Someone posted it in 4 channels. I deleted the messages.', ban: 'Ban', fine: 'Not a scam', gone: 'Picture hidden',
      cake: 'Happy birthday @Sam! Everyone, bring the cake. 🎉', level: '@Alex is now level 5!', gift: 'Giveaway: one month of Nitro', giftText: 'Ends in 2 days', enter: 'Join',
      member: 'Hi, I can\'t get into the voice room.', staff: 'Thanks for telling us! I just gave you the role. Try again?', memberThanks: 'It works. Thank you!', team: 'Your team', only: 'Only your team sees this channel',
      saves: [['Today', 'before a big change'], ['Yesterday', 'automatic'], ['Monday', 'automatic']], restore: 'Restore' },
    why: { title: 'Three things we care about', list: [
      ['Simple', 'Plain words, big buttons, and a website made for thumbs. If you can send a message, you can run a server.'],
      ['Truly bilingual', 'Every page, setup and quick answer exists in English and in French. Neither one is an afterthought.'],
      ['Real people', 'Open a ticket and a person answers. You can follow every step, and they only enter your server if you hand them the key.']] },
    how: { title: 'Three steps and you\'re in', list: [['Add Haki', 'Press "Add Haki to Discord" and choose your server.'], ['Say hello', 'Write /dashboard in your server.'], ['Open your link', 'Haki gives you a private link. That\'s your account. Have fun!']] },
    faq: { title: 'Good questions', all: 'All questions and answers' },
    end: { title: 'Leave the light on. Haki\'s got the night shift.', text: 'Add it now, and have a cozy server before your tea gets cold.', textClosed: 'Already have an account? Your server is waiting.', ticket: 'Ask us something' },
    foot: 'Haki is an independent project. It isn\'t made or endorsed by Discord.',
  },
  fr: {
    title: 'Ton serveur Discord, sans prise de tête.', intro: 'Gérer un serveur devrait ressembler à une fête. Haki s\'occupe de la partie ennuyeuse, et toi, tu profites de la fête. 🎉',
    add: 'Ajouter Haki à Discord', join: 'Créer ton compte', sign: 'Se connecter', privacy: 'Confidentialité', terms: 'Conditions', other: 'English', pause: 'Mettre la scène en pause', play: 'Relancer la scène', closed: 'Haki n\'accepte pas de nouveaux serveurs pour le moment.', note: 'Il faut être propriétaire ou admin du serveur.',
    auto: 'Thème : comme ton appareil', light: 'Thème : clair', dark: 'Thème : sombre', sections: 'Sur cette page',
    nav: { setups: 'Modèles', features: 'Ce qu\'il fait', how: 'Comment ça marche', faq: 'FAQ' },
    setups: { title: 'Choisis un serveur. Regarde-le se construire.', text: 'Sept modèles tout prêts, avec des salons, des rôles, des règles et un accueil chaleureux. Tu peux tout renommer ou retirer ensuite.', kinds: 'Types de serveur', name: 'Ton serveur', bot: 'Haki', app: 'APP', done: 'Ton serveur est prêt. Voici ce que j\'y ai mis :', list: ['{c} salons, bien rangés', '{r} rôles, du fondateur au dernier arrivé', 'Des règles adaptées au lieu', 'Un mot de bienvenue pour chaque arrivée'], wow: 'C\'était rapide ! On est bien ici.', who: '@Sam' },
    start: { title: 'D\'où que tu partes', list: [
      ['🌱', 'Tu n\'as encore rien', 'Choisis un modèle, et un serveur vide devient un endroit où l\'on a envie de rester.'],
      ['🏠', 'Tu as déjà un serveur', 'Haki s\'installe sans toucher aux meubles. Rien n\'est supprimé ni renommé.'],
      ['📦', 'Tu utilises un autre bot', 'Haki aide à porter les cartons. Les niveaux et les avertissements peuvent suivre.'],
      ['🚨', 'Tu as eu des ennuis', 'Les raids, le spam et les images d\'arnaque tombent sur quelqu\'un qui ne dort jamais.']] },
    features: { title: 'Un seul bot pour toute la maison', kinds: 'Ce que fait Haki', list: {
      listen: { tab: 'Il écoute', icon: '💬', title: 'Dis-le, tout simplement', text: 'Rien à apprendre par cœur. Écris à Haki comme à un ami, et le salon est là. Quand la fête est finie, il range tout seul.' },
      door: { tab: 'Il garde la porte', icon: '🚪', title: 'De vraies personnes seulement', text: 'Les nouveaux montrent qu\'ils ne sont pas des robots et acceptent tes règles. Ensuite, le reste du serveur s\'ouvre. Vas‑y, essaie la porte.' },
      protect: { tab: 'Il veille', icon: '🛡️', title: 'Les arnaques prennent la sortie', text: 'Haki retire les images d\'arnaque et les mauvais liens, bloque les gros mots et note ce qui s\'est passé. Quand il n\'est pas sûr, ton équipe décide.' },
      party: { tab: 'Il fait la fête', icon: '🎉', title: 'Des raisons de revenir', text: 'Anniversaires, concours, niveaux, sondages et mur des célébrités. Il annonce aussi tes nouveaux TikTok, vidéos et directs.' },
      team: { tab: 'Il fait passer', icon: '💌', title: 'Un mot discret à ton équipe', text: 'Les membres écrivent à Haki en privé, et ton équipe répond depuis un seul salon privé. Personne n\'a à demander de l\'aide devant tout le monde.' },
      backup: { tab: 'Il se souvient', icon: '💾', title: 'Quelqu\'un a appuyé sur le mauvais bouton ?', text: 'Haki se souvient de ton serveur. Si quelque chose disparaît, les salons, les rôles et les permissions peuvent revenir.' } } },
    demo: { sam: 'Sam', ask: 'crée un salon pour mon anniversaire pendant 24 heures', made: 'C\'est fait ! J\'ai créé', room: '🎂 anniversaire', locks: 'Il se verrouille demain, et ses messages restent.',
      check: 'Petite vérification : appuie sur cette image.', wrong: 'Pas celle-là. Regarde encore.', right: 'Tu es entré. Bienvenue ! 🎉', again: 'Recommencer', pictures: ['éléphant', 'guitare', 'cactus', 'tortue', 'papillon'],
      scam: 'Est-ce une image d\'arnaque ?', scamText: 'Quelqu\'un l\'a publiée dans 4 salons. J\'ai supprimé les messages.', ban: 'Bannir', fine: 'Pas une arnaque', gone: 'Image masquée',
      cake: 'Joyeux anniversaire @Sam ! Tout le monde, sortez le gâteau. 🎉', level: '@Alex passe au niveau 5 !', gift: 'Concours : un mois de Nitro', giftText: 'Se termine dans 2 jours', enter: 'Participer',
      member: 'Salut, je n\'arrive pas à entrer dans le salon vocal.', staff: 'Merci de nous le dire ! Je viens de te donner le rôle. Tu réessaies ?', memberThanks: 'Ça marche. Merci !', team: 'Ton équipe', only: 'Seule ton équipe voit ce salon',
      saves: [['Aujourd\'hui', 'avant un grand changement'], ['Hier', 'automatique'], ['Lundi', 'automatique']], restore: 'Restaurer' },
    why: { title: 'Trois choses qui comptent pour nous', list: [
      ['Simple', 'Des mots de tous les jours, de gros boutons et un site fait pour les pouces. Si tu sais envoyer un message, tu sais gérer un serveur.'],
      ['Vraiment bilingue', 'Chaque page, chaque modèle et chaque réponse rapide existent en français et en anglais. Aucune des deux langues ne passe après l\'autre.'],
      ['De vraies personnes', 'Ouvre un ticket et une personne te répond. Tu suis chaque étape, et elle n\'entre sur ton serveur que si tu lui donnes la clé.']] },
    how: { title: 'Trois étapes et c\'est parti', list: [['Ajoute Haki', 'Appuie sur « Ajouter Haki à Discord » et choisis ton serveur.'], ['Dis bonjour', 'Écris /dashboard sur ton serveur.'], ['Ouvre ton lien', 'Haki te donne un lien privé. C\'est ton compte. Amuse-toi bien !']] },
    faq: { title: 'Bonnes questions', all: 'Toutes les questions et réponses' },
    end: { title: 'Laisse la lumière allumée. Haki prend le quart de nuit.', text: 'Ajoute-le maintenant, et ton serveur sera chaleureux avant que ton thé refroidisse.', textClosed: 'Tu as déjà un compte ? Ton serveur t\'attend.', ticket: 'Pose-nous une question' },
    foot: 'Haki est un projet indépendant. Il n\'est ni créé ni approuvé par Discord.',
  },
};
// The questions shown on the front page, by their English words. The answers come from the FAQ.
export const PICKED = ['Who can change my server with Haki?', 'Does Haki read our messages?', 'Something went wrong. Can I go back?', 'Can I bring my levels from another bot?', 'How do I remove Haki?'];
// The rooms each setup makes, without the staff's own. "English|French". A test keeps them the same as the real setups.
export const SETUPS = {
  community: { emoji: '🏡', name: 'Community|Communauté', roles: 5, channels: 12, hello: 'Welcome {user}! You are member number {count} of **your server**. Say hi, we don\'t bite. 👋|Bienvenue {user} ! Tu es le membre numéro {count} de **ton serveur**. Dis bonjour, on ne mord pas. 👋', rooms: [
    ['Start here|Pour commencer', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]],
    ['Chat|Discussion', [['text', '💬', 'general|général'], ['text', '📸', 'photos|photos'], ['text', '🎉', 'events|événements']]],
    ['Voice|Vocal', [['voice', '🔊', 'Lounge|Salon'], ['voice', '🎵', 'Music|Musique']]],
    ['Help|Aide', [['forum', '❓', 'questions|questions'], ['text', '💡', 'suggestions|suggestions']]]] },
  support: { emoji: '🆘', name: 'Support server|Serveur d\'assistance', roles: 6, channels: 14, hello: 'Hello {user}, welcome to **your server**. Got a question? You are in the right place. 🆘|Bonjour {user}, bienvenue sur **ton serveur**. Une question ? Tu es au bon endroit. 🆘', rooms: [
    ['Info|Infos', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces'], ['announcement', '🚀', 'updates|mises-à-jour'], ['text', '🎬', 'tiktok|tiktok']]],
    ['Support|Assistance', [['text', '❓', 'faq|faq'], ['text', '🆘', 'help|aide'], ['text', '🐛', 'bug-reports|problèmes'], ['text', '💡', 'suggestions|suggestions']]],
    ['Community|Communauté', [['text', '💬', 'general|général'], ['text', '🖼️', 'showcase|vitrine'], ['voice', '🔊', 'Lounge|Salon']]]] },
  gaming: { emoji: '🎮', name: 'Gaming|Jeux vidéo', roles: 6, channels: 12, hello: 'Player {count} has joined: {user}! Welcome to **your server**. 🎮|Le joueur {count} est arrivé : {user} ! Bienvenue sur **ton serveur**. 🎮', rooms: [
    ['Start here|Pour commencer', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]],
    ['Chat|Discussion', [['text', '💬', 'general|général'], ['text', '📸', 'photos|photos'], ['text', '🎬', 'clips|clips'], ['text', '🤝', 'find-a-team|trouver-une-équipe']]],
    ['Voice|Vocal', [['voice', '🎮', 'Squad 1|Équipe 1'], ['voice', '🎮', 'Squad 2|Équipe 2'], ['voice', '🔊', 'Lounge|Salon']]]] },
  friends: { emoji: '🛋️', name: 'Friends|Entre amis', roles: 4, channels: 6, hello: '{user} is here! Now **your server** is complete. 🛋️|{user} est là ! **ton serveur** est au complet. 🛋️', rooms: [
    ['Chat|Discussion', [['text', '💬', 'general|général'], ['text', '📸', 'photos|photos'], ['text', '😂', 'memes|memes'], ['text', '📅', 'plans|sorties']]],
    ['Voice|Vocal', [['voice', '🔊', 'Hangout|Détente'], ['voice', '🍿', 'Movie night|Soirée film']]]] },
  study: { emoji: '📚', name: 'Study group|Groupe d\'étude', roles: 5, channels: 10, hello: 'Welcome {user} to **your server**. Grab a seat and a pen. 📚|Bienvenue {user} sur **ton serveur**. Prends une chaise et un stylo. 📚', rooms: [
    ['Start here|Pour commencer', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]],
    ['Study|Étude', [['text', '📝', 'homework|devoirs'], ['text', '📎', 'resources|ressources'], ['forum', '❓', 'questions|questions']]],
    ['Voice|Vocal', [['voice', '📖', 'Study room 1|Salle d\'étude 1'], ['voice', '📖', 'Study room 2|Salle d\'étude 2']]]] },
  faith: { emoji: '🕊️', name: 'Faith group|Groupe de foi', roles: 5, channels: 11, hello: 'Welcome {user}! We are glad you are part of **your server**. 🕊️|Bienvenue {user} ! Nous sommes heureux de t\'avoir dans **ton serveur**. 🕊️', rooms: [
    ['Start here|Pour commencer', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]],
    ['Fellowship|Communion', [['text', '💬', 'general|général'], ['text', '🙏', 'prayer-requests|demandes-de-prière'], ['text', '📖', 'daily-verse|verset-du-jour'], ['text', '✨', 'testimonies|témoignages']]],
    ['Voice|Vocal', [['voice', '🙏', 'Prayer room|Salle de prière'], ['voice', '🔊', 'Lounge|Salon']]]] },
  business: { emoji: '💼', name: 'Shop or project|Boutique ou projet', roles: 5, channels: 11, hello: 'Welcome {user} to **your server**! Have a look around, and ask us anything. 💼|Bienvenue {user} chez **ton serveur** ! Fais le tour, et pose-nous tes questions. 💼', rooms: [
    ['Start here|Pour commencer', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]],
    ['Chat|Discussion', [['text', '💬', 'general|général'], ['text', '📸', 'photos|photos'], ['text', '⭐', 'reviews|avis']]],
    ['Support|Assistance', [['forum', '🛠️', 'support|assistance'], ['text', '❓', 'faq|faq']]],
    ['Voice|Vocal', [['voice', '📞', 'Meeting|Réunion']]]] },
};
