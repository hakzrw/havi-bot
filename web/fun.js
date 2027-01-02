// Levels, coins, and the alerts for YouTube, Twitch and Haki's own news.
export function funPages({ h, t, button, tile, icon, inColor, field, select, heading, call, openForm, guild, state, redraw, charts, tiktok }) {
  const POWER = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'BanMembers', 'KickMembers', 'ModerateMembers', 'ManageMessages', 'MentionEveryone', 'ManageWebhooks'];
  const harmless = () => guild().roles.filter((r) => !r.everyone && !r.managed && !r.permissions.some((p) => POWER.includes(p)));
  const rooms = () => guild().channels.filter((c) => ['text', 'announcement'].includes(c.type) && c.canPost);
  const room = (id, saved, like) => { const all = rooms(); return select(id, all.map((c) => [c.id, c.fullName]), all.some((c) => c.id === saved) ? saved : all.find((c) => like?.test(c.name))?.id ?? all[0]?.id); };
  const nameOf = (id) => guild().channels.find((c) => c.id === id)?.fullName ?? t('gone_channel');
  const roleName = (id) => guild().roles.find((r) => r.id === id)?.name;
  const tag = (text, cls = '') => h('span', { className: `tag ${cls}` }, text);
  const check = (id, label, on) => { const box = h('input', { id, type: 'checkbox', checked: on }); return { box, el: h('label', { className: 'check' }, box, label) }; };
  const lost = () => (state().keepsData === false ? h('div', { className: 'notice' }, t('life_lost')) : null);
  const status = (on, text, edit) => h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, tag(t(on ? 'on' : 'off'), on ? 'good' : ''), h('p', { className: 'soft' }, text)), h('div', { className: 'acts' }, button(t(on ? 'edit' : 'turnOn'), edit, on ? '' : 'main'))));
  const ping = (value = 'none') => select('f-ping', [['none', t('nobody')], ['everyone', t('everyone')], ['here', t('here')]], value);
  // A list of roles, each with a number: its price in the shop.
  function numbered(saved, label, start) {
    const roles = harmless(); const now = new Map(saved);
    const rows = roles.map((r) => ({ r, box: h('input', { type: 'checkbox', checked: now.has(r.id) }), n: h('input', { type: 'number', className: 'tiny wide', min: 1, max: 10_000_000, value: String(now.get(r.id) ?? start), 'aria-label': `${label}: ${r.name}` }) }));
    return { el: h('fieldset', {}, h('legend', { className: 'label' }, label), rows.length ? h('div', { className: 'picks' }, rows.map((x) => h('div', {}, x.n, h('label', { className: 'check' }, x.box, x.r.name)))) : h('p', { className: 'soft' }, t('menu_none')), h('p', { className: 'soft' }, t('menu_safe'))), values: () => rows.filter((x) => x.box.checked).map((x) => [x.r.id, Number(x.n.value)]) };
  }
  // The roles that levels give, as a ladder. The other roles wait behind the button at the bottom.
  const TOP = 500; const MOST = 20;
  function climb(saved) {
    const roles = harmless(); const byId = new Map(roles.map((r) => [r.id, r])); const word = t('lv_level'); const Level = word[0].toUpperCase() + word.slice(1);
    const sorted = (list) => list.sort((a, b) => a.level - b.level); let list = sorted(saved.filter((x) => byId.has(x.roleId)).map((x) => ({ ...x }))); let open = false;
    const box = h('ol', { className: 'rungs climb' });
    const row = (x) => {
      const r = byId.get(x.roleId); const n = h('input', { type: 'number', min: 1, max: TOP, required: true, value: String(x.level), 'aria-label': `${Level}: ${r.name}` });
      n.oninput = () => { x.level = Number(n.value); };
      const by = (d) => () => { x.level = Math.min(TOP, Math.max(1, (Math.round(Number(n.value)) || 0) + d)); n.value = String(x.level); };
      const step = (pic, label, d) => h('button', { type: 'button', 'aria-label': `${t(label)}: ${r.name}`, onclick: by(d) }, icon(pic));
      return inColor(h('li', {}, h('span', { className: 'knot', 'aria-hidden': 'true' }), h('div', { className: 'rung' }, h('b', {}, r.name), h('div', { className: 'knobs' }, h('div', { className: 'stepper' }, step('minus', 'lv_less', -1), h('label', {}, h('span', {}, Level), n), step('plus', 'lv_more', 1)),
        h('div', { className: 'acts', role: 'group', 'aria-label': r.name }, tile('bin', t('lv_takeOut'), () => { list = list.filter((y) => y !== x); show(); box.querySelector('.adder button')?.focus(); }))))), r.color);
    };
    const add = (r) => { list.push({ roleId: r.id, level: Math.min(TOP, Math.max(0, ...list.map((x) => x.level)) + 1) }); open = false; show(); box.querySelector('.adder button')?.focus(); };
    const adder = () => {
      const free = roles.filter((r) => !list.some((x) => x.roleId === r.id)); if (!free.length || list.length >= MOST) return null;
      const body = open ? h('div', { className: 'pickone' }, h('p', { className: 'soft' }, t('lv_pick')), h('div', { className: 'inset' }, free.map((r) => inColor(h('button', { type: 'button', className: 'chip1', onclick: () => add(r) }, r.name), r.color))), h('p', { className: 'soft' }, t('menu_safe')))
        : h('button', { type: 'button', className: 'addone', onclick: () => { open = true; show(); box.querySelector('.adder button')?.focus(); box.querySelector('.adder').scrollIntoView({ block: 'nearest' }); } }, icon('plus'), t('lv_add'));
      return h('li', { className: 'adder' }, h('span', { className: 'knot', 'aria-hidden': 'true' }), body);
    };
    const show = () => { sorted(list); box.replaceChildren(...[...list.map(row), adder()].filter(Boolean)); }; show();
    return { el: h('fieldset', {}, h('legend', { className: 'label' }, t('lv_rewards')), h('p', { className: 'soft' }, t(roles.length ? 'lv_rewardsHelp' : 'menu_none')), box), values: () => list.map(({ roleId, level }) => ({ roleId, level })) };
  }
  function levelsDialog() {
    const { levels } = guild(); const on = check('f-on', t('lv_on'), true); const where = select('f-where', [['here', t('lv_here')], ['channel', t('lv_channel')], ['none', t('lv_quiet')]], levels.where); const channel = field(t('postIn'), room('f-channel', levels.channelId, /level|niveau|general|général/i));
    const text = h('input', { id: 'f-text', maxLength: 500, value: levels.text }); const rewards = climb(levels.rewards);
    const voice = check('f-voice', t('lv_voice'), levels.voice); const card = check('f-card', t('lv_card'), levels.card);
    const show = () => { channel.hidden = where.value !== 'channel'; }; where.onchange = show; show();
    openForm(t('levels'), [levels.on ? on.el : null, field(t('lv_where'), where), channel, field(t('message'), text), h('p', { className: 'soft' }, t('lv_words')), card.el, voice.el, rewards.el].filter(Boolean), t('save'),
      () => call('levels', { on: on.box.checked, voice: voice.box.checked, card: card.box.checked, where: where.value, channelId: channel.querySelector('select').value, text: text.value, rewards: rewards.values() }));
  }
  function coinsDialog() {
    const { coins } = guild(); const on = check('f-on', t('co_on'), true); const name = h('input', { id: 'f-name', maxLength: 30, value: coins.name }); const emoji = h('input', { id: 'f-emoji', maxLength: 30, value: coins.emoji });
    const daily = h('input', { id: 'f-daily', type: 'number', min: 1, max: 100_000, required: true, value: String(coins.daily) }); const shop = numbered(coins.shop.map((x) => [x.roleId, x.price]), t('co_shop'), 500);
    openForm(t('coins'), [coins.on ? on.el : null, h('div', { className: 'two' }, field(t('co_name'), name), field(t('emoji'), emoji)), field(t('co_daily'), daily), shop.el].filter(Boolean), t('save'),
      () => call('coins', { on: on.box.checked, name: name.value, emoji: emoji.value, daily: Number(daily.value), shop: shop.values().map(([roleId, price]) => ({ roleId, price })) }));
  }
  const reset = (what, text) => (guild().isOwner ? button(t('lv_reset'), () => openForm(t('lv_reset'), [h('p', {}, t(text))], t('lv_reset'), () => call('levelsreset', { what }), true), 'danger') : null);

  // YouTube and Twitch
  function alertDialog(kind, old) {
    const account = h('input', { id: 'f-account', maxLength: 200, required: true, autocomplete: 'off', spellcheck: false, placeholder: kind === 'youtube' ? '@haki' : 'twitch.tv/name' }); const where = room('f-channel', old?.channelId, new RegExp(`${kind}|stream|video|vidéo|social|announ|annonce`, 'i'));
    const who = ping(old?.ping); const text = h('input', { id: 'f-text', maxLength: 500, value: old?.text ?? '', placeholder: t('tk_textHint') });
    openForm(old?.name ?? t(`al_new_${kind}`), [old ? null : field(t(`al_who_${kind}`), account), h('div', { className: 'two' }, field(t('postIn'), where), field(t('notify'), who)), field(t('menu_text'), text)].filter(Boolean), t('save'),
      () => call('alertsave', { id: old?.id, kind, account: account.value, channelId: where.value, ping: who.value, text: text.value }));
  }
  function network(kind, title) {
    const g = guild(); const list = g.alerts.filter((a) => a.kind === kind); const ready = kind !== 'twitch' || g.twitch;
    return h('section', { className: 'card' }, h('div', { className: 'cat flat' }, h('h2', {}, title), ready ? button(t('al_add'), () => alertDialog(kind), list.length ? '' : 'main') : null),
      !ready ? h('div', {}, h('p', { className: 'soft' }, t(state().operator ? 'al_twitchOwner' : 'al_twitchOff')), state().operator ? h('div', { className: 'acts' }, h('a', { className: 'btn', href: 'https://dev.twitch.tv/console/apps', target: '_blank', rel: 'noreferrer' }, t('al_twitchOpen'))) : null)
        : list.length ? list.map((a) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, a.name), tag(nameOf(a.channelId)), a.ping !== 'none' && tag(`@${a.ping}`, 'time')), h('div', { className: 'acts' }, button(t('edit'), () => alertDialog(kind, a)), button(t('del'), () => openForm(t('al_delete'), [h('p', { className: 'result' }, h('b', {}, a.name))], t('del'), () => call('alertdelete', { id: a.id }), true), 'danger'))))
          : h('p', { className: 'soft' }, t(`al_help_${kind}`)));
  }
  function newsCard() {
    const { news } = guild();
    const edit = () => { const on = check('f-on', t('hn_on'), true); const where = room('f-channel', news.channelId, /updates?|mises|news|nouveaut|announ|annonce/i); openForm(t('hn_title'), [news.on ? on.el : null, field(t('postIn'), where), h('p', { className: 'soft' }, t('hn_now'))].filter(Boolean), t(news.on ? 'save' : 'turnOn'), () => call('news', { on: on.box.checked, channelId: where.value })); };
    return h('section', { className: 'card' }, h('div', { className: 'cat flat' }, h('h2', {}, `🚀 ${t('hn_title')}`, tag(t(news.on ? 'on' : 'off'), news.on ? 'good' : '')), button(t(news.on ? 'edit' : 'turnOn'), edit, news.on ? '' : 'main')), h('p', { className: 'soft' }, news.on ? t('hn_is').replace('{c}', nameOf(news.channelId)) : t('hn_help')));
  }
  const wrap = (key, help, ...rest) => [heading(t(key)), h('p', { className: 'soft' }, t(help)), h('br'), ...rest.flat()].filter(Boolean);
  return {
    levels(g) {
      const x = g.levels; const rewards = x.rewards.filter((r) => roleName(r.roleId));
      return wrap('levels', 'lv_help', lost(), status(x.on, t(x.on ? 'lv_isOn' : 'lv_isOff'), levelsDialog),
        h('section', { className: 'card' }, h('h2', {}, t('lv_board')), x.top.length ? h('ol', { className: 'board' }, x.top.map((p, n) => { const bar = h('i'); bar.style.width = `${p.part}%`; return h('li', {}, h('b', {}, String(n + 1)), h('span', { className: 'pic', 'aria-hidden': 'true' }, [...(p.name ?? '?')][0].toUpperCase()), h('div', {}, h('b', {}, p.name ?? '?'), h('span', { className: 'meter', 'aria-hidden': 'true' }, bar)), h('small', {}, `${t('lv_level')} ${p.level}`)); })) : h('p', { className: 'soft' }, t('lv_nobody'))),
        rewards.length ? h('section', { className: 'card' }, h('h2', {}, t('lv_rewards')), rewards.map((r) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, roleName(r.roleId))), h('small', { className: 'soft' }, `${t('lv_level')} ${r.level}`)))) : null, x.top.length ? h('div', { className: 'acts' }, reset('xp', 'lv_resetText')) : null);
    },
    coins(g) {
      const x = g.coins; const shop = x.shop.filter((r) => roleName(r.roleId));
      return wrap('coins', 'co_help', lost(), status(x.on, t(x.on ? 'co_isOn' : 'co_isOff').replace('{n}', `${charts.number(x.daily)} ${x.emoji}`), coinsDialog),
        h('div', { className: 'charts' }, x.top.length ? charts.meters(t('co_top'), x.top.map((p) => [p.name ?? '?', p.coins])) : null, shop.length ? charts.meters(t('co_shop'), shop.map((r) => [roleName(r.roleId), r.price])) : null), x.top.length ? h('div', { className: 'acts' }, reset('coins', 'co_resetText')) : h('p', { className: 'soft' }, t('lv_nobody')));
    },
    social(g) {
      if (!rooms().length) return [heading(t('social')), h('div', { className: 'empty' }, t('noPost'))];
      return wrap('social', 'socialText', lost(), network('youtube', '▶️ YouTube'), network('twitch', '🟣 Twitch'), tiktok(g, rooms()), newsCard());
    },
  };
}
