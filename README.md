# Havi

The bot of Hakz's Haven. Havi manages channels, helps with moderation, posts announcements and takes orders by DM. Every channel it names follows `├・emoji・channel-name`.

## Run it online (nothing on your PC)

These steps use [Railway](https://railway.com). Everything happens in the browser.

1. **Create the bot.** Open https://discord.com/developers/applications, press **New Application** and name it Havi. On the **Bot** page, press **Reset Token** and copy the token. It works like a password: never post it, and never put it in this repository.
2. **Deploy.** Sign in to Railway with GitHub, make a **new project** from the **GitHub repository** `havi-bot`. The first start fails, because the token is still missing.
3. **Token.** In the service, open **Variables** and add `DISCORD_TOKEN` with your token.
4. **Storage.** Right-click the project canvas, create a **volume**, connect it to the service and use the mount path `/data`. Without it, Havi forgets everything at each update.
5. **Address.** In the service **Settings**, under **Networking**, press **Generate Domain**.
6. **Deploy** the changes, then add Havi to your server with the link in the service's deploy logs. Approve **Administrator**, which lets Havi see hidden channels.
7. In Discord, open **Server Settings, Roles** and drag Havi's role above the members it should moderate.
8. Write `dashboard` to Havi in a DM to open the dashboard.

Railway installs each new version from this repository by itself. Run Havi in one place only: with two copies on the same token, everything happens twice.

## Run it on a computer instead

Install the LTS version of [Node.js](https://nodejs.org), then double-click **Start bot.bat** on Windows, or run `npm start` on a Mac or Linux. Paste the token when it asks. Havi is online only while its window is open.

## The dashboard

**Online:** write `dashboard` to Havi in a DM. It answers with a private link that works once, for 10 minutes. Only the server owner gets one. You stay signed in for 30 days, and **Settings** has a button to sign out everywhere.

**On a computer:** it opens by itself when Havi starts and works only on that computer. Its link contains a private key, so don't share it.

## Writing to Havi by DM

Discord doesn't let bots be friends, but the owner can DM Havi. It writes first, so it shows up in your DM list. It obeys only the server owner. Write `help` to see the orders it knows. It asks you to confirm before it deletes, posts or punishes.

**AI helper (optional).** In the dashboard, under **Settings**, you can add an Anthropic API key. You can then write to Havi normally and ask it to solve problems. Anthropic charges your account for use: set a spending limit there. What you write, and the server details needed to answer (channel names, topics, AutoMod settings, moderation cases, members you ask about), are sent to Anthropic. Members' messages are not.

## Commands

| Command | What it does |
| --- | --- |
| `/channel` | `create`, `rename`, `topic`, `move`, `lock`, `unlock`, `delete` |
| `/temp create`, `/temp convert`, `/temp keep` | Channels that lock or delete themselves, making an existing channel temporary, and cancelling that |
| `/category create` | Creates a category |
| `/announce` | Writes an announcement |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Moderation. The person gets the reason by DM when possible. |
| `/clear` | Deletes up to 100 recent messages, except pinned ones |
| `/cases` | Moderation history of a member |

Each command needs the matching Discord permission. If another bot has a command with the same name, check the icon next to it before you choose.

## Updating

Online, the host installs each new version from GitHub. On a computer, Havi looks for a new version every 5 minutes, installs it and restarts, and goes back to the previous one if the new one doesn't start. Either way, Havi tells you by DM, and your token and data are never part of an update.

## Good to know

- Temporary channels lock by default, which keeps their messages. If Havi is off when the time comes, it closes them when it next starts.
- Announcement channels only work if Community is turned on in your server settings.
- Discord allows only a couple of name or topic changes per channel every 10 minutes.
- Havi has the Administrator permission, so anyone with the token could control the server. If it ever leaks, press **Reset Token**, delete the `DISCORD_TOKEN` line in `.env` and start Havi again.
