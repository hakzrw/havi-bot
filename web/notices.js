// The bell, its list, and the pop-ups.
// Every kind belongs to one category. Someone only sees the categories they have something in.
const GROUPS = ['tickets', 'chat', 'status', 'access', 'updates'];
export const groupOf = (kind) => (kind.startsWith('ticket_') ? 'tickets' : kind.startsWith('team_') ? 'chat' : kind.startsWith('shift_') ? 'status' : kind === 'update' ? 'updates' : 'access');
export function noticeArea({ quiet = () => false, h, t, $, icon, post, when, state, open }) {
  const list = () => state()?.notices ?? [];
  const text = (x) => t(`n_${x.kind}`).replace('{n}', x.ticket ?? '').replace('{w}', x.name ?? '').replace('{m}', x.min ?? '').replace('{s}', x.status ? t(`st_${x.status}`) : '').replace('{v}', (x.version ?? '').replace(/\.0$/, '')) + (x.count > 1 ? ` (${x.count})` : '');
  const mark = async (which) => { for (const x of list()) if ((which.id === undefined || x.id === which.id) && (which.kind === undefined || x.kind === which.kind)) x.read = true; draw(); await post('/api/notices/read', which).catch(() => {}); };
  const close = () => { $('notices').hidden = true; $('bell').setAttribute('aria-expanded', 'false'); };
  const use = (x) => { close(); mark({ id: x.id }); open(x); };
  let group = 'all'; const inside = (x) => group === 'all' || groupOf(x.kind) === group;
  // In a category, the button marks only what it shows.
  const markShown = () => (group === 'all' ? mark({}) : Promise.all([...new Set(list().filter((x) => !x.read && inside(x)).map((x) => x.kind))].map((kind) => mark({ kind }))));
  function draw() {
    const all = list(); const fresh = all.filter((x) => !x.read).length;
    $('bell').hidden = !state()?.notices;
    $('bell').replaceChildren(icon('bell'), ...(fresh ? [h('span', { className: 'badge' }, fresh > 9 ? '9+' : String(fresh))] : []));
    $('bell').title = t('notices'); $('bell').setAttribute('aria-label', fresh ? `${t('notices')}: ${fresh} ${t('s_fresh')}` : t('notices'));
    const has = GROUPS.filter((g) => all.some((x) => groupOf(x.kind) === g)); if (!has.includes(group) || has.length < 2) group = 'all';
    const shown = all.filter(inside); const old = $('notices').querySelector('.listing'); const place = old?.dataset.group === group ? old.scrollTop : 0; const focused = $('notices').contains(document.activeElement) ? document.activeElement.dataset.group : null;
    const tab = (g) => { const n = all.filter((x) => !x.read && (g === 'all' || groupOf(x.kind) === g)).length; return h('button', { type: 'button', 'aria-pressed': String(g === group), onclick: () => { group = g; draw(); } }, t(`n_g_${g}`), n ? h('span', { className: 'badge', 'aria-label': `${n} ${t('s_fresh')}` }, String(n)) : null); };
    const tabs = has.length > 1 ? h('div', { className: 'tabs', role: 'group', 'aria-label': t('n_groups') }, ['all', ...has].map((g) => { const el = tab(g); el.dataset.group = g; return el; })) : '';
    const listing = h('div', { className: 'listing' }, shown.length ? shown.map((x) => h('button', { type: 'button', className: x.read ? 'one' : 'one fresh', onclick: () => use(x) }, h('span', {}, text(x)), h('small', {}, when(x.at)))) : h('p', { className: 'soft' }, t('n_none'))); listing.dataset.group = group;
    $('notices').replaceChildren(h('div', { className: 'head' }, h('h2', {}, t('notices')), shown.some((x) => !x.read) ? h('button', { type: 'button', onclick: markShown }, t('n_readAll')) : ''), tabs, listing);
    listing.scrollTop = place; if (focused) $('notices').querySelector(`.tabs [data-group=${focused}]`)?.focus();
  }
  // Each notification pops up once in this browser.
  function pop() {
    const last = Number(localStorage.popped ?? 0); const all = list();
    const next = all.filter((x) => !x.read && x.id > last && !quiet(x)).slice(0, 3);
    if (all.length) localStorage.popped = String(Math.max(last, ...all.map((x) => x.id)));
    // Without storage Haki counts from 1 again.
    if (all.length && Math.max(...all.map((x) => x.id)) < last) localStorage.popped = String(Math.max(...all.map((x) => x.id)));
    for (const x of next.reverse()) {
      const card = h('div', { className: 'pop' }, h('button', { type: 'button', className: 'one', onclick: () => { card.remove(); use(x); } }, icon('bell'), h('span', {}, text(x))), h('button', { type: 'button', className: 'x', 'aria-label': t('n_hide'), onclick: () => card.remove() }, '×'));
      card.dataset.about = `${x.kind}:${x.room ?? x.id}`;
      // A newer one about the same takes its place, and three are enough.
      for (const old of [...$('pops').children]) if (old.dataset.about === card.dataset.about) old.remove();
      $('pops').append(card);
      while ($('pops').children.length > 3) $('pops').firstChild.remove();
      let timer = setTimeout(() => card.remove(), 9000);
      card.onpointerenter = () => clearTimeout(timer); card.onpointerleave = () => { timer = setTimeout(() => card.remove(), 4000); };
    }
  }
  $('bell').onclick = () => { const show = $('notices').hidden; $('notices').hidden = !show; $('bell').setAttribute('aria-expanded', String(show)); };
  document.addEventListener('pointerdown', (e) => { if (!$('alerts').contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('notices').hidden) { close(); $('bell').focus(); } });
  return { draw, pop, mark };
}
