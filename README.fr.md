<p align="center"><img src="web/icon.svg" alt="" width="96"></p>
<h1 align="center">Havi</h1>
<p align="center">Un bot Discord qui configure ton serveur et s'en occupe, depuis un tableau de bord web, par commande slash ou par message privé.</p>
<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

![Le tableau de bord de Havi](docs/home-fr.png)

## Ce que fait Havi

- **Modèles prêts :** communauté, jeux vidéo, entre amis, études, groupe de foi, et boutique ou projet. Havi ajoute les rôles, catégories et salons, avec les bonnes permissions, sans toucher à ce que tu as déjà.
- **Salons :** créer, modifier et supprimer des salons textuels, vocaux, d'annonces, de forum et de conférence, et des catégories.
- **Accès :** choisir qui voit et utilise chaque salon avec des mots simples, ou régler chaque permission pour chaque rôle.
- **Rôles :** créer, modifier, donner et retirer des rôles, à partir de membre, modérateur ou admin.
- **Groupes de rôles :** range tes rôles dans des groupes comme staff, équipe événements ou modérateurs, et donne accès à un salon à tout un groupe d'un coup. Havi peut ajouter des rôles par défaut pour chaque groupe.
- **Sauvegardes :** Havi enregistre les salons, les rôles et les permissions après chaque changement. Restaure ou télécharge n'importe laquelle, ou supprime tous les salons et repars de zéro. Les messages n'en font pas partie.
- **Protection :** suspendre les invitations pendant un raid, écarter les comptes trop récents, expulser les bots que le propriétaire n'a pas ajoutés, ou tout activer d'un seul bouton.
- **Salons temporaires :** créer un salon, ou transformer un salon existant, pour qu'il se verrouille ou se supprime tout seul au moment choisi.
- **Annonces :** écrire un message, voir l'aperçu et le publier, avec ou sans notification.
- **Modération :** avertir, exclure temporairement, expulser, bannir et effacer des messages, avec un historique de chaque cas et un salon de journal facultatif.
- **AutoMod :** activer des filtres contre le spam, les liens d'invitation, les insultes, les mentions en masse et les mots que tu choisis.
- **Messages privés :** dire à Havi ce qu'il te faut avec des phrases normales, en français ou en anglais. Il demande ce qui manque.
- **Accueil :** un phare dans la tempête, des suggestions pour ton serveur et les prochains salons temporaires à fermer. Passe le curseur sur une barre, ou touche-la, pour voir quelle permission elle représente.
- **Ton portail :** la personne qui gère Havi vérifie son état, sa version, son stockage, ses erreurs, les tickets et les serveurs au même endroit.
- **Assistance :** les personnes qui utilisent Havi ouvrent des tickets dans le tableau de bord. Tu les reçois en message privé et tu réponds dans ton portail.
- **Assistant IA (facultatif) :** avec ta propre clé API Anthropic, demander à Havi des changements ou des conseils avec des mots simples.

Le tableau de bord existe en français et en anglais, fonctionne sur téléphone et a un thème sombre et un thème clair dans un style verre liquide. Il utilise la police d'Apple sur les appareils Apple et [Inter](https://rsms.me/inter/) sur les autres.

![Les salons dans le tableau de bord](docs/channels-fr.png)

## Commencer avec Havi

Si quelqu'un t'a envoyé le lien d'invitation de Havi, voici tout ce qu'il te faut :

1. Dans Discord, crée ton serveur si tu n'en as pas encore.
2. Ouvre le lien d'invitation, choisis ton serveur et accepte **Administrateur**.
3. Dans **Paramètres du serveur, Rôles**, place le rôle de Havi tout en haut.
4. Écris `/dashboard` dans ton serveur, puis ouvre le lien privé que Havi te donne.
5. Sous **Modèles prêts**, choisis un modèle. Ouvre ensuite **Protection** et appuie sur **Sécuriser mon serveur**.

Chacun ne voit que les serveurs dont il est propriétaire ou admin.

## Faire tourner ton propre Havi

Tout se passe dans le navigateur. Ces étapes utilisent [Railway](https://railway.com) pour garder Havi en ligne. Vérifie d'abord ses prix et son offre gratuite : Havi s'arrête quand le crédit est épuisé.

1. **Copie ce dépôt.** Connecte-toi à GitHub et appuie sur **Fork** en haut de cette page.
2. **Crée le bot.** Ouvre le [portail développeur Discord](https://discord.com/developers/applications), appuie sur **New Application** et donne-lui un nom. Sur la page **Bot**, appuie sur **Reset Token** et copie le jeton (token). C'est comme un mot de passe : ne le publie jamais et ne le mets jamais dans un dépôt.
3. **Déploie.** Connecte-toi à Railway avec GitHub et crée un **nouveau projet** à partir de ta copie du dépôt. Le premier démarrage échoue, car il manque encore le jeton.
4. **Ajoute le jeton.** Dans le service, ouvre **Variables** et ajoute `DISCORD_TOKEN` avec ton jeton.
5. **Ajoute du stockage.** Fais un clic droit sur le fond du projet, crée un **volume**, relie-le au service et utilise le chemin `/data`. Sans lui, Havi oublie ses réglages, son historique, ses sauvegardes et ses minuteurs à chaque mise à jour.
6. **Obtiens une adresse.** Dans les **Settings** du service, sous **Networking**, appuie sur **Generate Domain**.
7. **Invite Havi.** Déploie les changements, puis ouvre le lien d'invitation affiché dans les journaux de déploiement (deploy logs) du service. Accepte **Administrateur**, qui permet à Havi de voir les salons cachés.
8. **Monte son rôle.** Dans Discord, ouvre **Paramètres du serveur, Rôles** et place le rôle de Havi au-dessus des membres qu'il doit modérer.
9. **Laisse-le voir qui arrive.** Sur la page **Bot** du portail développeur, active **Server Members Intent**, enregistre, puis redémarre le service dans Railway. La protection contre les raids, les nouveaux comptes et les bots indésirables en a besoin.
10. **Ouvre le tableau de bord.** Écris `/dashboard` dans ton serveur.

Facultatif :

- **Comptes avec Discord :** chacun peut créer un compte avec le bouton **Continuer avec Discord**, sans mot de passe. Sur la page **OAuth2** du [portail développeur](https://discord.com/developers/applications), ajoute la redirection `https://ton-adresse/auth/callback` et copie le client secret. Ajoute-le dans Railway, sous **Variables**, avec le nom `DISCORD_CLIENT_SECRET`. Sans lui, on se connecte avec un lien privé de Havi.
- **Garder Havi pour toi :** ajoute la variable `HAVI_PRIVATE` avec la valeur `1`. Havi ne s'occupe alors que de tes serveurs.

Discord demande qu'un bot soit vérifié pour rejoindre plus de 100 serveurs.

N'utilise chaque jeton qu'à un seul endroit. Avec deux copies sur le même jeton, tout arrive deux fois.

<details>
<summary><b>L'utiliser plutôt sur un ordinateur</b></summary>

Installe la version LTS de [Node.js](https://nodejs.org) et télécharge ce dépôt. Double-clique sur **Start bot.bat** sous Windows, ou lance `npm start` sur Mac ou Linux, et colle le jeton quand il le demande. Havi n'est en ligne que tant que sa fenêtre est ouverte. Le tableau de bord s'ouvre tout seul et ne fonctionne que sur cet ordinateur. Son lien contient une clé privée, alors ne le partage pas.

</details>

## Utiliser Havi

### Tableau de bord

Utilise `/dashboard` dans ton serveur, ou écris `dashboard` à Havi en message privé. Tu reçois un lien privé qui fonctionne une seule fois, pendant 10 minutes. Seuls le propriétaire et les admins d'un serveur en reçoivent un. Tu restes connecté pendant 30 jours, et les **Réglages** ont un bouton pour te déconnecter partout.

### Assistance

Toute personne qui peut ouvrir le tableau de bord peut choisir **Assistance**, puis **Nouveau ticket**, pour une question, un problème ou une demande. La personne qui gère Havi reçoit un message privé, répond dans **Ton portail** et marque le ticket comme réglé. L'auteur reçoit un message privé à chaque réponse.

**Ton portail** ne s'ouvre que pour la personne qui gère Havi. Il montre depuis quand Havi est en ligne, sa version, son stockage, sa mémoire et ses dernières erreurs, sans tokens ni clés. Il montre aussi tous les serveurs qui ont Havi, et ramène à ton propre serveur. Pour en ouvrir un, la personne qui gère Havi doit le demander, et le propriétaire ou un admin du serveur doit l'autoriser pour 1, 3 ou 7 jours. La page d'autorisation propose d'abord une sauvegarde, et le portail montre si elle a été faite. Les changements faits par l'assistance restent. Le propriétaire et les admins du serveur en voient la liste et peuvent arrêter l'accès à tout moment. L'assistance ne peut pas restaurer une sauvegarde, tout supprimer ni toucher aux rôles admin.

### Double authentification

Chacun peut l'activer dans les **Réglages**. Scanne l'image avec une application d'authentification, tape le code et garde les dix codes de secours. Ensuite, le tableau de bord demande un code après chaque connexion. Les commandes sur Discord n'en demandent pas.

Si tu perds ton téléphone, utilise un code de secours. Sans code, écris `téléphone perdu` à Havi : il désactive la double authentification après trois jours, et `keep phone` annule. Le portail de la personne qui gère Havi demande la double authentification. Tout cela a besoin du stockage.

### Messages privés

Écris ce que tu veux, par exemple `Je veux un salon pour mon anniversaire qui dure 24h`. Si tu ne dis pas combien de temps, Havi demande si le salon est temporaire ou permanent. Les commandes courtes ci-dessous marchent aussi.

Havi écrit en premier au propriétaire du serveur, pour apparaître dans ses messages. Il obéit au propriétaire et aux admins, chacun pour ses serveurs, et demande une confirmation avant de supprimer, publier ou sanctionner. Il répond en français aux phrases en français, et en anglais aux commandes courtes.

| Écris | Havi va |
| --- | --- |
| `aide` | Montrer tout ce que tu peux écrire |
| `news` | Montre les nouveautés de cette version |
| `assistance` | T'explique comment ouvrir un ticket |
| `téléphone perdu` | T'aide si tu n'as plus ton code |
| `servers`, `server 2` | Lister tes serveurs, et passer au deuxième |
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
| `/new` | Montre à tout le monde ce que Havi sait faire et ses nouveautés |
| `/dashboard` | Donne au propriétaire ou à un admin un lien privé vers le tableau de bord |
| `/channel` | Salons : `create` (créer), `rename` (renommer), `topic` (sujet), `move` (déplacer), `lock` (verrouiller), `unlock` (déverrouiller), `delete` (supprimer) |
| `/temp` | `create` crée un salon temporaire, `convert` transforme un salon existant, `keep` annule le minuteur |
| `/category create` | Crée une catégorie |
| `/announce` | Écrit une annonce |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Modère quelqu'un. La personne reçoit la raison en message privé quand c'est possible |
| `/clear` | Efface jusqu'à 100 messages récents, sauf les messages épinglés |
| `/cases` | Montre l'historique de modération d'un membre |

Tout le monde peut utiliser `/new`. Les autres commandes demandent la permission Discord correspondante.

### Assistant IA

La personne qui fait tourner Havi peut ajouter une clé API Anthropic dans le tableau de bord, sous **Réglages**. L'assistant ne répond alors qu'à elle. Anthropic facture l'utilisation sur ton compte, alors fixe une limite de dépenses chez eux. Ce que tu écris, et les détails du serveur nécessaires pour répondre (noms et sujets des salons, réglages AutoMod, cas de modération, membres dont tu parles), sont envoyés à Anthropic. Les messages des membres ne le sont pas.

## Bon à savoir

- Les noms de salons ressemblent à `🎬・soirée-film`. Chaque serveur peut choisir un autre style, ou écrire son propre format, sous **Modèles prêts**. Dans les styles reliés, le symbole suit la place du salon dans sa catégorie : `╭・📜・règles`, `├・💬・général`, `╰・🎵・musique`. Havi propose un emoji d'après le nom, et te montre les nouveaux noms avant de renommer un salon existant. Le premier serveur de la personne qui fait tourner Havi commence avec `├・🎬・soirée-film`.
- Pour la double authentification, Havi garde la clé de chaque personne et ses codes de secours brouillés dans son stockage. Un compte contient seulement l'identifiant Discord, sans email ni mot de passe.
- Havi garde les tickets d'assistance avec le nom de leur auteur, son serveur et ses messages. Les tickets réglés sont supprimés après 90 jours. La personne qui gère Havi peut lire tous les tickets, et voit le nom, le nombre de membres et les dates de sauvegarde de chaque serveur qui l'utilise.
- Pour chaque serveur, Havi garde ses réglages, les minuteurs des salons, les sauvegardes et l'historique de modération. Il efface les réglages, les sauvegardes et l'historique quand on le retire du serveur.
- Les salons temporaires se verrouillent par défaut, ce qui garde leurs messages. Les salons vocaux ne peuvent être que supprimés. Si Havi est éteint au moment prévu, il les ferme à son prochain démarrage.
- Les salons d'annonces, de forum et de conférence demandent le mode Communauté, dans les paramètres du serveur.
- Discord n'autorise que quelques changements de nom ou de sujet par salon toutes les 10 minutes.
- **Mises à jour :** Railway installe ce qui se trouve dans le dépôt que tu as relié. Si c'est ta propre copie, appuie sur **Sync fork** sur GitHub pour recevoir les nouvelles versions. Sur un ordinateur, Havi se met à jour tout seul.
- **Si ton jeton fuite :** Havi est administrateur, donc le jeton permettrait de contrôler ton serveur. Appuie sur **Reset Token** dans le portail développeur, puis remplace `DISCORD_TOKEN` dans Railway, ou dans le fichier `.env` sur un ordinateur.

## Pour les développeurs

Havi fonctionne avec Node.js 20.12 ou plus récent et [discord.js](https://discord.js.org). Lance les tests avec `npm test`. Pour publier une version, augmente `version` dans `package.json`, décris-la dans `news`, lance `node make-update.mjs` et envoie le tout sur GitHub.
