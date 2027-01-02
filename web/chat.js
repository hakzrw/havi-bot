import { callArea, recorder } from '/call.js';

// The team's chat: channels and people on the left, the conversation on the right, and a "+" for files, notes and tickets.
// The same conversation also stands inside a ticket, where only the team sees it.
const FAST = ['👍', '❤️', '😂', '🎉', '👀'];
const REACTIONS = ['👍', '✅', '👀', '❤️', '😂', '🎉', '🙏', '❓'];
export function teamChat({ h, t, icon, button, field, select, toast, post, openForm, redraw, isDialogOpen, state, lang, data, send, refresh, position, statusName, chip, openTicket, escalate, assign, toChat }) {
  // `room` is open on the chat page, `inside` is the chat of the ticket that is open on the tickets page.
  let room = 'team'; let inside = null; let open = false; let plus = false; let busy = 0; let asked = null; const drafts = {}; const waiting = {}; const replying = {}; const editing = {};
  // Where the list stands: at the newest message, or at `anchor`. `place` is a message far back, `target` one to go to.
  let stick = true; let anchor = null; let place = null; let target = null; let arrived = true; let glow = null;
  let menu = null; let held = null; let menuUp = false; let panel = false; let query = ''; let found = null; let looking = null; let listBox = null;
  const now = () => inside ?? room;
  const typers = new Map(); let toldTyping = 0;
  const SHIFTS = ['available', 'busy', 'meeting', 'break', 'away', 'off'];
  const me = () => data().people.find((x) => x.me); const who = (id) => data()?.people?.find((x) => x.id === id);
  const small = () => matchMedia('(max-width:760px)').matches;
  const clock = (ms) => new Intl.DateTimeFormat(lang(), { hour: '2-digit', minute: '2-digit' }).format(ms);
  const day = (ms) => { const d = new Date(ms).toDateString(); return d === new Date().toDateString() ? t('ct_today') : d === new Date(Date.now() - 864e5).toDateString() ? t('ct_yesterday') : new Intl.DateTimeFormat(lang(), { weekday: 'long', day: 'numeric', month: 'long' }).format(ms); };
  const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} ${lang() === 'fr' ? 'Ko' : 'KB'}` : `${new Intl.NumberFormat(lang(), { maximumFractionDigits: 1 }).format(n / 1e6)} ${lang() === 'fr' ? 'Mo' : 'MB'}`);
  const calls = callArea({ h, t, icon, toast, state, lang, people: () => data()?.people, title: (r) => titleOf(r), onTyping: (x) => heardTyping(x), onChange: () => refresh().then(redraw) });
  let spoken = 'team'; // the conversation in which a voice message began
  const voice = recorder({ h, t, icon, toast, change: () => redraw(), done: async (file) => { const to = spoken; busy += 1; redraw(); try { const f = await upload(file); stick = true; await send('say', { room: to, text: '', kind: 'voice', files: [f.id] }); } catch (e) { toast(e.message); } finally { busy -= 1; redraw(); } } });
  // How long someone has this status. It ticks in place, so nothing else on the page moves.
  const spent = (since) => { const s = Math.max(0, Math.floor((Date.now() - since) / 1000)); const two = (n) => String(n).padStart(2, '0'); return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
  const left = (until) => t('sh_in').replace('{t}', spent(Date.now() * 2 - until));
  const tickOf = (el) => { const until = Number(el.dataset.until ?? 0); el.textContent = until > Date.now() ? left(until) : spent(Number(el.dataset.since)); };
  const timer = (x) => (x.until > Date.now() && x.since ? h('span', { className: `timer1 ${x.status}`, 'data-since': String(x.since), 'data-until': String(x.until), title: t('sh_until').replace('{t}', clock(x.until)) }, left(x.until)) : x.since ? h('span', { className: `timer1 ${x.status}`, 'data-since': String(x.since), title: t('sh_since').replace('{t}', clock(x.since)) }, spent(x.since)) : null);
  setInterval(() => { if (!document.hidden) for (const el of document.querySelectorAll('.timer1')) tickOf(el); }, 1000);
  const dot = (status) => h('i', { className: `presence ${status}`, title: t(`sh_${status}`), 'aria-hidden': 'true' });
  const face = (x) => h('span', { className: 'face' }, x?.avatar ? h('img', { src: x.avatar, alt: '' }) : h('span', { className: 'pic' }, (x?.name ?? '?')[0].toUpperCase()), x?.status ? dot(x.status) : null);
  const badge = (n) => (n ? h('span', { className: 'badge' }, n > 99 ? '99+' : String(n)) : null);
  const channel = (r) => data()?.channels?.find((c) => c.room === r);
  const channelName = (c) => c.name ?? t(`cn_${c.key}`);
  const ticketIn = (r) => (r.startsWith('ticket:') ? data()?.tickets.find((x) => x.id === Number(r.slice(7))) : null);
  const titleOf = (r) => { const c = channel(r); return c ? channelName(c) : r.startsWith('ticket:') ? `${t('s_ticket')} ${r.slice(7)}` : data()?.people?.find((x) => x.room === r)?.name ?? t('ct_all'); };
  const talkNow = () => { const x = data()?.talk; return x?.room === now() ? x : null; };
  const again = () => refresh().then(() => { if (talkNow() && !talkNow().newer) place = null; arrived = true; redraw(); });
  const fromStart = () => { plus = false; menu = null; held = null; stick = true; anchor = null; place = null; target = null; asked = null; };
  const choose = (next, show = true, at = null) => { room = next; inside = null; open = show; fromStart(); if (at) aim(at); redraw(); again().then(hear); };
  // Goes to one message, also when it is far back.
  function aim(id, block = 'center') { target = { id, block }; arrived = false; stick = false; anchor = null; place = id; if (block === 'center') { glow = id; setTimeout(() => { if (glow === id) { glow = null; document.querySelector('.msg.glow')?.classList.remove('glow'); } }, 2600); } }
  function goTo(id, block) { aim(id, block); if (small() && block !== 'start') panel = false; again(); }
  const toNewest = () => { fromStart(); redraw(); again().then(hear); };
  // Tells Haki that this conversation was read, but only when it can really be seen.
  function hear() {
    const x = talkNow(); if (!x || document.hidden || (small() && !open && !inside) || x.newer) return;
    if (x.fresh > 0) post('/api/support/heard', { room: x.room }).catch(() => {});
  }
  // Who is typing. This changes in place, so nothing else on the page moves.
  function heardTyping(x) {
    const own = typers.get(x.room) ?? new Map(); typers.set(x.room, own);
    clearTimeout(own.get(x.who)?.timer); own.delete(x.who);
    if (!x.off) own.set(x.who, { name: x.name, timer: setTimeout(() => { own.delete(x.who); showTyping(); }, 5000) });
    showTyping();
  }
  const names = (list) => new Intl.ListFormat(lang(), { type: 'conjunction' }).format(list);
  const typingText = () => { const all = [...(typers.get(now())?.values() ?? [])].map((x) => x.name); return all.length ? t(all.length > 1 ? 'ct_typings' : 'ct_typing').replace('{n}', names(all)) : ''; };
  function showTyping() { for (const el of document.querySelectorAll('.typing1')) el.textContent = typingText(); }
  function tellTyping() { if (Date.now() - toldTyping < 2500) return; toldTyping = Date.now(); post('/api/support/typing', { room: now() }).catch(() => {}); }
  const told = (status, own) => t(status === 'available' && data().auto && !own.boss ? 'sh_nowOn' : 'done');
  // What someone is doing: their own words, or one of the ready ones
  const doing = (x) => `${x.words ?? t(`sh_${x.status}`)}${x.until > Date.now() ? ` · ${t('sh_until').replace('{t}', clock(x.until))}` : ''}`;
  // The next time the clock shows this, today or tomorrow
  const nextAt = (value) => { if (!value) return null; const d = new Date(); const [hour, min] = value.split(':').map(Number); d.setHours(hour, min, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d.getTime(); };
  const timeIn = (ms) => (ms > Date.now() ? new Date(ms).toTimeString().slice(0, 5) : '');
  // The field for the time, with buttons for the usual ones. A button keeps the exact moment, so "15 min" counts down from 15:00.
  function backField(own) {
    const input = h('input', { id: 'f-until', type: 'time', value: timeIn(own.until) }); let exact = null;
    const show = () => { for (const el of quick.children) el.setAttribute('aria-pressed', String(exact?.min === Number(el.dataset.min))); };
    const quick = h('div', { className: 'soon1' }, [15, 30, 60].map((min) => h('button', { type: 'button', 'data-min': String(min), 'aria-pressed': 'false', onclick: () => { exact = exact?.min === min ? null : { min }; input.value = exact ? timeIn(Date.now() + min * 60_000) : ''; show(); } }, t(`sh_soon${min}`))));
    input.oninput = () => { exact = null; show(); };
    return { el: h('div', {}, field(t('sh_back'), input), quick), at: () => (exact ? Date.now() + exact.min * 60_000 : nextAt(input.value)) };
  }
  const noBack = (status) => ['available', 'off'].includes(status);
  // When someone is back, and a reminder that only they get
  function myTimes(own) {
    const until = backField(own); const after = select('f-after', [0, 15, 30, 45, 60].map((n) => [String(n), n ? t('sh_afterMin').replace('{n}', n) : t('sh_afterNever')]), String(own.after ?? 0)); const none = noBack(own.status);
    openForm(t('sh_times'), [none ? h('p', { className: 'soft' }, t('sh_noBack')) : h('div', {}, until.el, h('p', { className: 'soft' }, t('sh_backHelp'))), h('div', {}, field(t('sh_after'), after), h('p', { className: 'soft' }, t('sh_afterHelp')))],
      t('save'), () => send('times', { until: none ? null : until.at(), after: Number(after.value) }));
  }
  // A status in someone's own words. They also say what it means for new tickets.
  function ownStatus(own) {
    const words = h('input', { id: 'f-words', maxLength: 40, required: true, autocomplete: 'off', value: own.words ?? '', placeholder: t('sh_ownHint') });
    const add = (emoji) => { const rest = words.value.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, ''); words.value = `${emoji} ${rest}`.slice(0, 40); words.focus(); };
    const kind = select('f-own', ['available', 'busy', 'away', 'off'].map((s) => [s, t(`sh_own_${s}`)]), own.words && ['available', 'busy', 'away', 'off'].includes(own.status) ? own.status : 'busy');
    const until = backField(own); const back = until.el; const fit = () => { back.hidden = noBack(kind.value); }; kind.onchange = fit; fit();
    openForm(t('sh_ownTitle'), [field(t('sh_ownWords'), words), h('div', { className: 'emojis' }, ['☕', '🍽️', '🎧', '📚', '🏫', '🛠️', '🚗', '🤒', '🌴', '😴'].map((e) => h('button', { type: 'button', 'aria-label': e, onclick: () => add(e) }, e))), field(t('sh_ownKind'), kind), back, h('p', { className: 'soft' }, t('sh_ownSeen'))],
      t('save'), () => send('shift', { status: kind.value, words: words.value, until: noBack(kind.value) ? null : until.at() }), false, () => told(kind.value, own));
    words.focus();
  }
  const myShift = () => {
    const own = me(); if (!own) return null;
    const list = select('my-shift', [...(own.words ? [['now', own.words]] : []), ['own', t(own.words ? 'sh_ownEdit' : 'sh_ownNew')], ...SHIFTS.map((s) => [s, t(`sh_${s}`)])], own.words ? 'now' : own.status);
    list.setAttribute('aria-label', t('sh_mine'));
    list.onchange = async () => {
      list.blur(); const status = list.value; if (status === 'now') return;
      if (status === 'own') { list.value = own.words ? 'now' : own.status; ownStatus(own); return; }
      try { await send('shift', { status }); toast(told(status, own)); } catch (e) { toast(e.message); redraw(); }
    };
    return h('div', { className: 'mine' }, dot(own.status), list, h('button', { type: 'button', className: 'round', title: t('sh_times'), 'aria-label': t('sh_times'), onclick: () => myTimes(own) }, icon('clock')));
  };
  // The profile behind a picture in the chat.
  const opens = (x) => { const pic = disc(x); const el = h('button', { type: 'button', className: 'face', title: t('pf_see').replace('{n}', x.name), 'aria-label': t('pf_see').replace('{n}', x.name), onclick: () => profile(x.id) }, ...pic.childNodes); return el; };
  function profile(id) {
    const x = who(id); const box = document.getElementById('dialog'); if (!x) return; const close = () => box.close();
    const to = (then) => { close(); if (inside) toChat(); choose(x.room); then?.(); };
    const pic = disc(x.avatar ? { ...x, avatar: x.avatar.replace(/size=\d+/, 'size=256') } : x); pic.append(dot(x.status));
    const line = (k, value) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, value)); const by = (i, k, video) => h('button', { type: 'button', className: 'round', title: t(k), 'aria-label': t(k), onclick: () => to(() => calls.start(x.room, video)) }, icon(i));
    box.replaceChildren(h('div', { className: 'prof1' }, h('div', { className: 'banner1' }), h('button', { type: 'button', className: 'round shut1', title: t('ct_close'), 'aria-label': t('ct_close'), onclick: close }, '×'), pic,
      h('div', {}, h('h1', {}, x.me ? `${x.name} (${t('ct_me')})` : x.name), h('p', { className: 'soft' }, position(x.title))),
      h('div', { className: 'now1' }, h('span', {}, doing(x)), timer(x)),
      h('dl', {}, line('pf_tickets', String(x.tickets)), x.joined ? line('pf_since', new Intl.DateTimeFormat(lang(), { month: 'long', year: 'numeric' }).format(x.joined)) : null),
      h('div', { className: 'go1' }, x.me ? h('button', { type: 'button', className: 'main', onclick: () => ownStatus(me()) }, icon('pencil'), t(x.words ? 'sh_ownEdit' : 'pf_status')) : [h('button', { type: 'button', className: 'main', onclick: () => to(() => { if (!small()) focus(); }) }, icon('support'), t('pf_write')), by('phone', 'ca_phone', false), by('video', 'ca_video', true)])));
    box.onclick = (e) => { if (e.target === box && box.querySelector('.prof1')) close(); };
    if (!box.open) box.showModal();
  }
  const person = (x) => h('button', { type: 'button', className: 'mate', 'aria-current': String(x.room === room), onclick: () => choose(x.room) }, face(x),
    h('span', { className: 'who' }, h('b', {}, x.name), h('small', {}, x.last ? `${x.last.mine ? `${t('ct_you')} ` : ''}${x.last.text || t(x.last.kind === 'voice' ? 'vm_title' : x.last.kind === 'call' ? 'ca_call' : 'ct_file')}` : `${doing(x)} · ${position(x.title)}`)), badge(x.fresh));

  // Files
  // Pictures get smaller before they are sent. That also takes out where a photo was made. A "Document" goes as it is.
  async function shrink(file) {
    const kind = file.type || (/\.hei[cf]$/i.test(file.name) ? 'image/heic' : '');
    if (!/^image\/(jpeg|png|heic|heif)$/.test(kind)) return file;
    try {
      const picture = await createImageBitmap(file, { imageOrientation: 'from-image' }); const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
      const canvas = h('canvas', { width: Math.max(1, Math.round(picture.width * scale)), height: Math.max(1, Math.round(picture.height * scale)) }); const pen = canvas.getContext('2d');
      const make = (type) => new Promise((done) => { canvas.toBlob(done, type, 0.85); });
      pen.imageSmoothingQuality = 'high'; pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
      let small1 = await make('image/webp');
      // Some browsers can't write WebP. JPEG has no see-through parts, so those become white.
      if (small1?.type !== 'image/webp') { pen.globalCompositeOperation = 'destination-over'; pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height); small1 = await make('image/jpeg'); }
      picture.close(); canvas.width = 0;
      if (!small1 || (small1.size >= file.size && !/hei/.test(kind))) return file;
      return new File([small1], `${file.name.replace(/\.[^.]*$/, '') || 'image'}.${small1.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: small1.type });
    } catch { return file; } // a picture this browser can't read
  }
  async function upload(file) {
    let res; try { res = await fetch(`/api/support/upload?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }); } catch { throw new Error(t('offline')); }
    const r = await res.json().catch(() => ({ code: 'unknown' }));
    if (!res.ok) throw new Error(`${file.name}: ${t(typeof r.code === 'string' ? `e_${r.code}` : 'offline')}`);
    return r.file;
  }
  async function add(files, whole = false) {
    const to = now(); busy += 1; redraw();
    for (const file of [...files].slice(0, 10)) { try { waiting[to] = [...(waiting[to] ?? []), await upload(whole ? file : await shrink(file))].slice(0, 10); } catch (e) { toast(e.message); } }
    busy -= 1; redraw(); document.getElementById('team-text')?.focus();
  }
  const pickFile = (accept, whole) => { const input = h('input', { type: 'file', multiple: true, accept }); input.onchange = () => add(input.files, whole); input.click(); };
  const url = (f) => `/api/support/file/${f.id}`;
  const show = (f, voiced) => h('div', { className: `shared ${f.kind}` }, f.kind === 'image' ? h('a', { href: url(f), target: '_blank', rel: 'noreferrer' }, h('img', { src: url(f), alt: f.name, loading: 'lazy' })) : f.kind === 'audio' ? h('audio', { src: url(f), controls: true, preload: 'metadata' }) : f.kind === 'video' ? h('video', { src: url(f), controls: true, preload: 'metadata', playsInline: true }) : null,
    voiced ? null : h('a', { className: 'name', href: url(f), download: f.name }, icon('file'), h('span', {}, f.name), h('small', {}, size(f.size))));

  function noteDialog() {
    const to = now(); const title = h('input', { id: 'f-title', maxLength: 80, required: true }); const text = h('textarea', { id: 'f-text', rows: 7, maxLength: 4000, required: true });
    openForm(t('ct_note'), [field(t('ct_noteTitle'), title), field(t('ct_noteText'), text)], t('ct_share'), () => send('say', { room: to, kind: 'note', title: title.value, text: text.value }), false, () => '');
  }
  const active = () => data().tickets.filter((x) => !['resolved', 'closed'].includes(x.status));
  const label = (x) => `${x.id}. ${x.handle}: ${x.messages[0].text.slice(0, 60)}`;
  function ticketDialog() {
    const to = now(); const list = active(); if (!list.length) { toast(t('s_noneOpen')); return; }
    const which = select('f-ticket', list.map((x) => [String(x.id), label(x)])); const text = h('textarea', { id: 'f-text', rows: 3, maxLength: 2000 });
    openForm(t('ct_ticket'), [field(t('s_ticket'), which), field(t('ct_comment'), text)], t('ct_share'), () => send('say', { room: to, ticket: Number(which.value), text: text.value }), false, () => '');
  }
  const addMenu = () => {
    const boss = state().team?.boss; const item = (i, k, act) => h('button', { type: 'button', role: 'menuitem', onclick: () => { plus = false; redraw(); act(); } }, icon(i), t(k));
    return h('div', { className: 'plusMenu', role: 'menu', hidden: !plus }, boss ? null : item('escalate', 'ct_escalate', () => escalate()), item('devs', 'ct_assign', () => assign()), item('tickets', 'ct_ticket', ticketDialog),
      item('image', 'ct_photo', () => pickFile('image/*,video/*')), item('sound', 'ct_audio', () => pickFile('audio/*')), item('file', 'ct_doc', () => pickFile('', true)), item('note', 'ct_note', noteDialog));
  };
  const lasted = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);
  // Links and names in a message. Everything is added as text.
  function rich(m) {
    const called = [...(m.names ?? [])].sort((a, b) => b.length - a.length).map((n) => `@${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    return m.text.split(new RegExp(`(https?://[^\\s<>"]+${called.length ? `|${called.join('|')}` : ''})`, 'gi')).flatMap((part, i) => {
      if (i % 2 === 0) return [part];
      if (part[0] === '@') return [h('b', { className: 'named' }, part)];
      const link = part.replace(/[.,;:!?)\]'»]+$/, '');
      return [h('a', { href: link, target: '_blank', rel: 'noreferrer' }, link), part.slice(link.length)];
    });
  }
  const focus = () => document.getElementById('team-text')?.focus();
  const inShort = (x) => x.text || t(x.kind === 'voice' ? 'vm_title' : x.kind === 'ticket' ? 's_ticket' : 'ct_file');
  const act = async (what, body) => { menu = null; held = null; try { await send(what, body); } catch (e) { toast(e.message); redraw(); } };
  const reply = (m) => { const r = now(); menu = null; held = null; delete editing[r]; replying[r] = { id: m.id, by: m.mine ? t('ct_self') : who(m.who)?.name ?? m.by, text: (m.head ?? inShort(m)).slice(0, 90) }; redraw(); focus(); };
  const canEdit = (m) => m.mine && !['call', 'voice', 'escalated'].includes(m.kind);
  function edit(m) {
    const r = now(); menu = null; held = null;
    if (m.kind === 'note') { redraw(); const text = h('textarea', { id: 'f-text', rows: 7, maxLength: 4000, required: true, value: m.text }); openForm(m.head, [field(t('ct_noteText'), text)], t('save'), () => send('edit', { id: m.id, text: text.value })); return; }
    delete replying[r]; editing[r] = { id: m.id, text: m.text }; redraw(); focus();
  }
  function tools(m) {
    const on = menu === m.id; const small1 = (i, k, act1, more = {}) => h('button', { type: 'button', title: t(k), 'aria-label': t(k), onclick: act1, ...more }, icon(i));
    const item = (i, k, act1, cls = '') => h('button', { type: 'button', role: 'menuitem', className: cls, onclick: act1 }, icon(i), t(k));
    return h('div', { className: `tools${on ? ' on' : ''}${held === m.id ? ' held' : ''}` }, h('div', { className: 'fast' }, FAST.map((emoji) => h('button', { type: 'button', 'aria-label': emoji, 'aria-pressed': String(Boolean(m.reactions?.find((x) => x.emoji === emoji)?.mine)), onclick: () => act('react', { id: m.id, emoji }) }, emoji))), small1('reply', 'ct_reply', () => reply(m), { className: 'quick1' }), small1('dots', 'ct_more', (e) => { menuUp = e.currentTarget.getBoundingClientRect().top > innerHeight / 2; menu = on ? null : m.id; plus = false; redraw(); document.querySelector('.msgMenu button')?.focus({ preventScroll: true }); }, { 'aria-expanded': String(on), 'aria-haspopup': 'menu' }),
      on ? h('div', { className: menuUp ? 'msgMenu up' : 'msgMenu', role: 'menu' },
        h('div', { className: 'faces' }, REACTIONS.map((emoji) => h('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(Boolean(m.reactions?.find((x) => x.emoji === emoji)?.mine)), 'aria-label': emoji, onclick: () => act('react', { id: m.id, emoji }) }, emoji))),
        item('reply', 'ct_reply', () => reply(m)), m.text && item('file', 'copy', () => copy(m.text)), canEdit(m) && item('pencil', 'edit', () => edit(m)), talkNow()?.mayPin && item('pin', m.pinned ? 'ct_unpin' : 'ct_pin', () => act('pin', { id: m.id, on: !m.pinned })),
        (m.mine || (state().team?.boss && !now().startsWith('dm:'))) && item('bin', 'chat_delete', () => act('unsay', { id: m.id }), 'bad'), m.read?.length ? h('p', { className: 'readBy' }, ticks(m.seen), h('span', {}, t('ct_read').replace('{n}', names(m.read)))) : null) : null);
  }
  const copy = async (text) => { menu = null; held = null; try { await navigator.clipboard.writeText(text); toast(t('al_copied')); } catch { toast(t('offline')); } redraw(); };
  const card = (id, note) => { const ticket = data().tickets.find((y) => y.id === id); return h('div', { className: 'about' }, h('span', {}, `${t('s_ticket')} ${id}`), ticket ? chip(ticket) : null, ticket ? h('small', {}, `${ticket.handle}: ${ticket.messages[0].text.slice(0, 90)}`) : h('small', {}, t('ct_gone')), ticket && note ? button(t('open'), () => openTicket(ticket)) : null); };
  function message(m, before) {
    if (m.kind === 'call') return h('div', { className: 'called', 'data-id': m.id }, icon(m.video ? 'video' : 'phone'), h('span', {}, `${t(`ca_${m.secs === null ? 'missed' : 'done'}${m.mine ? 'Mine' : ''}`).replace('{n}', m.by)}${m.secs === null ? '' : ` · ${lasted(m.secs)}`} · ${clock(m.at)}`));
    const x = who(m.who); const near = before && before.kind !== 'call' && before.who === m.who && m.at - before.at < 300_000 && day(before.at) === day(m.at);
    const old = m.reply; const direct = now().startsWith('dm:');
    const stamp = () => [m.pinned ? icon('pin') : null, m.edited ? `${t('ct_edited')} ` : '', clock(m.at), m.mine ? ticks(m.seen) : null];
    const name = h('b', { className: 'name1' }, x?.name ?? m.by); name.style.color = `light-dark(${tone(m.who)[0]},${tone(m.who)[1]})`;
    return h('div', { className: `msg bub${m.mine ? ' own' : ''}${near ? ' near' : ''}${m.you ? ' forMe' : ''}${glow === m.id ? ' glow' : ''}${menu === m.id ? ' chosen' : ''}${m.reactions ? ' liked' : ''}`, 'data-id': m.id },
      h('div', { className: 'told' }, tools(m), near ? null : x ? opens(x) : disc({ name: m.by, id: m.who }), near || m.mine || direct ? null : h('div', { className: 'name2' }, name, h('small', {}, position(m.title))),
        old ? (old.id ? h('button', { type: 'button', className: 'quoted', title: t('ct_seeFirst'), onclick: () => goTo(old.id) }, h('b', {}, old.mine ? t('ct_self') : old.by), h('span', {}, inShort(old))) : h('p', { className: 'quoted' }, h('span', {}, t('ct_origGone')))) : null,
        m.kind === 'escalated' ? h('b', { className: 'flag' }, icon('escalate'), t('ct_escalated')) : m.kind === 'note' ? h('b', { className: 'flag' }, icon('note'), m.head) : m.kind === 'voice' ? h('b', { className: 'flag' }, icon('mic'), t('vm_title')) : null,
        m.ticket ? card(m.ticket, true) : null, m.files.length ? h('div', { className: 'files' }, m.files.map((f) => show(f, m.kind === 'voice'))) : null,
        m.cleared ? h('p', { className: 'soft cleared' }, icon('file'), t(m.cleared > 1 ? 'ct_clearedMany' : 'ct_cleared').replace('{n}', m.cleared)) : null,
        m.text ? h('p', {}, rich(m), h('span', { className: 'when ghost', 'aria-hidden': 'true' }, stamp())) : null, h('span', { className: m.text ? 'when' : 'when alone' }, stamp()),
        m.reactions ? h('div', { className: 'marks' }, m.reactions.map((r) => h('button', { type: 'button', className: 'reaction', 'aria-pressed': String(r.mine), title: names(r.names), 'aria-label': `${r.emoji} ${names(r.names)}`, onclick: () => act('react', { id: m.id, emoji: r.emoji }) }, r.emoji, r.names.length > 1 ? h('span', {}, String(r.names.length)) : null))) : null));
  }
  const TONES = [['#7a3fb0', '#d3b0ff'], ['#0f6f63', '#7fe0cf'], ['#a3460f', '#ffb98a'], ['#a32a5e', '#ff9fc4'], ['#2a5fa8', '#9cc8ff'], ['#5d6b12', '#d4e07a']];
  const tone = (id) => TONES[[...String(id)].reduce((n, c) => n + Number(c), 0) % TONES.length];
  const ticks = (seen) => h('span', { className: seen ? 'receipt seen' : 'receipt', role: 'img', title: t(seen ? 'ct_seen' : 'ct_unseen'), 'aria-label': t(seen ? 'ct_seen' : 'ct_unseen') }, icon('ticks'));
  const disc = (x) => { const el = face({ ...x, status: null }); const pic = el.querySelector('.pic'); if (pic) pic.style.background = tone(x.id)[0]; return el; };
  const fits = (box) => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight + 2, 160)}px`; };

  // The names that fit after an "@", while someone types.
  let picks = []; let pickAt = 0;
  function suggest(text) {
    const box = document.getElementById('names'); if (!box) return;
    const typed = text.value.slice(0, text.selectionStart).match(/(?:^|[\s(])@([^\s@]{0,30})$/); const q = typed && plain(typed[1]);
    picks = typed ? (talkNow()?.people ?? []).map(who).filter((x) => x && !x.me && plain(x.name).split(' ').some((part) => part.startsWith(q))).slice(0, 6) : []; pickAt = Math.min(pickAt, Math.max(0, picks.length - 1));
    box.hidden = !picks.length; box.replaceChildren(...picks.map((x, i) => h('button', { type: 'button', role: 'option', 'aria-selected': String(i === pickAt), onpointerdown: (e) => e.preventDefault(), onclick: () => take(text, x) }, face(x), h('span', { className: 'who' }, h('b', {}, x.name), h('small', {}, position(x.title))))));
  }
  function take(text, x) {
    const end = text.selectionStart; const start = text.value.slice(0, end).lastIndexOf('@'); const word = `@${x.name} `;
    text.value = text.value.slice(0, start) + word + text.value.slice(end); text.setSelectionRange(start + word.length, start + word.length); picks = []; pickAt = 0;
    text.dispatchEvent(new Event('input')); text.focus();
  }
  const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

  // On a phone, holding a message shows the quick reactions.
  const letGo = () => { held = null; for (const el of document.querySelectorAll('.tools.held')) el.classList.remove('held'); };
  function holding(stream) {
    let timer = null; let from = null; let caught = false; const stop = () => clearTimeout(timer);
    stream.addEventListener('pointerdown', (e) => {
      caught = false; stop(); const row = e.target.closest('.bub'); if (e.pointerType === 'mouse' || !e.target.closest('.told') || e.target.closest('.tools,audio,video')) return;
      from = [e.clientX, e.clientY]; timer = setTimeout(() => { caught = true; letGo(); held = Number(row.dataset.id); row.querySelector('.tools').classList.add('held'); navigator.vibrate?.(12); }, 420);
    });
    stream.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop(); });
    for (const kind of ['pointerup', 'pointercancel', 'scroll']) stream.addEventListener(kind, stop);
    stream.addEventListener('contextmenu', (e) => { if (caught) e.preventDefault(); });
    stream.addEventListener('click', (e) => { if (caught) { caught = false; e.preventDefault(); e.stopPropagation(); } }, true);
  }

  // The messages, and the box to write in.
  function conversation() {
    const x = data(); const r = now(); const talk = talkNow(); const other = x.people.find((y) => y.room === r); const files = waiting[r] ?? []; const change = editing[r]; const answer = replying[r];
    if (!talk && asked !== r) { asked = r; again().then(hear); }
    const stream = h('div', { className: 'stream', tabIndex: 0, role: 'log', 'aria-label': titleOf(r) });
    const nodes = () => [...stream.querySelectorAll('[data-id]')]; const at = (id) => stream.querySelector(`[data-id="${id}"]`);
    stream.addEventListener('scroll', () => {
      if (!stream.isConnected) return;
      stick = !talk?.newer && stream.scrollHeight - stream.scrollTop - stream.clientHeight < 60; const edge = stream.getBoundingClientRect().top;
      const first = nodes().find((el) => el.getBoundingClientRect().bottom > edge); anchor = first ? { id: first.dataset.id, y: first.getBoundingClientRect().top - edge } : null;
    });
    if (!talk) stream.append(h('p', { className: 'soft none' }, t('loading')));
    else {
      if (talk.older) stream.append(h('div', { className: 'further' }, button(t('ct_older'), () => goTo(x.chat[0].id, 'start'))));
      let before = null;
      for (const m of x.chat) { if (!before || day(before.at) !== day(m.at)) stream.append(h('div', { className: 'day' }, h('span', {}, day(m.at)))); stream.append(message(m, before)); before = m; }
      if (!x.chat.length) stream.append(h('p', { className: 'soft none' }, t(inside ? 'ct_ticketNone' : 'chat_none')));
      if (talk.newer) stream.append(h('div', { className: 'further' }, button(t('ct_newer'), () => goTo(x.chat.at(-1).id, 'start')), button(t('ct_newest'), toNewest, 'main')));
    }
    const text = h('textarea', { id: 'team-text', rows: 1, maxLength: 2000, value: change?.text ?? drafts[r] ?? '', placeholder: other ? t('ct_writeTo').replace('{n}', other.name) : inside || r.startsWith('ticket:') ? t('ct_writeTicket') : t('ct_writeIn').replace('{n}', titleOf(r)), 'aria-label': t('chat_write'), oninput: (e) => { if (editing[r]) editing[r].text = e.target.value; else { drafts[r] = e.target.value; if (e.target.value.trim()) tellTyping(); } fits(e.target); suggest(e.target); } });
    const stop = () => { delete editing[r]; delete replying[r]; redraw(); focus(); };
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (change) { if (!change.text.trim()) return; delete editing[r]; try { await send('edit', { id: change.id, text: change.text }); focus(); } catch (err) { editing[r] = change; toast(err.message); redraw(); } return; }
      const old = drafts[r] ?? ''; const own = waiting[r] ?? []; if (busy || (!old.trim() && !own.length)) return;
      drafts[r] = ''; waiting[r] = []; delete replying[r]; stick = true; place = null; anchor = null; target = null;
      try { await send('say', { room: r, text: old, files: own.map((f) => f.id), reply: answer?.id }); focus(); } catch (err) { drafts[r] = old; waiting[r] = own; if (answer) replying[r] = answer; toast(err.message); redraw(); }
    } },
    inside ? h('div', { className: 'status' }, h('span', { className: 'typing1' }, typingText())) : null,
    change || answer ? h('div', { className: 'doing' }, icon(change ? 'pencil' : 'reply'), h('span', {}, change ? t('ct_editing') : [t('ct_replying'), ' ', h('b', {}, answer.by), ` ${answer.text}`]), h('button', { type: 'button', className: 'x', 'aria-label': t('cancel'), title: t('cancel'), onclick: stop }, '×')) : null,
    files.length || busy ? h('div', { className: 'chips' }, files.map((f) => h('span', { className: 'chip' }, `${f.name} `, h('button', { type: 'button', className: 'x', 'aria-label': `${t('ct_takeOff')} ${f.name}`, onclick: () => { waiting[r] = files.filter((y) => y !== f); redraw(); } }, '×'))), busy ? h('span', { className: 'chip' }, t('ct_loading')) : null) : null,
    voice.on() ? voice.bar() : h('div', { className: 'write' }, change ? null : h('button', { type: 'button', className: 'plus', 'aria-label': t('ct_add'), title: t('ct_add'), 'aria-expanded': String(plus), 'aria-haspopup': 'menu', onclick: () => { plus = !plus; menu = null; redraw(); } }, icon('plus')), text, change ? null : h('button', { type: 'button', className: 'plus mic', 'aria-label': t('vm_start'), title: t('vm_start'), onclick: () => { spoken = r; voice.begin(); } }, icon('mic')), h('button', { type: 'submit', className: 'main send', 'aria-label': t(change ? 'save' : 's_send'), title: t(change ? 'save' : 's_send') }, icon(change ? 'check' : 'send'))), addMenu(), h('div', { id: 'names', className: 'plusMenu names1', role: 'listbox', 'aria-label': t('ct_people'), hidden: true }));
    text.onkeydown = (e) => {
      if (e.isComposing) return;
      if (picks.length && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Escape') { picks = []; document.getElementById('names').hidden = true; } else if (['Enter', 'Tab'].includes(e.key)) take(text, picks[pickAt]); else { pickAt = (pickAt + (e.key === 'ArrowDown' ? 1 : -1) + picks.length) % picks.length; suggest(text); }
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
      else if (e.key === 'Escape' && (change || answer)) { e.preventDefault(); stop(); }
      else if (e.key === 'ArrowUp' && !text.value && !change) { const last = talk && x.chat.findLast((m) => canEdit(m) && m.kind !== 'note' && m.text); if (last) { e.preventDefault(); edit(last); } }
    };
    text.onblur = () => { picks = []; const box = document.getElementById('names'); if (box) box.hidden = true; };
    text.onpaste = (e) => { if (!change && e.clipboardData?.files.length) { e.preventDefault(); add(e.clipboardData.files); } };
    requestAnimationFrame(() => {
      if (!stream.isConnected) return;
      const goal = target && talk && at(target.id);
      if (goal && arrived) { goal.scrollIntoView({ block: target.block }); target = null; } else if (stick) stream.scrollTop = stream.scrollHeight; else if (anchor && at(anchor.id)) stream.scrollTop += at(anchor.id).getBoundingClientRect().top - stream.getBoundingClientRect().top - anchor.y;
      if (talk && target && arrived) target = null; // it was deleted
      if (text.isConnected && text.value) fits(text);
    });
    // Pictures make the list longer when they arrive.
    stream.addEventListener('load', () => { if (stick) stream.scrollTop = stream.scrollHeight; }, true);
    holding(stream);
    return [h('div', { className: 'wall' }, stream), form];
  }
  const catches = { ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); if (e.dataTransfer.files.length) add(e.dataTransfer.files); } };

  // Next to the conversation: what is pinned, its tickets and its files.
  function side(talk) {
    const part = (title, list) => (list.length ? [h('h2', {}, `${title} `, h('small', {}, String(list.length))), ...list] : []);
    const all = [...part(t('ct_pins'), talk.pins.map((m) => h('button', { type: 'button', className: 'keep', onclick: () => goTo(m.id) }, h('b', {}, m.mine ? t('ct_self') : m.by), h('span', {}, m.head ? `${m.head}: ${m.text}` : inShort(m))))),
      ...part(t('s_tickets'), talk.tickets.map((id) => data().tickets.find((y) => y.id === id)).filter(Boolean).map((y) => h('button', { type: 'button', className: 'keep', onclick: () => openTicket(y) }, h('b', {}, `${y.id}. ${y.handle}`), h('span', {}, statusName(y.status, false))))),
      ...part(t('ct_filesHere'), talk.files.map((f) => h('button', { type: 'button', className: 'keep', onclick: () => goTo(f.message) }, h('span', {}, f.name), h('small', {}, size(f.size))))),
      ...(talk.files.length ? [h('p', { className: 'soft' }, t('ct_filesDays'))] : [])];
    return h('section', { className: 'beside1', 'aria-label': t('ct_info') }, h('div', { className: 'sideHead' }, h('b', {}, t('ct_info')), h('button', { type: 'button', className: 'x', 'aria-label': t('ct_close'), title: t('ct_close'), onclick: () => { panel = false; redraw(); } }, '×')), small() && channel(room) && !inside && state().team?.lead ? button(t('ct_chanEdit'), () => channelDialog(channel(room))) : null, all.length ? all : h('p', { className: 'soft' }, t(talk.mayPin ? 'ct_infoNone' : 'ct_infoNone2')));
  }
  function channelDialog(c) {
    const name = h('input', { id: 'f-name', maxLength: 30, required: true, autocomplete: 'off', value: c ? channelName(c) : '' }); const leads = h('input', { id: 'f-leads', type: 'checkbox', checked: c?.leads ?? false }); let made;
    openForm(t(c ? 'ct_chanEdit' : 'ct_chanNew'), [field(t('name'), name), c?.room === 'team' ? h('p', { className: 'soft' }, t('ct_chanFirst')) : h('div', {}, h('label', { className: 'check' }, leads, t('ct_chanLeads')), h('p', { className: 'soft' }, t(c?.leads ? 'ct_chanOpenText' : 'ct_chanLeadsText'))),
      c && c.room !== 'team' && button(t('ct_chanDelete'), () => openForm(t('ct_chanDelete'), [h('p', {}, t('ct_chanSure').replace('{n}', channelName(c)))], t('del'), async () => { if (room === c.room) { room = 'team'; fromStart(); } await send('dropChannel', { room: c.room }); }, true), 'danger')].filter(Boolean), t('save'),
    async () => { made = await send('setChannel', { room: c?.room, name: c && name.value === channelName(c) ? null : name.value, leads: leads.checked }); }, false, () => { if (!c) setTimeout(() => choose(made.room)); return t('done'); });
    if (!c) name.focus();
  }

  // The list: channels, chats about tickets and people, or what a search found.
  const ago1 = (ms) => (new Date(ms).toDateString() === new Date().toDateString() ? clock(ms) : new Date(ms).toDateString() === new Date(Date.now() - 864e5).toDateString() ? t('ct_yesterday') : new Intl.DateTimeFormat(lang(), { weekday: 'short' }).format(ms));
  const peek = (x) => x.text || t(x.kind === 'voice' ? 'vm_title' : x.kind === 'call' ? 'ca_call' : x.kind === 'ticket' ? 's_ticket' : 'ct_file');
  const item1 = (r, pic, name, last, fresh, none = t('chat_none'), one = false) => h('button', { type: 'button', className: fresh ? 'mate row1 new' : 'mate row1', 'aria-current': String(r === room), onclick: () => choose(r) }, pic,
    h('span', { className: 'who' }, h('span', { className: 'first1' }, h('b', {}, name), last ? h('small', {}, ago1(last.at)) : null),
      h('span', { className: 'low1' }, last?.mine ? ticks(last.seen) : null, h('small', {}, last ? `${last.mine || one ? '' : `${last.by}: `}${peek(last)}` : none), badge(fresh))));
  const sign = (i) => h('span', { className: 'sign' }, icon(i));
  function rooms() {
    const x = data(); const others = x.people.filter((y) => !y.me); const about = x.ticketRooms.filter((y) => y.part || y.room === room).slice(0, 8);
    return [h('h2', { className: 'hid1' }, t('channels')), ...x.channels.map((c) => item1(c.room, sign(c.leads ? 'lock' : 'channels'), channelName(c), c.last, c.fresh)),
      ...(about.length ? [h('h2', { className: 'hid1' }, t('ct_about')), ...about.map((y) => item1(y.room, sign('tickets'), `${y.ticket}. ${ticketIn(y.room)?.handle ?? ''}`, y.last, y.fresh))] : []),
      h('h2', { className: 'hid1' }, t('ct_people')), ...(others.length ? others.map((y) => { const pic = disc(y); pic.append(dot(y.status)); return item1(y.room, pic, y.name, y.last, y.fresh, `${doing(y)} · ${position(y.title)}`, true); }) : [h('p', { className: 'soft' }, t('ct_alone'))])];
  }
  function results() {
    if (!found) return [h('p', { className: 'soft' }, t('loading'))];
    const hit = (go1, top1, text) => h('button', { type: 'button', className: 'hit', onclick: go1 }, h('small', {}, top1), h('span', {}, text)); const at = (x) => `${x.mine ? t('ct_self') : x.by} · ${titleOf(x.room)} · ${day(x.at)}`;
    const people = found.people.map(who).filter(Boolean); const all = [
      ...(people.length ? [h('h2', {}, t('ct_people')), ...people.map(person)] : []),
      ...(found.files.length ? [h('h2', {}, t('ct_filesHere')), ...found.files.map((f) => hit(() => choose(f.room, true, f.message), at(f), f.name))] : []),
      ...(found.messages.length ? [h('h2', {}, t('ct_messages')), ...found.messages.map((m) => hit(() => choose(m.room, true, m.id), at(m), m.text))] : [])];
    return all.length ? all : [h('p', { className: 'soft' }, t('ct_nothing'))];
  }
  const searching = () => query.trim().length > 1;
  const showList = () => listBox?.replaceChildren(...(searching() ? results() : rooms()).filter(Boolean));
  function lookFor(value) {
    query = value; clearTimeout(looking); found = null; showList(); if (!searching()) return;
    const asked1 = query; looking = setTimeout(async () => { let r = null; try { const res = await fetch(`/api/support/find?q=${encodeURIComponent(asked1)}`); if (res.ok) r = await res.json(); } catch { /* told below */ } if (query !== asked1) return; if (!r) toast(t('offline')); found = r ?? { people: [], files: [], messages: [] }; showList(); }, 250);
  }

  function page() {
    const x = data(); inside = null;
    if (!(channel(room) || x.people.some((y) => y.room === room) || ticketIn(room))) { room = 'team'; fromStart(); }
    const other = x.people.find((y) => y.room === room); const own = channel(room); const ticket = ticketIn(room); const talk = talkNow(); const live = x.calls?.find((c) => c.room === room);
    listBox = h('div', { className: 'rooms1' });
    const find = h('input', { id: 'ct-find', type: 'search', value: query, placeholder: t('ct_find'), 'aria-label': t('ct_find'), autocomplete: 'off', oninput: (e) => lookFor(e.target.value) });
    const list = h('div', { className: 'mates' }, h('div', { className: 'listHead' }, h('div', { className: 'title1' }, h('h1', {}, t('chat')), state().team?.lead && h('button', { type: 'button', className: 'round', 'aria-label': t('ct_chanNew'), title: t('ct_chanNew'), onclick: () => channelDialog() }, icon('plus'))), find, myShift()), listBox); showList();
    const people = talk ? talk.people.length : x.people.length;
    const beside = talk && panel; const round = (i, k, act1, more = {}) => h('button', { type: 'button', className: 'round', 'aria-label': t(k), title: t(k), onclick: act1, ...more }, icon(i));
    const lead = own && state().team?.lead;
    const box = h('section', { className: 'conversation', ...catches },
      h('div', { className: 'talkHead' }, h('button', { type: 'button', className: 'back', 'aria-label': t('ct_back'), onclick: () => { open = false; redraw(); } }, '‹'), other ? disc(other) : own ? sign(own.leads ? 'lock' : 'channels') : ticket ? sign('tickets') : null,
        h('div', { className: 'who' }, h('b', {}, titleOf(room)), h('small', {}, h('span', { className: 'count1' }, other ? `${doing(other)} · ${position(other.title)}` : ticket ? t('ct_hidden').replace('{n}', ticket.handle) : `${own?.leads ? `${t('ct_leadsOnly')} · ` : ''}${t(people === 1 ? 'ct_member' : 'ct_members').replace('{n}', people)}`), h('span', { className: 'typing1' }, typingText()))),
        ticket ? button(t('ct_openTicket'), () => openTicket(ticket)) : null, lead && !small() ? round('pencil', 'ct_chanEdit', () => channelDialog(own)) : null,
        talk ? round('pin', 'ct_info', () => { panel = !beside; redraw(); }, { 'aria-pressed': String(Boolean(beside)) }) : null,
        ticket ? null : live ? h('button', { type: 'button', className: 'main join', disabled: calls.room() === room, onclick: () => calls.start(room, live.video) }, icon(live.video ? 'video' : 'phone'), calls.room() === room ? t('ca_inCall') : t('ca_join').replace('{n}', live.people.length)) : [round('phone', 'ca_phone', () => calls.start(room, false), { disabled: people < 2 }), round('video', 'ca_video', () => calls.start(room, true), { disabled: people < 2 })]),
      talk?.pins.length ? h('button', { type: 'button', className: 'pinbar', title: t('ct_seeFirst'), onclick: () => goTo(talk.pins[0].id) }, icon('pin'), h('span', {}, h('b', {}, t('ct_pinned')), h('span', {}, talk.pins[0].head ? `${talk.pins[0].head}: ${talk.pins[0].text}` : inShort(talk.pins[0]))), icon('fold')) : null,
      h('div', { className: beside ? 'both with' : 'both' }, h('div', { className: 'main1' }, conversation()), beside ? side(talk) : null));
    return [h('div', { className: open ? 'teams open' : 'teams' }, list, box)];
  }
  // The chat of a ticket, for the tickets page. Without an ID that page shows no chat.
  function within(id) {
    const next = id ? `ticket:${id}` : null; if (next !== inside) { inside = next; fromStart(); }
    return next ? h('div', { className: 'main1', ...catches }, conversation()) : null;
  }
  document.addEventListener('pointerdown', (e) => { if (held && !e.target.closest?.('.tools')) letGo(); if (menu && !e.target.closest?.('.tools')) { menu = null; document.querySelector('.msgMenu')?.remove(); for (const el of document.querySelectorAll('.tools.on,.msg.chosen')) el.classList.remove('on', 'chosen'); }
    if (plus && !e.target.closest?.('.plusMenu,.plus')) { plus = false; document.querySelector('.plusMenu:not(.names1)')?.setAttribute('hidden', ''); document.querySelector('.plus')?.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu && !isDialogOpen()) { const id = menu; menu = null; redraw(); document.querySelector(`[data-id="${id}"] .tools [aria-haspopup]`)?.focus({ preventScroll: true }); }
    if (e.key === 'Escape' && plus && !isDialogOpen()) { plus = false; redraw(); document.querySelector('.plus')?.focus(); } });
  // Who is at work now, for the overview
  const atWork = () => h('section', { className: 'card' }, h('div', { className: 'cat flat' }, h('h2', {}, t('sh_title')), myShift()), h('div', { className: 'crew' }, data().people.map((x) => h('div', { className: 'row' }, face(x), h('div', { className: 'what' }, h('b', {}, x.me ? `${x.name} (${t('ct_me')})` : x.name), h('small', {}, `${doing(x)} · ${t('sh_load').replace('{n}', x.tickets)}`)), timer(x)))));
  const keep = () => ({ room, open, drafts, waiting, replying, editing }); const inWork = () => Boolean(calls.room() || voice.on() || busy);
  const restore = (x) => { room = x.room; open = x.open; Object.assign(drafts, x.drafts); Object.assign(waiting, x.waiting); Object.assign(replying, x.replying); Object.assign(editing, x.editing); };
  return { keep, restore, busy: inWork, page, within, inside: () => Boolean(inside), hear, connect: () => calls.connect(), again: () => calls.redraw(), atWork, upload, where: () => `room=${encodeURIComponent(now())}${place ? `&at=${place}` : ''}`, go: (next) => choose(next), who, name: (id) => who(id)?.name ?? t('tk_nobody') };
}
