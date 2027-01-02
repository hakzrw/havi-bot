// Small charts drawn with plain elements. One color, one scale, and every number can be read with the mouse, a tap or the arrow keys.
export function charts({ h, lang }) {
  const nice = (n) => { if (n <= 5) return Math.max(1, Math.ceil(n)); const step = 10 ** Math.floor(Math.log10(n)); return Math.ceil(n / (step / 2)) * (step / 2); };
  const number = (n) => n.toLocaleString(lang());
  const dayName = (day, long) => new Intl.DateTimeFormat(lang(), long ? { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00Z`));
  // points: [{ day, value, more }]. kind: 'bars' or 'line'. A line doesn't have to start at zero.
  function days(title, points, { kind = 'bars', headline } = {}) {
    const known = points.filter((p) => p.value !== null); const values = known.map((p) => p.value); const high = Math.max(0, ...values);
    let low = 0; let top = nice(high);
    if (kind === 'line') { const least = Math.min(...values); const room = Math.max(1, Math.ceil((high - least) * 0.25)); low = Math.max(0, least - room); top = high + room; }
    const at = (v) => (v - low) / (top - low || 1);
    const cols = points.map((p, n) => {
      const text = `${number(p.value ?? 0)}${p.more ? ` · ${p.more}` : ''}`; const mark = h('i'); if (p.value === null) mark.hidden = true;
      mark.style[kind === 'line' ? 'bottom' : 'height'] = `${at(p.value ?? low) * 100}%`; if (kind !== 'line' && p.value) mark.style.minHeight = '3px';
      const col = h('div', { className: n === points.length - 1 ? 'col now' : 'col', tabIndex: n === points.length - 1 ? 0 : -1, role: 'img', 'aria-label': `${dayName(p.day, true)}: ${text}` }, mark, h('span', { className: n < points.length / 2 ? 'tip' : 'tip end', 'aria-hidden': 'true' }, h('b', {}, text), dayName(p.day, true)));
      return col;
    });
    const plot = h('div', { className: `plot ${kind}`, role: 'group', 'aria-label': title, onkeydown: (e) => {
      const n = cols.indexOf(e.target); const to = cols[n + ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? NaN)]; if (to) { e.preventDefault(); e.target.tabIndex = -1; to.tabIndex = 0; to.focus(); }
    } }, cols);
    if (kind === 'line' && known.length > 1) {
      const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
      const path = points.map((p, n) => (p.value === null ? null : [((n + 0.5) / points.length) * 100, 100 - at(p.value) * 100])).filter(Boolean); const d = `M${path.map((x) => x.map((v) => v.toFixed(2)).join(' ')).join('L')}`;
      for (const [cls, shape] of [['wash', `${d}L${path.at(-1)[0]} 100L${path[0][0]} 100Z`], ['stroke', d]]) { const el = document.createElementNS(NS, 'path'); el.setAttribute('d', shape); el.setAttribute('class', cls); svg.append(el); }
      plot.prepend(svg);
    }
    const mid = kind === 'line' ? [] : [h('span', { className: 'max', 'aria-hidden': 'true' }, number(top))];
    return h('section', { className: 'card chart' }, h('h3', {}, title), h('b', { className: 'big' }, headline ?? number(values.reduce((a, b) => a + b, 0))), h('div', { className: 'frame' }, mid, plot),
      h('div', { className: 'ends' }, h('span', {}, points.length > 1 ? dayName(points[0].day) : ''), h('span', {}, points.length ? dayName(points.at(-1).day) : '')));
  }
  // rows: [[name, value]]
  function meters(title, rows, headline) {
    const most = Math.max(1, ...rows.map(([, v]) => v));
    return h('section', { className: 'card chart' }, h('h3', {}, title), headline === undefined ? null : h('b', { className: 'big' }, headline), h('div', { className: 'meters' }, rows.map(([name, value]) => { const bar = h('i'); bar.style.width = `${(value / most) * 100}%`; return h('div', {}, h('span', {}, name), h('span', { className: 'meter', 'aria-hidden': 'true' }, bar), h('b', {}, number(value))); })));
  }
  // A ring that fills up: a of b.
  function ring(a, b) {
    const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', 'hoop'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${a}/${b}`);
    for (const part of [1, a / b]) { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ cx: 32, cy: 32, r: 26, pathLength: 100, 'stroke-dasharray': `${part * 100} 100`, transform: 'rotate(-90 32 32)' })) c.setAttribute(k, v); if (part) svg.append(c); }
    const text = document.createElementNS(NS, 'text'); text.setAttribute('x', 32); text.setAttribute('y', 38); text.textContent = `${a}/${b}`; svg.append(text);
    return svg;
  }
  // The last days, also those without anything. list: times in ms.
  function perDay(list, count = 14) {
    const out = []; const today = Date.parse(new Date().toISOString().slice(0, 10));
    for (let n = count - 1; n >= 0; n -= 1) { const from = today - n * 86_400_000; out.push({ day: new Date(from).toISOString().slice(0, 10), value: list.filter((x) => x >= from && x < from + 86_400_000).length }); }
    return out;
  }
  return { days, meters, ring, perDay, number };
}
