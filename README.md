<p align="center"><img src="web/icon.svg" alt="" width="96"></p>
<h1 align="center">Havi</h1>
<p align="center">A Discord bot that sets up and looks after your server, from a web dashboard, by slash command or by direct message.</p>
<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

![The Havi dashboard](docs/home.png)

## What Havi does

- **Channels:** create, rename, move, lock and delete text, voice and announcement channels, and create categories.
- **Temporary channels:** make a new channel, or turn an existing one, into one that locks or deletes itself at the time you choose.
- **Announcements:** write a message, see a preview, and post it with or without a ping.
- **Moderation:** warn, time out, kick, ban and clear messages, with a history of every case and an optional log channel.
- **AutoMod:** turn on filters for spam, invite links, bad language, mass mentions and your own blocked words.
- **Direct messages:** write to Havi to manage the server without opening it.
- **AI helper (optional):** with your own Anthropic API key, ask Havi for changes or advice in normal words.

The dashboard is in English and French, works on phones, and has a dark theme.

![Channels in the dashboard](docs/channels.png)

## Coming next

These are being built and are **not available yet**:

- One Havi that anyone can add to their server. For now, each copy of Havi serves only its owner's servers.
- Ready-made server setups, such as community, gaming and study.
- Forum and stage channels, roles, and simple choices for who can see and use each channel.
- Protection against raids, new throwaway accounts and unwanted bots.

## Set up your own Havi

Everything happens in the browser. These steps use [Railway](https://railway.com) to keep Havi online. Check its current prices and free allowance first: Havi stops when the allowance runs out.

1. **Copy this repository.** Sign in to GitHub and press **Fork** at the top of this page.
2. **Create the bot.** Open the [Discord Developer Portal](https://discord.com/developers/applications), press **New Application** and give it a name. On the **Bot** page, press **Reset Token** and copy the token. It works like a password: never post it, and never put it in a repository.
3. **Deploy.** Sign in to Railway with GitHub and make a **new project** from your copy of the repository. The first start fails, because the token is still missing.
4. **Add the token.** In the service, open **Variables** and add `DISCORD_TOKEN` with your token.
5. **Add storage.** Right-click the project canvas, create a **volume**, connect it to the service and use the mount path `/data`. Without it, Havi forgets its settings, history and timers at each update.
6. **Get an address.** In the service **Settings**, under **Networking**, press **Generate Domain**.
7. **Invite Havi.** Deploy the changes, then open the invite link in the service's deploy logs. Approve **Administrator**, which lets Havi see hidden channels.
8. **Raise its role.** In Discord, open **Server Settings, Roles** and drag Havi's role above the members it should moderate.
9. **Open the dashboard.** Write `dashboard` to Havi in a direct message.

Run each bot token in one place only. With two copies on the same token, everything happens twice.

<details>
<summary><b>Run it on a computer instead</b></summary>

Install the LTS version of [Node.js](https://nodejs.org) and download this repository. Double-click **Start bot.bat** on Windows, or run `npm start` on a Mac or Linux, and paste the token when it asks. Havi is online only while its window is open. The dashboard opens by itself and works only on that computer. Its link contains a private key, so don't share it.

</details>

## Use Havi

### Dashboard

Write `dashboard` to Havi in a direct message. It answers with a private link that works once, for 10 minutes. Only the server owner gets one. You stay signed in for 30 days, and **Settings** has a button to sign out everywhere.

### Direct messages

Havi writes to the server owner first, so it shows up in your messages. It obeys only the owner, and asks you to confirm before it deletes, posts or punishes.

| Write | Havi will |
| --- | --- |
| `help` | List everything you can write |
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
| `/channel` | `create`, `rename`, `topic`, `move`, `lock`, `unlock`, `delete` |
| `/temp` | `create` a temporary channel, `convert` an existing one, or `keep` one open |
| `/category create` | Creates a category |
| `/announce` | Writes an announcement |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Moderates someone. They get the reason by direct message when possible |
| `/clear` | Deletes up to 100 recent messages, except pinned ones |
| `/cases` | Shows the moderation history of a member |

Each command needs the matching Discord permission.

### AI helper

In the dashboard, under **Settings**, add an Anthropic API key. Anthropic charges your account for use, so set a spending limit there. What you write, and the server details needed to answer (channel names, topics, AutoMod settings, moderation cases, members you ask about), are sent to Anthropic. Members' messages are not.

## Good to know

- Havi names channels `├・emoji・channel-name`, for example `├・🎬・movie-night`.
- Temporary channels lock by default, which keeps their messages. Voice channels can only be deleted. If Havi is off when the time comes, it closes them when it next starts.
- Announcement channels need Community, in your server settings.
- Discord allows only a couple of name or topic changes per channel every 10 minutes.
- **Updates:** Railway installs what is in the repository you connected. If that is your own copy, press **Sync fork** on GitHub to get new versions. On a computer, Havi updates itself.
- **If your token leaks:** Havi is an administrator, so the token could be used to control your server. Press **Reset Token** in the Developer Portal, then replace `DISCORD_TOKEN` in Railway, or in the `.env` file on a computer.

## For developers

Havi runs on Node.js 20.12 or newer, with [discord.js](https://discord.js.org). Run the tests with `npm test`. To publish a version, raise `version` in `package.json`, describe it in `news`, run `node make-update.mjs` and push.
