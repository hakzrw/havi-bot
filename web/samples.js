// The pages of the features show what members see on Discord, next to the settings. Also before anything is turned on.
export function sampler({ h, t, guild, bot, markdown }) {
  const picture = (kind) => { const img = h('img', { className: 'drawn', src: `/api/guilds/${guild().id}/card/${kind}`, alt: '' }); img.onerror = () => img.remove(); return img; };
  const buttons = (text) => h('div', { className: 'fakes' }, text.split('|').map((x) => h('span', {}, x)));
  const bars = (text) => h('div', { className: 'votes' }, text.split('|').map((x, n) => { const bar = h('i'); bar.style.width = `${[71, 29][n]}%`; return h('div', {}, bar, h('span', {}, x), h('b', {}, `${[71, 29][n]}%`)); }));
  const me = () => guild().owner ?? t('sm_you');
  const said = (text) => markdown(text.replaceAll('{user}', `@${me()}`).replaceAll('{name}', me()).replaceAll('{server}', guild().name).replaceAll('{level}', '5'));
  const box = (key, ...more) => () => [h('div', { className: 'embed' }, said(t(`sm_${key}`))), ...more.map((f) => f())];
  const line = (key, ...more) => () => [...said(t(`sm_${key}`)), ...more.map((f) => f())];
  const SAMPLES = {
    levels: () => [...said(guild().levels.text), guild().levels.card && picture('level')],
    coins: () => { const { coins } = guild(); return said(t('sm_coins').replaceAll('{n}', `${coins.daily} ${coins.emoji}`)); },
    birthdays: () => said(guild().birthday.text),
    desk: box('desk', () => buttons(`🎫 ${t('sm_open')}`)), menus: box('menus', () => buttons(t('sm_menuButtons'))), forms: box('forms', () => buttons(`📋 ${t('sm_apply')}`)), giveaways: box('giveaways', () => buttons(`🎉 ${t('sm_join')}`)),
    ideas: box('ideas', () => buttons('👍 6|👎 1|⚙️')), stars: box('stars'), polls: line('polls', () => bars(t('sm_pollBars'))), invites: line('invites'), schedule: line('schedule'), rooms: box('rooms', () => buttons(t('sm_roomButtons'))), temp: line('temp'),
  };
  // Puts the example next to what a page already shows.
  const beside = (key, parts) => {
    const all = parts.flat().filter(Boolean); if (all.length < 3) return all; // a page that only says why it is empty
    const [title, help, , ...rest] = all;
    return [title, help, h('div', { className: 'beside' }, h('div', {}, rest), h('section', { className: 'card sample' }, h('h2', {}, t('sm_title')), h('div', { className: 'preview' }, h('img', { src: bot().avatar, alt: '' }), h('div', { className: 'body' }, h('b', {}, bot().name), h('span', { className: 'app' }, 'APP'), SAMPLES[key]().filter(Boolean)))))];
  };
  return Object.fromEntries(Object.keys(SAMPLES).map((key) => [key, (parts) => beside(key, parts)]));
}
