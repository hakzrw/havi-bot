import { replySwap } from '/reply-swap.js';
import { TRAINING } from '/training-text.js';

// The tools of the dev portal: saved replies, training, growth, history, feature switches and alerts.
export function portalPages({ h, charts, t, button, field, select, heading, when, count, toast, post, openForm, redraw, isDialogOpen, state, data, send, go, inline, serverPic }) {
  const lang = () => (document.documentElement.lang === 'fr' ? 'fr' : 'en');
  const boss = () => state().team?.boss;
  // Pages that are read only when someone looks at them.
  const kept = {};
  function fetched(name) {
    const old = kept[name];
    if (!old || (old.at < Date.now() - 8000 && !old.busy)) {
      kept[name] = { ...old, busy: true, at: Date.now() };
      fetch(`/api/support/${name}`).then((r) => (r.ok ? r.json() : null)).then((r) => { const changed = r && JSON.stringify(r) !== JSON.stringify(old?.data); kept[name] = { at: Date.now(), data: r ?? old?.data }; if (changed && !isDialogOpen() && !['ac-find', 'ac-who', 'ac-what'].includes(document.activeElement?.id)) redraw(); }).catch(() => { kept[name] = { at: Date.now(), data: old?.data }; });
    }
    return kept[name].data;
  }
  const act = (el, what, body, done = () => t('done')) => { el.disabled = true; send(what, body).then((r) => toast(done(r)), (e) => toast(e.message)).finally(() => { el.disabled = false; delete kept.history; delete kept.growth; }); };
  const starsOf = (n) => h('span', { className: 'stars5', role: 'img', 'aria-label': t('rt_of').replace('{n}', n) }, '★'.repeat(Math.round(n)), h('i', {}, '★'.repeat(5 - Math.round(n))));
  const score = (s) => (s ? [starsOf(s.stars), ` ${s.stars.toLocaleString(lang())} · ${count(s.count, 'rt_n')}`] : [t('rt_none')]);

  // Saved replies
  const inLang = (r, l) => (l === 'fr' ? r.fr || r.en : r.en || r.fr);
  const nameOf = (r) => (lang() === 'fr' ? r.titleFr || r.title : r.title || r.titleFr);
  const TICKETS = ['question', 'problem', 'request']; let only = ''; // the kind shown on the page
  function replyDialog(r) {
    const box = (id, k, area) => h(area ? 'textarea' : 'input', { id, maxLength: area ? 2000 : 60, value: r?.[k] ?? '', ...(area ? { rows: 5 } : {}) });
    const all = { title: box('f-title', 'title'), en: box('f-en', 'en', true), titleFr: box('f-titleFr', 'titleFr'), fr: box('f-fr', 'fr', true) };
    const ticks = TICKETS.map((k) => h('input', { id: `f-kind-${k}`, type: 'checkbox', value: k, checked: r?.kinds ? r.kinds.includes(k) : !only || only === k }));
    openForm(t(r ? 'sr_edit' : 'sr_new'), [h('div', { role: 'group', 'aria-label': t('sr_for') }, h('p', { className: 'label' }, t('sr_for')), h('div', { className: 'ticks' }, ticks.map((el) => h('label', { className: 'check' }, el, t(`s_${el.value}`))))), h('p', { className: 'soft' }, t('sr_name')), field(t('sr_titleEn'), all.title), field(t('sr_textEn'), all.en), field(t('sr_titleFr'), all.titleFr), field(t('sr_textFr'), all.fr),
      r && button(t('del'), (e) => { document.getElementById('dialog').close(); act(e.currentTarget, 'deleteReply', { id: r.id }); }, 'danger')].filter(Boolean), t('save'), () => send('saveReply', { id: r?.id, kinds: ticks.filter((el) => el.checked).map((el) => el.value), ...Object.fromEntries(Object.entries(all).map(([k, el]) => [k, el.value])) }));
  }
  // In a ticket: puts a saved reply in the answer, in the language of the ticket. Replies for this kind of ticket come first.
  // Another choice takes the place of the last one, and "Undo" brings it back.
  const swaps = {};
  function replyPicker(ticket, text) {
    const list = data().replies ?? []; if (!list.length) return null;
    const fits = (r) => !r.kinds || r.kinds.includes(ticket.kind); const option = (r) => h('option', { value: String(r.id), 'data-about': inLang(r, ticket.lang).replaceAll('{name}', () => ticket.userName).replace(/\s+/g, ' ').slice(0, 90) }, nameOf(r)); const part = (label, some) => (some.length ? h('optgroup', { label }, some.map(option)) : null);
    const pick = h('select', { id: 'f-saved', 'aria-label': t('sr_title') }, h('option', { value: '' }, t('sr_pick')), part(t(`s_${ticket.kind}`), list.filter(fits)), part(t('sr_others'), list.filter((r) => !fits(r))));
    // The page is drawn again while someone writes. Another text than the last one means a new answer.
    if (swaps[ticket.id]?.text !== text.value) swaps[ticket.id] = replySwap(text.value);
    const swap = swaps[ticket.id];
    const back = h('button', { type: 'button', className: 'undo', onclick: () => { swap.undo(); put(); } }, t('bt_undo'));
    const show = () => { back.hidden = !swap.on; const label = swap.past ? t('sr_undoTo').replace('{r}', swap.past.title) : t('sr_undoOff').replace('{r}', swap.title ?? ''); back.title = label; back.setAttribute('aria-label', `${t('bt_undo')}: ${label}`); };
    const put = () => {
      text.value = swap.text; text.dispatchEvent(new Event('input'));
      // On a phone the keyboard would hide the choices, so it waits.
      if (matchMedia('(pointer:coarse)').matches) { pick.blur(); back.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else { text.focus(); text.setSelectionRange(text.value.length, text.value.length); }
    };
    pick.onchange = () => { const r = list.find((x) => String(x.id) === pick.value); pick.value = ''; if (!r) return; if (!swap.use(inLang(r, ticket.lang).replaceAll('{name}', () => ticket.userName), nameOf(r))) { toast(t('sr_long')); return; } put(); };
    text.addEventListener('input', () => { swap.typed(text.value); show(); });
    show();
    return [pick, back];
  }

  // Ratings
  function rateDialog(ticket) {
    let stars = ticket.rating?.stars ?? 0; const comment = h('textarea', { id: 'f-comment', rows: 3, maxLength: 500, value: ticket.rating?.comment ?? '' });
    const row = h('div', { className: 'starRow', role: 'radiogroup', 'aria-label': t('rt_title') });
    const show = () => { for (const [n, el] of [...row.children].entries()) { el.classList.toggle('on', n < stars); el.setAttribute('aria-checked', String(n + 1 === stars)); } };
    row.append(...[1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', role: 'radio', 'aria-label': t('rt_of').replace('{n}', n), onclick: () => { stars = n; show(); } }, '★'))); show();
    openForm(t('rt_title'), [row, field(t('rt_comment'), comment), h('p', { className: 'soft' }, t('rt_who'))], t('s_send'), async () => { if (!stars) throw new Error(t('rt_pick')); await send('rate', { id: ticket.id, stars, comment: comment.value }); }, false, () => t('rt_thanks'));
  }

  // Private notes about a server
  const notes = (s) => (s.notes ?? []).map((n) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('p', { className: 'kept' }, n.text), h('small', {}, `${n.by} · ${when(n.at)}`)), n.mine && h('div', { className: 'acts' }, button(t('del'), (e) => { document.getElementById('dialog').close(); act(e.currentTarget, 'deleteNote', { guildId: s.id, id: n.id }); }))));
  function notesDialog(s) {
    const text = h('textarea', { id: 'f-text', rows: 4, maxLength: 1000, required: true });
    openForm([serverPic(s.name, s.icon), h('span', {}, `${t('pn_title')}: ${s.name}`)], [s.notes.length ? h('div', {}, notes(s)) : h('p', { className: 'soft' }, t('pn_none')), field(t('pn_new'), text), h('p', { className: 'soft' }, t('pn_help'))], t('pn_add'), () => send('addNote', { guildId: s.id, text: text.value }));
  }

  // Training
  function practice(id) {
    const x = TRAINING[lang()].lessons[id]; const text = h('textarea', { id: 'f-text', rows: 5, maxLength: 2000, required: true });
    const ticket = h('div', { className: 'talk' }, h('div', { className: 'said' }, h('b', {}, x.who), h('span', { className: 'tag time' }, t('trn_practice')), h('p', {}, x.text)));
    openForm(x.title, [ticket, h('p', {}, x.task), field(t('s_answer'), text)], t('trn_next'), async () => {}, false, () => { setTimeout(() => compare(id, text.value)); return ''; });
  }
  function compare(id, own) {
    const x = TRAINING[lang()].lessons[id]; const what = h('p', { className: 'result', role: 'status', hidden: true }); let right = false;
    const list = h('div', { className: 'stack' }, x.options.map(([label, good, why]) => h('button', { type: 'button', className: 'answer', onclick: (e) => { for (const b of list.children) b.classList.remove('good', 'bad'); e.currentTarget.classList.add(good ? 'good' : 'bad'); right = good; what.hidden = false; what.textContent = why; } }, label)));
    openForm(x.title, [h('div', { className: 'inside' }, h('b', {}, t('trn_yours')), h('p', {}, own)), h('div', { className: 'inside' }, h('b', {}, t('trn_model')), h('p', {}, x.model)), h('h2', {}, x.ask), list, what], t('trn_finish'),
      async () => { if (!right) throw new Error(t('trn_pick')); await send('train', { lesson: id }); }, false, () => t('trn_done'));
  }
  const ready = () => (data().trained ?? []).length;

  const NAMES = { door: 'verify', welcome: 'welcome', desk: 'desk', mail: 'pt_mail', forms: 'forms', menus: 'menus', ideas: 'ideas', polls: 'polls', stars: 'stars', rooms: 'rooms', birthdays: 'birthdays', giveaways: 'giveaways', levels: 'levels', coins: 'coins', invites: 'invites', schedule: 'schedule', social: 'social', guard: 'pt_guard', shield: 'pt_shield', logs: 'logs', feedback: 'pt_feedback' };
  const feature = (id) => t(NAMES[id] ?? id);
  function offDialog(id) {
    const why = h('input', { id: 'f-why', maxLength: 200 });
    openForm(`${t('sw_off')}: ${feature(id)}`, [h('p', {}, t('sw_warn')), ['door', 'guard', 'shield'].includes(id) ? h('p', { className: 'notice bad' }, t(id === 'door' ? 'sw_door' : 'sw_guard')) : null, field(t('sw_why'), why)].filter(Boolean), t('sw_off'), () => send('switch', { feature: id, on: false, why: why.value }), true);
  }
  let who = ''; let what = ''; let query = '';
  const KINDS = { tickets: ['reply', 'escalate', 'status', 'fixed', 'reopened', 'assign', 'suggest'], servers: ['ask', 'approve', 'opened', 'did', 'noted', 'unnoted', 'beta_on', 'beta_off'], team: ['joined', 'changed', 'removed', 'reset', 'named', 'signin', 'trained', 'channel_new', 'channel_gone'], haki: ['switch_off', 'switch_on', 'alerts', 'askwhy', 'auto', 'cleared', 'saved_reply', 'deleted_reply'] };
  const step = (l) => {
    const detail = ['switch_off', 'switch_on'].includes(l.what) ? feature(l.detail) : ['auto', 'askwhy'].includes(l.what) ? t(l.detail === 'on' ? 'on' : 'off') : (l.detail ?? '').replace(/: ([a-z]+)(?=,|$)/, (all, a) => (t(`did_${a}`) === `did_${a}` ? all : `: ${t(`did_${a}`)}`));
    return `${t(`devs_did_${l.what}`)}${detail ? ` ${detail}` : ''}`;
  };
  const line = (l) => h('div', { className: 'line' }, `${when(l.at)} · `, h('b', {}, l.by), ` · ${step(l)}`);

  const pages = {
    replies() {
      if (!data()?.replies) return [heading(t('sr_title')), h('p', {}, t('loading'))];
      const lead = state().team?.lead;
      return [heading(t('sr_title'), lead && button(t('sr_new'), () => replyDialog(), 'main')), h('p', { className: 'soft' }, t(lead ? 'sr_help' : 'sr_helpStaff')), h('br'),
        h('div', { className: 'tabs', role: 'group', 'aria-label': t('sr_for') }, ['', ...TICKETS].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === only), onclick: () => { only = k; redraw(); } }, `${k ? t(`s_${k}`) : t('st_all')} ${data().replies.filter((r) => !k || !r.kinds || r.kinds.includes(k)).length}`))),
        data().replies.length ? data().replies.filter((r) => !only || !r.kinds || r.kinds.includes(only)).map((r) => h('section', { className: 'card' }, h('div', { className: 'cat flat' }, h('h2', {}, nameOf(r)), h('div', { className: 'acts' }, ...(!r.kinds || r.kinds.length === TICKETS.length ? [h('span', { className: 'tag' }, t('sr_every'))] : r.kinds.map((k) => h('span', { className: 'tag' }, t(`s_${k}`)))), h('span', { className: 'tag' }, [r.en && 'EN', r.fr && 'FR'].filter(Boolean).join(' · ')), lead && button(t('edit'), () => replyDialog(r)))), h('p', { className: 'kept soft' }, inLang(r, lang())))) : h('div', { className: 'empty' }, t('sr_none'))];
    },
    training() {
      if (!data()?.trained) return [heading(t('trn_title')), h('p', {}, t('loading'))];
      const { guide, lessons } = TRAINING[lang()]; const done = data().trained; const all = Object.keys(lessons);
      return [heading(t('trn_title')), h('p', { className: 'soft' }, t('trn_help')), h('br'),
        h('section', { className: 'card ready' }, h('h2', {}, `${t('trn_tickets')} · ${ready()}/${all.length}`), h('div', { className: 'track', 'aria-hidden': 'true' }, all.map((id) => h('i', { className: done.includes(id) ? 'on' : '' }))),
          all.map((id, n) => h('div', { className: 'row' }, h('span', { className: done.includes(id) ? 'step done' : 'step', 'aria-hidden': 'true' }, done.includes(id) ? '✓' : String(n + 1)), h('div', { className: 'what' }, h('b', {}, lessons[id].title), h('small', {}, lessons[id].text)), h('div', { className: 'acts' }, button(t(done.includes(id) ? 'trn_again' : 'trn_start'), () => practice(id), done.includes(id) ? '' : 'main'))))),
        h('section', { className: 'card answers' }, h('h2', {}, t('trn_guide')), guide.map(([title, points]) => h('details', {}, h('summary', {}, title), h('ul', { className: 'plain' }, points.map((p) => h('li', {}, inline(p)))))))];
    },
    growth() {
      const x = fetched('growth'); if (!x?.days) return [heading(t('gr_title')), h('p', {}, t('loading'))];
      const c = charts(); const sum = (k) => x.days.reduce((n, d) => n + d[k], 0); const top = (o) => Object.entries(o).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => [feature(k), n]);
      const chart = (title, rows) => (rows.length ? c.meters(title, rows) : h('section', { className: 'card chart' }, h('h3', {}, title), h('p', { className: 'soft' }, t('gr_noData'))));
      return [heading(t('gr_title')), h('p', { className: 'soft' }, t('gr_help')), h('br'),
        h('div', { className: 'charts' }, c.days(t('s_servers'), x.days.map((d) => ({ day: d.day, value: d.servers })), { kind: 'line', headline: c.number(x.servers) }), c.days(t('gr_added'), x.days.map((d) => ({ day: d.day, value: d.added })), { headline: c.number(sum('added')) }), c.days(t('gr_removed'), x.days.map((d) => ({ day: d.day, value: d.removed })), { headline: c.number(sum('removed')) })),
        h('div', { className: 'charts' }, chart(t('gr_used'), top(x.used)), chart(t('gr_on'), top(x.on)), chart(t('gr_why'), x.reasons.filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([k, n]) => [t(`why_${k}`), n]))),
        h('section', { className: 'card' }, h('h2', {}, t('gr_left')), x.left.length ? x.left.map((l) => h('div', { className: 'line' }, [when(l.at), l.size === null ? null : count(l.size, 'gr_members'), l.stayed === null ? null : t('gr_stayed').replace('{n}', l.stayed), l.why ? t(`why_${l.why}`) : t('gr_noAnswer')].filter(Boolean).join(' · '))) : h('p', { className: 'soft' }, t('gr_nobody'))),
        h('section', { className: 'card' }, h('label', { className: 'check' }, h('input', { type: 'checkbox', id: 'g-ask', checked: x.ask, onchange: (e) => act(e.currentTarget, 'askwhy', { on: e.currentTarget.checked }) }), t('gr_ask')), h('p', { className: 'soft' }, t('gr_askText')))];
    },
    activity() {
      const x = fetched('history'); if (!x?.list) return [heading(t('ac_title')), h('p', {}, t('loading'))];
      const box = h('section', { className: 'card' }); const plain = (v) => v.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      const show = () => { const q = plain(query.trim()); const list = x.list.filter((l) => (!who || l.by === who) && (!what || KINDS[what].includes(l.what)) && (!q || plain(`${l.by} ${step(l)}`).includes(q))); box.replaceChildren(...(list.length ? list.slice(0, 200).map(line) : [h('p', { className: 'soft' }, t('devs_logNone'))])); };
      const people = select('ac-who', [['', t('ac_everyone')], ...[...new Set(x.list.map((l) => l.by))].sort().map((n) => [n, n])], who); people.setAttribute('aria-label', t('ac_who')); people.onchange = () => { who = people.value; show(); };
      const kinds = select('ac-what', [['', t('ac_all')], ...Object.keys(KINDS).map((k) => [k, t(`ac_${k}`)])], what); kinds.setAttribute('aria-label', t('ac_what')); kinds.onchange = () => { what = kinds.value; show(); };
      const search = h('input', { id: 'ac-find', type: 'search', value: query, placeholder: t('ac_find'), 'aria-label': t('ac_find'), autocomplete: 'off', oninput: (e) => { query = e.target.value; show(); } });
      show();
      return [heading(t('ac_title')), h('p', { className: 'soft' }, t('ac_help')), h('br'), h('div', { className: 'sift3' }, search, people, kinds), box];
    },
    switches() {
      const list = data()?.switches; if (!list) return [heading(t('sw_title')), h('p', {}, t('loading'))];
      const row = ({ id, off }) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, feature(id)), h('span', { className: off ? 'tag shut' : 'tag good' }, t(off ? 'sw_isOff' : 'sw_isOn')), off && h('small', {}, `${off.by} · ${when(off.at)}${off.why ? ` · ${off.why}` : ''}`)), h('div', { className: 'acts' }, off ? button(t('sw_on'), (e) => act(e.currentTarget, 'switch', { feature: id, on: true }), 'main') : button(t('sw_off'), () => offDialog(id))));
      const off = list.filter((x) => x.off);
      return [heading(t('sw_title')), h('p', { className: 'soft' }, t('sw_help')), h('br'), off.length ? h('section', { className: 'card' }, h('h2', {}, t('sw_now')), off.map(row)) : null, h('section', { className: 'card' }, list.filter((x) => !x.off).map(row))];
    },
    alertset() {
      const x = data()?.watch; if (!x) return [heading(t('al_title')), h('p', {}, t('loading'))];
      const save = (e, change) => act(e.currentTarget, 'watch', { on: x.on, late: x.late, ...change });
      const box = (k) => h('div', {}, h('label', { className: 'check' }, h('input', { type: 'checkbox', id: `al-${k}`, checked: x.on[k], onchange: (e) => save(e, { on: { ...x.on, [k]: e.currentTarget.checked } }) }), t(`al_${k}`)), h('p', { className: 'soft' }, t(`al_${k}Text`)));
      const late = select('al-late', x.choices.map((n) => [String(n), t('al_hours').replace('{n}', n)]), String(x.late)); late.onchange = (e) => save(e, { late: Number(late.value) });
      const address = `${state().address}/alive`;
      return [heading(t('al_title'), button(t('al_test'), (e) => act(e.currentTarget, 'watchtest', {}, (r) => t(r.told ? 'al_sent' : 'al_shut')))), h('p', { className: 'soft' }, t('al_help')), h('br'),
        h('section', { className: 'card stack' }, box('restart'), box('errors'), box('tickets'), field(t('al_late'), late)),
        h('section', { className: 'card stack' }, h('h2', {}, t('al_out')), h('p', {}, t('al_outText')), h('ol', { className: 'steps3' }, [1, 2, 3, 4].map((n) => h('li', {}, inline(t(`al_step${n}`))))), h('p', {}, h('code', { className: 'key' }, address)),
          h('div', { className: 'acts' }, button(t('al_copy'), () => navigator.clipboard.writeText(address).then(() => toast(t('al_copied')), () => toast(address)), 'main'), h('a', { className: 'btn', href: 'https://uptimerobot.com', target: '_blank', rel: 'noreferrer' }, 'UptimeRobot')))];
    },
  };
  // The waiting time of a ticket, with a colour once it gets long.
  function timer(x) {
    if (!x.since) return null;
    const hours = (Date.now() - x.since) / 3_600_000; const { late } = data(); const text = hours < 1 ? `${Math.max(1, Math.floor(hours * 60))} min` : hours < 48 ? `${Math.floor(hours)} h` : `${Math.floor(hours / 24)} ${t('days')}`;
    return h('span', { className: `tag ${hours >= late ? 'shut' : hours >= late / 2 ? 'time' : ''}` }, `${hours >= late ? '⏰ ' : ''}${t('tm_waits').replace('{t}', text)}`);
  }
  return { pages, timer, replyPicker, rateDialog, notesDialog, score, line, feature, starsOf, isNew: () => !boss() && data()?.trained && ready() < data().practice, lessons: () => data().practice, go };
}
