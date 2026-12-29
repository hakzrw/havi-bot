<p align="center"><img src="web/icon.svg" alt="" width="96"></p>
<h1 align="center">Havi</h1>
<p align="center">A Discord bot that sets up and looks after your server, from a web dashboard, by slash command or by direct message.</p>
<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

![The Havi dashboard](docs/home.png)

## What Havi does

- **Ready-made setups:** community, gaming, friends, study, faith group, and shop or project. Havi adds the roles, categories and channels, with the right permissions, and leaves what you already have alone.
- **Channels:** create, edit and delete text, voice, announcement, forum and stage channels, and categories.
- **Access:** choose who can see and use each channel in plain words, or set every permission for each role.
- **Roles:** create, edit, give and take away roles, starting from member, moderator or admin.
- **Role groups:** keep your roles in groups such as staff, event team or moderators, and give a whole group access to a channel at once. Havi can add default roles for every group.
- **Backups:** Havi saves channels, roles and permissions after every change. Restore or download any of them, or delete every channel and start again. Messages are not part of a backup.
- **Protection:** pause invites during a raid, keep out accounts that are too new, remove bots the owner didn't add, or turn it all on with one button.
- **Temporary channels:** make a new channel, or turn an existing one, into one that locks or deletes itself at the time you choose.
- **Announcements:** write a message, see a preview, and post it with or without a ping.
- **Moderation:** warn, time out, kick, ban and clear messages, with a history of every case and an optional log channel.
- **AutoMod:** turn on filters for spam, invite links, bad language, mass mentions and your own blocked words.
- **Direct messages:** tell Havi what you need in normal sentences, in English or French. It asks for what is missing.
- **Home:** a lighthouse in a storm, suggestions for your server, and the temporary channels that close next. Move the cursor over a bar, or tap it, to see which permission it stands for.
- **Your portal:** the person who runs Havi can check its health, version, storage, errors, tickets and servers in one place.
- **Support:** people who use Havi open tickets in the dashboard. You get them by DM and answer in your portal.
- **AI helper (optional):** with your own Anthropic API key, ask Havi for changes or advice in normal words.

The dashboard is in English and French, works on phones, and has a dark and a light theme in a liquid glass look. It uses Apple's own font on Apple devices and [Inter](https://rsms.me/inter/) on others.

![Channels in the dashboard](docs/channels.png)

## Start with Havi

If someone sent you Havi's invite link, this is all you need:

1. In Discord, create your server if you don't have one yet.
2. Open the invite link, choose your server and approve **Administrator**.
3. In **Server Settings, Roles**, drag Havi's role to the top.
4. Write `/dashboard` in your server, and open the private link Havi gives you.
5. Under **Ready-made setups**, pick one. Then open **Protection** and press **Secure my server**.

Each person sees only the servers where they are the owner or an admin.

## Run your own Havi

Everything happens in the browser. These steps use [Railway](https://railway.com) to keep Havi online. Check its current prices and free allowance first: Havi stops when the allowance runs out.

1. **Copy this repository.** Sign in to GitHub and press **Fork** at the top of this page.
2. **Create the bot.** Open the [Discord Developer Portal](https://discord.com/developers/applications), press **New Application** and give it a name. On the **Bot** page, press **Reset Token** and copy the token. It works like a password: never post it, and never put it in a repository.
3. **Deploy.** Sign in to Railway with GitHub and make a **new project** from your copy of the repository. The first start fails, because the token is still missing.
4. **Add the token.** In the service, open **Variables** and add `DISCORD_TOKEN` with your token.
5. **Add storage.** Right-click the project canvas, create a **volume**, connect it to the service and use the mount path `/data`. Without it, Havi forgets its settings, history, backups and timers at each update.
6. **Get an address.** In the service **Settings**, under **Networking**, press **Generate Domain**.
7. **Invite Havi.** Deploy the changes, then open the invite link in the service's deploy logs. Approve **Administrator**, which lets Havi see hidden channels.
8. **Raise its role.** In Discord, open **Server Settings, Roles** and drag Havi's role above the members it should moderate.
9. **Let it see who joins.** On the **Bot** page of the Developer Portal, turn on **Server Members Intent**, save, and restart the service in Railway. The protection against raids, new accounts and unwanted bots needs it.
10. **Open the dashboard.** Write `/dashboard` in your server.

Optional:

- **Accounts with Discord:** lets anyone create an account with the **Continue with Discord** button, without a password. On the **OAuth2** page of the [Developer Portal](https://discord.com/developers/applications), add the redirect `https://your-address/auth/callback` and copy the client secret. Add it in Railway, under **Variables**, as `DISCORD_CLIENT_SECRET`. Without it, people sign in with a private link from Havi.
- **Keep Havi to yourself:** add the variable `HAVI_PRIVATE` with the value `1`. Havi then serves only your own servers.

Discord asks a bot to be verified before it can join more than 100 servers.

Run each bot token in one place only. With two copies on the same token, everything happens twice.

<details>
<summary><b>Run it on a computer instead</b></summary>

Install the LTS version of [Node.js](https://nodejs.org) and download this repository. Double-click **Start bot.bat** on Windows, or run `npm start` on a Mac or Linux, and paste the token when it asks. Havi is online only while its window is open. The dashboard opens by itself and works only on that computer. Its link contains a private key, so don't share it.

</details>

## Use Havi

### Dashboard

Use `/dashboard` in your server, or write `dashboard` to Havi in a direct message. You get a private link that works once, for 10 minutes. Only the owner and admins of a server get one. You stay signed in for 30 days, and **Settings** has a button to sign out everywhere.

### Support

Anyone who can open the dashboard can press **Support**, then **New ticket**, for a question, a problem or a request. The person who runs Havi gets a DM, answers in **Your portal** and marks the ticket as fixed. The author gets a DM for each answer.

**Your portal** opens only for the person who runs Havi. It shows how long Havi has been online, its version, storage, memory and latest errors, without tokens or keys. It also lists every server with Havi, and leads back to your own server. To open one, the person who runs Havi has to ask, and the server's owner or an admin has to allow it for 1, 3 or 7 days. The approval page offers a backup first, and the portal shows whether one was made. Changes made by support stay. The server's owner and admins see a list of them, and can end the access at any time. Support can't restore a backup, delete everything or touch admin roles.

### Two-factor sign-in

Every user can turn it on under **Settings**. Scan the picture with an authenticator app, type the code, and save the ten recovery codes. From then on, the dashboard asks for a code after each sign-in. Commands on Discord don't.

If you lose your phone, use a recovery code. Without one, write `lost phone` to Havi: it turns two-factor off after three days, and `keep phone` stops that. The portal of the person who runs Havi needs two-factor sign-in. All of this needs storage.

### Direct messages

Write what you want, such as `I want a channel for my birthday that lasts 24h`. If you don't say how long, Havi asks whether the channel is temporary or permanent. The short commands below work too.

Havi writes to the server owner first, so it shows up in their messages. It obeys the owner and admins, each for their own servers, and asks you to confirm before it deletes, posts or punishes.

| Write | Havi will |
| --- | --- |
| `help` | List everything you can write |
| `news` | Shows what's new in this version |
| `support` | Tells you how to open a ticket |
| `lost phone` | Helps if you can't get your two-factor code |
| `servers`, `server 2` | List your servers, and switch to the second one |
| `channels` | List your channels |
| `create 🎬 movie night` | Create a channel |
| `temp 🎂 24h birthday` | Create a channel that locks after 24 hours |
| `timer general 24h` | Make an existing channel temporary. Add `delete` to delete it at the end instead |
| `keep general` | Cancel that timer |
| `lock general`, `unlock general`, `delete general` | Do that to the channel |
| `rename general > 💬 main chat` | Rename a channel |
| `announce general > Hello everyone!` | Post a message |
| `timeout name 10m reason` | Time someone out. `warn`, `kick` and `ban` work the same way, without a time |

### Slash commands

| Command | What it does |
| --- | --- |
| `/new` | Shows everyone what Havi can do and what's new |
| `/dashboard` | Gives the owner or an admin a private link to the dashboard |
| `/channel` | `create`, `rename`, `topic`, `move`, `lock`, `unlock`, `delete` |
| `/temp` | `create` a temporary channel, `convert` an existing one, or `keep` one open |
| `/category create` | Creates a category |
| `/announce` | Writes an announcement |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Moderates someone. They get the reason by direct message when possible |
| `/clear` | Deletes up to 100 recent messages, except pinned ones |
| `/cases` | Shows the moderation history of a member |

Everyone can use `/new`. The other commands need the matching Discord permission.

### AI helper

The person who runs Havi can add an Anthropic API key in the dashboard, under **Settings**. The helper then answers only that person. Anthropic charges your account for use, so set a spending limit there. What you write, and the server details needed to answer (channel names, topics, AutoMod settings, moderation cases, members you ask about), are sent to Anthropic. Members' messages are not.

## Good to know

- Channel names look like `🎬・movie-night`. Each server can choose another style, or write its own format, under **Ready-made setups**. In connected styles, the symbol follows the channel's place in its category: `╭・📜・rules`, `├・💬・general`, `╰・🎵・music`. Havi suggests an emoji from the name, and shows you the new names before it renames a channel you already have. The first server of the person who runs Havi starts with `├・🎬・movie-night`.
- For two-factor sign-in, Havi keeps each person's key and scrambled recovery codes in its storage. Accounts hold only the Discord user ID, no email or password.
- Havi keeps support tickets with their author's name, server and messages. Fixed tickets are deleted after 90 days. The person who runs Havi can read all tickets, and can see the name, member count and backup dates of every server that uses it.
- For each server, Havi keeps its settings, channel timers, backups and moderation history. It deletes the settings, backups and history when it is removed from the server.
- Temporary channels lock by default, which keeps their messages. Voice channels can only be deleted. If Havi is off when the time comes, it closes them when it next starts.
- Announcement, forum and stage channels need Community, in your server settings.
- Discord allows only a couple of name or topic changes per channel every 10 minutes.
- **Updates:** Railway installs what is in the repository you connected. If that is your own copy, press **Sync fork** on GitHub to get new versions. On a computer, Havi updates itself.
- **If your token leaks:** Havi is an administrator, so the token could be used to control your server. Press **Reset Token** in the Developer Portal, then replace `DISCORD_TOKEN` in Railway, or in the `.env` file on a computer.

## For developers

Havi runs on Node.js 20.12 or newer, with [discord.js](https://discord.js.org). Run the tests with `npm test`. To publish a version, raise `version` in `package.json`, describe it in `news`, run `node make-update.mjs` and push.
