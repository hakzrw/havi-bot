// Moving in from another bot: what Haki already does here, and what it can take over.
export function movePages({ h, t, button, field, select, heading, call, openForm, guild, state, toast, go, when }) {
  const tag = (text, cls = '') => h('span', { className: `tag ${cls}` }, text);
  const card = (title, help, open, off) => h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, title), h('small', {}, help)), h('div', { className: 'acts' }, button(t('mv_start'), open, 'main'))), off ? h('div', { className: 'notice' }, off) : null);
  // First what would happen, then the same again for real.
  function check(title, action, body, line) {
    return async () => {
      const r = await call(action, body); const rest = r.count - r.list.length;
      setTimeout(() => openForm(title, [h('p', { className: 'result' }, h('b', {}, t(r.count ? 'mv_found' : 'mv_nothing').replace('{n}', r.count))), r.list.length ? h('ul', { className: 'plain' }, r.list.map((x) => h('li', {}, line(x)))) : null, rest > 0 ? h('p', { className: 'soft' }, t('mv_more').replace('{n}', rest)) : null,
        r.same ? h('p', { className: 'soft' }, t('mv_same').replace('{n}', r.same)) : null, r.missed ? h('div', { className: 'notice' }, h('b', {}, t('mv_missed').replace('{n}', r.missed)), h('p', {}, r.missing.join(' · '))) : null].filter(Boolean),
      t(r.count ? 'mv_go' : 'two_done'), async () => { if (r.count) await call(action, { ...body, go: true }); }, false, () => t(r.count ? 'done' : 'mv_nothing')), 0);
    };
  }
  const levelLine = (x) => `${x.name} · ${t('mv_level').replace('{n}', x.level)}`;
  function rolesDialog() {
    const g = guild(); const roles = g.roles.filter((r) => !r.managed && r.id !== g.id); const guess = (name) => name.match(/(?:level|lvl|lv|niveau|niv)\.?\s*(\d{1,3})/i)?.[1] ?? '';
    const saved = new Map(g.levels.rewards.map((r) => [r.roleId, r.level])); const rows = roles.map((r) => [r, h('input', { type: 'number', min: 1, max: 500, value: String(saved.get(r.id) ?? guess(r.name)), 'aria-label': r.name })]);
    openForm(t('mv_roles'), [h('p', { className: 'soft' }, t('mv_rolesHow')), h('div', { className: 'levelroles' }, rows.map(([r, input]) => h('label', { className: 'mvrow' }, input, r.name)))], t('mv_check'),
      async () => { const pairs = rows.filter(([, i]) => i.value).map(([r, i]) => ({ roleId: r.id, level: Number(i.value) })); await check(t('mv_roles'), 'moveroles', { pairs }, levelLine)(); }, false, () => '');
  }
  function listDialog() {
    const text = h('textarea', { id: 'f-list', rows: 9, required: true, placeholder: t('mv_listHint').replaceAll('|', '\n') });
    openForm(t('mv_list'), [h('p', { className: 'soft' }, t('mv_listHow')), field(t('mv_lines'), text)], t('mv_check'), async () => check(t('mv_list'), 'movelist', { text: text.value }, levelLine)(), false, () => '');
  }
  function casesDialog() {
    const rooms = guild().channels.filter((c) => ['text', 'announcement'].includes(c.type)); const where = select('f-channel', rooms.map((c) => [c.id, c.fullName]), rooms.find((c) => /mod-?log|log|journal|sanction/i.test(c.name))?.id ?? rooms[0]?.id);
    openForm(t('mv_cases'), [h('p', { className: 'soft' }, t('mv_casesHow')), field(t('mv_logs'), where)], t('mv_check'), async () => check(t('mv_cases'), 'movecases', { channelId: where.value }, (x) => `${when(x.at)} · ${x.name} · ${t(`mvk_${x.action}`)}${x.reason ? ` · ${x.reason}` : ''}`)(), false, () => '');
  }
  return {
    move(g) {
      const does = [['moderation', g.shield.scam || g.shield.links], ['logs', g.logs.on], ['verify', g.door.on], ['welcome', g.welcome.on], ['desk', g.desk.on], ['forms', g.forms.length > 0], ['menus', g.menus.length > 0], ['levels', g.levels.on], ['coins', g.coins.on], ['birthdays', g.birthday.on], ['ideas', g.ideas.on], ['stars', g.stars.on], ['rooms', g.rooms.on], ['social', g.alerts.length > 0 || g.tiktok.on]];
      return [heading(t('move')), h('p', { className: 'soft' }, t('mv_help')), h('br'),
        h('section', { className: 'card' }, h('h2', {}, t('mv_one')), h('p', { className: 'soft' }, t('mv_oneHow')), h('br'), h('div', { className: 'chips' }, does.map(([view, on]) => h('button', { type: 'button', onclick: () => go(view) }, t(view), ' ', tag(t(on ? 'on' : 'off'), on ? 'good' : ''))))),
        h('h2', {}, t('mv_two')), h('br'),
        card(t('mv_roles'), t('mv_rolesHelp'), rolesDialog, state().joins ? null : t('mv_joins')), card(t('mv_list'), t('mv_listHelp'), listDialog, state().joins ? null : t('mv_joins')), card(t('mv_cases'), t('mv_casesHelp'), casesDialog, state().reads ? null : t('mv_reads')),
        h('section', { className: 'card' }, h('h2', {}, t('mv_three')), h('ol', {}, [1, 2, 3].map((n) => h('li', {}, t(`mv_step${n}`)))), g.bots.length ? h('p', {}, h('b', {}, t('mv_bots')), ` ${g.bots.map((b) => b.name).join(', ')}`) : null),
        h('p', { className: 'soft' }, t('mv_note'))];
    },
  };
}
