import { GROUPS } from '/templates.js';
import { NICHES } from '/niches.js';

// The member panel, the order of the roles, and taking over a server that already exists.
export function peoplePages({ h, t, button, field, select, heading, call, toast, openForm, guild, state, lang, when, may, moderate, redraw, groupName, styleSample, count, inColor, beside }) {
  let want = { query: '', roleId: '', page: 0 }; let got = null; let at = 0; let turn = 0; let failed = null;
  const color = (r) => { const dot = h('span', { className: 'swatch', 'aria-hidden': 'true' }); dot.style.background = r.color || 'var(--soft)'; return dot; };
  const face = (m) => h('span', { className: 'face' }, m.avatar ? h('img', { src: m.avatar, alt: '', loading: 'lazy' }) : h('span', { className: 'pic' }, (m.name[0] ?? '?').toUpperCase()));
  async function read(change = {}) {
    const g = guild(); if (!g) return;
    want = { ...want, ...change }; turn += 1; const mine = turn; at = Date.now();
    try { const r = await call('memberlist', want); if (mine !== turn || guild()?.id !== g.id) return; got = { ...r, guildId: g.id }; failed = null; } catch (e) { if (mine !== turn) return; got = null; failed = { guildId: g.id, text: e.message }; }
    if (document.activeElement?.id === 'm-find') draw(); else redraw();
  }
  let box = null; let side = null; let roleBox = null; let tally = null;
  const names = (m) => m.roles.map((id) => guild().roles.find((r) => r.id === id)).filter(Boolean);
  const row = (m) => { const roles = names(m); return h('div', { className: 'row person' }, face(m), h('div', { className: 'what' }, h('b', {}, m.name), m.owner && h('span', { className: 'tag time' }, t('pp_owner')), m.bot && h('span', { className: 'tag' }, t('pp_bot')), m.timeoutUntil && h('span', { className: 'tag shut' }, t('pp_timeout')),
    h('small', {}, [m.username, m.joined && t('pp_joined').replace('{d}', new Intl.DateTimeFormat(lang(), { dateStyle: 'medium' }).format(m.joined))].filter(Boolean).join(' · ')), roles.length ? h('div', { className: 'roles' }, roles.slice(0, 4).map((r) => inColor(h('span', { className: 'chip1' }, r.name), r.color)), roles.length > 4 ? h('small', {}, `+${roles.length - 4}`) : null) : null),
  h('div', { className: 'acts' }, button(t('pp_manage'), () => person(m)))); };
  function draw() {
    if (!box) return; const g = guild();
    if (got?.guildId === g.id && got.counts) tally = { guildId: g.id, n: got.counts };
    const n = tally?.guildId === g.id ? tally.n : null; side.hidden = !n; side.parentElement?.classList.toggle('alone', !n); const shown = n ? g.roles.filter((r) => !r.everyone && n[r.id]) : []; roleBox.hidden = Boolean(n) && shown.length <= 10;
    if (n) {
      const pick = (roleId) => ({ id: roleId, on: want.roleId === roleId, pick: () => read({ roleId, page: 0 }) });
      side.replaceChildren(beside(t('sd_byRole'), [{ ...pick(''), title: t('pp_all'), n: n.all }, ...shown.slice(0, 10).map((r) => ({ ...pick(r.id), title: inColor(h('span', { className: 'chip1' }, r.name), r.color), n: n[r.id] })), { ...pick('timeout'), title: `⏱️ ${t('pp_timeout')}`, n: n.timeout }, { ...pick('bots'), title: `🤖 ${t('pp_bots')}`, n: n.bots }]));
    }
    if (failed?.guildId === g.id) { box.replaceChildren(h('p', { className: 'notice bad' }, failed.text)); return; }
    if (got?.guildId !== g.id) { box.replaceChildren(h('p', {}, t('loading'))); return; }
    const pages = got.pages > 1 ? h('div', { className: 'pages' }, Object.assign(button('‹', () => read({ page: got.page - 1 })), { disabled: got.page === 0, ariaLabel: t('pp_before') }), h('span', {}, `${got.page + 1} / ${got.pages}`), Object.assign(button('›', () => read({ page: got.page + 1 })), { disabled: got.page >= got.pages - 1, ariaLabel: t('pp_after') })) : null;
    box.replaceChildren(...[got.all || want.query ? h('p', { className: 'soft' }, count(got.total, 'pp_n')) : null, got.list.length ? h('div', {}, got.list.map(row)) : h('p', { className: 'soft' }, t(got.all || want.query ? 'noMember' : 'pp_type')), pages].filter(Boolean));
  }
  // Everything about one person: their roles, and what can be done.
  function person(m) {
    const all = guild().roles.filter((r) => !r.everyone); const boxes = new Map();
    const line = (r) => { const el = h('input', { type: 'checkbox', checked: m.roles.includes(r.id), disabled: !r.can }); boxes.set(r.id, el); return h('label', { className: r.can ? 'check' : 'check off' }, el, color(r), h('span', {}, r.name)); };
    const own = all.filter((r) => r.can || m.roles.includes(r.id)); const act = (action, danger) => { const allowed = m.can[action === 'untimeout' ? 'timeout' : action]; const el = button(t(`a_${action}`), () => { document.getElementById('dialog').close(); moderate(action, m, () => read()); }, danger ? 'danger' : ''); el.disabled = !allowed; return el; };
    const none = !Object.values(m.can).some(Boolean);
    openForm(m.name, [h('div', { className: 'whois' }, face(m), h('div', {}, h('b', {}, m.username), h('small', { className: 'soft' }, [m.joined && t('pp_joined').replace('{d}', new Intl.DateTimeFormat(lang(), { dateStyle: 'medium' }).format(m.joined)), m.cases ? count(m.cases, 'pp_cases') : null, m.timeoutUntil && t('pp_until').replace('{d}', when(m.timeoutUntil))].filter(Boolean).join(' · ')))),
      h('div', { className: 'acts deeds' }, act('warn'), act(m.timeoutUntil ? 'untimeout' : 'timeout'), act('kick', true), act('ban', true)), none ? h('p', { className: 'soft' }, t(m.owner ? 'pp_noOwner' : m.me ? 'pp_noSelf' : 'pp_noHigher')) : null,
      h('h2', {}, t('roles')), own.length ? h('div', { className: 'ticks' }, own.map(line)) : h('p', { className: 'soft' }, t('rolesHelp')), own.some((r) => !r.can) ? h('p', { className: 'soft' }, t('pp_locked')) : null].filter(Boolean), t('pp_save'),
    async () => {
      const now = own.filter((r) => r.can); const give = now.filter((r) => boxes.get(r.id).checked && !m.roles.includes(r.id)); const take = now.filter((r) => !boxes.get(r.id).checked && m.roles.includes(r.id));
      if (give.length + take.length) await call('memberroles', { userId: m.id, give: give.map((r) => r.id), take: take.map((r) => r.id) });
      await read();
    });
  }

  function rename(role) {
    const name = h('input', { id: 'f-name', maxLength: 100, required: true, autocomplete: 'off', value: role.name });
    openForm(t('ro_rename'), [field(t('name'), name), h('p', { className: 'soft' }, t('ro_renameText'))], t('save'), () => call('rolerename', { roleId: role.id, name: name.value })); name.select();
  }
  async function sort(e) {
    const el = e.currentTarget; el.disabled = true; let plan; try { plan = await call('rolesortplan', {}); } catch (err) { toast(err.message); return; } finally { el.disabled = false; }
    const keep = h('input', { id: 'f-keep', type: 'checkbox', checked: guild().sorted }); let made;
    openForm(t('ro_sort'), [h('p', {}, t('ro_sortText')), plan.changed ? null : h('p', { className: 'notice' }, t('ro_sorted')),
      h('ol', { className: 'result order' }, plan.list.map((r) => h('li', {}, color(guild().roles.find((x) => x.id === r.id) ?? {}), r.name))), h('p', { className: 'soft' }, t('ro_haki')),
      plan.above.length ? h('p', { className: 'notice bad' }, t('ro_above').replace('{r}', plan.above.join(', '))) : null, plan.changed && plan.bots.length ? h('p', { className: 'notice' }, t('ro_bots').replace('{r}', plan.bots.join(', '))) : null,
      h('label', { className: 'check' }, keep, t('ro_keep'))].filter(Boolean), t(plan.changed ? 'ro_go' : 'save'), async () => { made = await call('rolesort', { keep: keep.checked }); }, false, () => t(made.moved ? 'ro_done' : 'done'));
  }

  // Taking over an existing server
  async function takeOver(e) {
    const el = e?.currentTarget; if (el) el.disabled = true; let x; try { x = await call('adoptplan', {}); } catch (err) { toast(err.message); return; } finally { if (el) el.disabled = false; }
    const g = guild(); const roles = g.roles.filter((r) => !r.everyone && !r.managed);
    const niche = select('f-niche', NICHES.map((k) => [k, t(`niche_${k}`)]), x.niche);
    const channels = (id, first, value) => select(id, [['', t(first)], ...g.channels.filter((c) => ['text', 'announcement'].includes(c.type) && c.canPost).map((c) => [c.id, c.fullName])], value ?? '');
    const rules = channels('f-rules', 'ad_none', x.rulesId); const welcome = channels('f-welcome', 'ad_noWelcome', g.welcome.on ? g.welcome.channelId : x.welcomeId); const log = channels('f-log', 'logNone', x.logId);
    const picks = Object.fromEntries(Object.keys(GROUPS).map((k) => [k, roles.map((r) => h('input', { type: 'checkbox', value: r.id, checked: x.groups[k].includes(r.id) }))]));
    const group = (k) => { const sum = h('small', { className: 'soft' }); const show = () => { sum.textContent = roles.filter((_, i) => picks[k][i].checked).map((r) => r.name).join(', ') || t('groupEmpty'); }; show(); return h('details', { onchange: show }, h('summary', {}, h('b', {}, groupName(k)), ' ', sum), h('div', { className: 'ticks' }, roles.map((r, i) => h('label', { className: 'check' }, picks[k][i], r.name)))); };
    const style = h('input', { id: 'f-style', type: 'checkbox', checked: Boolean(x.style) }); const topics = h('input', { id: 'f-topics', type: 'checkbox', checked: x.topics > 0 }); const order = h('input', { id: 'f-order', type: 'checkbox', checked: false });
    let made;
    openForm(t('ad_title'), [h('p', {}, t('ad_found').replace('{c}', x.channels).replace('{k}', x.categories).replace('{r}', x.roles)), h('p', { className: 'notice' }, t('ad_safe')),
      field(t('niche'), niche), h('h2', {}, t('ad_who')), h('p', { className: 'soft' }, t('ad_whoText')), h('div', { className: 'who4' }, Object.keys(GROUPS).map(group)),
      h('h2', {}, t('ad_where')), h('div', { className: 'two' }, field(t('ad_rules'), rules), field(t('ad_welcome'), welcome)), field(t('logTitle'), log), h('p', { className: 'soft' }, t('ad_welcomeText')),
      h('h2', {}, t('ad_more')), x.style ? h('label', { className: 'check' }, style, t('ad_style').replace('{s}', styleSample(x.style))) : null, x.topics ? h('label', { className: 'check' }, topics, count(x.topics, 'ad_topics')) : null, h('label', { className: 'check' }, order, t('ad_sort'))].filter(Boolean), t('ad_go'),
    async () => { made = await call('adopt', { niche: niche.value, rulesId: rules.value, welcomeId: welcome.value, logId: log.value, style: x.style && style.checked ? x.style : null, topics: topics.checked, sort: order.checked, groups: Object.fromEntries(Object.entries(picks).map(([k, list]) => [k, list.filter((b) => b.checked).map((b) => b.value)])) }); }, false,
    () => (made.failed.length ? t('ad_partly').replace('{x}', made.failed.map((k) => t(`adf_${k}`)).join(', ')) : t('ad_done')));
  }
  const adoptCard = (g) => (may('adopt') ? h('section', { className: 'card stack' }, h('div', { className: 'cat flat' }, h('h2', {}, t('ad_card')), g.adopted ? h('span', { className: 'tag good' }, t('ad_on')) : null), h('p', { className: 'soft' }, t('ad_cardText')), h('div', { className: 'acts' }, button(t(g.adopted ? 'ad_again' : 'ad_start'), takeOver, g.adopted ? '' : 'main'))) : null);

  return {
    rename, sort, takeOver, adoptCard, read, keep: () => ({ want, got }), restore: (x) => { if (x) ({ want, got } = x); }, isNew: (g) => !g.adopted && g.channels.length > 3,
    members(g) {
      box = h('div', {}); side = h('div', { hidden: true }); let timer;
      const input = h('input', { id: 'm-find', type: 'search', value: want.query, placeholder: t('pp_find'), 'aria-label': t('pp_find'), autocomplete: 'off', oninput: (e) => { clearTimeout(timer); const query = e.target.value; timer = setTimeout(() => read({ query, page: 0 }), 300); } });
      const role = select('m-role', [['', t('pp_all')], ...g.roles.filter((r) => !r.everyone).map((r) => [r.id, r.name]), ['timeout', t('pp_timeout')], ['bots', t('pp_bots')]], want.roleId);
      role.setAttribute('aria-label', t('pp_filter')); roleBox = role; role.onchange = () => read({ roleId: role.value, page: 0 });
      const page = h('div', { className: 'ladder wide alone' }, h('section', {}, h('div', { className: 'finder' }, input, role), box), side);
      draw(); if (got?.guildId !== g.id && failed?.guildId !== g.id) { want = { query: '', roleId: '', page: 0 }; failed = { guildId: null }; read(); }
      else if (Date.now() - at > 20000) read();
      return [heading(t('members_t'), may('moderate') && button(t('banId'), () => moderate('ban', null, () => read()))), h('p', { className: 'soft lead1' }, t('pp_help')),
        !state().joins && h('div', { className: 'notice' }, h('p', {}, t(state().operator ? 'pp_needOwner' : 'pp_need')), state().operator && h('a', { className: 'btn', href: 'https://discord.com/developers/applications', target: '_blank', rel: 'noreferrer' }, t('portal'))),
        page].filter(Boolean);
    },
  };
}
