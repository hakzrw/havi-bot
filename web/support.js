import { teamChat } from '/chat.js';
import { phoneTickets } from '/phone-tickets.js';
import { FAQ } from '/faq-text.js';
import { portalPages } from '/portal.js';
import { badness, kindOf } from '/check-help.js';

// The Support page, and the page of the person who runs Haki.
export function supportPages({ h, icon, charts, t, button, field, select, heading, when, count, toast, post, call, openForm, guild, go, choose, redraw, isDialogOpen, state, account, inline }) {
  let data = null; let tab = 'active'; let mineTab = 'active'; let query = ''; let past = null;
  const STATUSES = ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'];
  const TONE = { open: 'time', progress: 'time', waiting: 'shut', escalated: 'shut', resolved: 'good', closed: '' };
  const over = (x) => ['resolved', 'closed'].includes(x.status);
  // The team reads "Waiting for them", the person reads "Waiting for you".
  const statusName = (status, mine) => t(status === 'waiting' && !mine ? 'st_waitingTeam' : `st_${status}`);
  const chip = (x) => h('span', { className: `tag ${TONE[x.status]}` }, statusName(x.status, x.mine));
  const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const refresh = async () => {
    try { const res = await fetch(`/api/support?${chat.where()}`); if (res.ok) data = await res.json(); } catch { /* load() reports a stopped bot */ }
  };
  const send = async (what, body) => { const r = await post(`/api/support/${what}`, body); await refresh(); redraw(); return r; };
  const quick = async (el, what, body) => { el.disabled = true; try { await send(what, body); toast(t('done')); } catch (e) { toast(e.message); } finally { el.disabled = false; } };
  const ago = (ms) => { const m = Math.max(0, Math.floor((Date.now() - ms) / 60_000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} ${t('days')}`; };
  // The positions Haki starts with are translated. One that someone typed stays as it is.
  const POSITIONS = { 'Founder, Owner & Dev': 'pos_boss', Dev: 'pos_dev', Trainee: 'job_trainee', 'Support Agent': 'job_agent', 'Senior Support Agent': 'job_senior', Developer: 'job_tech', 'Team Lead': 'job_lead' };
  const position = (title) => (Object.hasOwn(POSITIONS, title) ? t(POSITIONS[title]) : title);
  const typed = (value, was) => (value === position(was) ? was : value);
  const kinds = () => ['question', 'problem', 'request'].map((k) => [k, t(`s_${k}`)]);

  // A choice of files inside a dialog. They go up when the form is sent.
  const fileField = () => { const input = h('input', { id: 'f-files', type: 'file', multiple: true }); return { el: field(t('ct_files'), input), send: async () => { const ids = []; for (const f of [...input.files].slice(0, 10)) ids.push((await chat.upload(f)).id); return ids; } }; };
  const active = () => data.tickets.filter((x) => !over(x) && !x.mine);
  const pickTicket = (list) => select('f-ticket', list.map((x) => [String(x.id), `${x.id}. ${x.handle}: ${x.messages[0].text.slice(0, 60)}`]));
  // Gives a ticket to someone, or to nobody.
  function assignDialog(x) {
    const list = data.tickets.filter((y) => !over(y) && (state().team?.lead || !y.assignee || y.assignee === data.people.find((p) => p.me)?.id) && !(y.mine && !state().team?.lead));
    if (!x && !list.length) { toast(t('tk_none')); return; }
    const which = x ? null : pickTicket(list);
    const to = select('f-to', [...data.people.filter((p) => p.me || !p.boss).map((p) => [p.id, `${p.me ? t('tk_me') : p.name} · ${t(`sh_${p.status}`)}${p.words ? ` (${p.words})` : ''} · ${t('sh_load').replace('{n}', p.tickets)}`]), ['', t('tk_nobody')]], x?.assignee ?? data.people.find((p) => p.status === 'available' && !p.boss)?.id ?? data.people.find((p) => p.me)?.id);
    openForm(x ? `${t('tk_assign')}: ${t('s_ticket')} ${x.id}` : t('tk_assign'), [which && field(t('s_ticket'), which), field(t('tk_to'), to), h('p', { className: 'soft' }, t('tk_told'))].filter(Boolean), t('tk_assign'), () => send('assign', { id: x?.id ?? Number(which.value), to: to.value || null }));
  }

  const opened = new Set(); // the checks that are open, also after the page is drawn again
  // A server's own icon, or its first letter.
  const serverPic = (name, src, cls = '') => (src ? h('img', { className: `pic ${cls}`, src, alt: '' }) : h('span', { className: `pic ${cls}`, 'aria-hidden': 'true' }, ([...(name ?? '?')][0] ?? '?').toUpperCase()));
  const tools = portalPages({ h, charts, t, button, field, select, heading, when, count, toast, post, openForm, redraw, isDialogOpen, state, data: () => data, send, go, inline, serverPic });

  function newTicket() {
    const kind = select('f-kind', kinds(), 'question');
    const text = h('textarea', { id: 'f-text', rows: 7, maxLength: 2000, required: true, placeholder: t('s_placeholder') });
    let sent;
    openForm(t('s_new'), [field(t('s_kind'), kind), field(t('message'), text), h('p', { className: 'soft' }, `${t('s_privacy')}${data?.ai ? ` ${t('s_privacyAi')}` : ''}`)], t('s_send'),
      async () => { sent = await send('open', { kind: kind.value, text: text.value, guildId: guild()?.id, lang: document.documentElement.lang }); }, false, () => t(sent.told ? 'sent' : 'sentQuiet').replace('{n}', sent.id));
  }

  const seen = (x) => { if (x.fresh) post('/api/support/see', { id: x.id }).then(refresh).then(() => { if (!isDialogOpen()) redraw(); }).catch(() => {}); };
  // What the person is in the server, and its name: "Owner, Haki Support".
  const placeOf = (x) => (x.role || x.guildName ? h('span', { className: 'place1' }, x.role ? `${t(`tk_${x.role}`)}${x.guildName ? ', ' : ''}` : '', x.guildName ? [serverPic(x.guildName, x.guildIcon, 'tiny1'), x.guildName] : null) : null);
  const titleOf = (x) => `${t('s_ticket')} ${x.id}: ${t(`s_${x.kind}`)}`;
  const messages = (x) => h('div', { className: 'talk' }, x.messages.map((m) => h('div', { className: m.auto ? 'msg auto' : 'msg' }, h('div', { className: 'from' }, h('b', {}, m.by), (m.title || m.auto) && h('span', {}, m.title ? position(m.title) : t('st_auto')), h('small', {}, when(m.at))), h('div', { className: 'told' }, h('p', {}, m.auto ? t('s_auto').replace('{n}', x.id) : m.text)))));
  const stepsOf = (x) => h('ol', { className: 'steps', 'aria-label': t('st_history') }, x.steps.slice(-6).map((s) => h('li', {}, `${statusName(s.status, x.mine)} · ${when(s.at)}`)));
  const rated = (x) => (x.rating ? h('p', {}, tools.starsOf(x.rating.stars), x.rating.comment ? ` ${x.rating.comment}` : '') : null);
  const setStatus = (x, status, after = () => {}) => async (e) => { const el = e.currentTarget; el.disabled = true; try { await send('status', { id: x.id, status }); after(); toast(t('done')); } catch (err) { toast(err.message); el.disabled = false; } };

  // Enter sends an answer, and Shift+Enter starts a new line. A phone has no Shift+Enter, so there Enter stays a new line.
  const touch = () => matchMedia('(pointer:coarse)').matches;
  const enterSends = (text) => { text.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || touch()) return;
    e.preventDefault(); if (!e.repeat && text.value.trim()) text.form.querySelector('[type=submit]').click(); // a button that is busy ignores this
  }); return touch() ? null : h('small', { className: 'soft' }, t('s_enter')); };

  const phone = phoneTickets({ h, t, icon, serverPic, over, statusName, find: (id) => data?.tickets.find((y) => y.id === id), refresh, redraw: () => redraw(), send, see: (id) => post('/api/support/see', { id }).catch(() => {}), enterSends, ago, rate: (x) => tools.rateDialog(x), newTicket: () => newTicket() });

  // The team reads a ticket next to the list. Someone's own ticket opens in a window.
  function openTicket(x) {
    if (data.dev && !x.mine) { if (chosen !== x.id) talking = false; chosen = x.id; reading = true; low = true; seen(x); go('tickets'); return; }
    if (phone.small()) { phone.own(x); return; }
    seen(x);
    const text = h('textarea', { id: 'f-text', rows: 4, maxLength: 2000, required: true }); const close = () => document.getElementById('dialog').close();
    const talk = messages(x);
    const top = [h('p', { className: 'soft' }, `${t('st_now')} `, chip(x)), stepsOf(x), talk, rated(x)];
    const acts = h('div', { className: 'acts' }, ...[x.canRate && button(t(x.rating ? 'rt_change' : 'rt_do'), () => { close(); tools.rateDialog(x); }, x.rating ? '' : 'main'), !over(x) && button(t('s_close'), setStatus(x, 'closed', close))].filter(Boolean));
    if (over(x)) openForm(titleOf(x), [...top, h('p', { className: 'soft' }, t('st_isClosed')), acts].filter(Boolean), t('s_new'), async () => {}, false, () => { setTimeout(newTicket); return ''; });
    else {
      let told;
      openForm(titleOf(x), [...top, field(t('s_answer'), text), enterSends(text), acts].filter(Boolean),
        t('s_send'), async () => { told = (await send('reply', { id: x.id, text: text.value, status: 'waiting' })).told; }, false, () => t(told ? 's_answered' : 's_answeredQuiet'));
    }
    talk.scrollTop = talk.scrollHeight;
  }
  // One ticket on the tickets page: who asks, what was said, and the answer. What someone types stays when the page is drawn again.
  let finding = false; let chosen = null; let reading = false; let talking = false; let low = true; let height = 0; const answers = {}; const after = {};
  function reader(x) {
    const boss = state().team?.boss; const box = (title, list) => (list?.length ? h('details', { className: 'inside', open: true }, h('summary', {}, title), list) : null);
    const lines = (list) => list?.map((n) => h('p', {}, n));
    const files = x.notes.flatMap((n) => n.files ?? []);
    const acts = [x.status === 'open' && button(t('st_take'), setStatus(x, 'progress')), !over(x) && button(t('tk_assign'), () => assignDialog(x)), !boss && !over(x) && x.status !== 'escalated' && button(t('st_escalate'), () => escalateDialog(x)), !over(x) && button(t('st_finish'), () => finishDialog(x)),
      over(x) && button(t('st_reopen'), setStatus(x, 'open')), x.guildId && data.servers && button(t('s_server'), () => go('servers'))].filter(Boolean);
    if (phone.small()) return phoneReader(x, acts, () => [box(t('note_team'), lines(x.notes.map((n) => `${n.by} (${t(`note_${n.kind}`)}): ${n.text}`))), files.length ? h('div', { className: 'acts' }, files.map((f) => h('a', { className: 'btn', href: `/api/support/file/${f.id}`, target: '_blank', rel: 'noreferrer' }, f.name))) : null, box(t('pn_title'), lines(data.servers?.find((s) => s.id === x.guildId)?.notes?.map((n) => `${n.by}: ${n.text}`))), box(t('note_similar'), lines(x.similar?.map((n) => `${n.id}. ${n.note}`)))]);
    const page = h('div', { className: 'stream', tabIndex: 0, role: 'region', 'aria-label': titleOf(x), onscroll: () => { low = page.scrollHeight - page.scrollTop - page.clientHeight < 60; height = page.scrollTop; } },
      h('h1', {}, t(`s_${x.kind}`)),
      h('p', { className: 'about1' }, `${t('k_from')} `, h('b', {}, x.handle), placeOf(x) ? [' · ', placeOf(x)] : '', ' ', chip(x), h('span', { className: 'tag' }, chat.name(x.assignee)), betaTag(x), viaTag(x), tools.timer(x)),
      stepsOf(x), messages(x), rated(x),
      box(t('note_team'), x.notes.length ? [...lines(x.notes.map((n) => `${n.by} (${t(`note_${n.kind}`)}): ${n.text}`)), files.length ? h('div', { className: 'acts' }, files.map((f) => h('a', { className: 'btn', href: `/api/support/file/${f.id}`, target: '_blank', rel: 'noreferrer' }, f.name))) : null].filter(Boolean) : null),
      box(t('pn_title'), lines(data.servers?.find((s) => s.id === x.guildId)?.notes?.map((n) => `${n.by}: ${n.text}`))), box(t('note_similar'), lines(x.similar?.map((n) => `${n.id}. ${n.note}`))));
    const bar = h('div', { className: 'talkHead' }, h('button', { type: 'button', className: 'back', 'aria-label': t('ct_back'), onclick: () => { reading = false; redraw(); } }, '‹'), h('b', { className: 'who' }, `${t('s_ticket')} ${x.id}`), h('div', { className: 'acts' }, acts));
    // Two sides: what the person reads, and what only the team reads.
    const own = data.ticketRooms?.find((r) => r.ticket === x.id); const tab = (on, label, act, more) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(on), onclick: act }, label, more);
    const sides = h('div', { className: 'sides', role: 'tablist' }, tab(!talking, t('ct_sideAnswer').replace('{n}', x.handle), () => { talking = false; low = true; redraw(); }), tab(talking, t('ct_sideTeam'), () => { talking = true; redraw(); }, own?.fresh ? h('span', { className: 'badge' }, String(own.fresh)) : own ? h('small', {}, String(own.n)) : null));
    if (talking) return h('section', { className: 'conversation team' }, bar, sides, h('p', { className: 'only' }, icon('lock'), t('ct_hidden').replace('{n}', x.handle)), chat.within(x.id));
    requestAnimationFrame(() => { page.scrollTop = low ? page.scrollHeight : height; });
    if (x.status === 'closed') return h('section', { className: 'conversation' }, bar, sides, page, h('p', { className: 'soft shutNote' }, t('st_shut')));
    const text = h('textarea', { id: 'k-text', rows: 2, maxLength: 2000, required: true, value: answers[x.id] ?? '', placeholder: t('k_answer').replace('{n}', x.handle), 'aria-label': t('s_answer'), oninput: (e) => { answers[x.id] = e.target.value; e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight + 2, 220)}px`; } });
    const next = select('k-after', [['waiting', t('st_waitingTeam')], ['progress', t('st_progress')]], after[x.id] ?? 'waiting'); next.onchange = () => { after[x.id] = next.value; };
    const draft = async (e) => { const el = e.currentTarget; el.disabled = true; el.textContent = t('ai_thinking'); try { answers[x.id] = (await post('/api/support/suggest', { id: x.id })).text; if (chosen === x.id) { redraw(); document.getElementById('k-text')?.focus(); } } catch (err) { toast(err.message); } finally { el.disabled = false; el.textContent = t('ai_suggest'); } };
    const ok = h('button', { type: 'submit', className: 'main' }, t('s_send'));
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); ok.disabled = true; const words = text.value;
      try { low = true; delete answers[x.id]; const { told } = await send('reply', { id: x.id, text: words, status: next.value }); toast(t(told ? 's_answered' : 's_answeredQuiet')); if (!touch() && chosen === x.id) document.getElementById('k-text')?.focus(); } catch (err) { answers[x.id] = words; toast(err.message); redraw(); } finally { ok.disabled = false; }
    } }, h('div', { className: 'glass compose1' }, x.status === 'resolved' ? h('p', { className: 'soft' }, t('s_reopens')) : null, text, enterSends(text),
      h('div', { className: 'under' }, state().team?.ai && !over(x) && button(t('ai_suggest'), draft), tools.replyPicker(x, text), x.status !== 'escalated' || boss ? h('label', { className: 'then' }, `${t('k_after')} `, next) : null, ok)));
    return h('section', { className: 'conversation' }, bar, sides, page, form);
  }
  // The same ticket on a phone: one line on top, the conversation, and a slim box. The rest is behind the three dots.
  function phoneReader(x, acts, more) {
    const own = data.ticketRooms?.find((r) => r.ticket === x.id); const back = () => { if (talking) { talking = false; low = true; } else reading = false; redraw(); };
    const open = () => phone.sheet(`${t('s_ticket')} ${x.id}`, [h('p', { className: 'about1' }, h('b', {}, x.handle), placeOf(x) ? [' · ', placeOf(x)] : '', ` · ${t(`s_${x.kind}`)}`), h('div', { className: 'marks' }, chip(x), h('span', { className: 'tag' }, chat.name(x.assignee)), betaTag(x), viaTag(x), tools.timer(x)), rated(x), h('div', { className: 'does1' }, acts), ...more(), h('details', { className: 'inside' }, h('summary', {}, t('st_history')), stepsOf(x))].filter(Boolean));
    const top = phone.head(back, phone.face(x.handle, x.handle), x.handle, talking ? t('ct_sideTeam') : [phone.mood(x), placeOf(x) ? [' · ', placeOf(x)] : ''], open);
    if (talking) return h('section', { className: 'conversation team' }, top, h('p', { className: 'only' }, icon('lock'), t('ct_hidden').replace('{n}', x.handle)), chat.within(x.id));
    const list = phone.stream(titleOf(x), (end, at) => { low = end; height = at; }); list.append(...phone.talk(x, true), rated(x) ?? '');
    requestAnimationFrame(() => { list.scrollTop = low ? list.scrollHeight : height; });
    const toTeam = phone.chip([t('ct_sideTeam'), own?.fresh ? h('span', { className: 'badge' }, String(own.fresh)) : null], () => { talking = true; redraw(); }, 'lock');
    if (x.status === 'closed') return h('section', { className: 'conversation' }, top, list, h('div', { className: 'foot1 over1' }, h('p', { className: 'soft' }, t('st_shut')), h('div', { className: 'chips1' }, button(t('st_reopen'), setStatus(x, 'open'), 'main'), toTeam)));
    const next = select('k-after', [['waiting', t('st_waitingTeam')], ['progress', t('st_progress')]], after[x.id] ?? 'waiting'); next.onchange = () => { after[x.id] = next.value; };
    const { form, text } = phone.writer({ id: 'k-text', value: answers[x.id] ?? '', placeholder: t('k_answer').replace('{n}', x.handle), typed: (words) => { answers[x.id] = words; },
      submit: async (words) => { low = true; delete answers[x.id]; try { const { told } = await send('reply', { id: x.id, text: words, status: next.value }); if (!told) toast(t('s_answeredQuiet')); } catch (err) { answers[x.id] = words; throw err; } } });
    const draft = async (e) => { const el = e.currentTarget; el.disabled = true; try { answers[x.id] = (await post('/api/support/suggest', { id: x.id })).text; if (chosen === x.id) redraw(); } catch (err) { toast(err.message); } finally { el.disabled = false; } };
    form.prepend(h('div', { className: 'chips1' }, over(x) ? phone.chip(t('st_reopen'), setStatus(x, 'open')) : phone.chip(t('ph_resolve'), () => finishDialog(x), 'check'), toTeam, tools.replyPicker(x, text), state().team?.ai && !over(x) && phone.chip(t('ai_suggest'), draft), x.status !== 'escalated' || state().team?.boss ? h('label', { className: 'then' }, `${t('k_after')} `, next) : null));
    return h('section', { className: 'conversation' }, top, list, form);
  }
  function escalateDialog(one) {
    const list = one ? [one] : active().filter((x) => x.status !== 'escalated');
    if (!list.length) { toast(t('tk_none')); return; }
    const which = one ? null : pickTicket(list); const files = fileField(); let ids = null;
    const note = h('textarea', { id: 'f-note', rows: 4, maxLength: 1000, required: true });
    let told;
    openForm(one ? `${t('st_escalate')}: ${t('s_ticket')} ${one.id}` : t('ct_escalate'), [h('p', {}, t('st_escalateText')), which && field(t('s_ticket'), which), field(t('st_escalateNote'), note), files.el].filter(Boolean), t('st_escalate'), async () => { ids ??= await files.send(); told = (await send('escalate', { id: one?.id ?? Number(which.value), note: note.value, files: ids })).told; }, false, () => t(told ? 'st_escalated2' : 'done'));
  }
  function finishDialog(x) {
    const status = select('f-status', [['resolved', t('st_resolvedLong')], ['closed', t('st_closedLong')]], 'resolved');
    const note = h('textarea', { id: 'f-note', rows: 4, maxLength: 1000 });
    openForm(`${t('st_finish')}: ${t('s_ticket')} ${x.id}`, [field(t('st_as'), status), field(t('note_label'), note), h('p', { className: 'soft' }, `${t('note_help')}${data.ai ? ` ${t('note_ai')}` : ''}`)], t('st_finish'), () => send('status', { id: x.id, status: status.value, note: note.value }));
  }

  const row = (x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, `${x.id}. ${t(`s_${x.kind}`)}`), betaTag(x), chip(x), x.fresh && h('span', { className: 'tag shut' }, t('s_fresh')), data.dev && !x.mine && h('span', { className: 'tag' }, chat.name(x.assignee)), data.dev && !x.mine && tools.timer(x), x.rating && tools.starsOf(x.rating.stars),
    h('small', {}, data.dev && !x.mine ? [x.handle, ...(placeOf(x) ? [' · ', placeOf(x)] : []), ' · '] : '', when(x.updated)), h('small', {}, x.messages.findLast((m) => !m.auto).text)),
  h('div', { className: 'acts' }, x.canRate && !x.rating && button(t('rt_do'), () => tools.rateDialog(x), 'main'), button(t('open'), () => openTicket(x))));
  // Beta servers first, then the longest waiting. Tickets where it's the person's turn come after.
  const byWait = (list) => [...list].sort((a, b) => Boolean(b.since && b.beta) - Boolean(a.since && a.beta) || (a.since ?? Infinity) - (b.since ?? Infinity) || b.updated - a.updated);
  // One button for each status, with how many tickets have it.
  const filters = (list, current, mine) => ['active', ...(mine ? [] : ['mine']), ...STATUSES, 'all'].map((s) => [s, only(list, s).length]).filter(([s, n]) => ['active', 'mine', 'all', current].includes(s) || n)
    .map(([s, n]) => [s, `${s === 'active' ? t('st_active') : s === 'all' ? t('st_all') : s === 'mine' ? t('tk_mine') : statusName(s, mine)} ${n}`]);
  const pick = (list, current, change, mine) => h('div', { className: 'tabs', role: 'group', 'aria-label': t('st_filter') }, filters(list, current, mine).map(([s, name]) => h('button', { type: 'button', 'aria-pressed': String(s === current), onclick: () => { change(s); redraw(); } }, name)));
  const betaTag = (x) => (x.beta ? h('span', { className: 'tag beta' }, t('bt_tag')) : null); const viaTag = (x) => (x.via === 'feedback' ? h('span', { className: 'tag' }, '/feedback') : null);
  const own = (x) => x.assignee && x.assignee === data.people?.find((p) => p.me)?.id && !over(x);
  const only = (list, s) => list.filter((x) => s === 'all' || (s === 'mine' && own(x)) || (s === 'active' ? !over(x) : x.status === s));

  // What each level can see and do. The server's people read this before they say yes.
  const REACH = ['basic', 'senior', 'full'];
  const points = (k) => h('ul', { className: 'plain' }, t(k).split('|').map((x) => h('li', {}, x)));
  const upTo = (level) => REACH.slice(0, REACH.indexOf(level) + 1);
  const explain = (level) => [h('h3', {}, t('lvl_can')), ...upTo(level).map((l) => points(`lvCan_${l}`)), h('h3', {}, t('lvl_cant')), ...REACH.slice(REACH.indexOf(level) + 1).map((l) => points(`lvCan_${l}`)), points('lvCan_never')];
  function allowDialog() {
    const s = guild().support;
    const level = select('f-level', upTo(s.level).map((l) => [l, t(`lvl_${l}`)]), s.level);
    const days = select('f-days', [['1', t('s_day1')], ['3', t('s_day3')], ['7', t('s_day7')]], '1');
    const backup = h('input', { id: 'f-backup', type: 'checkbox', checked: true }); const agreed = h('input', { id: 'f-agree', type: 'checkbox', required: true });
    const warn = h('p', { className: 'notice bad', hidden: true }, t('s_noBackupWarn'));
    backup.onchange = () => { warn.hidden = backup.checked; };
    const what = h('div', { className: 'terms', tabIndex: 0, role: 'region', 'aria-label': t('dis_title') });
    const show = () => { what.replaceChildren(h('p', {}, t('dis_who').replace('{w}', s.who).replace('{l}', t(`lvl_${level.value}`))), h('p', {}, h('b', {}, `${t('s_reason')} `), s.reason), ...explain(level.value), h('h3', {}, t('dis_know')), h('ul', { className: 'plain' }, h('li', {}, t('dis_long').replace('{n}', days.selectedOptions[0].textContent)), ...t('dis_points').split('|').map((x) => h('li', {}, x)))); agreed.checked = false; };
    level.onchange = show; days.onchange = show; show();
    openForm(t('s_allowTitle'), [h('div', { className: 'two' }, field(t('dis_level'), level), field(t('s_howLong'), days)), h('h2', {}, t('dis_title')), what, h('label', { className: 'check' }, backup, t('s_backupFirst')), warn, h('p', { className: 'soft' }, t('s_limits')), h('label', { className: 'check' }, agreed, t('dis_agree'))], t('s_allow'),
      () => call('allow', { days: Number(days.value), backup: backup.checked, level: level.value, agreed: agreed.checked }));
  }
  const accessCard = (s) => {
    if (!s) return null;
    const act = (el, action) => { el.disabled = true; call(action, {}).then(() => toast(t('done')), (e) => toast(e.message)).finally(() => { el.disabled = false; }); };
    return h('section', { className: 'card stack' }, h('h2', {}, t('s_accessTitle')),
      h('p', { className: 'soft' }, t(s.status === 'on' && s.level === 'basic' ? 's_is_on_basic' : `s_is_${s.status}`).replace('{d}', s.until ? when(s.until) : '').replace('{b}', s.by ?? '').replace('{w}', s.who ?? 'Haki Dev')),
      ['asked', 'on'].includes(s.status) ? h('p', { className: 'result' }, h('b', {}, `${t('dis_level')}: `), t(`lvl_${s.level}`), h('br'), h('b', {}, `${t('s_reason')} `), s.reason) : null,
      s.status === 'on' ? h('details', {}, h('summary', {}, t('lvl_show')), explain(s.level)) : null,
      h('div', { className: 'acts' }, s.status === 'asked' && button(t('s_allowOpen'), allowDialog, 'main'), s.status === 'asked' && button(t('s_refuse'), (e) => act(e.currentTarget, 'refuse')), s.status === 'on' && button(t('s_end'), (e) => act(e.currentTarget, 'endsupport'), 'danger')),
      s.log.length ? h('details', {}, h('summary', {}, `${t('s_log')} (${s.log.length})`), s.log.map((l) => h('div', { className: 'line' }, `${when(l.at)} · ${l.who && l.who !== 'Haki Dev' ? `${l.who} · ` : ''}${t(`did_${l.action}`)}${l.what ? `: ${l.what}` : ''}`))) : null);
  };

  const RIGHTS = ['servers', 'status', 'ai', 'approve'];
  function devDialog(dev) {
    const who = h('input', { id: 'f-who', required: true, maxLength: 40, autocomplete: 'off', spellcheck: false });
    const boxes = RIGHTS.map((r) => h('input', { type: 'checkbox', id: `f-${r}`, checked: dev?.can[r] ?? false }));
    const can = () => Object.fromEntries(RIGHTS.map((r, i) => [r, boxes[i].checked]));
    const shown = h('input', { id: 'f-shown', maxLength: 32, required: true, value: dev?.shown ?? dev?.name ?? '' }); const title = h('input', { id: 'f-title', maxLength: 60, required: true, value: position(dev?.title ?? 'Dev') });
    const { jobs } = data.devs; const level = select('f-level', REACH.map((l) => [l, t(`lvl_${l}`)]), dev?.level ?? 'basic'); const about = h('div', {}); const wide = field(t('lvl_most'), level);
    const showLevel = () => { wide.hidden = about.hidden = !boxes[0].checked; about.replaceChildren(h('details', {}, h('summary', {}, t('lvl_show')), explain(level.value))); };
    const job = select('f-job', [...Object.keys(jobs).map((k) => [k, t(`job_${k}`)]), ['', t('job_own')]], dev ? dev.job ?? '' : 'agent');
    const useJob = () => { const j = jobs[job.value]; if (!j) return; RIGHTS.forEach((r, i) => { boxes[i].checked = j.can[r] === true; }); level.value = j.level; title.value = position(j.title); showLevel(); };
    job.onchange = useJob; boxes[0].onchange = level.onchange = showLevel; if (!dev) useJob(); showLevel();
    // A change by hand is no longer the ready-made role.
    const fits = () => { const j = jobs[job.value]; return j && j.level === level.value && RIGHTS.every((r, i) => boxes[i].checked === (j.can[r] === true)) ? job.value : null; };
    const titleNow = () => { const j = Object.values(jobs).find((x) => position(x.title) === title.value); return j ? j.title : typed(title.value, dev?.title ?? 'Dev'); };
    const [first, surname] = nameFields(dev ?? {}, false);
    let made;
    openForm(dev ? dev.staff ?? dev.name : t('devs_add'), [
      dev ? null : field(t('devs_who'), who), dev ? null : h('p', { className: 'soft' }, t('devs_whoHelp')), h('div', { className: 'two' }, field(t('nm_first'), first), field(t('nm_last'), surname)), h('p', { className: 'soft' }, t('nm_later')), dev ? field(t('pos_name'), shown) : null, field(t('job'), job), dev ? field(t('pos_title'), title) : null, h('p', {}, t('devs_always')),
      ...RIGHTS.map((r, i) => h('div', {}, h('label', { className: 'check' }, boxes[i], t(`devs_can_${r}`)), h('p', { className: 'soft' }, t(`devs_canText_${r}`)), r === 'servers' ? wide : null, r === 'servers' ? about : null)),
      dev && button(t('devs_reset'), async (e) => { const el = e.currentTarget; el.disabled = true; try { const r = await send('devreset', { id: dev.id, lang: document.documentElement.lang }); document.getElementById('dialog').close(); toast(t(r.told ? 'devs_resetDone' : 'devs_resetQuiet').replace('{n}', r.name)); } catch (err) { toast(err.message); el.disabled = false; } }),
      dev && button(t('devs_remove'), async (e) => { const el = e.currentTarget; el.disabled = true; try { await send('devremove', { id: dev.id }); document.getElementById('dialog').close(); toast(t('devs_removed').replace('{n}', dev.name)); } catch (err) { toast(err.message); el.disabled = false; } }, 'danger'),
    ].filter(Boolean), t(dev ? 'save' : 'devs_addDo'), async () => { made = await send(dev ? 'devchange' : 'devadd', { id: dev?.id, who: who.value, can: can(), level: level.value, job: fits(), shown: shown.value, first: first.value, surname: surname.value, title: titleNow(), lang: document.documentElement.lang }); }, false,
    () => (dev ? t('done') : t(made.told ? 'devs_added' : 'devs_addedQuiet').replace('{n}', made.name)));
  }

  const nameFields = (x, required) => [['f-first', x.first, 'given-name'], ['f-last', x.surname, 'family-name']].map(([id, value, autocomplete]) => h('input', { id, value: value ?? '', maxLength: 40, required, autocomplete: required ? autocomplete : 'off' }));
  // The name that the rest of the team sees.
  function nameCard() {
    const own = state().team; if (!own) return null;
    const change = () => { const [first, surname] = nameFields(own, true); openForm(t('nm_title'), [h('div', { className: 'two' }, field(t('nm_first'), first), field(t('nm_last'), surname)), h('p', { className: 'soft' }, t('nm_help'))], t('save'), () => send('naming', { first: first.value, surname: surname.value })); };
    return h('section', { className: 'card stack' }, h('h2', {}, t('nm_title')), h('p', {}, h('b', {}, own.name), ` · ${position(own.title)}`), h('p', { className: 'soft' }, t('nm_help')), h('div', { className: 'acts' }, button(t(own.first ? 'edit' : 'nm_add'), change, own.first ? '' : 'main')));
  }
  // How someone on the team signs in.
  function loginCard() {
    const own = state().team?.login;
    if (!own) return null;
    return h('section', { className: 'card stack' }, h('h2', {}, t('pass_title')), h('p', {}, h('code', { className: 'key' }, own)), h('p', { className: 'soft' }, t('pass_how')), h('p', { className: 'soft' }, t('pass_notMail')));
  }
  // For someone whose code doesn't arrive.
  function codesCard() {
    const list = data.devs.codes;
    return h('section', { className: 'card stack' }, h('h2', {}, t('otp_title')), h('p', { className: 'soft' }, t('otp_text')),
      list.length ? list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, x.name), h('span', { className: x.told === false ? 'tag shut' : 'tag' }, t(x.told === false ? 'otp_stuck' : x.told ? 'otp_sent' : 'otp_sending')), h('p', { className: 'soft' }, t('otp_until').replace('{d}', new Intl.DateTimeFormat(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }).format(x.until)))), h('code', { className: 'key digits' }, `${x.code.slice(0, 4)} ${x.code.slice(4)}`))) : h('p', {}, t('otp_none')));
  }

  // How the person who runs Haki appears in tickets.
  function positionCard() {
    if (!data?.me) return null;
    const change = () => {
      const name = h('input', { id: 'f-shown', maxLength: 32, required: true, value: data.me.name }); const title = h('input', { id: 'f-title', maxLength: 60, required: true, value: position(data.me.title) });
      openForm(t('pos_card'), [field(t('pos_name'), name), field(t('pos_title'), title)], t('save'), () => send('profile', { name: name.value, title: typed(title.value, data.me.title) }));
    };
    return h('section', { className: 'card stack' }, h('h2', {}, t('pos_card')), h('p', {}, h('b', {}, data.me.name), ` · ${position(data.me.title)}`), h('p', { className: 'soft' }, t('pos_help')), h('div', { className: 'acts' }, button(t('edit'), change)));
  }

  function askDialog(server) {
    const reason = h('textarea', { id: 'f-reason', rows: 4, maxLength: 500, required: true });
    const boss = state().team?.boss; const level = select('f-level', upTo(state().team?.level ?? 'basic').map((l) => [l, t(`lvl_${l}`)]), 'basic');
    const about = h('div', {}); const show = () => about.replaceChildren(h('details', {}, h('summary', {}, t('lvl_show')), explain(level.value))); level.onchange = show; show();
    let sent;
    openForm([serverPic(server.name, server.icon), h('span', {}, `${t('s_ask')}: ${server.name}`)], [h('p', {}, t(boss ? 's_askText' : 'rv_first')), field(t('s_reason'), reason), field(t('dis_level'), level), h('p', { className: 'soft' }, t('lvl_least')), about], t('s_askSend'), async () => { sent = await send('ask', { guildId: server.id, reason: reason.value, level: level.value }); }, false, () => sent.review ? t(sent.told ? 'rv_sent' : 'rv_sentQuiet') : t(sent.told ? 's_asked' : 's_askedQuiet'));
  }
  // The team's own requests, before a server hears about them.
  function reviewDialog(x) {
    const level = select('f-level', upTo(x.level).map((l) => [l, t(`lvl_${l}`)]), x.level); let sent;
    openForm([serverPic(x.guildName, x.guildIcon), h('span', {}, `${x.name}: ${x.guildName}`)], [h('p', { className: 'result' }, h('b', {}, `${t('s_reason')} `), x.reason), field(t('dis_level'), level), h('p', { className: 'soft' }, t('rv_next'))], t('rv_yes'), async () => { sent = await send('review', { id: x.id, ok: true, level: level.value }); }, false, () => t(sent.told ? 's_asked' : 's_askedQuiet'));
  }
  function denyDialog(x) {
    const note = h('textarea', { id: 'f-note', rows: 3, maxLength: 300 });
    openForm(`${t('rv_no')}: ${x.name}`, [field(t('rv_why'), note)], t('rv_no'), () => send('review', { id: x.id, ok: false, note: note.value }));
  }
  function reviewCard() {
    const list = data.reviews ?? []; if (!list.length) return null; const lead = state().team?.lead; const waits = list.filter((x) => x.status === 'open');
    const line = (x) => h('div', { className: 'row' }, serverPic(x.guildName, x.guildIcon, 'sign1'), h('div', { className: 'what' }, h('b', {}, `${x.name} → ${x.guildName}`), h('span', { className: x.status === 'yes' ? 'tag good' : x.status === 'no' ? 'tag shut' : 'tag time' }, t(`rv_st_${x.status}`)), h('span', { className: 'tag' }, t(`lvl_${x.level}`)), h('small', {}, `${when(x.at)}${x.decidedBy ? ` · ${x.decidedBy}` : ''}`), h('small', {}, x.reason)),
      x.status === 'open' && lead && !x.mine ? h('div', { className: 'acts' }, button(t('rv_yes'), () => reviewDialog(x), 'main'), button(t('rv_no'), () => denyDialog(x))) : null);
    const done = list.filter((x) => x.status !== 'open');
    return h('section', { className: 'card' }, h('h2', {}, t(lead ? 'rv_title' : 'rv_mine')), waits.length ? waits.map(line) : h('p', { className: 'soft' }, t('rv_none')), done.length ? h('details', {}, h('summary', {}, `${t('rv_done')} (${done.length})`), done.map(line)) : null);
  }
  // Only talks about a visit when there is one.
  const backupText = (b, status = 'on') => (b.own ? t('s_ownBackup').replace('{d}', when(b.own)) : b.last ? t(['on', 'asked'].includes(status) ? 's_autoBackup' : 's_lastBackup').replace('{d}', when(b.last)) : t('s_noBackup'));


  const chat = teamChat({ h, t, icon, button, field, select, toast, post, openForm, redraw, isDialogOpen, state, lang: () => (document.documentElement.lang === 'fr' ? 'fr' : 'en'), data: () => data, send, refresh, position, statusName, chip, openTicket, escalate: () => escalateDialog(), assign: () => assignDialog(), toChat: () => go('chat') });
  return {
    ...tools.pages, feature: tools.feature,
    refresh, position, data: () => data,
    // What stays after a refresh of the page, and what would be lost.
    keep: () => ({ tab, mineTab, chosen, reading, talking, answers, after, chat: chat.keep() }), busy: () => chat.busy(),
    restore(x, seen) { if (seen !== undefined) data = seen; ({ tab, mineTab, chosen, reading, talking } = x); Object.assign(answers, x.answers); Object.assign(after, x.after); chat.restore(x.chat); },
    openById(id) { const x = data?.tickets.find((y) => y.id === id); if (x) openTicket(x); },
    // The team's own chat.
    chat() {
      if (!data?.chat) return [heading(t('chat')), h('p', {}, t('loading'))];
      return chat.page();
    },
    chatting: (view) => view === 'chat' || (view === 'tickets' && chat.inside()), hear: () => chat.hear(), listen: () => chat.connect(), callText: () => chat.again(), openRoom: (room) => chat.go(room),
    // Shown at the top of every page while it matters.
    notice(g) {
      const s = g?.support;
      if (g?.guest) return h('div', { className: s.backup.own ? 'notice' : 'notice bad' }, serverPic(g.name, g.icon), h('p', {}, `${t(g.reach === 'basic' ? 's_guestLook' : 's_guest').replace('{g}', g.name).replace('{d}', when(s.until))} ${g.reach === 'basic' ? '' : backupText(s.backup)}`), button(t('s_leave'), (e) => quick(e.currentTarget, 'leave', { guildId: g.id }), 'btn'));
      if (!s || !['asked', 'on'].includes(s.status)) return null;
      return h('div', { className: 'notice' }, h('p', {}, t(s.status === 'on' && s.level === 'basic' ? 's_is_on_basic' : `s_is_${s.status}`).replace('{d}', s.until ? when(s.until) : '').replace('{b}', s.by ?? '').replace('{w}', s.who ?? 'Haki Dev')), button(t('s_look'), () => go('support'), 'btn'));
    },
    support(g) {
      const mine = data?.tickets.filter((x) => x.mine);
      return [heading(t('support'), button(t('s_new'), newTicket, 'main')), h('p', { className: 'soft' }, t('s_help')), h('br'), g && !g.guest ? accessCard(g.support) : null,
        h('section', { className: 'card' }, h('h2', {}, t('s_mine')), !data ? h('p', {}, t('loading')) : mine.length ? [pick(mine, mineTab, (x) => { mineTab = x; }, true), ...only(mine, mineTab).map((x) => (phone.small() ? phone.row(x, () => openTicket(x)) : row(x))), only(mine, mineTab).length ? null : h('p', { className: 'soft' }, t('st_noneHere'))].filter(Boolean) : h('p', { className: 'soft' }, t('s_none'))),
        h('section', { className: 'card answers' }, h('h2', {}, t('faq')), FAQ[document.documentElement.lang === 'fr' ? 'fr' : 'en'].map(([q, a]) => h('details', {}, h('summary', {}, q), h('p', {}, a))))];
    },
    // The portal: an overview, the tickets, the servers and the errors.
    dev() {
      const x = data?.health;
      if (!data?.dev) return [heading(t('myPortal')), h('p', {}, t('loading'))];
      const open = byWait(data.tickets.filter((y) => !over(y)));
      const stat = (label, value) => h('div', {}, h('b', {}, String(value)), label);
      // What is fine needs no explanation: it shows only its name. The others open, and say what it is, if it is bad and what to do.
      const part = (title, ...rest) => h('div', {}, h('h3', {}, t(title)), ...rest);
      const fold = (key, cls, top, ...rest) => h('details', { className: cls, open: opened.has(key), ontoggle: (e) => { if (e.currentTarget.open) opened.add(key); else opened.delete(key); } }, top, ...rest);
      const check = (good, title, text, key, { link, fill = {}, bad, tech, more } = {}) => {
        if (good) return { good, el: h('span', { className: 'fine', title: text }, h('span', { className: 'lamp', 'aria-hidden': 'true' }), title) };
        const [what, worry, ...steps] = Object.entries(fill).reduce((all, [k, v]) => all.replaceAll(`{${k}}`, v), t(`why_${key}`)).split('|');
        return { good, el: fold(title, 'row dd1', h('summary', {}, h('span', { className: good === null ? 'lamp off' : 'lamp shut', 'aria-hidden': 'true' }), h('div', { className: 'what' }, h('b', {}, title), h('p', { className: 'soft' }, text)), icon('fold')),
          h('div', { className: 'why1' }, part(tech ? 'why_happened' : 'why_what', h('p', {}, what)), part(good === null ? 'why_need' : 'why_bad', h('p', {}, bad ?? worry)), steps.length ? part('why_do', h('ol', {}, steps.map((y) => h('li', {}, y)))) : null,
            tech ? fold(`${title}+`, 'tech1', h('summary', {}, t('why_tech')), h('pre', {}, tech)) : null, link || more ? h('div', { className: 'acts' }, link && h('a', { className: 'btn main', href: link[1], target: '_blank', rel: 'noreferrer' }, link[0]), more) : null)) };
      };
      const checks = (...all) => { const list = all.filter(Boolean); const good = list.filter((c) => c.good); return [h('div', { className: 'fines' }, good.map((c) => c.el)), ...list.filter((c) => !c.good).map((c) => c.el)]; };
      const last = x?.errors[0]; const c = charts(); const word = (k) => t(k === 'waiting' ? 'st_waitingTeam' : `st_${k}`);
      const graphs = h('div', { className: 'charts' }, c.days(t('ch_tickets'), c.perDay(data.tickets.map((y) => y.at))), c.meters(t('ch_status'), ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'].map((k) => [word(k), data.tickets.filter((y) => y.status === k).length])), x ? c.days(t('ch_errors'), c.perDay(x.errors.map((e) => e.at))) : null);
      const boss = state().team?.boss; const railway = boss ? ['Railway', 'https://railway.com/dashboard'] : null; const portal = boss ? [t('portal_discord'), 'https://discord.com/developers/applications'] : null;
      return [heading(t('myPortal'), button(t('s_tickets'), () => go('tickets'), open.length ? 'main' : '')), h('br'),
        !x && h('section', { className: 'card' }, h('h2', {}, count(open.length, 's_nOpen')), open.length ? open.slice(0, 5).map(row) : h('p', { className: 'soft' }, t('s_noneOpen'))),
        x && h('div', { className: 'stats wide' }, stat(t('portal_up'), ago(x.started)), stat(t('version'), x.version), stat(t('s_servers'), x.servers), stat(t('s_openTickets'), open.length)),
        data.switches?.some((y) => y.off) && h('div', { className: 'notice bad' }, h('p', {}, `${t('sw_now')}: ${data.switches.filter((y) => y.off).map((y) => tools.feature(y.id)).join(', ')}`), button(t('open'), () => go('switches'))),
        tools.isNew() && h('div', { className: 'notice' }, h('p', {}, t('trn_nudge').replace('{n}', data.trained.length).replace('{m}', tools.lessons())), button(t('trn_title'), () => go('training'))),
        data.people?.length ? chat.atWork() : null, graphs,
        x && h('section', { className: 'card' }, h('h2', {}, t('portal_checks')), checks(
          check(x.connected, t('portal_link'), `${t(x.connected ? 'portal_linkOn' : 'portal_linkOff')} ${t('portal_reconnects').replace('{n}', x.reconnects)}`, 'link', { link: ['Discord Status', 'https://discordstatus.com'] }),
          check(x.keepsData && (x.free === null || x.free > 100), t('portal_storage'), !x.keepsData ? t('portal_storageOff') : `${t('portal_storageOn').replace('{n}', x.data || '<1')}${x.free === null ? '' : ` ${t('portal_free').replace('{n}', x.free)}`}`, x.keepsData ? 'full' : 'storage', { link: railway }),
          x.files && x.keepsData ? check(!x.files.full, t('portal_files'), t(x.files.full ? 'portal_filesFull' : 'portal_filesOn').replace('{n}', x.files.used || '<1').replace('{m}', x.files.limit), 'files', { link: railway }) : null,
          check(!last, t('portal_errors'), last ? t('portal_errorsSome').replace('{n}', count(x.errors.length, 'portal_nErrors')).replace('{d}', when(last.at)) : t('portal_errorsNone'), last ? `err_${kindOf(last.text)}` : '', last ? { tech: last.text, bad: `${t(`why_is_${badness(last)}`)} ${last.n > 1 ? t('why_times').replace('{n}', last.n).replace('{d}', when(last.at)) : t('why_once').replace('{d}', when(last.at))}${x.errors.length > 1 ? ` ${t('why_latest')}` : ''}`, more: [button(t('why_all'), () => go('errors'), 'main'), boss ? button(t('portal_clear'), (e) => quick(e.currentTarget, 'clearerrors', {})) : null] } : {}),
          x.unavailable ? check(false, t('s_servers'), t('portal_away').replace('{n}', x.unavailable), 'away', { link: ['Discord Status', 'https://discordstatus.com'] }) : null,
          check(x.joins, t('portal_joins'), t(x.joins ? 'portal_joinsOn' : 'portal_joinsOff'), 'joins', { link: portal }),
          check(x.reads, t('portal_reads'), t(x.reads ? 'portal_readsOn' : 'portal_readsOff'), 'reads', { link: portal }),
          check(x.statuses, t('portal_statuses'), t(x.statuses ? 'portal_statusesOn' : 'portal_statusesOff'), 'statuses', { link: portal }),
          check(x.open, t('portal_open'), x.open ? `${t('portal_openOn')} ${state().address}/invite` : t('portal_openOff'), 'open', { link: portal }),
          check(x.signIn || null, t('portal_signIn'), t(x.signIn ? 'portal_signInOn' : 'portal_signInOff'), 'signIn', { link: portal, fill: { a: `${state().address}/auth/callback` } }),
          check(state().two?.on || null, t('app_title'), t(state().two?.on ? 'portal_signInOn' : 'portal_signInOff'), state().two?.possible ? 'two' : 'twoStorage', { more: state().two?.possible ? button(t('me'), () => go('me'), 'main') : null }),
          check(x.ai || null, t('portal_ai'), t(x.ai ? 'portal_aiOn' : 'portal_aiOff'), 'ai', { link: railway }))),
        x && h('details', { className: 'card' }, h('summary', {}, t('portal_tech')), h('dl', { className: 'facts' }, [
          [t('portal_started'), when(x.started)], [t('portal_updated'), x.updated ? when(x.updated) : t('portal_unknown')], [t('portal_memory'), `${x.memory} ${t('mb')}`], [t('portal_cpu'), `${x.cpu}${t('mb') === 'Mo' ? ' ' : ''}%`],
          [t('portal_commands'), x.commands], [t('portal_dms'), x.dms], [t('statTimers'), x.timers], ...(x.free === null ? [] : [[t('portal_storage'), t('portal_free').replace('{n}', x.free)]]), ...(x.files ? [[t('portal_files'), `${x.files.used || '<1'} / ${x.files.limit} ${t('mb')}`]] : []), ['Node.js', x.node], ['discord.js', x.library],
        ].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))), boss && h('div', { className: 'acts' }, h('a', { className: 'btn', href: railway[1], target: '_blank', rel: 'noreferrer' }, railway[0]), h('a', { className: 'btn', href: portal[1], target: '_blank', rel: 'noreferrer' }, portal[0])))];
    },
    tickets() {
      if (!data?.dev) return [heading(t('s_tickets')), h('p', {}, t('loading'))];
      const box = h('div', { className: 'queue' }); const lines = (x) => phone.small() ? phone.row(x, () => openTicket(x), [betaTag(x), x.mine ? h('span', { className: 'tag' }, t('s_yours')) : null]) : h('button', { type: 'button', className: 'ticket', 'aria-current': String(x.id === chosen), onclick: () => openTicket(x) },
        h('b', {}, `${x.id}. ${x.handle}`, x.fresh && h('span', { className: 'badge' }, t('s_fresh'))), placeOf(x) ? h('small', {}, placeOf(x)) : null, h('span', { className: 'soft' }, x.messages.findLast((m) => !m.auto).text), h('small', {}, betaTag(x), chip(x), tools.timer(x) ?? '', x.assignee ? h('span', { className: 'tag' }, chat.name(x.assignee)) : null, x.rating && tools.starsOf(x.rating.stars)));
      // Searches tickets, and the closing notes of tickets that are gone.
      const show = () => {
        const q = plain(query.trim()); const has = (...texts) => plain(texts.filter(Boolean).join(' ')).includes(q);
        const list = q ? data.tickets.filter((x) => has(String(x.id), x.handle, x.userName, x.guildName, ...x.messages.map((m) => m.text), ...x.notes.map((n) => n.text))) : ['resolved', 'closed', 'all'].includes(tab) ? only(data.tickets, tab) : byWait(only(data.tickets, tab));
        const notes = data.lessons.filter((n) => !q || has(String(n.id), n.note));
        box.replaceChildren(...(list.length ? list.map(lines) : [h('p', { className: 'soft none' }, t('st_noneHere'))]),
          h('details', { className: 'answers', open: Boolean(q && notes.length) }, h('summary', {}, `${t('note_all')} (${notes.length})`), notes.length ? notes.slice(0, 50).map((n) => h('p', {}, `${n.id}. ${t(`s_${n.kind}`)} · ${n.by} · ${when(n.at)}: ${n.note}`)) : h('p', {}, t('note_none'))));
      };
      const search = h('input', { id: 't-find', type: 'search', value: query, placeholder: t('st_find'), 'aria-label': t('st_find'), autocomplete: 'off', oninput: (e) => { query = e.target.value; show(); } });
      const kind = select('t-tab', filters(data.tickets, tab), tab); kind.setAttribute('aria-label', t('st_filter')); kind.onchange = () => { tab = kind.value; query = ''; kind.blur(); redraw(); };
      show();
      const top = phone.small()
        ? [h('div', { className: 'pairOf' }, h('h1', {}, t('s_tickets')), h('button', { type: 'button', className: 'round', 'aria-label': t('st_find'), 'aria-expanded': String(finding), onclick: () => { finding = !finding; query = ''; redraw(); if (finding) document.getElementById('t-find')?.focus(); } }, icon(finding ? 'close' : 'search'))),
          finding ? search : null, pick(data.tickets, tab, (s) => { tab = s; query = ''; })]
        : [h('div', { className: 'pairOf' }, h('h1', {}, t('s_tickets')), kind), search];
      const x = data.tickets.find((y) => y.id === chosen && !y.mine); if (!x || !talking) chat.within(null);
      return [h('div', { className: x && reading ? 'teams tickets open' : 'teams tickets' }, h('div', { className: 'mates' }, h('div', { className: 'listHead' }, top), box),
        x ? reader(x) : h('section', { className: 'conversation' }, h('p', { className: 'soft none' }, t('k_pickOne'))))];
    },
    servers() {
      if (!data?.servers) return [heading(t('s_servers')), h('p', {}, t('loading'))];
      return [heading(t('s_servers')), h('p', { className: 'soft' }, t('s_serversHelp')), h('br'), reviewCard(), h('section', { className: 'card' }, data.servers.map((s) => h('div', { className: 'row' }, serverPic(s.name, s.icon, 'sign1'), h('div', { className: 'what' }, h('b', {}, s.name), betaTag(s), s.mine ? h('span', { className: 'tag' }, t('s_yours')) : s.status ? h('span', { className: s.status === 'on' ? 'tag good' : s.status === 'refused' ? 'tag shut' : 'tag' }, t(`s_st_${s.status}`)) : null, s.waiting && h('span', { className: 'tag time' }, t('rv_st_open')), s.status === 'on' && s.level && !s.mine ? h('span', { className: 'tag' }, t(`lvl_${s.level}`)) : null,
        s.beta && h('small', {}, t('bt_tried').replace('{a}', s.beta.done).replace('{b}', s.beta.of)), h('small', {}, `${s.members} ${t('members')}${s.status === 'on' && !s.mine ? ` · ${t('until')} ${when(s.until)}` : ''}`), h('small', {}, s.mine && s.backup.last ? t('s_lastBackup').replace('{d}', when(s.backup.last)) : backupText(s.backup, s.status))),
      h('div', { className: 'acts' }, state().team?.lead && button(t(s.beta ? 'bt_remove' : 'bt_add'), (e) => quick(e.currentTarget, 'beta', { guildId: s.id, on: !s.beta })), button(`${t('pn_button')}${s.notes?.length ? ` (${s.notes.length})` : ''}`, () => tools.notesDialog(s)), s.mine || s.status === 'on' ? button(t('open'), () => choose(s.id), 'main') : s.status === 'asked' || s.waiting ? null : button(t('s_ask'), () => askDialog(s))))))];
    },
    // The devs, and what they did. Only for the person who runs Haki.
    devs() {
      if (!data?.devs) return [heading(t('devs')), h('p', {}, t('loading'))];
      const { list, log, possible } = data.devs;
      return [heading(t('devs'), possible && button(t('devs_add'), () => devDialog(), 'main')), h('p', { className: 'soft' }, t('devs_help')), h('br'),
        !possible && h('div', { className: 'notice' }, t('two_storageDev')),
        h('section', { className: 'card' }, h('h2', {}, t('devs_team')), list.length ? list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, x.staff ?? x.name), h('span', { className: 'tag' }, t('s_tickets')), h('span', { className: 'tag' }, x.job ? t(`job_${x.job}`) : position(x.title ?? 'Dev')), x.can.servers && h('span', { className: 'tag time' }, t(`lvl_${x.level}`)), RIGHTS.filter((r) => x.can[r]).map((r) => h('span', { className: 'tag time' }, t(`devs_tag_${r}`))), x.two && h('span', { className: 'tag' }, t('app_tag')), h('span', { className: x.trained >= tools.lessons() ? 'tag good' : 'tag' }, `${t('trn_title')} ${x.trained}/${tools.lessons()}`),
          x.score && h('small', {}, tools.score(x.score)),
          h('small', {}, x.last ? t('devs_last').replace('{d}', when(x.last)) : t('devs_never'))), h('div', { className: 'acts' }, button(t('edit'), () => devDialog(x))))) : h('p', { className: 'soft' }, t('devs_none'))),
        possible && codesCard(),
        h('section', { className: 'card' }, h('label', { className: 'check' }, h('input', { type: 'checkbox', id: 'd-auto', checked: data.auto, onchange: (e) => quick(e.currentTarget, 'auto', { on: e.currentTarget.checked }) }), t('sh_auto')), h('p', { className: 'soft' }, t('sh_autoText'))),
        h('section', { className: 'card' }, h('h2', {}, t('devs_log')), log.length ? h('div', {}, log.map(tools.line), h('br'), button(t('ac_more'), () => go('activity'))) : h('p', { className: 'soft' }, t('devs_logNone')))];
    },
    // Every version of Haki. Only for the person who runs it.
    updates() {
      if (!past) fetch('/api/support/updates').then((r) => (r.ok ? r.json() : null)).then((r) => { if (r) { past = r; if (!isDialogOpen()) redraw(); } }).catch(() => {});
      if (!past) return [heading(t('up_title')), h('p', {}, t('loading'))];
      const lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';
      return [heading(t('up_title')), h('p', { className: 'soft' }, t('up_help').replace('{n}', past.list.length)), h('br'),
        ...past.list.map(({ version, at, [lang]: [title, ...changes] }) => h('section', { className: 'card' }, h('h2', {}, `${version.replace(/\.0$/, '')} · ${title} `, version === past.version && h('span', { className: 'tag good' }, t('up_now'))), h('p', { className: 'soft' }, when(new Date(at).getTime())), h('ul', { className: 'plain' }, changes.map((c) => h('li', {}, c)))))];
    },
    me() {
      return [heading(t('me')), nameCard(), positionCard(), h('section', { className: 'card stack' }, h('h2', {}, t('rt_yours')), h('p', {}, tools.score(data?.score))), loginCard(), account().devices(), account().card()];
    },
    errors() {
      const list = data?.health?.errors;
      return [heading(t('portal_errors'), list?.length && state().team?.boss ? button(t('portal_clear'), (e) => quick(e.currentTarget, 'clearerrors', {})) : null), h('p', { className: 'soft' }, t('portal_errorsHelp')), h('br'),
        h('section', { className: 'card' }, !list ? h('p', {}, t('loading')) : list.length ? list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, when(x.at)), x.crash && h('span', { className: 'tag shut' }, t('portal_crash')), x.n > 1 && h('span', { className: 'tag' }, `×${x.n}`), h('pre', {}, x.text)))) : h('p', { className: 'soft' }, t('portal_errorsNone')))];
    },
  };
}
