// Suggests an emoji from what a channel is called, in English or French. The dashboard page uses this file too.
const WORDS = `
👋 welcome bienvenue hello accueil arrival arrivee
📜 rule regle reglement guideline policy
📢 announcement annonce announce update news nouvelle actualite
✅ verify verification verifie confirm
🎂 birthday anniversaire bday
🎉 event evenement party fete celebration giveaway concours
🎬 movie film cinema watch clip
🍿 stream streaming netflix serie soiree
🎮 game gaming jeu gamer minecraft roblox fortnite valorant play
🎵 music musique song chanson playlist karaoke
📸 photo picture image selfie media galerie gallery
🎨 art dessin drawing design creative creation
😂 meme joke blague fun funny humour drole
💬 general chat discussion talk lounge salon conversation main
🙏 prayer priere pray prier intercession
📖 bible verse verset scripture ecriture devotion devotional sermon study
✨ testimony temoignage blessing benediction inspiration
⛪ church eglise worship louange faith foi
❓ question faq ask help aide
🛠️ support assistance ticket bug fix
💡 suggestion idea idee feedback
📚 book livre lecture reading library bibliotheque resource ressource lesson cours school ecole class
📝 homework devoir note exam examen
💻 code coding programming dev developer tech technology computer ordinateur
🤖 bot command commande robot
🔒 staff admin moderator moderation private prive equipe team
🧾 log journal record
🎭 role roles pick character
🙋 introduction intro presentation present introduce
📅 calendar calendrier schedule planning plan sortie date meeting reunion
🔗 link lien partner partenaire social network
🛒 shop boutique market marche sale vente buy sell order commerce
💼 job work travail business career emploi
💰 money argent finance crypto donation don
🍔 food nourriture cuisine recipe recette cooking restaurant
☕ coffee cafe break pause chill detente hangout
⚽ sport football soccer basketball match
💪 fitness gym health sante workout
✈️ travel voyage trip
🐾 pet animal chien chat-animal dog cat
🌿 nature garden jardin plant
💜 love amour family famille friend ami
🌙 night nuit sleep goodnight
☀️ morning matin daily quotidien day
🎤 stage voice vocal podcast interview singing chant
🔊 room speak audio
🖥️ screen ecran share partage
💤 afk away absent
🚀 boost launch lancement project projet
🏆 leaderboard classement winner gagnant score achievement level niveau
📊 poll sondage vote stat statistic
📥 upload submission envoi download telechargement file fichier
⭐ review avis star favorite favori highlight
📰 blog article press presse
🌍 language langue world monde country pays
🗑️ spam trash random divers offtopic
🚨 report signalement alert alerte emergency urgence
`.trim().split('\n').map((line) => { const [emoji, ...words] = line.split(' '); return [emoji, words]; });
const BY_TYPE = { voice: '🔊', stage: '🎤', announcement: '📢', forum: '🗂️' };

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const score = (token, word) => (token === word || token === `${word}s` || token === `${word}x` ? 3 : word.length > 3 && token.startsWith(word) ? 2 : token.length > 3 && word.startsWith(token) ? 1 : 0);

// The best matches first. There is always at least one.
export function suggestEmojis(name, type = 'text') {
  const tokens = plain(String(name)).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const found = WORDS.map(([emoji, words]) => [emoji, Math.max(0, ...tokens.map((token) => Math.max(...words.map((word) => score(token, word)))))])
    .filter(([, points]) => points).sort((a, b) => b[1] - a[1]).map(([emoji]) => emoji).filter((emoji) => emoji !== '💬' || !['voice', 'stage'].includes(type)); // a speech bubble looks like a text channel
  return [...new Set([...found, BY_TYPE[type] ?? '💬'])].slice(0, 5);
}
