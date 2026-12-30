import { WORDS } from '/hexi/words.js';

let lang = (localStorage.lang ?? navigator.language).startsWith('fr') ? 'fr' : 'en';
const nb = (text) => (lang === 'fr' ? text.replace(/ (?=[?!:;»])/g, '\u00a0') : text);
const t = (key, n) => nb((WORDS[lang][key] ?? WORDS.en[key] ?? key)).replace(/\{\w+\}/, () => n ?? '');
const $ = (id) => document.getElementById(id);
const save = (key, value) => { try { localStorage[key] = value; } catch { /* private window */ } };

// Building blocks. Text always goes in as text, never as markup.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) { if (k in el && !k.startsWith('aria') && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
  return el;
}
const PATHS = {
  home: 'M3 11l9-7 9 7M5 10v10h14V10', tickets: 'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v11', chat: 'M4 5h16v11H11l-5 4v-4H4z', customers: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c2.200.8 3.500 2.700 3.500 5.500',
  team: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 9v6M9 12h6', reports: 'M4 20V10M10 20V4M16 20v-8M21 20H3', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', key: 'M8 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h9v4M17 12v3', eye: 'M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', clip: 'M20 11l-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700l-8.500 8.500a1.600 1.600 0 0 1-2.300-2.300L14.500 7.500', back: 'M14 5l-7 7 7 7', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', pen: 'M4 20l1-5L16 4l4 4L9 19z',
};
const NS = 'http://www.w3.org/2000/svg';
const svg = (attrs, ...paths) => { const el = document.createElementNS(NS, 'svg'); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); for (const p of paths) { const x = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries(p)) x.setAttribute(k, v); el.append(x); } return el; };
const icon = (name) => svg({ class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, { d: PATHS[name] });
const logo = () => svg({ class: 'logo', viewBox: '0 0 100 100', 'aria-hidden': 'true' }, { d: 'M8 26 38 8.900V40H62V8.900L92 26V74L62 91.100V60H38V91.100L8 74Z', fill: '#fff' }, { d: 'M50 9 60 14.800V26.300L50 32 40 26.300V14.800Z', fill: '#ffd84a' });
const tone = (text) => { let n = 0; for (const c of String(text)) n = (n * 31 + c.codePointAt(0)) % 6; return `t${n}`; };
const face = (name, big = false, image = null) => h('span', { className: `face ${tone(name)}${big ? ' big' : ''}`, 'aria-hidden': 'true' }, image ? h('img', { src: image, alt: '' }) : ([...String(name || '?')][0] ?? '?').toUpperCase());
const btn = (label, onclick, look = '', pic = null) => h('button', { type: 'button', className: `btn ${look}`, onclick }, pic && icon(pic), label);
const iconBtn = (label, onclick, pic) => h('button', { type: 'button', className: 'mini', title: label, 'aria-label': label, onclick }, icon(pic));
const pickOne = (id, label, options, value, onchange) => { const el = h('select', { id, 'aria-label': label, onchange: () => onchange?.(el.value) }, options.map(([v, text]) => h('option', { value: v }, text))); el.value = value; return el; };
const row = (label, value) => h('div', { className: 'row' }, h('span', {}, label), value instanceof Node ? value : h('b', {}, value));
const field = (label, input, help) => h('div', { className: 'field' }, h('label', { htmlFor: input.id }, label), input, help && h('small', {}, help));
const chip = (status) => h('span', { className: `chip ${status}` }, t(`s_${status}`));
const over = (x) => ['resolved', 'closed'].includes(x.status);
const plain = (text) => String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const date = (ms, o) => new Intl.DateTimeFormat(lang, o).format(ms);
const when = (ms) => (new Date(ms).toDateString() === new Date().toDateString() ? date(ms, { timeStyle: 'short' }) : date(ms, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }));
const span = (ms) => { const m = Math.max(1, Math.round(ms / 60_000)); return m < 60 ? t('min', m) : m < 2880 ? t('hour', Math.round(m / 60)) : t('day', Math.round(m / 1440)); };
const TITLES = { 'Founder, Owner & Dev': 'boss', Dev: 'dev', Trainee: 'trainee', 'Support Agent': 'agent', 'Senior Support Agent': 'senior', Developer: 'tech', 'Team Lead': 'lead' };
const position = (title) => (Object.hasOwn(TITLES, title) ? t(`pos_${TITLES[title]}`) : title);

// What the page knows, and where it is
let data = null; let version = ''; let page = 'tickets'; let open = null; let room = 'team'; let list = 'active'; let lost = false;
const drafts = {}; // the text of each ticket, by kind: { [`${id}:answer`]: '...' }
const modes = {}; const kept = new Map(); const waiting = {};
let query = ''; let typed = 0; let shownFor = null;
const PAGES = ['home', 'tickets', 'chat', 'customers', 'team', 'reports'];
const ticket = () => data.tickets.find((x) => x.id === open);
const customerOf = (x) => data.customers.find((c) => c.key === x.customer);
const myself = () => data.people.find((p) => p.me);
const nameOf = (id) => (id ? data.people.find((p) => p.id === id)?.name ?? '?' : t('nobody'));

function readHash() {
  const [where, what] = decodeURIComponent(location.hash.slice(1)).split('/');
  page = PAGES.includes(where) ? where : 'tickets'; open = null;
  if (page === 'tickets' && /^\d+$/.test(what ?? '')) open = Number(what);
  if (page === 'customers' && what) open = what;
  if (page === 'chat') room = what || 'team';
}
const go = (where, what) => { const next = `#${where}${what ? `/${what}` : ''}`; if (location.hash === next) render(); else location.hash = next; };
addEventListener('hashchange', () => { readHash(); render(); refresh(); });

// Talking to the server
async function call(url, body) {
  let res;
  try { res = await fetch(url, body === undefined ? {} : body instanceof Blob ? { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw Object.assign(new Error(t('offline')), { lost: true }); }
  if (res.status === 401 || res.status === 404 && url.startsWith('/hexi/api/state')) { location.href = '/hexi'; throw new Error(t('signin')); }
  const r = await res.json().catch(() => ({ code: 'unknown' }));
  if (!res.ok) throw Object.assign(new Error(t(r.code === 'newer' ? 'newer' : WORDS.en[`e_${r.code}`] ? `e_${r.code}` : 'e_unknown')), { code: r.code });
  return r;
}
let turn = 0;
async function refresh() {
  const mine = ++turn; const reading = page === 'tickets' && open && !document.hidden;
  const r = await call(`/hexi/api/state?v=${version}&room=${encodeURIComponent(page === 'chat' ? room : 'team')}${reading ? `&ticket=${open}${Date.now() - typed < 10_000 ? '&writing=1' : ''}` : ''}`).catch((e) => { if (e.lost && !lost) { lost = true; toast(t('offline')); } return null; });
  if (!r || mine !== turn) return;
  lost = false;
  if (r.v === version && !r.me) { tick(); return; }
  version = r.v; data = r;
  if (choosing < Date.now()) render(); // an open list would close under someone's finger
}
let choosing = 0;
for (const kind of ['pointerdown', 'keydown']) document.addEventListener(kind, (e) => { if (e.target.tagName === 'SELECT') choosing = Date.now() + 20_000; });
for (const kind of ['change', 'focusout']) document.addEventListener(kind, (e) => { if (e.target.tagName === 'SELECT') choosing = 0; }, true);
const send = async (what, body) => { const r = await call(`/hexi/api/${what}`, body); await refresh(); return r; };
// For buttons and lists: does one thing, and says how it went.
const quick = async (what, body, said = t('done')) => { try { const r = await send(what, body); if (said) toast(said); return r; } catch (e) { toast(e.message); render(); return null; } };
let timer;
const loop = () => { clearTimeout(timer); timer = setTimeout(async () => { await refresh(); loop(); }, document.hidden ? 30_000 : 6000); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh().then(loop); });
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').className = ''; }, 5000); }

// One dialog for every form. `done` runs when it is sent.
function form(title, body, label, done) {
  const box = $('dialog'); const wrong = h('p', { className: 'wrong', role: 'alert', hidden: true });
  const go = h('button', { type: 'submit', className: 'btn main' }, label);
  const el = h('form', { onsubmit: async (e) => { e.preventDefault(); go.disabled = true; wrong.hidden = true; try { await done(); box.close(); } catch (err) { wrong.textContent = err.message; wrong.hidden = false; } finally { go.disabled = false; } } },
    h('h2', { id: 'dialog-title' }, title), body, wrong, h('div', { className: 'acts end' }, btn(t('cancel'), () => box.close()), label && go));
  box.replaceChildren(el); if (!box.open) box.showModal();
}
const area = (id, max, value = '', rows = 4) => h('textarea', { id, rows, maxLength: max, value });

// How long until an answer is due
function due(x) {
  if (over(x)) return h('span', {}, when(x.updated));
  if (!x.due) return h('span', {}, t('paused'));
  const rest = x.due - Date.now();
  return h('span', { className: rest < 0 ? 'due late' : rest < 3_600_000 ? 'due soon' : 'due', 'data-due': x.due }, icon('clock'), h('span', {}, t(rest < 0 ? 'late' : 'left', span(Math.abs(rest)))));
}
function tick() { for (const el of document.querySelectorAll('[data-due]')) { const rest = el.dataset.due - Date.now(); el.className = rest < 0 ? 'due late' : rest < 3_600_000 ? 'due soon' : 'due'; el.lastChild.textContent = t(rest < 0 ? 'late' : 'left', span(Math.abs(rest))); } }

const LISTS = {
  active: (x) => !over(x), mine: (x) => !over(x) && x.assignee === data.me.id, free: (x) => !over(x) && !x.assignee, urgent: (x) => !over(x) && x.priority === 'urgent',
  late: (x) => !over(x) && x.due && x.due < Date.now(), waiting: (x) => x.status === 'waiting', done: over,
};
const byDue = (a, b) => (over(a) || over(b) ? b.updated - a.updated : (a.due ?? Infinity) - (b.due ?? Infinity) || b.updated - a.updated);
const line = (x, inside = false) => h('a', { className: `item${x.fresh ? ' fresh' : ''}`, href: `#tickets/${x.id}`, 'aria-current': x.id === open && page === 'tickets' ? 'true' : undefined },
  h('span', { className: 'split' }, h('b', {}, inside ? `${x.id}. ${x.userName}` : x.guildName ?? x.userName), x.priority !== 'normal' && h('span', { className: `prio ${x.priority}` }, t(`p_${x.priority}`))), h('span', { className: 'peek' }, x.messages[0].text), h('span', { className: 'split soft' }, chip(x.status), due(x)));

// A field that stays the same element between two drawings, so nobody loses their words or their place
function keep(id, make) { if (!kept.has(id)) kept.set(id, make()); return kept.get(id); }
const searchBox = (label) => { const el = keep('search', () => h('input', { id: 'search', type: 'search', oninput: () => { query = el.value; render(); } })); el.placeholder = label; el.setAttribute('aria-label', label); return el; };

function ticketsPage() {
  const words = plain(query); const has = (x) => !words || plain([x.id, x.userName, x.guildName, ...x.tags, ...x.messages.map((m) => m.text), ...x.talk.map((n) => n.text)].join(' ')).includes(words);
  const items = data.tickets.filter(LISTS[list]).filter(has).sort(byDue); const x = ticket();
  return h('div', { className: `cols${x ? ' picked' : ''}` },
    h('section', { className: 'card side', 'aria-label': t('tickets') }, h('div', { className: 'filters' }, pickOne('list', t('list'), Object.keys(LISTS).map((k) => [k, `${t(`l_${k}`)} (${data.tickets.filter(LISTS[k]).length})`]), list, (v) => { list = v; render(); }), searchBox(t('search'))),
      h('div', { className: 'items', 'data-scroll': 'items' }, items.map((x) => line(x)), !items.length && h('p', { className: 'empty' }, t('none')))),
    x ? oneTicket(x) : h('section', { className: 'card blank' }, h('p', {}, t('pick'))));
}

function steps(x) {
  const flow = ['open', 'progress', ...(x.status === 'escalated' ? ['escalated'] : []), 'waiting', x.status === 'closed' ? 'closed' : 'resolved']; const now = flow.indexOf(x.status);
  return h('ol', { className: 'steps', 'aria-label': t('status') }, flow.map((s, i) => { const last = x.steps.findLast((y) => y.status === s); return h('li', { className: i === now ? 'now' : i < now ? 'past' : '', 'aria-current': i === now ? 'step' : undefined }, t(`s_${s}`), i <= now && last && h('small', {}, [last.by, when(last.at)].filter(Boolean).join(', '))); }));
}
function oneTicket(x) {
  const c = customerOf(x); const s = c?.server; const sub = [x.guildName ? `${x.userName}` : t('person'), s && t('nMembers', new Intl.NumberFormat(lang).format(s.members)), t(x.lang)].filter(Boolean).join(', ');
  return h('div', { className: 'work' },
    h('section', { className: 'card lead' }, h('div', { className: 'who' }, h('a', { className: 'mini phone', href: '#tickets', 'aria-label': t('back') }, icon('back')), face(c?.name ?? x.userName, true, s?.icon), h('div', { className: 'grow' }, h('h1', {}, h('a', { href: `#customers/${x.customer}` }, c?.name ?? x.userName)), h('p', { className: 'soft' }, sub)),
      h('div', { className: 'acts' }, !over(x) && !x.assignee && !x.mine && btn(t('take'), () => quick('assign', { id: x.id, to: data.me.id })), !over(x) && !data.me.boss && !x.mine && x.status !== 'escalated' && btn(t('escalate'), () => escalate(x)), !x.mine && (over(x) ? btn(t('reopen'), () => quick('status', { id: x.id, status: 'open' })) : btn(t('resolve'), () => finish(x), 'gold')))), steps(x)),
    h('div', { className: 'pair' }, talk(x), h('aside', { className: 'card facts', 'data-scroll': 'facts' }, facts(x, c))));
}
function talk(x) {
  const all = [...x.messages.map((m) => ({ ...m, look: m.auto ? 'auto' : m.dev ? 'dev' : 'them', text: m.auto ? t('autoText', x.id) : m.text })), ...x.talk.map((n) => ({ ...n, look: 'staff', note: n.id })), ...x.notes.map((n) => ({ ...n, look: 'staff', tag: t(n.kind === 'escalate' ? 'wasEsc' : 'wasClosed') }))].sort((a, b) => a.at - b.at);
  const box = h('div', { className: 'talk', 'data-scroll': `talk${x.id}`, tabIndex: 0, role: 'log', 'aria-label': t('ticketN', x.id) }, all.map((m) => h('div', { className: `said ${m.look}` }, face(m.by), h('div', { className: 'bubble' }, h('div', { className: 'by' }, h('b', {}, m.by), m.title && h('span', {}, position(m.title)), h('span', {}, when(m.at)), m.look === 'auto' && h('span', {}, t('auto')), m.look === 'staff' && h('span', { className: 'tag' }, m.tag ?? t('staffOnly')), m.note && m.mine && iconBtn(t('del'), () => quick('unnote', { id: x.id, note: m.note }), 'bin')), h('p', {}, m.text), files(m.files)))));
  return h('section', { className: 'card conv' }, h('div', { className: 'split title' }, h('h2', {}, `${t(`k_${x.kind}`)} ${x.id}`), due(x)), x.mine && h('p', { className: 'hint' }, t('yours')), box, composer(x));
}
function composer(x) {
  if (x.status === 'closed') return h('p', { className: 'hint' }, t('isClosed'));
  const mode = x.mine ? 'answer' : modes[x.id] ?? 'answer'; const id = `text-${x.id}-${mode}`; const key = `${x.id}:${mode}`; const note = mode === 'note';
  const text = keep(id, () => { const el = area(id, 2000, drafts[key] ?? '', 3); el.oninput = () => { drafts[key] = el.value; if (!note) typed = Date.now(); }; el.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('send')?.click(); } }; return el; });
  text.placeholder = note ? t('noteText') : t('answerTo', x.userName); text.setAttribute('aria-label', text.placeholder);
  const put = (value) => { text.value = value.slice(0, 2000); text.oninput(); text.focus(); };
  const go = async (e) => {
    const el = e.currentTarget; if (!text.value.trim()) { text.focus(); return; } el.disabled = true;
    try {
      if (note) await send('note', { id: x.id, text: text.value }); else { typed = 0; const r = await call('/hexi/api/reply', { id: x.id, text: text.value, status: after, count: x.messages.length }); toast(t(r.told ? 'sent' : 'sentQuiet')); }
      text.value = ''; delete drafts[key]; await refresh(); const b = document.querySelector('.talk'); if (b) b.scrollTop = b.scrollHeight;
    } catch (err) { toast(err.message); el.disabled = false; if (err.code === 'newer') refresh(); }
  };
  const tab = (k, label) => h('button', { type: 'button', id: `tab-${k}`, 'aria-pressed': String(mode === k), onclick: () => { modes[x.id] = k; render(); $(`text-${x.id}-${k}`)?.focus(); } }, label);
  return h('div', { className: `composer${note ? ' note' : ''}` },
    x.others.map((o) => h('p', { className: `other${o.writing ? ' hot' : ''}` }, icon('eye'), t(o.writing ? 'writing' : 'reading', o.name))),
    !x.mine && h('div', { className: 'tabs' }, tab('answer', t('answer')), tab('note', t('staffNote'))), text,
    note && data.people.length > 1 && h('div', { className: 'names' }, data.people.filter((p) => !p.me).map((p) => btn(`@${p.name}`, () => put(`${text.value}${text.value && !/\s$/.test(text.value) ? ' ' : ''}@${p.name} `), 'small'))),
    h('div', { className: 'tools' }, !note && !x.mine && btn(t('saved'), () => replies(x, put), 'quiet', 'bolt'), !note && !x.mine && data.me.ai && !over(x) && btn(t('suggest'), async (e) => { const el = e.currentTarget; el.disabled = true; el.lastChild.textContent = t('thinking'); try { put((await call('/hexi/api/suggest', { id: x.id })).text); } catch (err) { toast(err.message); } finally { el.disabled = false; el.lastChild.textContent = t('suggest'); } }, 'quiet', 'spark'),
      h('span', { className: 'grow' }), !note && !x.mine && pickOne('after', t('after'), [['waiting', t('s_waiting')], ['progress', t('s_progress')]], after, (v) => { after = v; }), h('button', { type: 'button', id: 'send', className: 'btn main', onclick: go }, t(note ? 'addNote' : 'send'))));
}
let after = 'waiting';
function facts(x, c) {
  const team = [['', t('nobody')], ...data.people.filter((p) => p.me || !p.boss || p.id === x.assignee).map((p) => [p.id, `${p.me ? t('you') : p.name} (${t(`sh_${p.status}`)})`])];
  const past = (c?.tickets ?? []).filter((id) => id !== x.id).map((id) => data.tickets.find((y) => y.id === id)).sort((a, b) => b.id - a.id);
  const tags = keep(`tags-${x.id}`, () => { const el = h('input', { id: `tags-${x.id}`, maxLength: 160, onchange: () => quick('set', { id: x.id, tags: el.value.split(',') }) }); return el; });
  if (document.activeElement !== tags) tags.value = x.tags.join(', ');
  const status = ['open', 'progress', 'waiting', ...(x.status === 'escalated' ? ['escalated'] : []), 'resolved', 'closed'];
  return [
    h('div', { className: 'part' }, h('h2', {}, t('thisTicket')), !x.mine && row(t('status'), pickOne('status', t('status'), status.map((s) => [s, t(`s_${s}`)]), x.status, (v) => { if (['resolved', 'closed'].includes(v)) { render(); finish(x, v); } else if (v !== 'escalated') quick('status', { id: x.id, status: v }); })),
      row(t('priority'), pickOne('priority', t('priority'), ['urgent', 'high', 'normal', 'low'].map((p) => [p, t(`p_${p}`)]), x.priority, (v) => quick('set', { id: x.id, priority: v }))), over(x) ? row(t('assignee'), nameOf(x.assignee)) : row(t('assignee'), pickOne('assignee', t('assignee'), team, x.assignee ?? '', (v) => quick('assign', { id: x.id, to: v || null }))), h('div', { className: 'row' }, h('label', { htmlFor: tags.id, title: t('tagsHelp') }, t('tags')), tags)),
    x.similar.length > 0 && h('div', { className: 'part' }, h('h2', {}, t('solved')), x.similar.map((s) => h('p', {}, `${s.id}. ${s.note}`))),
    h('div', { className: 'part' }, h('h2', {}, t('past')), past.length ? past.slice(0, 5).map((y) => h('a', { className: 'row link', href: `#tickets/${y.id}` }, h('span', {}, `${y.id}. ${y.messages[0].text}`), chip(y.status))) : h('p', { className: 'soft' }, t('pastNone'))),
    c?.server && access(c.server), c && notes(c),
  ];
}
function access(s) {
  const text = s.mine ? t('a_mine') : s.status === 'on' ? t('a_on', date(s.until, { dateStyle: 'medium' })) : s.status === 'asked' ? t('a_asked') : s.waiting ? t('a_review') : t(s.status === 'refused' ? 'a_refused' : 'a_none');
  return h('div', { className: 'part' }, h('h2', {}, t('access')), h('p', {}, text), s.open ? h('a', { className: 'btn', href: `/?server=${s.id}`, target: '_blank', rel: 'noreferrer' }, t('a_open')) : !['on', 'asked'].includes(s.status) && !s.waiting && btn(t('ask'), () => askAccess(s), 'pale', 'key'));
}
function notes(c) {
  return h('div', { className: 'part memo' }, h('h2', {}, t('notes')), c.notes.map((n) => h('div', { className: 'one' }, h('p', {}, n.text), h('div', { className: 'by' }, h('span', {}, `${n.by}, ${when(n.at)}`), n.mine && iconBtn(t('del'), () => quick('uncnote', { key: c.key, note: n.id }), 'bin')))), !c.notes.length && h('p', {}, t('notesNone')),
    btn(t('noteNew'), () => { const text = area('f-note', 1000); form(t('noteNew'), field(c.name, text, t('staffOnly')), t('add'), () => send('cnote', { key: c.key, text: text.value })); }, 'small'));
}

// Dialogs
function escalate(x) { const text = area('f-why', 1000); form(`${t('escalate')}: ${t('ticketN', x.id)}`, field(t('escWhy'), text, t('escHelp')), t('escalate'), async () => { await send('escalate', { id: x.id, note: text.value }); toast(t('done')); }); }
function finish(x, status = 'resolved') {
  const how = pickOne('f-how', t('finHow'), [['resolved', t('s_resolved')], ['closed', t('s_closed')]], status); const text = area('f-note', 1000);
  form(`${t('finish')}: ${x.id}`, [field(t('finHow'), how), field(t('finNote'), text, t('finHelp'))], t('save'), async () => { await send('status', { id: x.id, status: how.value, note: text.value.trim() || undefined }); toast(t('done')); });
}
function askAccess(s) {
  const LEVELS = ['basic', 'senior', 'full']; const why = area('f-why', 500); const level = pickOne('f-level', t('askLevel'), LEVELS.slice(0, LEVELS.indexOf(data.me.level) + 1).map((l) => [l, t(`lv_${l}`)]), 'basic');
  form(`${t('ask')}: ${s.name}`, [field(t('askWhy'), why, t('askHelp')), field(t('askLevel'), level)], t('send'), async () => { await send('ask', { guildId: s.id, reason: why.value, level: level.value }); toast(t('done')); });
}
function replies(x, put) {
  const own = data.replies.map((r) => h('div', { className: 'reply' }, h('button', { type: 'button', className: 'use', onclick: () => { $('dialog').close(); put(r[x.lang].replaceAll('{name}', x.userName)); } }, h('b', {}, r.title), h('span', {}, r[x.lang])), data.me.lead && iconBtn(`${t('edit')}: ${r.title}`, () => editReply(r, x, put), 'pen'), data.me.lead && iconBtn(`${t('del')}: ${r.title}`, () => form(t('r_delete'), h('p', {}, r.title), t('del'), () => send('dropreply', { reply: r.id })), 'bin')));
  form(t('saved'), [own, !own.length && h('p', {}, t('r_none'))], data.me.lead ? t('r_new') : '', async () => { setTimeout(() => editReply(null, x, put)); });
}
function editReply(r, x, put) {
  const title = h('input', { id: 'f-title', maxLength: 60, value: r?.title ?? '' }); const en = area('f-en', 2000, r?.en ?? '', 5); const fr = area('f-fr', 2000, r?.fr ?? '', 5);
  form(r ? r.title : t('r_new'), [h('p', { className: 'soft' }, WORDS[lang].r_help), field(t('r_title'), title), field(t('r_en'), en), field(t('r_fr'), fr)], t('save'), async () => { await send('savereply', { reply: r?.id, title: title.value, en: en.value, fr: fr.value }); setTimeout(() => replies(x, put)); });
}

function homePage() {
  const mine = data.tickets.filter(LISTS.mine).sort(byDue); const free = data.tickets.filter(LISTS.free).filter((x) => !x.mine).sort(byDue); const me = `@${plain(data.me.name)}`; const shift = data.people.filter((p) => p.status !== 'off');
  const called = data.tickets.flatMap((x) => x.talk.filter((n) => n.at > Date.now() - 7 * 864e5 && plain(n.text).includes(me)).map((n) => ({ ...n, ticket: x.id }))).sort((a, b) => b.at - a.at).slice(0, 8);
  const block = (title, kids, none) => h('section', { className: 'card pad' }, h('h2', {}, title), kids.length ? kids : h('p', { className: 'soft' }, none));
  return h('div', { className: 'plainpage' }, h('h1', { className: 'onblue' }, t('h_hello', data.me.name)), h('div', { className: 'grid' }, block(t('h_mine'), mine.map((x) => line(x)), t('h_mineNone')), block(t('h_free'), free.map((x) => line(x)), t('h_freeNone')), h('div', { className: 'stack' }, block(t('h_called'), called.map((n) => h('a', { className: 'item', href: `#tickets/${n.ticket}` }, h('span', { className: 'split' }, h('b', {}, n.by), h('span', { className: 'soft' }, when(n.at))), h('span', { className: 'peek' }, n.text))), t('h_calledNone')), block(t('h_shift'), shift.map(personRow), t('h_shiftNone')))));
}
const personRow = (p) => h('div', { className: 'person' }, face(p.name, false, p.avatar), h('div', { className: 'grow' }, h('b', {}, p.me ? `${p.name} (${t('you')})` : p.name), h('span', { className: 'soft' }, position(p.title))), h('div', { className: 'right' }, h('span', { className: `shift ${p.status}` }, t(`sh_${p.status}`)), h('span', { className: 'soft' }, p.tickets === 1 ? t('nTicket') : t('nTickets', p.tickets))));

function customersPage() {
  const words = plain(query); const all = data.customers.filter((c) => !words || plain([c.name, c.server?.owner, ...c.notes.map((n) => n.text)].join(' ')).includes(words)); const busy = (c) => c.tickets.filter((id) => !over(data.tickets.find((x) => x.id === id))).length;
  all.sort((a, b) => busy(b) - busy(a) || a.name.localeCompare(b.name)); const c = data.customers.find((y) => y.key === open);
  return h('div', { className: `cols${c ? ' picked' : ''}` }, h('section', { className: 'card side', 'aria-label': t('customers') }, h('div', { className: 'filters' }, searchBox(t('searchC'))), h('div', { className: 'items', 'data-scroll': 'items' }, all.map((y) => h('a', { className: 'item flat', href: `#customers/${y.key}`, 'aria-current': y.key === open ? 'true' : undefined }, face(y.name, false, y.server?.icon), h('span', { className: 'grow' }, h('b', {}, y.name), h('span', { className: 'soft' }, busy(y) === 1 ? t('nTicket') : t('nTickets', busy(y)))))), !all.length && h('p', { className: 'empty' }, t('noneC')))),
    c ? oneCustomer(c) : h('section', { className: 'card blank' }, h('p', {}, t('pickC'))));
}
function oneCustomer(c) {
  const s = c.server; const own = c.tickets.map((id) => data.tickets.find((x) => x.id === id)).sort((a, b) => b.id - a.id);
  return h('div', { className: 'work' }, h('section', { className: 'card lead' }, h('div', { className: 'who' }, h('a', { className: 'mini phone', href: '#customers', 'aria-label': t('back') }, icon('back')), face(c.name, true, s?.icon), h('div', { className: 'grow' }, h('h1', {}, c.name), h('p', { className: 'soft' }, s ? [s.owner && t('ownedBy', s.owner), t('nMembers', new Intl.NumberFormat(lang).format(s.members))].filter(Boolean).join(', ') : c.person ? t('person') : '')))),
    h('div', { className: 'pair' }, h('section', { className: 'card pad scroll', 'data-scroll': 'own' }, h('h2', {}, t('tickets')), own.length ? own.map((x) => line(x, true)) : h('p', { className: 'soft' }, t('none'))),
      h('aside', { className: 'card facts', 'data-scroll': 'facts' }, h('div', { className: 'part' }, h('h2', {}, c.name), s?.owner && row(t('owner'), s.owner), s && row(t('members'), String(s.members)), c.lang && row(t('lang'), t(c.lang)), s?.since && row(t('since'), date(s.since, { month: 'long', year: 'numeric' })), s && row(t('backup'), s.backup ? date(s.backup, { dateStyle: 'medium' }) : t('never'))), s && access(s), notes(c))));
}

// The team chat
const size = (n) => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(n / 1e6)} ${lang === 'fr' ? 'Mo' : 'MB'}`;
const files = (all) => (all?.length ? h('div', { className: 'files' }, all.map((f) => { const url = `/api/support/file/${f.id}`; return f.kind === 'image' ? h('a', { href: url, target: '_blank', rel: 'noreferrer' }, h('img', { src: url, alt: f.name, loading: 'lazy' })) : f.kind === 'audio' ? h('audio', { src: url, controls: true, preload: 'none' }) : h('a', { className: 'file', href: url, download: f.name }, icon('clip'), `${f.name} (${size(f.size)})`); })) : null);
function chatPage() {
  const rooms = [{ room: 'team', name: t('everyone'), fresh: data.teamFresh }, ...data.people.filter((p) => !p.me)]; const now = rooms.find((r) => r.room === room) ?? rooms[0]; const to = now.room;
  const ready = data.room === to; if (ready && now.fresh && !document.hidden) call('/hexi/api/heard', { room: to }).catch(() => {});
  const text = keep(`chat-${to}`, () => { const el = area(`chat-${to}`, 2000, '', 2); el.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('say')?.click(); } }; return el; }); text.placeholder = to === 'team' ? t('messageAll') : t('message', now.name); text.setAttribute('aria-label', text.placeholder);
  const add = () => { const input = h('input', { type: 'file', multiple: true }); input.onchange = async () => { for (const f of [...input.files].slice(0, 10)) try { const r = await call(`/api/support/upload?name=${encodeURIComponent(f.name)}`, f.slice(0, f.size, 'application/octet-stream')); waiting[to] = [...(waiting[to] ?? []), r.file].slice(0, 10); render(); } catch (e) { toast(e.message); } }; input.click(); };
  const say = async (e) => { const el = e.currentTarget; const own = waiting[to] ?? []; if (!text.value.trim() && !own.length) return; el.disabled = true; try { await call('/hexi/api/say', { room: to, text: text.value, files: own.map((f) => f.id) }); text.value = ''; delete waiting[to]; await refresh(); const b = document.querySelector('.talk'); if (b) b.scrollTop = b.scrollHeight; } catch (err) { toast(err.message); } finally { el.disabled = false; $(text.id)?.focus(); } };
  return h('div', { className: 'cols picked chatting' }, h('nav', { className: 'card side rooms', 'aria-label': t('chat') }, h('div', { className: 'items' }, rooms.map((r) => h('a', { className: 'item flat', href: `#chat/${r.room}`, 'aria-current': r.room === to ? 'true' : undefined }, face(r.name, false, r.avatar), h('span', { className: 'grow' }, h('b', {}, r.name), r.status && h('span', { className: `shift ${r.status}` }, t(`sh_${r.status}`))), r.fresh > 0 && h('span', { className: 'count' }, String(r.fresh))))), h('a', { className: 'hint', href: '/?page=dev' }, t('calls'))),
    h('section', { className: 'card conv' }, h('div', { className: 'title' }, h('h1', {}, now.name)), h('div', { className: 'talk', 'data-scroll': `chat${to}`, tabIndex: 0, role: 'log', 'aria-label': now.name }, ready && !data.chat.length && h('p', { className: 'empty' }, t('chatNone')), !ready && h('p', { className: 'empty' }, t('load')), ready && data.chat.map((m) => h('div', { className: `said ${m.mine ? 'dev' : 'them'}` }, face(m.by), h('div', { className: 'bubble' }, h('div', { className: 'by' }, h('b', {}, m.by), h('span', {}, when(m.at)), m.mine && iconBtn(t('del'), () => quick('unsay', { id: m.id }), 'bin')), m.kind === 'escalated' && h('b', {}, t('esc')), m.kind === 'call' && h('p', {}, t('call')), m.kind === 'voice' && h('p', {}, t('voice')), m.head && h('b', {}, m.head), m.text && h('p', {}, m.text), m.ticket && h('a', { className: 'btn small', href: `#tickets/${m.ticket}` }, t('ticketN', m.ticket)), files(m.files))))),
      h('div', { className: 'composer' }, text, h('div', { className: 'names' }, (waiting[to] ?? []).map((f) => h('span', { className: 'tag' }, f.name))), h('div', { className: 'tools' }, btn(t('file'), add, 'quiet', 'clip'), h('span', { className: 'grow' }), h('button', { type: 'button', id: 'say', className: 'btn main', onclick: say }, t('send'))))));
}

function teamPage() {
  const rules = data.me.boss && (() => {
    const inputs = ['urgent', 'high', 'normal', 'low'].map((p) => [p, keep(`rule-${p}`, () => h('input', { id: `rule-${p}`, type: 'number', min: 1, max: 720, value: data.targets[p] }))]); const auto = keep('rule-auto', () => h('input', { id: 'rule-auto', type: 'checkbox', checked: data.auto }));
    return h('section', { className: 'card pad' }, h('h2', {}, t('rules')), h('p', { className: 'soft' }, t('rulesHelp')), h('div', { className: 'four' }, inputs.map(([p, el]) => field(t(`p_${p}`), el))), h('label', { className: 'check' }, auto, t('autoGive')), btn(t('save'), () => quick('rules', { targets: Object.fromEntries(inputs.map(([p, el]) => [p, Number(el.value)])), auto: auto.checked }), 'main'));
  })();
  return h('div', { className: 'plainpage' }, h('h1', { className: 'onblue' }, t('team')), h('div', { className: 'grid two' }, h('section', { className: 'card pad' }, data.people.map(personRow)), rules));
}

function reportsPage() {
  const r = data.report; if (!r) return homePage();
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 29 + i); return { at: d.getTime(), key: d.toDateString(), n: 0 }; }); for (const at of r.opened) { const d = days.find((x) => x.key === new Date(at).toDateString()); if (d) d.n += 1; }
  const top = Math.max(1, ...days.map((d) => d.n)); const label = (d) => date(d.at, { weekday: 'short', day: 'numeric', month: 'short' });
  const tip = h('p', { className: 'tip', 'aria-hidden': 'true' }, '\u00a0');
  const bars = days.map((d) => { const bar = h('i'); bar.style.height = `${(d.n / top) * 100}%`; const say = () => { tip.textContent = `${label(d)}: ${d.n}`; }; return h('div', { className: 'bar', onmouseenter: say, onclick: say, onmouseleave: () => { tip.textContent = '\u00a0'; } }, bar); });
  const tile = (name, value, help) => h('div', { className: 'card pad tile' }, h('span', {}, name), h('strong', {}, value), help && h('small', {}, help));
  return h('div', { className: 'plainpage' }, h('h1', { className: 'onblue' }, t('r30')), h('div', { className: 'tiles' }, tile(t('opened'), String(r.opened.length)), tile(t('finished'), String(r.finished)), tile(t('wait'), r.wait === null ? '–' : span(r.wait), t('waitHelp')), tile(t('onTime'), r.onTime === null ? '–' : `${r.onTime}${lang === 'fr' ? '\u00a0' : ''}%`, t('onTimeHelp'))),
    h('section', { className: 'card pad' }, h('div', { className: 'split' }, h('h2', {}, t('perDay')), tip), r.opened.length ? [h('div', { className: 'plot', role: 'img', 'aria-label': `${t('perDay')}: ${r.opened.length}` }, h('span', { className: 'max' }, String(top)), bars), h('div', { className: 'split soft' }, h('span', {}, date(days[0].at, { day: 'numeric', month: 'short' })), h('span', {}, date(days[29].at, { day: 'numeric', month: 'short' }))),
      h('details', { id: 'days', open: $('days')?.open }, h('summary', {}, t('table')), h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, t('date')), h('th', {}, t('opened')))), h('tbody', {}, days.filter((d) => d.n).map((d) => h('tr', {}, h('td', {}, label(d)), h('td', {}, String(d.n)))))))] : h('p', { className: 'soft' }, t('noData'))),
    h('section', { className: 'card pad' }, h('h2', {}, t('perPerson')), h('div', { className: 'wide' }, h('table', {}, h('thead', {}, h('tr', {}, [t('who'), t('active'), t('finished'), t('wait')].map((x) => h('th', {}, x)))), h('tbody', {}, r.people.map((p) => h('tr', {}, h('td', {}, p.name), h('td', {}, String(p.active)), h('td', {}, String(p.finished)), h('td', {}, p.wait === null ? '–' : span(p.wait)))))))));
}

function header() {
  const own = myself(); const fresh = data.tickets.filter((x) => x.fresh && !over(x)).length; const count = { tickets: fresh, chat: data.unread };
  return [h('a', { className: 'brand', href: '#tickets' }, logo(), h('strong', {}, 'Hexi')), h('nav', { 'aria-label': 'Hexi' }, PAGES.filter((p) => p !== 'reports' || data.report).map((p) => h('a', { href: `#${p}`, 'aria-current': p === page ? 'page' : undefined }, icon(p), h('span', {}, t(p)), count[p] > 0 && h('span', { className: 'count' }, String(count[p]))))),
    h('div', { className: 'me' }, own && pickOne('shift', t('shift'), ['available', 'busy', 'meeting', 'break', 'away', 'off'].map((s) => [s, t(`sh_${s}`)]), own.status, (v) => quick('shift', { status: v })), h('a', { href: '/?page=dev' }, t('portal')), h('button', { type: 'button', id: 'lang', onclick: () => { lang = lang === 'fr' ? 'en' : 'fr'; save('lang', lang); render(); } }, t('other')))];
}
const VIEWS = { home: homePage, tickets: ticketsPage, chat: chatPage, customers: customersPage, team: teamPage, reports: reportsPage };
function render() {
  if (!data) return;
  const here = document.activeElement; const id = here?.id; const caret = here && 'selectionStart' in here && here.type !== 'number' && here.type !== 'checkbox' ? [here.selectionStart, here.selectionEnd] : null;
  const scrolls = Object.fromEntries([...document.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, [el.scrollTop, el.scrollHeight - el.scrollTop - el.clientHeight < 40]]));
  const spot = `${page}/${open ?? room}`; const fresh = spot !== shownFor; shownFor = spot;
  document.documentElement.lang = lang; document.title = `${t(page)} · Hexi`;
  $('top').replaceChildren(...header()); $('page').replaceChildren(VIEWS[page]());
  for (const el of document.querySelectorAll('[data-scroll]')) { const was = scrolls[el.dataset.scroll]; if (/^(talk|chat)/.test(el.dataset.scroll) && (!was || was[1])) el.scrollTop = el.scrollHeight; else if (was) [el.scrollTop] = was; }
  if (fresh) scrollTo(0, 0);
  if (id && !$('dialog').open) { const el = $(id); if (el && el !== document.activeElement) { el.focus({ preventScroll: true }); if (caret) try { el.setSelectionRange(...caret); } catch { /* not a text field */ } } }
  const x = page === 'tickets' ? ticket() : null; if (x?.fresh && !document.hidden) { x.fresh = false; call('/hexi/api/see', { id: x.id }).catch(() => {}); }
}
$('page').append(h('p', { className: 'loading' }, t('load')));
readHash(); refresh().then(loop); setInterval(tick, 30_000);
