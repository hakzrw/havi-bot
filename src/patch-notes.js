// The patch notes, newest first. They are the whole message Haki sends after an update, in /new and in the news channels.
// Add an entry on top with every release. A test checks that it is there. Short and fun, one line each.
// en and fr are public: never say how Haki works inside. team is only for the person who runs Haki, for what the public doesn't see.
// Leave a list out when it has nothing. Without any public line, people get the last version that had some, and news channels stay quiet.
import { ContainerBuilder, MessageFlags, TextDisplayBuilder } from 'discord.js';
import { teller } from './lang.js';

export const PATCHES = [
  { version: '3.67.0',
    team: { en: { new: ['Your Dev portal has an app for Windows and Mac. Tickets, people and team chat on one screen, no browser tabs to lose', 'It shows up under "Your sessions", and you can sign it out from there'] },
      fr: { new: ['Ton portail dev a une app pour Windows et Mac. Tickets, équipe et chat sur un seul écran, sans onglets à perdre', 'Elle apparaît dans « Tes sessions », et tu peux la déconnecter de là'] } } },
  { version: '3.66.0',
    en: { better: ['The patch notes are the message now. No button, no treasure hunt', 'Only what matters, one line each'] },
    fr: { better: ['Les notes de version sont maintenant le message. Pas de bouton, pas de chasse au trésor', 'Seulement l\'essentiel, une ligne à la fois'] },
    team: { en: { better: ['What changed on your portal is right here too'] }, fr: { better: ['Ce qui a changé sur ton portail est juste ici aussi'] } } },
  { version: '3.65.0',
    team: { en: { new: ['Checks on your overview open up and explain themselves: what it is, if it\'s bad and what to do'], better: ['Error messages in human language. The robot version is still there, one click deeper'] }, fr: { new: ['Les vérifications de ton aperçu s\'ouvrent et s\'expliquent : ce que c\'est, si c\'est grave et que faire'], better: ['Des erreurs en langage humain. La version robot est toujours là, un clic plus loin'] } } },
  { version: '3.64.0',
    en: { new: ['A **Patch notes** button under the news. You just pressed it, well done'], better: ['The news stays short, and the details wait here'] },
    fr: { new: ['Un bouton **Notes de version** sous les nouvelles. Tu viens d\'appuyer dessus, bravo'], better: ['Les nouvelles restent courtes, et les détails attendent ici'] },
    team: { en: { new: ['You also see what changed on your portal, in this same list'] }, fr: { new: ['Tu vois aussi ce qui a changé sur ton portail, dans cette même liste'] } } },
];
export const KINDS = ['new', 'better', 'fixed'];
const some = (lists) => KINDS.some((k) => lists?.[k]?.length);
// The newest version with something for everyone.
export const lastPublic = (list = PATCHES) => list.find((p) => some(p.en)) ?? list[0];

// version: the one of the message, so an old message keeps its own notes. Gives a title, and the lists by name.
export function notesOf({ version = PATCHES[0].version, lang = 'en', owner = false, list = PATCHES } = {}) {
  const t = teller(lang); const from = Math.max(0, list.findIndex((p) => p.version === version));
  const patch = list.slice(from).find((p) => some(p[lang]) || (owner && some(p.team?.[lang]))) ?? list[0];
  const names = { new: t`🆕 New`, better: t`✨ Better`, fixed: t`🔧 Fixed` };
  const rows = (lists) => KINDS.filter((k) => lists?.[k]?.length).map((k) => ({ name: names[k], lines: lists[k] }));
  return { title: `📋 ${t`Patch notes ${patch.version.replace(/\.0$/, '')}`}`, rows: rows(patch[lang]), own: owner ? rows(patch.team?.[lang]) : [] };
}
export const written = ({ name, lines }) => `**${name}**\n${lines.map((x) => `- ${x}`).join('\n')}`;

// The messages of 3.64 had a button for the notes. It keeps working: only the person who pressed it sees the answer.
export const handlePatch = async (i, ctx) => {
  const [, version, by] = i.customId.split(':'); const lang = by === 'fr' ? 'fr' : 'en';
  const { title, rows, own } = notesOf({ version, lang, owner: Boolean(ctx.managers?.isOperator(i.user.id)) });
  const parts = [`## ${title}`, ...rows.map(written), ...(own.length ? [`### ${teller(lang)`Just for you`}`, ...own.map(written)] : [])];
  await i.reply({ components: [new ContainerBuilder().setAccentColor(0xffd27a).addTextDisplayComponents(...parts.map((x) => new TextDisplayBuilder().setContent(x)))], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
};
