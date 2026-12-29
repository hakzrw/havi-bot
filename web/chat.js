import { callArea, recorder } from '/call.js';

// The team's chat: a list of people on the left, the conversation on the right, and a "+" for files, notes and tickets.
export function teamChat({ h, t, icon, button, field, select, toast, post, openForm, redraw, isDialogOpen, state, lang, data, send, refresh, position, statusName, chip, openTicket, escalate, assign }) {
  let room = 'team'; let open = false; let plus = false; let stick = true; let top = 0; let busy = 0; const drafts = {}; const waiting = {};
  const SHIFTS = ['available', 'busy', 'meeting', 'break', 'away', 'off'];
  const me = () => data().people.find((x) => x.me); const who = (id) => data()?.people?.find((x) => x.id === id);
  const small = () => matchMedia('(max-width:760px)').matches;
  const clock = (ms) => new Intl.DateTimeFormat(lang(), { hour: '2-digit', minute: '2-digit' }).format(ms);
  const day = (ms) => { const d = new Date(ms).toDateString(); return d === new Date().toDateString() ? t('ct_today') : d === new Date(Date.now() - 864e5).toDateString() ? t('ct_yesterday') : new Intl.DateTimeFormat(lang(), { weekday: 'long', day: 'numeric', month: 'long' }).format(ms); };
  const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} ${lang() === 'fr' ? 'Ko' : 'KB'}` : `${new Intl.NumberFormat(lang(), { maximumFractionDigits: 1 }).format(n / 1e6)} ${lang() === 'fr' ? 'Mo' : 'MB'}`);
  const calls = callArea({ h, t, icon, toast, state, lang, people: () => data()?.people, onChange: () => refresh().then(redraw) });
  let spoken = 'team'; // the conversation in which a voice message began
  const voice = recorder({ h, t, icon, toast, change: () => redraw(), done: async (file) => { const to = spoken; busy += 1; redraw(); try { const f = await upload(file); stick = true; await send('say', { room: to, text: '', kind: 'voice', files: [f.id] }); } catch (e) { toast(e.message); } finally { busy -= 1; redraw(); } } });
  const dot = (status) => h('i', { className: `presence ${status}`, 'aria-hidden': 'true' });
  const face = (x) => h('span', { className: 'face' }, x?.avatar ? h('img', { src: x.avatar, alt: '' }) : h('span', { className: 'pic' }, (x?.name ?? '?')[0].toUpperCase()), x?.status ? dot(x.status) : null);
  const choose = (next, show = true) => { room = next; open = show; plus = false; stick = true; redraw(); refresh().then(() => { redraw(); hear(); }); };
  // Tells Haki that this conversation was read, but only when it can really be seen.
  function hear() {
    const x = data(); if (!x?.people || document.hidden || (small() && !open)) return;
    if ((room === 'team' ? x.roomFresh : x.people.find((y) => y.room === room)?.fresh) > 0) post('/api/support/heard', { room }).catch(() => {});
  }
  const myShift = () => {
    const own = me(); if (!own) return null;
    const list = select('my-shift', SHIFTS.map((s) => [s, t(`sh_${s}`)]), own.status);
    list.setAttribute('aria-label', t('sh_mine'));
    list.onchange = async () => { list.blur(); try { await send('shift', { status: list.value }); toast(t(list.value === 'available' && data().auto && !own.boss ? 'sh_nowOn' : 'done')); } catch (e) { toast(e.message); redraw(); } };
    return h('div', { className: 'mine' }, dot(own.status), list);
  };
  const person = (x) => h('button', { type: 'button', className: 'mate', 'aria-current': String(x.room === room), onclick: () => choose(x.room) }, face(x),
    h('span', { className: 'who' }, h('b', {}, x.name), h('small', {}, x.last ? `${x.last.mine ? `${t('ct_you')} ` : ''}${x.last.text || t(x.last.kind === 'voice' ? 'vm_title' : x.last.kind === 'call' ? 'ca_call' : 'ct_file')}` : `${t(`sh_${x.status}`)} · ${position(x.title)}`)), x.fresh ? h('span', { className: 'badge' }, String(x.fresh)) : null);

  // Files
  async function upload(file) {
    let res; try { res = await fetch(`/api/support/upload?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }); } catch { throw new Error(t('offline')); }
    const r = await res.json().catch(() => ({ code: 'unknown' }));
    if (!res.ok) throw new Error(`${file.name}: ${t(`e_${r.code}`)}`);
    return r.file;
  }
  async function add(files) {
    const to = room; busy += 1; redraw();
    for (const file of [...files].slice(0, 10)) { try { waiting[to] = [...(waiting[to] ?? []), await upload(file)].slice(0, 10); } catch (e) { toast(e.message); } }
    busy -= 1; redraw(); document.getElementById('team-text')?.focus();
  }
  const pickFile = (accept) => { const input = h('input', { type: 'file', multiple: true, accept }); input.onchange = () => add(input.files); input.click(); };
  const url = (f) => `/api/support/file/${f.id}`;
  const show = (f, voiced) => h('div', { className: `shared ${f.kind}` }, f.kind === 'image' ? h('a', { href: url(f), target: '_blank', rel: 'noreferrer' }, h('img', { src: url(f), alt: f.name, loading: 'lazy' })) : f.kind === 'audio' ? h('audio', { src: url(f), controls: true, preload: 'metadata' }) : f.kind === 'video' ? h('video', { src: url(f), controls: true, preload: 'metadata', playsInline: true }) : null,
    voiced ? null : h('a', { className: 'name', href: url(f), download: f.name }, icon('file'), h('span', {}, f.name), h('small', {}, size(f.size))));

  function noteDialog() {
    const to = room; const title = h('input', { id: 'f-title', maxLength: 80, required: true }); const text = h('textarea', { id: 'f-text', rows: 7, maxLength: 4000, required: true });
    openForm(t('ct_note'), [field(t('ct_noteTitle'), title), field(t('ct_noteText'), text)], t('ct_share'), () => send('say', { room: to, kind: 'note', title: title.value, text: text.value }), false, () => '');
  }
  const active = () => data().tickets.filter((x) => !['resolved', 'closed'].includes(x.status));
  const label = (x) => `${x.id}. ${x.userName}: ${x.messages[0].text.slice(0, 60)}`;
  function ticketDialog() {
    const to = room; const list = active(); if (!list.length) { toast(t('s_noneOpen')); return; }
    const which = select('f-ticket', list.map((x) => [String(x.id), label(x)])); const text = h('textarea', { id: 'f-text', rows: 3, maxLength: 2000 });
    openForm(t('ct_ticket'), [field(t('s_ticket'), which), field(t('ct_comment'), text)], t('ct_share'), () => send('say', { room: to, ticket: Number(which.value), text: text.value }), false, () => '');
  }
  const menu = () => {
    const boss = state().team?.boss; const item = (i, k, act) => h('button', { type: 'button', role: 'menuitem', onclick: () => { plus = false; redraw(); act(); } }, icon(i), t(k));
    return h('div', { className: 'plusMenu', role: 'menu', hidden: !plus }, boss ? null : item('escalate', 'ct_escalate', () => escalate()), item('devs', 'ct_assign', () => assign()), item('tickets', 'ct_ticket', ticketDialog),
      item('image', 'ct_photo', () => pickFile('image/*,video/*')), item('sound', 'ct_audio', () => pickFile('audio/*')), item('file', 'ct_doc', () => pickFile('')), item('note', 'ct_note', noteDialog));
  };
  const lasted = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);
  function message(m, before) {
    if (m.kind === 'call') return h('div', { className: 'called' }, icon(m.video ? 'video' : 'phone'), h('span', {}, `${t(`ca_${m.secs === null ? 'missed' : 'done'}${m.mine ? 'Mine' : ''}`).replace('{n}', m.by)}${m.secs === null ? '' : ` · ${lasted(m.secs)}`} · ${clock(m.at)}`));
    const x = who(m.who); const near = before && before.who === m.who && m.at - before.at < 300_000 && day(before.at) === day(m.at); const ticket = m.ticket && data().tickets.find((y) => y.id === m.ticket);
    const gone = (m.mine || (state().team?.boss && room === 'team')) && h('button', { type: 'button', className: 'x', title: t('chat_delete'), 'aria-label': t('chat_delete'), onclick: async () => { try { await send('unsay', { id: m.id }); } catch (e) { toast(e.message); } } }, '×');
    return h('div', { className: `msg${m.mine ? ' own' : ''}${near ? ' near' : ''}` }, m.mine ? null : near ? h('span', { className: 'gap' }) : face(x ? { ...x, status: null } : { name: m.by }),
      h('div', { className: 'bubble' }, near ? null : h('div', { className: 'meta' }, m.mine ? null : h('b', {}, m.by), m.mine ? null : h('span', {}, position(m.title)), h('small', {}, clock(m.at))), gone,
        m.kind === 'escalated' ? h('b', { className: 'flag' }, icon('escalate'), t('ct_escalated')) : m.kind === 'note' ? h('b', { className: 'flag' }, icon('note'), m.head) : m.kind === 'voice' ? h('b', { className: 'flag' }, icon('mic'), t('vm_title')) : null,
        m.ticket ? h('div', { className: 'about' }, h('span', {}, `${t('s_ticket')} ${m.ticket}`), ticket ? chip(ticket) : null, ticket ? h('small', {}, `${ticket.userName}: ${ticket.messages[0].text.slice(0, 90)}`) : h('small', {}, t('ct_gone')), ticket ? button(t('open'), () => openTicket(ticket)) : null) : null,
        m.text ? h('p', {}, m.text) : null, m.files.length ? h('div', { className: 'files' }, m.files.map((f) => show(f, m.kind === 'voice'))) : null));
  }
  const fits = (box) => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight + 2, 160)}px`; };

  function page() {
    const x = data(); const others = x.people.filter((y) => !y.me);
    if (room !== 'team' && !others.some((y) => y.room === room)) room = 'team';
    const other = others.find((y) => y.room === room); const files = waiting[room] ?? [];
    const last = h('small', {}, t('chat_help')); const live = x.calls?.find((c) => c.room === room);
    const list = h('div', { className: 'mates' }, h('div', { className: 'listHead' }, h('h1', {}, t('chat')), myShift()),
      h('button', { type: 'button', className: 'mate', 'aria-current': String(room === 'team'), onclick: () => choose('team') }, h('span', { className: 'face' }, h('span', { className: 'pic all' }, icon('roles'))), h('span', { className: 'who' }, h('b', {}, t('ct_all')), last), x.roomFresh ? h('span', { className: 'badge' }, String(x.roomFresh)) : null),
      h('h2', {}, t('ct_people')), others.length ? others.map(person) : h('p', { className: 'soft' }, t('ct_alone')));
    const talk = h('div', { className: 'stream', tabIndex: 0, role: 'log', 'aria-label': t('chat'), onscroll: () => { stick = talk.scrollHeight - talk.scrollTop - talk.clientHeight < 60; top = talk.scrollTop; } });
    let before = null;
    for (const m of x.chat) { if (!before || day(before.at) !== day(m.at)) { talk.append(h('div', { className: 'day' }, h('span', {}, day(m.at)))); } talk.append(message(m, before)); before = m; }
    if (!x.chat.length) talk.append(h('p', { className: 'soft none' }, t('chat_none')));
    const text = h('textarea', { id: 'team-text', rows: 1, maxLength: 2000, value: drafts[room] ?? '', placeholder: other ? t('ct_writeTo').replace('{n}', other.name) : t('chat_write'), 'aria-label': t('chat_write'), oninput: (e) => { drafts[room] = e.target.value; fits(e.target); } });
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); const to = room; const old = drafts[to] ?? ''; const own = waiting[to] ?? []; if (busy || (!old.trim() && !own.length)) return;
      drafts[to] = ''; waiting[to] = []; stick = true;
      try { await send('say', { room: to, text: old, files: own.map((f) => f.id) }); document.getElementById('team-text')?.focus(); } catch (err) { drafts[to] = old; waiting[to] = own; toast(err.message); redraw(); }
    } },
    files.length || busy ? h('div', { className: 'chips' }, files.map((f) => h('span', { className: 'chip' }, `${f.name} `, h('button', { type: 'button', className: 'x', 'aria-label': `${t('ct_takeOff')} ${f.name}`, onclick: () => { waiting[room] = files.filter((y) => y !== f); redraw(); } }, '×'))), busy ? h('span', { className: 'chip' }, t('ct_loading')) : null) : null,
    voice.on() ? voice.bar() : h('div', { className: 'write' }, h('button', { type: 'button', className: 'plus', 'aria-label': t('ct_add'), title: t('ct_add'), 'aria-expanded': String(plus), 'aria-haspopup': 'menu', onclick: () => { plus = !plus; redraw(); } }, icon('plus')), text, h('button', { type: 'button', className: 'plus mic', 'aria-label': t('vm_start'), title: t('vm_start'), onclick: () => { spoken = room; voice.begin(); } }, icon('mic')), h('button', { type: 'submit', className: 'main send', 'aria-label': t('s_send'), title: t('s_send') }, icon('send'))), menu());
    text.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    text.onpaste = (e) => { if (e.clipboardData?.files.length) { e.preventDefault(); add(e.clipboardData.files); } };
    const box = h('section', { className: 'conversation', ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); if (e.dataTransfer.files.length) add(e.dataTransfer.files); } },
      h('div', { className: 'talkHead' }, h('button', { type: 'button', className: 'back', 'aria-label': t('ct_back'), onclick: () => { open = false; redraw(); } }, '‹'), other ? face(other) : h('span', { className: 'face' }, h('span', { className: 'pic all' }, icon('roles'))),
        h('div', { className: 'who' }, h('b', {}, other?.name ?? t('ct_all')), h('small', {}, other ? `${t(`sh_${other.status}`)} · ${position(other.title)}` : t('ct_count').replace('{n}', x.people.filter((y) => y.status === 'available').length).replace('{m}', x.people.length))),
        live ? h('button', { type: 'button', className: 'main join', disabled: calls.room() === room, onclick: () => calls.start(room, live.video) }, icon(live.video ? 'video' : 'phone'), calls.room() === room ? t('ca_inCall') : t('ca_join').replace('{n}', live.people.length)) : [h('button', { type: 'button', className: 'round', 'aria-label': t('ca_phone'), title: t('ca_phone'), disabled: x.people.length < 2, onclick: () => calls.start(room, false) }, icon('phone')), h('button', { type: 'button', className: 'round', 'aria-label': t('ca_video'), title: t('ca_video'), disabled: x.people.length < 2, onclick: () => calls.start(room, true) }, icon('video'))]), talk, form);
    requestAnimationFrame(() => { talk.scrollTop = stick ? talk.scrollHeight : top; if (text.isConnected && text.value) fits(text); });
    // Pictures make the list longer when they arrive.
    talk.addEventListener('load', () => { if (stick) talk.scrollTop = talk.scrollHeight; }, true);
    return [h('div', { className: open ? 'teams open' : 'teams' }, list, box)];
  }
  document.addEventListener('pointerdown', (e) => { if (plus && !e.target.closest?.('.plusMenu,.plus')) { plus = false; document.querySelector('.plusMenu')?.setAttribute('hidden', ''); document.querySelector('.plus')?.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && plus && !isDialogOpen()) { plus = false; redraw(); document.querySelector('.plus')?.focus(); } });
  // Who is at work now, for the overview
  const atWork = () => h('section', { className: 'card' }, h('div', { className: 'cat flat' }, h('h2', {}, t('sh_title')), myShift()), h('div', { className: 'crew' }, data().people.map((x) => h('div', {}, face(x), h('span', { className: 'who' }, h('b', {}, x.me ? `${x.name} (${t('ct_me')})` : x.name), h('small', {}, `${t(`sh_${x.status}`)} · ${t('sh_load').replace('{n}', x.tickets)}`))))));
  return { page, hear, connect: () => calls.connect(), again: () => calls.redraw(), atWork, upload, room: () => room, go: (next) => choose(next), who, name: (id) => who(id)?.name ?? t('tk_nobody') };
}
