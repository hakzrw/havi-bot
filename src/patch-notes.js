// The patch notes behind the "Patch notes" button of each news message, newest first. Short and fun, like src/whats-new.js.
// Add an entry on top with every release. A test checks that it is there.
// en and fr are public: never say how Haki works inside. team is only for the person who runs Haki, for what the public doesn't see.
// Leave a list out when it has nothing. Without any public line, people get the last version that had some.
import { ContainerBuilder, MessageFlags, TextDisplayBuilder } from 'discord.js';
import { teller } from './lang.js';

export const PATCHES = [
  { version: '3.65.0',
    team: { en: { new: ['Checks on your overview open up and explain themselves: what it is, if it\'s bad and what to do'], better: ['Error messages in human language. The robot version is still there, one click deeper'] }, fr: { new: ['Les vérifications de ton aperçu s\'ouvrent et s\'expliquent : ce que c\'est, si c\'est grave et que faire'], better: ['Des erreurs en langage humain. La version robot est toujours là, un clic plus loin'] } } },
  { version: '3.64.0',
    en: { new: ['A **Patch notes** button under the news. You just pressed it, well done'], better: ['The news stays short, and the details wait here'] },
    fr: { new: ['Un bouton **Notes de version** sous les nouvelles. Tu viens d\'appuyer dessus, bravo'], better: ['Les nouvelles restent courtes, et les détails attendent ici'] },
    team: { en: { new: ['You also see what changed on your portal, in this same list'] }, fr: { new: ['Tu vois aussi ce qui a changé sur ton portail, dans cette même liste'] } } },
];
export const KINDS = ['new', 'better', 'fixed'];
const some = (lists) => KINDS.some((k) => lists?.[k]?.length);
const short = (version) => version.replace(/\.0$/, '');

// version: the one of the message that holds the button, so an old message keeps its own notes.
export function patchMessage({ version, lang = 'en', owner = false, list = PATCHES } = {}) {
  const t = teller(lang); const from = Math.max(0, list.findIndex((p) => p.version === version));
  const patch = list.slice(from).find((p) => some(p[lang]) || (owner && some(p.team?.[lang]))) ?? list[0];
  const names = { new: t`🆕 New`, better: t`✨ Better`, fixed: t`🔧 Fixed` };
  const write = (lists) => KINDS.filter((k) => lists?.[k]?.length).map((k) => `**${names[k]}**\n${lists[k].map((x) => `- ${x}`).join('\n')}`);
  const parts = [`## 📋 ${t`Patch notes ${short(patch.version)}`}`, ...write(patch[lang]), ...(owner && some(patch.team?.[lang]) ? [`### ${t`Just for you`}`, ...write(patch.team[lang])] : [])];
  return { components: [new ContainerBuilder().setAccentColor(0xffd27a).addTextDisplayComponents(...parts.map((x) => new TextDisplayBuilder().setContent(x)))], flags: MessageFlags.IsComponentsV2 };
}

// Someone pressed the button. Only they see the answer, in the language of the message.
export const handlePatch = async (i, ctx) => {
  const [, version, lang] = i.customId.split(':');
  await i.reply({ ...patchMessage({ version, lang: lang === 'fr' ? 'fr' : 'en', owner: Boolean(ctx.managers?.isOperator(i.user.id)) }), flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
};
