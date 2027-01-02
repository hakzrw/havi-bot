// Tickets on a phone: a list like a chat app, and a conversation with one slim box to write in.
// A computer keeps the wide layout of support.js.
export function phoneTickets({ h, t, icon, serverPic, over, statusName, find, refresh, redraw, send, see, enterSends, ago, rate, newTicket }) {
  const query = matchMedia('(max-width:760px)'); const small = () => query.matches;
  const lang = () => (document.documentElement.lang === 'fr' ? 'fr' : 'en');
  const box = () => document.getElementById('dialog');
  const day = (ms) => { const d = new Date(ms).toDateString(); return d === new Date().toDateString() ? t('ct_today') : d === new Date(Date.now() - 864e5).toDateString() ? t('ct_yesterday') : new Intl.DateTimeFormat(lang(), { weekday: 'long', day: 'numeric', month: 'long' }).format(ms); };
  const clock = (ms) => new Intl.DateTimeFormat(lang(), { hour: '2-digit', minute: '2-digit' }).format(ms);

  // What the keyboard leaves free. A phone doesn't always make the page smaller, so the page asks.
  const view = window.visualViewport; const root = document.documentElement;
  const fit = () => {
    if (small()) { root.style.setProperty('--seen', `${view.height}px`); root.style.setProperty('--from', `${view.offsetTop}px`); root.classList.toggle('keys', view.height < 540); }
    for (const el of document.querySelectorAll('.talking[data-low]')) el.scrollTop = el.scrollHeight;
  };
  if (view) { view.addEventListener('resize', fit); view.addEventListener('scroll', fit); fit(); }
  query.addEventListener('change', () => { if (!box().open) redraw(); });

  const face = (name, seed) => { const all = ['#3f6f8f', '#8a4f9e', '#9a5a3c', '#357358', '#5c5fb0', '#a0476a']; const n = [...String(seed)].reduce((sum, c) => sum + c.charCodeAt(0), 0); const el = h('span', { className: 'initial', 'aria-hidden': 'true' }, ([...name.replace(/^@/, '')][0] ?? '?').toUpperCase()); el.style.background = all[n % all.length]; return el; };
  // The team sees "Needs you" while someone waits for them.
  const needs = (x) => (x.mine ? x.status === 'waiting' : Boolean(x.since));
  const mood = (x) => [h('i', { className: `spot ${needs(x) ? 'hot' : over(x) ? 'good' : x.status === 'waiting' ? '' : 'mid'}` }), !x.mine && needs(x) ? t('ph_needs') : statusName(x.status, x.mine)];

  // One ticket in a list.
  function row(x, press, extra = []) {
    const last = x.messages.findLast((m) => !m.auto); const name = x.mine ? t('ph_team') : x.handle;
    return h('button', { type: 'button', className: needs(x) || x.fresh ? 'ticket line1 new' : 'ticket line1', onclick: press }, x.mine ? h('img', { className: 'initial', src: '/icon.svg', alt: '' }) : face(name, name),
      h('span', { className: 'body1' }, h('span', { className: 'top1' }, h('b', {}, name), h('small', {}, ago(x.since ?? x.updated))), h('span', { className: 'said1' }, last.text),
        h('small', { className: 'mood' }, mood(x), ' · ', x.mine || !x.guildName ? `${t('s_ticket')} ${x.id}` : [serverPic(x.guildName, x.guildIcon, 'tiny1'), x.guildName], extra)));
  }

  // The conversation. `team` says which side is reading it.
  function talk(x, team) {
    const steps = x.steps.slice(1).filter((s) => ['open', 'escalated', 'resolved', 'closed'].includes(s.status)).map((s) => ({ at: s.at, note: s.status === 'open' ? t('ph_again') : statusName(s.status, !team) }));
    const all = [...x.messages.map((m) => (m.auto ? { at: m.at, note: team ? t('ph_gotTeam').replace('{n}', x.id) : t('ph_got') } : m)), ...steps].sort((a, b) => a.at - b.at)
      .filter((m, i, list) => !(m.note && list[i + 1]?.note && i > 1)); // of several changes in a row, the last one counts
    const out = []; let before = null;
    for (const m of all) {
      if (!before || day(before.at) !== day(m.at)) out.push(h('div', { className: 'note1' }, day(m.at)));
      if (m.note) out.push(h('div', { className: 'note1' }, m.note));
      else { const me = Boolean(m.dev) === team; out.push(h('div', { className: me ? 'bubble me' : 'bubble' }, m.dev && !(before?.dev && before.by === m.by) ? h('b', {}, m.by) : null, h('p', {}, m.text), h('small', {}, clock(m.at)))); }
      before = m;
    }
    return out;
  }
  const head = (back, pic, name, line, more) => h('div', { className: 'head1' }, h('button', { type: 'button', className: 'round', 'aria-label': t('ct_back'), onclick: back }, '‹'), pic, h('div', { className: 'who1' }, h('b', {}, name), h('small', {}, [line].flat(2))), more ? h('button', { type: 'button', className: 'round', 'aria-label': t('ph_more'), title: t('ph_more'), 'aria-haspopup': 'dialog', onclick: more }, icon('dots')) : null);
  const chip = (label, press, i) => h('button', { type: 'button', className: 'chip', onclick: press }, i ? icon(i) : null, label);
  // The slim box. It grows with the text.
  function writer({ id, value = '', placeholder, typed = () => {}, submit, above = [] }) {
    const text = h('textarea', { id, rows: 1, maxLength: 2000, required: true, value, placeholder, 'aria-label': t('s_answer') });
    const fits = () => { text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight, 132)}px`; fit(); };
    text.addEventListener('input', () => { typed(text.value); fits(); }); requestAnimationFrame(() => { if (text.value) fits(); });
    const ok = h('button', { type: 'submit', className: 'main send', 'aria-label': t('s_send'), title: t('s_send') }, icon('escalate'));
    const error = h('p', { className: 'error', role: 'alert', hidden: true });
    const form = h('form', { className: 'foot1', onsubmit: async (e) => {
      e.preventDefault(); if (!text.value.trim() || ok.disabled) return; ok.disabled = true; error.hidden = true;
      try { await submit(text.value); text.value = ''; if (text.isConnected) fits(); } catch (err) { error.textContent = err.message; error.hidden = false; } finally { ok.disabled = false; }
    } }, above.length ? h('div', { className: 'chips1' }, above) : null, error, h('div', { className: 'write' }, text, ok));
    enterSends(text);
    return { form, text };
  }
  // The end stays in view until someone scrolls up.
  function stream(label, scrolled = () => {}) {
    const el = h('div', { className: 'talking', tabIndex: 0, role: 'region', 'aria-label': label, onscroll: () => { const low = el.scrollHeight - el.scrollTop - el.clientHeight < 60; el.toggleAttribute('data-low', low); scrolled(low, el.scrollTop); } });
    el.setAttribute('data-low', ''); return el;
  }

  // A panel with what doesn't need to be on the screen all the time.
  function sheet(title, parts) {
    const close = () => box().close();
    box().replaceChildren(h('h1', {}, title), h('div', { className: 'sheet1' }, parts, h('div', { className: 'end' }, h('button', { type: 'button', onclick: close }, t('ct_close')))));
    // Each action opens its own window or changes the ticket, so this one goes first.
    box().querySelector('.sheet1').addEventListener('click', (e) => { if (e.target.closest('.does1 button')) close(); }, true);
    box().showModal();
  }

  // Someone's own ticket fills the screen, and stays open after an answer.
  function own(first) {
    const { id } = first; const list = stream(`${t('s_ticket')} ${id}`); const top = h('div'); const foot = h('div'); const page = h('section', { className: 'mine1' }, top, list, foot);
    let was = ''; let kind = ''; const shut = () => box().close();
    const draw = () => {
      const x = find(id); if (!x) { shut(); return; }
      const now = JSON.stringify([x.messages.length, x.steps.length, x.status, x.canRate, x.rating, lang()]); if (now === was) return; was = now;
      if (x.fresh) see(id);
      top.replaceChildren(head(shut, h('img', { className: 'initial', src: '/icon.svg', alt: '' }), t('ph_team'), [mood(x), ` · ${t('s_ticket')} ${id}`]));
      const low = list.hasAttribute('data-low'); list.replaceChildren(...talk(x, false)); if (low) list.scrollTop = list.scrollHeight;
      const next = JSON.stringify([over(x), x.canRate, x.rating]); if (next === kind) return; kind = next; // the box keeps what someone is typing
      foot.replaceChildren(over(x)
        ? h('div', { className: 'foot1 over1' }, h('p', { className: 'soft' }, t('st_isClosed')), h('div', { className: 'chips1' }, x.canRate ? h('button', { type: 'button', className: x.rating ? '' : 'main', onclick: () => { shut(); rate(find(id)); } }, t(x.rating ? 'rt_change' : 'rt_do')) : null, h('button', { type: 'button', className: x.canRate && !x.rating ? '' : 'main', onclick: () => { shut(); newTicket(); } }, t('s_new'))))
        : writer({ id: 'f-text', placeholder: t('ph_write'), above: [chip(t('ph_solved'), async (e) => { const el = e.currentTarget; if (!el.dataset.sure) { el.dataset.sure = '1'; el.lastChild.textContent = t('ph_sure'); return; } el.disabled = true; try { await send('status', { id, status: 'closed' }); draw(); } catch { el.disabled = false; } }, 'check')],
          submit: async (text) => { list.setAttribute('data-low', ''); await send('reply', { id, text, status: 'waiting' }); draw(); } }).form);
      if (low) requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
    };
    box().replaceChildren(page); draw(); if (!box().open) box().showModal();
    list.scrollTop = list.scrollHeight;
    const timer = setInterval(async () => { if (!page.isConnected || !box().open) { clearInterval(timer); return; } if (document.hidden) return; await refresh(); if (page.isConnected) draw(); }, 4000);
    box().addEventListener('close', () => { clearInterval(timer); if (page.isConnected) page.remove(); redraw(); }, { once: true });
  }
  return { small, row, face, mood, talk, head, chip, writer, stream, sheet, own };
}
