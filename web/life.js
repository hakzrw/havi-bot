import { suggestEmojis } from '/emojis.js';

// The pages about what members do: tickets, role menus, birthdays, giveaways, invites and scheduled messages.
export function lifePages({ h, t, button, field, select, heading, call, run, toast, openForm, guild, state, lang, when, localTime, redraw }) {
  let links = null; let linksOf = null; let found = null; // invites of one server, and members found by name
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rooms = () => guild().channels.filter((c) => ['text', 'announcement'].includes(c.type) && c.canPost);
  const room = (id, saved, like) => { const all = rooms(); return select(id, all.map((c) => [c.id, c.fullName]), all.some((c) => c.id === saved) ? saved : all.find((c) => like?.test(c.name))?.id ?? all[0]?.id); };
  const nameOf = (id) => guild().channels.find((c) => c.id === id)?.fullName ?? t('gone_channel');
  const tag = (on) => h('span', { className: on ? 'tag good' : 'tag' }, t(on ? 'on' : 'off'));
  const check = (id, label, on) => { const box = h('input', { id, type: 'checkbox', checked: on }); return { box, el: h('label', { className: 'check' }, box, label) }; };
  const picked = (roles, chosen = []) => { const boxes = roles.map((r) => h('input', { type: 'checkbox', value: r.id, checked: chosen.includes(r.id) })); return { boxes, values: () => boxes.filter((b) => b.checked).map((b) => b.value), el: roles.length ? h('div', { className: 'ticks' }, roles.map((r, i) => h('label', { className: 'check' }, boxes[i], r.name))) : h('p', { className: 'soft' }, t('noRoles')) }; };
  // Roles without any power. The server checks this again.
  const POWER = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'BanMembers', 'KickMembers', 'ModerateMembers', 'ManageMessages', 'MentionEveryone', 'ManageWebhooks'];
  const harmless = () => guild().roles.filter((r) => !r.everyone && !r.managed && !r.permissions.some((p) => POWER.includes(p)));
  const COLORS = [[/\b(red|rouge)\b/i, '🔴'], [/\b(blue|bleue?)\b/i, '🔵'], [/\b(green|verte?)\b/i, '🟢'], [/\b(yellow|jaune)\b/i, '🟡'], [/\b(orange)\b/i, '🟠'], [/\b(purple|violet(te)?)\b/i, '🟣'], [/\b(black|noire?)\b/i, '⚫'], [/\b(white|blanc(he)?)\b/i, '⚪'], [/\b(brown|marron)\b/i, '🟤'], [/\b(pink|rose)\b/i, '🌸']];
  const emojiFor = (name) => { const color = COLORS.find(([re]) => re.test(name))?.[1]; const [first] = suggestEmojis(name); return color ?? (first === '💬' ? '' : first); };
  const lost = () => (state().keepsData === false ? h('div', { className: 'notice' }, t('life_lost')) : null);
  const page = (key, help, action, ...rest) => (rooms().length ? [heading(t(key), action), h('p', { className: 'soft' }, t(help)), h('br'), lost(), ...rest.flat()].filter(Boolean) : [heading(t(key)), h('div', { className: 'empty' }, t('noPost'))]);
  const line = (title, tags, small, ...acts) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, title), ...tags, small && h('small', {}, small)), h('div', { className: 'acts' }, acts.filter(Boolean)));
  const list = (rows, empty) => (rows.length ? h('section', { className: 'card' }, rows) : h('div', { className: 'empty' }, t(empty)));
  const sure = (title, text, action, body) => () => openForm(t(title), [h('p', { className: 'result' }, h('b', {}, text))], t('del'), () => call(action, body), true);
  const status = (on, text, edit) => h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, tag(on), h('p', { className: 'soft' }, text)), h('div', { className: 'acts' }, button(t(on ? 'edit' : 'turnOn'), edit, on ? '' : 'main'))));

  const titled = (title, on, text, edit) => h('section', { className: 'card' }, h('h2', {}, t(title)), h('div', { className: 'row' }, h('div', { className: 'what' }, tag(on), h('p', { className: 'soft' }, text)), h('div', { className: 'acts' }, button(t(on ? 'edit' : 'turnOn'), edit, on ? '' : 'main'))));

  // Tickets
  function deskDialog() {
    const { desk, groups } = guild(); const on = check('f-on', t('desk_on'), true); const where = room('f-channel', desk.channelId, /help|support|question|aide|assistance|ticket/i);
    const team = picked(guild().roles.filter((r) => !r.everyone && !r.permissions.includes('Administrator')), desk.on || desk.roleIds.length ? desk.roleIds : [...groups.staff ?? [], ...groups.moderator ?? []]);
    const text = h('textarea', { id: 'f-text', rows: 3, maxLength: 1500, value: desk.text });
    openForm(t('desk'), [desk.on ? on.el : null, field(t('desk_where'), where), field(t('message'), text), h('fieldset', {}, h('legend', { className: 'label' }, t('desk_team')), team.el, h('p', { className: 'soft' }, t('adminsAlways')))].filter(Boolean), t('save'),
      () => call('desk', { on: on.box.checked, channelId: where.value, text: text.value, roleIds: team.values() }));
  }
  // Rooms only the team sees. The server checks this again.
  const hidden = () => rooms().filter((c) => c.type === 'text' && c.access?.mode === 'private');
  const secret = (id, saved, fresh) => select(id, [...(fresh ? [['', t('lg_new')]] : []), ...hidden().map((c) => [c.id, c.fullName])], hidden().some((c) => c.id === saved) ? saved : fresh ? '' : hidden().find((c) => /staff|mod|team|équipe|log|journal/i.test(c.name))?.id ?? hidden()[0]?.id);
  function copiesDialog() {
    const { transcripts: x } = guild(); const on = check('f-on', t('tr_on'), true); const where = secret('f-channel', x.channelId, true); const mail = check('f-dm', t('tr_member'), x.toMember);
    openForm(t('tr_title'), [x.on ? on.el : null, field(t('tr_where'), where), mail.el].filter(Boolean), t('save'), () => call('transcripts', { on: on.box.checked, channelId: where.value, toMember: mail.box.checked }));
  }
  function mailDialog() {
    const { mail, groups } = guild(); const on = check('f-on', t('ml_on'), true); const team = picked(guild().roles.filter((r) => !r.everyone && !r.permissions.includes('Administrator')), mail.on || mail.roleIds.length ? mail.roleIds : [...groups.staff ?? [], ...groups.moderator ?? []]);
    openForm(t('ml_title'), [mail.on ? on.el : null, h('fieldset', {}, h('legend', { className: 'label' }, t('desk_team')), team.el, h('p', { className: 'soft' }, t('adminsAlways')))].filter(Boolean), t('save'), () => call('mail', { on: on.box.checked, roleIds: team.values() }));
  }
  function formDialog(form) {
    const title = h('input', { id: 'f-title', maxLength: 100, required: true, value: form?.title ?? '', placeholder: t('fo_titleHint') }); const text = h('input', { id: 'f-text', maxLength: 1500, value: form?.text ?? '' });
    const questions = h('textarea', { id: 'f-questions', rows: 5, required: true, value: (form?.questions ?? t('fo_start').split('|')).join('\n') }); const where = room('f-channel', form?.channelId, /apply|recrut|candidat|info|start/i); const review = secret('f-review', form?.reviewId);
    const give = select('f-role', [['', t('none')], ...guild().roles.filter((r) => !r.everyone && r.can && !r.permissions.includes('Administrator')).map((r) => [r.id, r.name])], form?.roleId ?? ''); const open = check('f-open', t('fo_open'), form?.open ?? true);
    if (!hidden().length) { openForm(t('fo_new'), [h('p', { className: 'notice' }, t('fo_noRoom'))], t('two_done'), async () => {}, false, () => ''); return; }
    openForm(t(form ? 'fo_edit' : 'fo_new'), [field(t('menu_title'), title), field(t('menu_text'), text), field(t('fo_questions'), questions), h('p', { className: 'soft' }, t('fo_max')), h('div', { className: 'two' }, field(t('fo_where'), where), field(t('fo_review'), review)), field(t('fo_role'), give), form ? open.el : null].filter(Boolean), t(form ? 'save' : 'post'),
      () => call('formsave', { id: form?.id, title: title.value, text: text.value, questions: questions.value.split('\n').map((x) => x.trim()).filter(Boolean), channelId: where.value, reviewId: review.value, roleId: give.value, open: open.box.checked }));
  }
  function menuDialog(menu) {
    const title = h('input', { id: 'f-title', maxLength: 200, required: true, value: menu?.title ?? '', placeholder: t('menu_titleHint') }); const text = h('input', { id: 'f-text', maxLength: 1500, value: menu?.text ?? '' });
    const where = room('f-channel', menu?.channelId, /role|rôle/i); const one = check('f-one', t('menu_one'), menu?.one ?? false);
    const roles = harmless(); const old = new Map(menu?.roles.map((r) => [r.id, r.emoji]) ?? []);
    const rows = roles.map((r) => ({ r, box: h('input', { type: 'checkbox', checked: old.has(r.id) }), emoji: h('input', { className: 'tiny', maxLength: 30, autocomplete: 'off', 'aria-label': `${t('emoji')}: ${r.name}`, value: old.has(r.id) ? old.get(r.id) ?? '' : emojiFor(r.name) }) }));
    openForm(t(menu ? 'menu_edit' : 'menu_new'), [field(t('menu_title'), title), field(t('menu_text'), text), field(t('postIn'), where), h('fieldset', {}, h('legend', { className: 'label' }, t('menu_roles')), rows.length ? h('div', { className: 'picks' }, rows.map((x) => h('div', {}, x.emoji, h('label', { className: 'check' }, x.box, x.r.name)))) : h('p', { className: 'soft' }, t('menu_none')), h('p', { className: 'soft' }, t('menu_safe'))), one.el],
      t(menu ? 'save' : 'post'), () => call('menusave', { id: menu?.id, title: title.value, text: text.value, channelId: where.value, one: one.box.checked, roles: rows.filter((x) => x.box.checked).map((x) => ({ id: x.r.id, emoji: x.emoji.value })) }));
  }

  // Birthdays
  const months = () => Array.from({ length: 12 }, (_, m) => [String(m + 1), new Intl.DateTimeFormat(lang(), { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, m, 1))]);
  const day = (b) => new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, b.m - 1, b.d));
  const until = (b) => { const now = new Date(); return ((b.m - now.getMonth() - 1) * 31 + b.d - now.getDate() + 372) % 372; };
  function birthdayDialog() {
    const b = guild().birthday; const on = check('f-on', t('bday_on'), true); const where = room('f-channel', b.channelId, /birthday|anniv/i);
    const hour = select('f-hour', Array.from({ length: 24 }, (_, n) => [String(n), new Intl.DateTimeFormat(lang(), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1, n))]), String(b.hour));
    const role = select('f-role', [['', t('none')], ...harmless().map((r) => [r.id, r.name])], b.roleId ?? ''); const text = h('textarea', { id: 'f-text', rows: 3, maxLength: 1500, value: b.text });
    openForm(t('birthdays'), [b.on ? on.el : null, h('div', { className: 'two' }, field(t('postIn'), where), field(t('bday_hour'), hour)), field(t('message'), text), h('p', { className: 'soft' }, t('bday_words')), field(t('bday_role'), role)].filter(Boolean), t('save'),
      () => call('birthdays', { on: on.box.checked, channelId: where.value, hour: Number(hour.value), roleId: role.value, text: text.value, zone }));
  }
  function addBirthday() {
    const who = h('input', { id: 'f-who', maxLength: 100, required: true, autocomplete: 'off', placeholder: t('findHint') }); const people = h('div', { className: 'chips', role: 'group', 'aria-label': t('findTitle') }); let chosen = null;
    const dayField = h('input', { id: 'f-day', type: 'number', min: 1, max: 31, required: true }); const month = select('f-month', months(), String(new Date().getMonth() + 1));
    const show = () => people.replaceChildren(...(found ?? []).filter((m) => !m.bot).map((m) => { const b = button(m.name, () => { chosen = m; who.value = m.username; show(); }, 'chip'); b.setAttribute('aria-pressed', String(chosen?.id === m.id)); return b; }));
    let timer; who.oninput = () => { chosen = null; clearTimeout(timer); timer = setTimeout(async () => { const q = who.value; if (!q.trim()) return; try { const r = await call('members', { query: q }); if (who.value === q) { found = r.members; show(); } } catch (e) { toast(e.message); } }, 350); };
    found = null;
    openForm(t('bday_add'), [field(t('bday_who'), who), people, h('div', { className: 'two' }, field(t('bday_day'), dayField), field(t('bday_month'), month))], t('save'), async () => {
      if (!chosen) throw new Error(t('bday_choose')); await call('birthdayadd', { userId: chosen.id, day: Number(dayField.value), month: Number(month.value) });
    });
  }

  // Giveaways and scheduled messages
  function giveawayDialog() {
    const prize = h('input', { id: 'f-prize', maxLength: 200, required: true, autocomplete: 'off' }); const winners = h('input', { id: 'f-winners', type: 'number', min: 1, max: 20, required: true, value: '1' });
    const where = room('f-channel', null, /giveaway|concours|event|announ|annonce/i); const end = h('input', { id: 'f-until', type: 'datetime-local', required: true, value: localTime(Date.now() + 86_400_000) });
    openForm(t('gw_new'), [field(t('gw_prize'), prize), h('div', { className: 'two' }, field(t('gw_winners'), winners), field(t('gw_end'), end)), field(t('postIn'), where)], t('gw_start'),
      () => call('giveaway', { prize: prize.value, winners: Number(winners.value), channelId: where.value, endsAt: new Date(end.value).getTime() }));
  }
  function scheduleDialog(x) {
    const text = h('textarea', { id: 'f-text', rows: 5, maxLength: 1980, required: true, value: x?.text ?? '' }); const where = room('f-channel', x?.channelId, /general|général|announ|annonce/i);
    const at = h('input', { id: 'f-until', type: 'datetime-local', required: true, value: localTime(x?.at ?? Math.ceil(Date.now() / 3_600_000 + 1) * 3_600_000) });
    const repeat = select('f-repeat', ['none', 'daily', 'weekly', 'monthly'].map((k) => [k, t(`rep_${k}`)]), x?.repeat ?? 'none'); const ping = select('f-ping', [['none', t('nobody')], ['everyone', t('everyone')], ['here', t('here')]], x?.ping ?? 'none');
    openForm(t(x ? 'sch_edit' : 'sch_new'), [field(t('message'), text), h('div', { className: 'two' }, field(t('postIn'), where), field(t('notify'), ping)), h('div', { className: 'two' }, field(t('sch_when'), at), field(t('sch_repeat'), repeat))], t('save'),
      () => call('schedule', { id: x?.id, text: text.value, channelId: where.value, ping: ping.value, at: new Date(at.value).getTime(), repeat: repeat.value, zone }));
  }

  // Invites
  async function loadLinks() { const g = guild(); linksOf = g.id; try { links = (await call('invitelist', {})).invites; } catch (e) { links = []; if (!guild()?.guest) toast(e.message); } if (guild()?.id === g.id) redraw(); }
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch { toast(url); } };
  function inviteDialog() {
    const where = room('f-channel', null, /welcome|bienvenue|rules|règles|verify|vérif/i); const hours = select('f-hours', [['0', t('inv_never')], ['24', t('d1')], ['168', t('d7')], ['720', t('inv_month')]], '0');
    const uses = select('f-uses', [['0', t('inv_any')], ...['1', '5', '10', '25', '50', '100'].map((n) => [n, n])], '0'); let made;
    openForm(t('inv_new'), [field(t('inv_where'), where), h('div', { className: 'two' }, field(t('inv_until'), hours), field(t('inv_uses'), uses))], t('create'),
      async () => { made = await call('invitemake', { channelId: where.value, hours: Number(hours.value), uses: Number(uses.value) }); loadLinks(); }, false, () => { copy(made.url); return made.url; });
  }
  function inviteLog() {
    const { invites } = guild(); const on = check('f-on', t('inv_on'), true); const where = room('f-channel', invites.channelId, /welcome|bienvenue|log|journal/i);
    openForm(t('inv_log'), [invites.on ? on.el : null, field(t('postIn'), where)].filter(Boolean), t('save'), () => call('invites', { on: on.box.checked, channelId: where.value }));
  }
  const waitsJoins = () => (state().joins ? null : h('div', { className: 'notice' }, t('inv_joins')));

  return {
    desk(g) {
      const open = g.desk.list.filter((x) => x.open); const closed = g.desk.list.filter((x) => !x.open);
      const row = (x) => line(x.name, [h('span', { className: x.open ? 'tag good' : 'tag' }, t(x.open ? 'desk_open' : 'desk_closed')), x.taken && h('span', { className: 'tag time' }, `🙋 ${x.taken}`)].filter(Boolean), [x.who, x.subject].filter(Boolean).join(' · '), h('a', { className: 'btn', href: `https://discord.com/channels/${g.id}/${x.channelId}`, target: '_blank', rel: 'noreferrer' }, t('inDiscord')));
      return page('desk', 'desk_help', null, g.desk.broken ? h('div', { className: 'notice bad' }, t('desk_broken')) : null, status(g.desk.on, g.desk.on ? t('desk_now').replace('{c}', nameOf(g.desk.channelId)) : t('desk_off'), deskDialog), list([...open, ...closed].map(row), 'desk_none'),
        titled('tr_title', g.transcripts.on, !g.transcripts.on ? t('tr_off') : g.transcripts.broken ? t('desk_broken') : t('tr_now').replace('{c}', nameOf(g.transcripts.channelId)), copiesDialog), !state().reads && g.transcripts.on ? h('div', { className: 'notice' }, t('tr_reads')) : null,
        titled('ml_title', g.mail.on, g.mail.on ? t('ml_now') : t('ml_off'), mailDialog), g.mail.list.length ? list(g.mail.list.map((x) => line(x.name, [h('span', { className: x.open ? 'tag good' : 'tag' }, t(x.open ? 'desk_open' : 'desk_closed'))], x.who, h('a', { className: 'btn', href: `https://discord.com/channels/${g.id}/${x.channelId}`, target: '_blank', rel: 'noreferrer' }, t('inDiscord')))), 'desk_none') : null);
    },
    forms(g) {
      return page('forms', 'fo_help', button(t('fo_new'), () => formDialog(), 'main'), list(g.forms.map((f) => line(f.title, [h('span', { className: f.open && !f.broken ? 'tag good' : 'tag' }, t(f.open ? 'desk_open' : 'desk_closed'))], f.broken ? t('fo_broken') : `${nameOf(f.channelId)} → ${nameOf(f.reviewId)}`, button(t('edit'), () => formDialog(f)), button(t('del'), sure('fo_delete', f.title, 'formdelete', { id: f.id }), 'danger'))), 'fo_none'));
    },
    menus(g) {
      return page('menus', 'menus_help', button(t('menu_new'), () => menuDialog(), 'main'), list(g.menus.map((m) => line(m.title, m.roles.map((r) => h('span', { className: 'tag' }, `${r.emoji ? `${r.emoji} ` : ''}${g.roles.find((x) => x.id === r.id)?.name ?? '?'}`)), nameOf(m.channelId), button(t('edit'), () => menuDialog(m)), button(t('del'), sure('menu_delete', m.title, 'menudelete', { id: m.id }), 'danger'))), 'menus_none'));
    },
    birthdays(g) {
      const b = g.birthday; const all = [...b.list].sort((x, y) => until(x) - until(y));
      return page('birthdays', 'bday_help', button(t('bday_add'), addBirthday, 'main'), status(b.on, b.on ? t('bday_now').replace('{c}', nameOf(b.channelId)) : t('bday_off'), birthdayDialog),
        list(all.map((x) => line(x.name ?? '?', [until(x) === 0 && h('span', { className: 'tag time' }, `🎂 ${t('today')}`)].filter(Boolean), day(x), button(t('del'), (e) => run(e.currentTarget, 'birthdayremove', { userId: x.userId }), 'danger'))), 'bday_none'));
    },
    giveaways(g) {
      return page('giveaways', 'gw_help', button(t('gw_new'), giveawayDialog, 'main'), list(g.giveaways.map((x) => line(`🎁 ${x.prize}`, [h('span', { className: x.done ? 'tag' : 'tag good' }, t(x.done ? 'gw_over' : 'gw_open')), h('span', { className: 'tag' }, `${t('gw_joined')} ${x.joined}`)], x.done ? (x.won.length ? `🏆 ${x.won.join(', ')}` : t('gw_nobody')) : `${nameOf(x.channelId)} · ${when(x.endsAt)}`,
        x.done ? button(t('gw_again'), (e) => run(e.currentTarget, 'giveawayredraw', { id: x.id })) : button(t('gw_now'), (e) => run(e.currentTarget, 'giveawayend', { id: x.id })), button(t('del'), sure('gw_delete', x.prize, 'giveawaydelete', { id: x.id }), 'danger'))), 'gw_none'));
    },
    schedule(g) {
      return page('schedule', 'sch_help', button(t('sch_new'), () => scheduleDialog(), 'main'), list(g.scheduled.map((x) => line(when(x.at), [x.repeat !== 'none' && h('span', { className: 'tag time' }, t(`rep_${x.repeat}`)), h('span', { className: 'tag' }, nameOf(x.channelId))].filter(Boolean), x.text.length > 160 ? `${x.text.slice(0, 160)}…` : x.text, button(t('edit'), () => scheduleDialog(x)), button(t('del'), sure('sch_delete', when(x.at), 'scheduledelete', { id: x.id }), 'danger'))), 'sch_none'));
    },
    invites(g) {
      if (linksOf !== g.id) { links = null; loadLinks(); }
      const most = Math.max(1, ...g.invites.top.map((x) => x.in - x.out));
      return page('invites', 'inv_help', button(t('inv_new'), inviteDialog, 'main'), waitsJoins(), status(g.invites.on, g.invites.on ? t('inv_now').replace('{c}', nameOf(g.invites.channelId)) : t('inv_off'), inviteLog),
        g.invites.top.length ? h('section', { className: 'card stack' }, h('h2', {}, t('inv_top')), h('div', { className: 'meters' }, g.invites.top.slice(0, 10).map((x) => { const n = Math.max(0, x.in - x.out); const bar = h('i'); bar.style.width = `${(n / most) * 100}%`; return h('div', {}, h('span', {}, x.name ?? '?'), h('span', { className: 'meter', 'aria-hidden': 'true' }, bar), h('b', {}, String(n))); }))) : null,
        h('h2', {}, t('inv_links')), h('br'), links === null ? h('p', { className: 'soft' }, t('loading')) : list(links.map((x) => line(x.url.replace('https://', ''), [h('span', { className: 'tag' }, `${t('inv_used')} ${x.uses}${x.max ? `/${x.max}` : ''}`)], [x.by, x.channelId && nameOf(x.channelId), x.until ? when(x.until) : t('inv_never')].filter(Boolean).join(' · '), button(t('copy'), () => copy(x.url)), button(t('del'), () => openForm(t('inv_delete'), [h('p', { className: 'result' }, h('b', {}, x.url))], t('del'), async () => { await call('invitedelete', { code: x.code }); loadLinks(); }, true), 'danger'))), 'inv_none'));
    },
  };
}
