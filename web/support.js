import { FAQ } from '/faq-text.js';

// The Support page, and the page of the person who runs Havi.
export function supportPages({ h, charts, t, button, field, select, heading, when, count, toast, post, call, openForm, guild, go, choose, redraw, isDialogOpen, state, account }) {
  let data = null; let tab = 'active'; let mineTab = 'active'; let query = ''; let past = null;
  const STATUSES = ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'];
  const TONE = { open: 'time', progress: 'time', waiting: 'shut', escalated: 'shut', resolved: 'good', closed: '' };
  const over = (x) => ['resolved', 'closed'].includes(x.status);
  // The team reads "Waiting for them", the person reads "Waiting for you".
  const statusName = (status, mine) => t(status === 'waiting' && !mine ? 'st_waitingTeam' : `st_${status}`);
  const chip = (x) => h('span', { className: `tag ${TONE[x.status]}` }, statusName(x.status, x.mine));
  const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const refresh = async () => {
    try { const res = await fetch('/api/support'); if (res.ok) data = await res.json(); } catch { /* load() reports a stopped bot */ }
  };
  const send = async (what, body) => { const r = await post(`/api/support/${what}`, body); await refresh(); redraw(); return r; };
  const quick = async (el, what, body) => { el.disabled = true; try { await send(what, body); toast(t('done')); } catch (e) { toast(e.message); } finally { el.disabled = false; } };
  const ago = (ms) => { const m = Math.max(0, Math.floor((Date.now() - ms) / 60_000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} ${t('days')}`; };
  // The positions Havi starts with are translated. One that someone typed stays as it is.
  const POSITIONS = { 'Founder, Owner & Dev': 'pos_boss', Dev: 'pos_dev' };
  const position = (title) => (Object.hasOwn(POSITIONS, title) ? t(POSITIONS[title]) : title);
  const typed = (value, was) => (value === position(was) ? was : value);
  const kinds = () => ['question', 'problem', 'request'].map((k) => [k, t(`s_${k}`)]);

  function newTicket() {
    const kind = select('f-kind', kinds(), 'question');
    const text = h('textarea', { id: 'f-text', rows: 7, maxLength: 2000, required: true, placeholder: t('s_placeholder') });
    let sent;
    openForm(t('s_new'), [field(t('s_kind'), kind), field(t('message'), text), h('p', { className: 'soft' }, `${t('s_privacy')}${data?.ai ? ` ${t('s_privacyAi')}` : ''}`)], t('s_send'),
      async () => { sent = await send('open', { kind: kind.value, text: text.value, guildId: guild()?.id, lang: document.documentElement.lang }); }, false, () => t(sent.told ? 'sent' : 'sentQuiet').replace('{n}', sent.id));
  }

  function openTicket(x) {
    if (x.fresh) post('/api/support/see', { id: x.id }).then(refresh).then(() => { if (!isDialogOpen()) redraw(); }).catch(() => {});
    const text = h('textarea', { id: 'f-text', rows: 4, maxLength: 2000, required: true });
    const dev = data.dev && !x.mine; const boss = state().team?.boss;
    const talk = h('div', { className: 'talk' }, x.messages.map((m) => h('div', { className: m.auto ? 'said dev auto' : m.dev ? 'said dev' : 'said' }, h('b', {}, m.by), (m.title || m.auto) && h('span', { className: 'tag' }, m.title ? position(m.title) : t('st_auto')), h('small', {}, when(m.at)), h('p', {}, m.auto ? t('s_auto').replace('{n}', x.id) : m.text))));
    const steps = h('ol', { className: 'steps', 'aria-label': t('st_history') }, x.steps.slice(-6).map((s) => h('li', {}, `${statusName(s.status, x.mine)} · ${when(s.at)}`)));
    const close = () => document.getElementById('dialog').close();
    const set = (status) => async (e) => { const el = e.currentTarget; el.disabled = true; try { await send('status', { id: x.id, status }); close(); toast(t('done')); } catch (err) { toast(err.message); el.disabled = false; } };
    const next = select('f-status', [['waiting', t('st_waitingTeam')], ['progress', t('st_progress')]], 'waiting');
    const draft = async (e) => { const el = e.currentTarget; el.disabled = true; el.textContent = t('ai_thinking'); try { text.value = (await post('/api/support/suggest', { id: x.id })).text; text.focus(); } catch (err) { toast(err.message); } finally { el.disabled = false; el.textContent = t('ai_suggest'); } };
    const inside = (title, list) => (list?.length ? h('div', { className: 'inside' }, h('b', {}, title), list.map((n) => h('p', {}, n))) : null);
    const top = [h('p', { className: 'soft' }, dev ? `${[x.userName, x.guildName].filter(Boolean).join(' · ')} ` : `${t('st_now')} `, chip(x)), steps, talk,
      dev ? inside(t('note_team'), x.notes.map((n) => `${n.by} (${t(`note_${n.kind}`)}): ${n.text}`)) : null, dev ? inside(t('note_similar'), x.similar?.map((n) => `${n.id}. ${n.note}`)) : null];
    const acts = h('div', { className: 'acts' }, ...(dev ? [state().team?.ai && !over(x) && button(t('ai_suggest'), draft), x.status === 'open' && button(t('st_take'), set('progress')), !boss && !over(x) && x.status !== 'escalated' && button(t('st_escalate'), () => { close(); escalateDialog(x); }),
      !over(x) && button(t('st_finish'), () => { close(); finishDialog(x); }), over(x) && button(t('st_reopen'), set('open')), x.guildId && data.servers && button(t('s_server'), () => { close(); go('servers'); })] : [x.status !== 'closed' && button(t('s_close'), set('closed'))]).filter(Boolean));
    const title = `${t('s_ticket')} ${x.id}: ${t(`s_${x.kind}`)}`;
    if (x.status === 'closed') openForm(title, [...top, h('p', { className: 'soft' }, t('st_isClosed')), acts].filter(Boolean), dev ? t('two_done') : t('s_new'), async () => {}, false, () => { if (!dev) setTimeout(newTicket); return ''; });
    else {
      let told;
      openForm(title, [...top, field(t('s_answer'), text), dev && (x.status !== 'escalated' || boss) ? field(t('st_after'), next) : null, x.status === 'resolved' ? h('p', { className: 'soft' }, t('s_reopens')) : null, acts].filter(Boolean),
        t('s_send'), async () => { told = (await send('reply', { id: x.id, text: text.value, status: next.value })).told; }, false, () => t(told ? 's_answered' : 's_answeredQuiet'));
    }
    talk.scrollTop = talk.scrollHeight;
  }
  function escalateDialog(x) {
    const note = h('textarea', { id: 'f-note', rows: 4, maxLength: 1000, required: true });
    let told;
    openForm(`${t('st_escalate')}: ${t('s_ticket')} ${x.id}`, [h('p', {}, t('st_escalateText')), field(t('st_escalateNote'), note)], t('st_escalate'), async () => { told = (await send('escalate', { id: x.id, note: note.value })).told; }, false, () => t(told ? 'st_escalated2' : 'done'));
  }
  function finishDialog(x) {
    const status = select('f-status', [['resolved', t('st_resolvedLong')], ['closed', t('st_closedLong')]], 'resolved');
    const note = h('textarea', { id: 'f-note', rows: 4, maxLength: 1000 });
    openForm(`${t('st_finish')}: ${t('s_ticket')} ${x.id}`, [field(t('st_as'), status), field(t('note_label'), note), h('p', { className: 'soft' }, `${t('note_help')}${data.ai ? ` ${t('note_ai')}` : ''}`)], t('st_finish'), () => send('status', { id: x.id, status: status.value, note: note.value }));
  }

  const row = (x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, `${x.id}. ${t(`s_${x.kind}`)}`), chip(x), x.fresh && h('span', { className: 'tag shut' }, t('s_fresh')),
    h('small', {}, [data.dev && !x.mine ? [x.userName, x.guildName].filter(Boolean).join(', ') : null, when(x.updated)].filter(Boolean).join(' · ')), h('small', {}, x.messages.findLast((m) => !m.auto).text)),
  h('div', { className: 'acts' }, button(t('open'), () => openTicket(x))));
  // One button for each status, with how many tickets have it.
  const pick = (list, current, change, mine) => h('div', { className: 'tabs', role: 'group', 'aria-label': t('st_filter') }, ['active', ...STATUSES, 'all'].map((s) => {
    const n = list.filter((x) => s === 'all' || (s === 'active' ? !over(x) : x.status === s)).length;
    return ['active', 'all', current].includes(s) || n ? h('button', { type: 'button', 'aria-pressed': String(s === current), onclick: () => { change(s); redraw(); } }, `${s === 'active' ? t('st_active') : s === 'all' ? t('st_all') : statusName(s, mine)} ${n}`) : null;
  }).filter(Boolean));
  const only = (list, s) => list.filter((x) => s === 'all' || (s === 'active' ? !over(x) : x.status === s));

  // Allowing access, with a backup as the first choice.
  function allowDialog() {
    const days = select('f-days', [['1', t('s_day1')], ['3', t('s_day3')], ['7', t('s_day7')]], '1');
    const backup = h('input', { id: 'f-backup', type: 'checkbox', checked: true });
    const warn = h('p', { className: 'notice bad', hidden: true }, t('s_noBackupWarn'));
    backup.onchange = () => { warn.hidden = backup.checked; };
    openForm(t('s_allowTitle'), [h('p', {}, t('s_allowText')), h('p', { className: 'notice' }, t('s_stay')), h('label', { className: 'check' }, backup, t('s_backupFirst')), warn, h('p', { className: 'soft' }, t('s_limits')), field(t('s_howLong'), days)], t('s_allow'),
      () => call('allow', { days: Number(days.value), backup: backup.checked }));
  }
  const accessCard = (s) => {
    if (!s) return null;
    const act = (el, action) => { el.disabled = true; call(action, {}).then(() => toast(t('done')), (e) => toast(e.message)).finally(() => { el.disabled = false; }); };
    return h('section', { className: 'card stack' }, h('h2', {}, t('s_accessTitle')),
      h('p', { className: 'soft' }, t(`s_is_${s.status}`).replace('{d}', s.until ? when(s.until) : '').replace('{b}', s.by ?? '').replace('{w}', s.who ?? 'Havi Dev')),
      ['asked', 'on'].includes(s.status) ? h('p', { className: 'result' }, h('b', {}, `${t('s_reason')} `), s.reason) : null,
      h('div', { className: 'acts' }, s.status === 'asked' && button(t('s_allowOpen'), allowDialog, 'main'), s.status === 'asked' && button(t('s_refuse'), (e) => act(e.currentTarget, 'refuse')), s.status === 'on' && button(t('s_end'), (e) => act(e.currentTarget, 'endsupport'), 'danger')),
      s.log.length ? h('details', {}, h('summary', {}, `${t('s_log')} (${s.log.length})`), s.log.map((l) => h('div', { className: 'line' }, `${when(l.at)} · ${l.who && l.who !== 'Havi Dev' ? `${l.who} · ` : ''}${t(`did_${l.action}`)}${l.what ? `: ${l.what}` : ''}`))) : null);
  };

  const RIGHTS = ['servers', 'status', 'ai'];
  function devDialog(dev) {
    const who = h('input', { id: 'f-who', required: true, maxLength: 40, autocomplete: 'off', spellcheck: false });
    const boxes = RIGHTS.map((r) => h('input', { type: 'checkbox', id: `f-${r}`, checked: dev?.can[r] ?? false }));
    const can = () => Object.fromEntries(RIGHTS.map((r, i) => [r, boxes[i].checked]));
    const shown = h('input', { id: 'f-shown', maxLength: 32, required: true, value: dev?.shown ?? dev?.name ?? '' }); const title = h('input', { id: 'f-title', maxLength: 60, required: true, value: position(dev?.title ?? 'Dev') });
    let made;
    openForm(dev ? dev.name : t('devs_add'), [
      dev ? null : field(t('devs_who'), who), dev ? null : h('p', { className: 'soft' }, t('devs_whoHelp')), dev ? field(t('pos_name'), shown) : null, dev ? field(t('pos_title'), title) : null, h('p', {}, t('devs_always')),
      ...RIGHTS.map((r, i) => h('div', {}, h('label', { className: 'check' }, boxes[i], t(`devs_can_${r}`)), h('p', { className: 'soft' }, t(`devs_canText_${r}`)))),
      dev && button(t('devs_reset'), async (e) => { const el = e.currentTarget; el.disabled = true; try { const r = await send('devreset', { id: dev.id, lang: document.documentElement.lang }); document.getElementById('dialog').close(); toast(t(r.told ? 'devs_resetDone' : 'devs_resetQuiet').replace('{n}', r.name)); } catch (err) { toast(err.message); el.disabled = false; } }),
      dev && button(t('devs_remove'), async (e) => { const el = e.currentTarget; el.disabled = true; try { await send('devremove', { id: dev.id }); document.getElementById('dialog').close(); toast(t('devs_removed').replace('{n}', dev.name)); } catch (err) { toast(err.message); el.disabled = false; } }, 'danger'),
    ].filter(Boolean), t(dev ? 'save' : 'devs_addDo'), async () => { made = await send(dev ? 'devchange' : 'devadd', { id: dev?.id, who: who.value, can: can(), shown: shown.value, title: typed(title.value, dev?.title ?? 'Dev'), lang: document.documentElement.lang }); }, false,
    () => (dev ? t('done') : t(made.told ? 'devs_added' : 'devs_addedQuiet').replace('{n}', made.name)));
  }

  // The password of someone on the team.
  function passwordCard() {
    const own = state().team?.login;
    if (!own) return null;
    const input = (id, kind) => h('input', { id, type: 'password', required: true, autocomplete: kind, maxLength: 128, ...(kind === 'new-password' ? { minLength: 12 } : {}) });
    const change = () => {
      const old = input('f-old', 'current-password'); const next = input('f-next', 'new-password'); const again = input('f-again', 'new-password');
      openForm(t('pass_change'), [field(t('pass_old'), old), field(t('pass_next'), next), field(t('pass_again'), again), h('p', { className: 'soft' }, t('pass_lost'))], t('save'),
        async () => { if (next.value !== again.value) throw new Error(t('pass_differ')); await post('/api/password', { password: old.value, next: next.value }); }, false, () => t('pass_changed'));
    };
    return h('section', { className: 'card stack' }, h('h2', {}, t('pass_title')), h('p', {}, h('code', { className: 'key' }, own.login)), h('p', { className: own.expired ? 'notice bad' : 'soft' }, t(own.expired ? 'pass_over' : 'pass_until').replace('{d}', when(own.until))), own.made && !own.expired ? h('p', { className: 'notice' }, t('pass_made')) : null, h('p', { className: 'soft' }, t('pass_notMail')), h('div', { className: 'acts' }, button(t('pass_change'), change, own.expired || own.made ? 'main' : '')));
  }

  // How the person who runs Havi appears in tickets.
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
    let sent;
    openForm(`${t('s_ask')}: ${server.name}`, [h('p', {}, t('s_askText')), field(t('s_reason'), reason)], t('s_askSend'), async () => { sent = await send('ask', { guildId: server.id, reason: reason.value }); }, false, () => t(sent.told ? 's_asked' : 's_askedQuiet'));
  }
  // Only talks about a visit when there is one.
  const backupText = (b, status = 'on') => (b.own ? t('s_ownBackup').replace('{d}', when(b.own)) : b.last ? t(['on', 'asked'].includes(status) ? 's_autoBackup' : 's_lastBackup').replace('{d}', when(b.last)) : t('s_noBackup'));

  // Two-factor sign-in comes first, because the portal reaches other people's servers.
  const locked = () => [heading(t('myPortal')), h('div', { className: 'notice' }, t('two_portal')), account().card()];

  let draftText = '';
  return {
    refresh, data: () => data,
    openById(id) { const x = data?.tickets.find((y) => y.id === id); if (x) openTicket(x); },
    // The team's own chat.
    chat() {
      if (data?.locked) return locked();
      if (!data?.chat) return [heading(t('chat')), h('p', {}, t('loading'))];
      const talk = h('div', { className: 'talk tall' }, data.chat.length ? data.chat.map((m) => h('div', { className: m.mine ? 'said dev' : 'said' }, h('b', {}, m.by), h('span', { className: 'tag' }, position(m.title)), h('small', {}, when(m.at)),
        (m.mine || state().team?.boss) && h('button', { type: 'button', className: 'x', title: t('chat_delete'), 'aria-label': t('chat_delete'), onclick: (e) => quick(e.currentTarget, 'unsay', { id: m.id }) }, '×'), h('p', {}, m.text))) : h('p', { className: 'soft' }, t('chat_none')));
      const text = h('textarea', { id: 'team-text', rows: 3, maxLength: 2000, required: true, value: draftText, placeholder: t('chat_write'), 'aria-label': t('chat_write'), oninput: (e) => { draftText = e.target.value; } });
      const form = h('form', { onsubmit: async (e) => { e.preventDefault(); const old = draftText; draftText = ''; try { await send('say', { text: text.value }); document.getElementById('team-text')?.focus(); } catch (err) { draftText = old; toast(err.message); redraw(); } } }, text, h('div', { className: 'end' }, h('button', { type: 'submit', className: 'main' }, t('s_send'))));
      text.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
      requestAnimationFrame(() => { talk.scrollTop = talk.scrollHeight; });
      return [heading(t('chat')), h('p', { className: 'soft' }, t('chat_help')), h('br'), h('section', { className: 'card stack' }, talk, form)];
    },
    // Shown at the top of every page while it matters.
    notice(g) {
      const s = g?.support;
      if (g?.guest) return h('div', { className: s.backup.own ? 'notice' : 'notice bad' }, h('p', {}, `${t('s_guest').replace('{g}', g.name).replace('{d}', when(s.until))} ${backupText(s.backup)}`), button(t('s_leave'), (e) => quick(e.currentTarget, 'leave', { guildId: g.id }), 'btn'));
      if (!s || !['asked', 'on'].includes(s.status)) return null;
      return h('div', { className: 'notice' }, h('p', {}, t(`s_is_${s.status}`).replace('{d}', s.until ? when(s.until) : '').replace('{b}', s.by ?? '').replace('{w}', s.who ?? 'Havi Dev')), button(t('s_look'), () => go('support'), 'btn'));
    },
    support(g) {
      const mine = data?.tickets.filter((x) => x.mine);
      return [heading(t('support'), button(t('s_new'), newTicket, 'main')), h('p', { className: 'soft' }, t('s_help')), h('br'), g && !g.guest ? accessCard(g.support) : null,
        h('section', { className: 'card' }, h('h2', {}, t('s_mine')), !data ? h('p', {}, t('loading')) : mine.length ? [pick(mine, mineTab, (x) => { mineTab = x; }, true), ...only(mine, mineTab).map(row), only(mine, mineTab).length ? null : h('p', { className: 'soft' }, t('st_noneHere'))].filter(Boolean) : h('p', { className: 'soft' }, t('s_none'))),
        h('section', { className: 'card answers' }, h('h2', {}, t('faq')), FAQ[document.documentElement.lang === 'fr' ? 'fr' : 'en'].map(([q, a]) => h('details', {}, h('summary', {}, q), h('p', {}, a))))];
    },
    // The portal: an overview, the tickets, the servers and the errors.
    dev() {
      const x = data?.health;
      if (data?.locked) return locked();
      if (!data?.dev) return [heading(t('myPortal')), h('p', {}, t('loading'))];
      const open = data.tickets.filter((y) => !over(y));
      const stat = (label, value) => h('div', {}, h('b', {}, String(value)), label);
      // What is fine needs no explanation: it shows only its name.
      const check = (good, title, text, link) => ({ good, el: good ? h('span', { className: 'fine', title: text }, h('span', { className: 'lamp', 'aria-hidden': 'true' }), title) : h('div', { className: 'row' }, h('span', { className: good === null ? 'lamp off' : 'lamp shut', 'aria-hidden': 'true' }), h('div', { className: 'what' }, h('b', {}, title), h('p', { className: 'soft' }, text)), link && h('div', { className: 'acts' }, h('a', { className: 'btn', href: link[1], target: '_blank', rel: 'noreferrer' }, link[0]))) });
      const checks = (...all) => { const list = all.filter(Boolean); const good = list.filter((c) => c.good); return [h('div', { className: 'fines' }, good.map((c) => c.el)), ...list.filter((c) => !c.good).map((c) => c.el)]; };
      const c = charts(); const word = (k) => t(k === 'waiting' ? 'st_waitingTeam' : `st_${k}`);
      const graphs = h('div', { className: 'charts' }, c.days(t('ch_tickets'), c.perDay(data.tickets.map((y) => y.at))), c.meters(t('ch_status'), ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'].map((k) => [word(k), data.tickets.filter((y) => y.status === k).length])), x ? c.days(t('ch_errors'), c.perDay(x.errors.map((e) => e.at))) : null);
      const boss = state().team?.boss; const railway = boss ? ['Railway', 'https://railway.com/dashboard'] : null; const portal = boss ? [t('portal_discord'), 'https://discord.com/developers/applications'] : null;
      return [heading(t('myPortal'), button(t('s_tickets'), () => go('tickets'), open.length ? 'main' : '')), h('br'),
        !x && h('section', { className: 'card' }, h('h2', {}, count(open.length, 's_nOpen')), open.length ? open.slice(0, 5).map(row) : h('p', { className: 'soft' }, t('s_noneOpen'))),
        x && h('div', { className: 'stats wide' }, stat(t('portal_up'), ago(x.started)), stat(t('version'), x.version), stat(t('s_servers'), x.servers), stat(t('s_openTickets'), open.length)),
        graphs,
        x && h('section', { className: 'card' }, h('h2', {}, t('portal_checks')), checks(
          check(x.connected, t('portal_link'), `${t(x.connected ? 'portal_linkOn' : 'portal_linkOff')} ${t('portal_reconnects').replace('{n}', x.reconnects)}`),
          check(x.keepsData && (x.free === null || x.free > 100), t('portal_storage'), !x.keepsData ? t('portal_storageOff') : `${t('portal_storageOn').replace('{n}', x.data || '<1')}${x.free === null ? '' : ` ${t('portal_free').replace('{n}', x.free)}`}`, x.keepsData ? null : railway),
          check(x.errors.length === 0, t('portal_errors'), x.errors.length ? t('portal_errorsSome').replace('{n}', count(x.errors.length, 'portal_nErrors')).replace('{d}', when(x.errors[0].at)) : t('portal_errorsNone')),
          x.unavailable ? check(false, t('s_servers'), t('portal_away').replace('{n}', x.unavailable)) : null,
          check(x.joins, t('portal_joins'), t(x.joins ? 'portal_joinsOn' : 'portal_joinsOff'), x.joins ? null : portal),
          check(x.open, t('portal_open'), x.open ? `${t('portal_openOn')} ${state().address}/invite` : t('portal_openOff'), x.open ? null : portal),
          check(x.signIn || null, t('portal_signIn'), x.signIn ? t('portal_signInOn') : t('portal_signInOff').replace('{a}', `${state().address}/auth/callback`), x.signIn ? null : portal),
          check(state().two?.on || false, t('two_title'), t(state().two?.on ? 'portal_signInOn' : state().two?.possible ? 'two_offNow' : 'two_storageDev')),
          check(x.ai || null, t('portal_ai'), t(x.ai ? 'portal_aiOn' : 'portal_aiOff')))),
        x && h('details', { className: 'card' }, h('summary', {}, t('portal_tech')), h('dl', { className: 'facts' }, [
          [t('portal_started'), when(x.started)], [t('portal_updated'), x.updated ? when(x.updated) : t('portal_unknown')], [t('portal_memory'), `${x.memory} ${t('mb')}`], [t('portal_cpu'), `${x.cpu}${t('mb') === 'Mo' ? ' ' : ''}%`],
          [t('portal_commands'), x.commands], [t('portal_dms'), x.dms], [t('statTimers'), x.timers], ['Node.js', x.node], ['discord.js', x.library],
        ].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))), boss && h('div', { className: 'acts' }, h('a', { className: 'btn', href: railway[1], target: '_blank', rel: 'noreferrer' }, railway[0]), h('a', { className: 'btn', href: portal[1], target: '_blank', rel: 'noreferrer' }, portal[0])))];
    },
    tickets() {
      if (data?.locked) return locked();
      if (!data?.dev) return [heading(t('s_tickets')), h('p', {}, t('loading'))];
      const box = h('div', {});
      // Searches tickets, and the closing notes of tickets that are gone.
      const show = () => {
        const q = plain(query.trim()); const has = (...texts) => plain(texts.filter(Boolean).join(' ')).includes(q);
        const list = q ? data.tickets.filter((x) => has(String(x.id), x.userName, x.guildName, ...x.messages.map((m) => m.text), ...x.notes.map((n) => n.text))) : only(data.tickets, tab);
        const notes = data.lessons.filter((n) => !q || has(String(n.id), n.note));
        box.replaceChildren(h('section', { className: 'card' }, list.length ? list.map(row) : h('p', { className: 'soft' }, t('st_noneHere'))),
          h('details', { className: 'card answers', open: Boolean(q && notes.length) }, h('summary', {}, `${t('note_all')} (${notes.length})`), notes.length ? notes.slice(0, 50).map((n) => h('p', {}, `${n.id}. ${t(`s_${n.kind}`)} · ${n.by} · ${when(n.at)}: ${n.note}`)) : h('p', {}, t('note_none'))));
      };
      const search = h('input', { id: 't-find', type: 'search', value: query, placeholder: t('st_find'), 'aria-label': t('st_find'), autocomplete: 'off', oninput: (e) => { query = e.target.value; show(); } });
      show();
      return [heading(t('s_tickets')), pick(data.tickets, tab, (x) => { tab = x; query = ''; }), search, h('br'), h('br'), box];
    },
    servers() {
      if (data?.locked) return locked();
      if (!data?.servers) return [heading(t('s_servers')), h('p', {}, t('loading'))];
      return [heading(t('s_servers')), h('p', { className: 'soft' }, t('s_serversHelp')), h('br'), h('section', { className: 'card' }, data.servers.map((s) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, s.name), s.mine ? h('span', { className: 'tag' }, t('s_yours')) : s.status ? h('span', { className: s.status === 'on' ? 'tag good' : s.status === 'refused' ? 'tag shut' : 'tag' }, t(`s_st_${s.status}`)) : null,
        h('small', {}, `${s.members} ${t('members')}${s.status === 'on' && !s.mine ? ` · ${t('until')} ${when(s.until)}` : ''}`), h('small', {}, s.mine && s.backup.last ? t('s_lastBackup').replace('{d}', when(s.backup.last)) : backupText(s.backup, s.status))),
      h('div', { className: 'acts' }, s.mine || s.status === 'on' ? button(t('open'), () => choose(s.id), 'main') : s.status === 'asked' ? null : button(t('s_ask'), () => askDialog(s))))))];
    },
    // The devs, and what they did. Only for the person who runs Havi.
    devs() {
      if (data?.locked) return locked();
      if (!data?.devs) return [heading(t('devs')), h('p', {}, t('loading'))];
      const { list, log, possible } = data.devs;
      return [heading(t('devs'), possible && button(t('devs_add'), () => devDialog(), 'main')), h('p', { className: 'soft' }, t('devs_help')), h('br'),
        !possible && h('div', { className: 'notice' }, t('two_storageDev')),
        h('section', { className: 'card' }, h('h2', {}, t('devs_team')), list.length ? list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, x.name), h('span', { className: 'tag' }, t('s_tickets')), RIGHTS.filter((r) => x.can[r]).map((r) => h('span', { className: 'tag time' }, t(`devs_tag_${r}`))), !x.two && h('span', { className: 'tag shut' }, t('devs_noTwo')),
          h('small', {}, x.last ? t('devs_last').replace('{d}', when(x.last)) : t('devs_never'))), h('div', { className: 'acts' }, button(t('edit'), () => devDialog(x))))) : h('p', { className: 'soft' }, t('devs_none'))),
        h('section', { className: 'card' }, h('h2', {}, t('devs_log')), log.length ? log.map((l) => h('div', { className: 'line' }, `${when(l.at)} · ${l.by} · ${t(`devs_did_${l.what}`)}${l.detail ? ` ${l.detail.replace(/: ([a-z]+)(?=,|$)/, (all, a) => (t(`did_${a}`) === `did_${a}` ? all : `: ${t(`did_${a}`)}`))}` : ''}`)) : h('p', { className: 'soft' }, t('devs_logNone')))];
    },
    // Every version of Havi. Only for the person who runs it.
    updates() {
      if (data?.locked) return locked();
      if (!past) fetch('/api/support/updates').then((r) => (r.ok ? r.json() : null)).then((r) => { if (r) { past = r; if (!isDialogOpen()) redraw(); } }).catch(() => {});
      if (!past) return [heading(t('up_title')), h('p', {}, t('loading'))];
      const lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';
      return [heading(t('up_title')), h('p', { className: 'soft' }, t('up_help').replace('{n}', past.list.length)), h('br'),
        ...past.list.map(({ version, at, [lang]: [title, ...changes] }) => h('section', { className: 'card' }, h('h2', {}, `${version.replace(/\.0$/, '')} · ${title} `, version === past.version && h('span', { className: 'tag good' }, t('up_now'))), h('p', { className: 'soft' }, when(new Date(at).getTime())), h('ul', { className: 'plain' }, changes.map((c) => h('li', {}, c)))))];
    },
    me() {
      return [heading(t('me')), positionCard(), passwordCard(), account().card(), h('section', { className: 'card' }, h('h2', {}, t('signTitle')), h('p', { className: 'soft' }, t('me_text')), h('br'),
        button(t('signOut'), async () => { try { await post('/api/signout', {}); } finally { location.replace('/dev'); } }))];
    },
    errors() {
      if (data?.locked) return locked();
      const list = data?.health?.errors;
      return [heading(t('portal_errors'), list?.length && state().team?.boss ? button(t('portal_clear'), (e) => quick(e.currentTarget, 'clearerrors', {})) : null), h('p', { className: 'soft' }, t('portal_errorsHelp')), h('br'),
        h('section', { className: 'card' }, !list ? h('p', {}, t('loading')) : list.length ? list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, when(x.at)), x.crash && h('span', { className: 'tag shut' }, t('portal_crash')), x.n > 1 && h('span', { className: 'tag' }, `×${x.n}`), h('pre', {}, x.text)))) : h('p', { className: 'soft' }, t('portal_errorsNone')))];
    },
  };
}
