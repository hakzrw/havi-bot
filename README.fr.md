<p align="center"><img src="web/icon.svg" alt="" width="96"></p>
<h1 align="center">Havi</h1>
<p align="center">Un bot Discord qui configure ton serveur et s'en occupe, depuis un tableau de bord web, par commande slash ou par message privé.</p>
<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

![Le tableau de bord de Havi](docs/home-fr.png)

## Ce que fait Havi

- **Salons :** créer, renommer, déplacer, verrouiller et supprimer des salons textuels, vocaux et d'annonces, et créer des catégories.
- **Salons temporaires :** créer un salon, ou transformer un salon existant, pour qu'il se verrouille ou se supprime tout seul au moment choisi.
- **Annonces :** écrire un message, voir l'aperçu et le publier, avec ou sans notification.
- **Modération :** avertir, exclure temporairement, expulser, bannir et effacer des messages, avec un historique de chaque cas et un salon de journal facultatif.
- **AutoMod :** activer des filtres contre le spam, les liens d'invitation, les insultes, les mentions en masse et les mots que tu choisis.
- **Messages privés :** écrire à Havi pour gérer le serveur sans l'ouvrir.
- **Assistant IA (facultatif) :** avec ta propre clé API Anthropic, demander à Havi des changements ou des conseils avec des mots simples.

Le tableau de bord existe en français et en anglais, fonctionne sur téléphone et a un thème sombre.

![Les salons dans le tableau de bord](docs/channels-fr.png)

## Bientôt

Ces fonctions sont en cours de création et **ne sont pas encore disponibles** :

- Un seul Havi que tout le monde peut ajouter à son serveur. Pour l'instant, chaque copie de Havi ne s'occupe que des serveurs de son propriétaire.
- Des modèles de serveur prêts à l'emploi, par exemple communauté, jeux vidéo et études.
- Les forums et salons de conférence, les rôles, et des choix simples pour décider qui voit et utilise chaque salon.
- Une protection contre les raids, les comptes tout neufs et les bots indésirables.

## Installer ton propre Havi

Tout se passe dans le navigateur. Ces étapes utilisent [Railway](https://railway.com) pour garder Havi en ligne. Vérifie d'abord ses prix et son offre gratuite : Havi s'arrête quand le crédit est épuisé.

1. **Copie ce dépôt.** Connecte-toi à GitHub et appuie sur **Fork** en haut de cette page.
2. **Crée le bot.** Ouvre le [portail développeur Discord](https://discord.com/developers/applications), appuie sur **New Application** et donne-lui un nom. Sur la page **Bot**, appuie sur **Reset Token** et copie le jeton (token). C'est comme un mot de passe : ne le publie jamais et ne le mets jamais dans un dépôt.
3. **Déploie.** Connecte-toi à Railway avec GitHub et crée un **nouveau projet** à partir de ta copie du dépôt. Le premier démarrage échoue, car il manque encore le jeton.
4. **Ajoute le jeton.** Dans le service, ouvre **Variables** et ajoute `DISCORD_TOKEN` avec ton jeton.
5. **Ajoute du stockage.** Fais un clic droit sur le fond du projet, crée un **volume**, relie-le au service et utilise le chemin `/data`. Sans lui, Havi oublie ses réglages, son historique et ses minuteurs à chaque mise à jour.
6. **Obtiens une adresse.** Dans les **Settings** du service, sous **Networking**, appuie sur **Generate Domain**.
7. **Invite Havi.** Déploie les changements, puis ouvre le lien d'invitation affiché dans les journaux de déploiement (deploy logs) du service. Accepte **Administrateur**, qui permet à Havi de voir les salons cachés.
8. **Monte son rôle.** Dans Discord, ouvre **Paramètres du serveur, Rôles** et place le rôle de Havi au-dessus des membres qu'il doit modérer.
9. **Ouvre le tableau de bord.** Écris `dashboard` à Havi en message privé.

N'utilise chaque jeton qu'à un seul endroit. Avec deux copies sur le même jeton, tout arrive deux fois.

<details>
<summary><b>L'utiliser plutôt sur un ordinateur</b></summary>

Installe la version LTS de [Node.js](https://nodejs.org) et télécharge ce dépôt. Double-clique sur **Start bot.bat** sous Windows, ou lance `npm start` sur Mac ou Linux, et colle le jeton quand il le demande. Havi n'est en ligne que tant que sa fenêtre est ouverte. Le tableau de bord s'ouvre tout seul et ne fonctionne que sur cet ordinateur. Son lien contient une clé privée, alors ne le partage pas.

</details>

## Utiliser Havi

### Tableau de bord

Écris `dashboard` à Havi en message privé. Il répond avec un lien privé qui fonctionne une seule fois, pendant 10 minutes. Seul le propriétaire du serveur en reçoit un. Tu restes connecté pendant 30 jours, et les **Réglages** ont un bouton pour te déconnecter partout.

### Messages privés

Havi écrit en premier au propriétaire du serveur, pour apparaître dans ses messages. Il n'obéit qu'au propriétaire et demande une confirmation avant de supprimer, publier ou sanctionner. Il répond en anglais, sauf si tu utilises l'assistant IA.

| Écris | Havi va |
| --- | --- |
| `aide` | Montrer tout ce que tu peux écrire |
| `salons` | Lister tes salons |
| `créer 🎬 soirée film` | Créer un salon |
| `temp 🎂 24h anniversaire` | Créer un salon qui se verrouille après 24 heures |
| `timer général 24h` | Rendre temporaire un salon existant. Ajoute `delete` pour le supprimer à la fin |
| `keep général` | Annuler ce minuteur |
| `lock général`, `unlock général`, `delete général` | Verrouiller, déverrouiller ou supprimer le salon |
| `rename général > 💬 discussion` | Renommer un salon |
| `announce général > Bonjour à tous !` | Publier un message |
| `timeout nom 10m raison` | Exclure quelqu'un temporairement. `warn`, `kick` et `ban` s'écrivent pareil, sans durée |

### Commandes slash

| Commande | Ce qu'elle fait |
| --- | --- |
| `/channel` | Salons : `create` (créer), `rename` (renommer), `topic` (sujet), `move` (déplacer), `lock` (verrouiller), `unlock` (déverrouiller), `delete` (supprimer) |
| `/temp` | `create` crée un salon temporaire, `convert` transforme un salon existant, `keep` annule le minuteur |
| `/category create` | Crée une catégorie |
| `/announce` | Écrit une annonce |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Modère quelqu'un. La personne reçoit la raison en message privé quand c'est possible |
| `/clear` | Efface jusqu'à 100 messages récents, sauf les messages épinglés |
| `/cases` | Montre l'historique de modération d'un membre |

Chaque commande demande la permission Discord correspondante.

### Assistant IA

Dans le tableau de bord, sous **Réglages**, ajoute une clé API Anthropic. Anthropic facture l'utilisation sur ton compte, alors fixe une limite de dépenses chez eux. Ce que tu écris, et les détails du serveur nécessaires pour répondre (noms et sujets des salons, réglages AutoMod, cas de modération, membres dont tu parles), sont envoyés à Anthropic. Les messages des membres ne le sont pas.

## Bon à savoir

- Havi nomme les salons `├・emoji・nom-du-salon`, par exemple `├・🎬・soirée-film`.
- Les salons temporaires se verrouillent par défaut, ce qui garde leurs messages. Les salons vocaux ne peuvent être que supprimés. Si Havi est éteint au moment prévu, il les ferme à son prochain démarrage.
- Les salons d'annonces demandent le mode Communauté, dans les paramètres du serveur.
- Discord n'autorise que quelques changements de nom ou de sujet par salon toutes les 10 minutes.
- **Mises à jour :** Railway installe ce qui se trouve dans le dépôt que tu as relié. Si c'est ta propre copie, appuie sur **Sync fork** sur GitHub pour recevoir les nouvelles versions. Sur un ordinateur, Havi se met à jour tout seul.
- **Si ton jeton fuite :** Havi est administrateur, donc le jeton permettrait de contrôler ton serveur. Appuie sur **Reset Token** dans le portail développeur, puis remplace `DISCORD_TOKEN` dans Railway, ou dans le fichier `.env` sur un ordinateur.

## Pour les développeurs

Havi fonctionne avec Node.js 20.12 ou plus récent et [discord.js](https://discord.js.org). Lance les tests avec `npm test`. Pour publier une version, augmente `version` dans `package.json`, décris-la dans `news`, lance `node make-update.mjs` et envoie le tout sur GitHub.
