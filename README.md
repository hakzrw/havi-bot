# Havi

The bot of Hakz's Haven. Havi manages channels, helps with moderation, posts announcements and takes orders by DM. Every channel it names follows `├・emoji・channel-name`.

## Set it up

1. **Create the bot.** Open https://discord.com/developers/applications and press **New Application**. Name it Havi, then open it.
2. **Copy the token.** On the **Bot** page, press **Reset Token** and copy the token. It works like a password: don't post it anywhere, including in a chat with Claude. You don't need to turn on any "Privileged Gateway Intents".
3. **Install Node.js.** Download the LTS version from https://nodejs.org and install it with the default choices.
4. **Start Havi.** Unzip this folder. On Windows, double-click **Start bot.bat**. On a Mac or Linux, open a terminal in the folder and run `npm install`, then `npm start`. Paste the token when it asks. It is saved in the `.env` file in this folder.
5. **Add it to your server.** The dashboard opens in your browser with an **Add to my server** button. Approve the **Administrator** permission, which is what lets Havi see hidden channels.
6. **Raise its role.** In Server Settings, Roles, drag Havi's role above the members it should moderate. Discord never lets a bot punish someone whose role is higher than its own.

Havi is online only while its window is open and the computer is awake. AutoMod filters keep working when it is off, because they run inside Discord.

If Havi was already in your server before version 2, open the dashboard and press **Give the bot full access**.

## The dashboard

It opens by itself when Havi starts, and the link is printed in the window. It works only on that computer. The link contains a private key, so don't share it. To change the key, close Havi, delete `data/dashboard-key` and start again.

## Writing to Havi by DM

Discord doesn't let bots be friends, but the owner can DM Havi. It writes first, so it shows up in your DM list. It obeys only the server owner. Write `help` to see the orders it knows. It asks you to confirm before it deletes, posts or punishes.

**AI helper (optional).** In the dashboard, under **Settings**, you can add an Anthropic API key. You can then write to Havi normally and ask it to solve problems. Anthropic charges your account for use: set a spending limit there. What you write, and the server details needed to answer (channel names, topics, AutoMod settings, moderation cases, members you ask about), are sent to Anthropic. Members' messages are not.

## Commands

| Command | What it does |
| --- | --- |
| `/channel` | `create`, `rename`, `topic`, `move`, `lock`, `unlock`, `delete` |
| `/temp create`, `/temp keep` | Channels that lock or delete themselves, and cancelling that |
| `/category create` | Creates a category |
| `/announce` | Writes an announcement |
| `/warn`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/unban` | Moderation. The person gets the reason by DM when possible. |
| `/clear` | Deletes up to 100 recent messages, except pinned ones |
| `/cases` | Moderation history of a member |

Each command needs the matching Discord permission. If another bot has a command with the same name, check the icon next to it before you choose.

## Updating

Havi looks for a new version every 5 minutes, installs it and restarts by itself. It tells you by DM. Your token, API key and `data` folder are never part of an update. If a new version doesn't start, Havi goes back to the one before. The dashboard shows the version under **Settings**, with a button to check right away.

When you install Havi by hand, close the old window first, so two copies don't run together. Then copy `.env` and the `data` folder from the old folder into the new one.

## Good to know

- Temporary channels lock by default, which keeps their messages. If Havi is off when the time comes, it closes them when it next starts.
- Announcement channels only work if Community is turned on in your server settings.
- Discord allows only a couple of name or topic changes per channel every 10 minutes.
- Havi has the Administrator permission, so anyone with the token could control the server. If it ever leaks, press **Reset Token**, delete the `DISCORD_TOKEN` line in `.env` and start Havi again.
