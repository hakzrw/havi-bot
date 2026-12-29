// The radar on the home page: one sector per category, one dot per channel.
const NS = 'http://www.w3.org/2000/svg';
const MOST = 80; // more dots than this can't be told apart
const TURN = 9000; // one turn of the beam, as in style.css

function svg(tag, props = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}
const at = (degrees, r) => { const a = (degrees * Math.PI) / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; };
const point = (degrees, r) => at(degrees, r).map((n) => n.toFixed(2)).join(' ');

// Shares the circle between the groups. Groups with more channels get more room.
export function sectors(groups) {
  const weight = (g) => 5 + Math.min(g.channels.length, 20);
  const total = groups.reduce((sum, g) => sum + weight(g), 0);
  let from = -(weight(groups[0] ?? { channels: [] }) / (total || 1)) * 360; // the first group ends at the top
  return groups.map((g) => { const start = from; from += (weight(g) / total) * 360; return { ...g, start, end: from }; });
}

// Gives every dot the free spot that is furthest from the others and not too close to an edge. Labels are wide, so sideways distance counts less.
export function spots(parts) {
  const taken = [[50, 50]];
  const far = ([x, y]) => Math.min(...taken.map(([a, b]) => Math.hypot((x - a) / 2.4, y - b)));
  return parts.map(({ start, end, channels }) => {
    const free = [];
    for (let r = 18; r <= 36; r += 3) {
      const margin = Math.min((end - start) / 3, (4 / r) * 57.3);
      const steps = Math.max(1, Math.round((((end - start - 2 * margin) / 57.3) * r) / 2.5));
      for (let i = 0; i <= steps; i += 1) free.push([start + margin + ((end - start - 2 * margin) * i) / steps, r]);
    }
    const found = channels.map(() => {
      let best = free[0]; let score = -1;
      for (const f of free) {
        const side = parts.length > 1 ? f[1] * Math.sin(Math.min(90, f[0] - start, end - f[0]) / 57.3) : 99;
        const s = Math.min(far(at(...f)), 1.3 * side, 1.6 * (40 - f[1]));
        if (s > score) { score = s; best = f; }
      }
      taken.push(at(...best));
      return best;
    });
    return found.sort((a, b) => a[0] - b[0]).map((f) => at(...f));
  });
}

// Timers and locked channels are kept first when there are too many channels.
function choose(groups) {
  const all = groups.flatMap((g) => g.channels);
  if (all.length <= MOST) return groups;
  const keep = new Set([...all].sort((a, b) => Number(Boolean(b.expiresAt)) - Number(Boolean(a.expiresAt)) || Number(b.locked) - Number(a.locked)).slice(0, MOST));
  return groups.map((g) => ({ ...g, channels: g.channels.filter((c) => keep.has(c)) }));
}

// groups: [{ name, channels }]. onPick gets the channel whose dot was chosen.
export function radar(groups, { picked, label, describe, onPick }) {
  const shown = choose(groups);
  const parts = sectors(shown); const places = spots(parts);
  const names = []; const blips = [];

  const art = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  for (const r of [17, 33]) art.append(svg('circle', { cx: 50, cy: 50, r, class: 'ring' }));
  for (let a = 0; a < 360; a += 6) art.append(svg('path', { d: `M50 1.2v${a % 30 ? 1.4 : 2.6}`, class: 'tick', transform: `rotate(${a} 50 50)` }));
  if (parts.length > 1) for (const p of parts) art.append(svg('path', { d: `M50 50L${point(p.start, 46)}`, class: 'cut' }));
  parts.forEach((p, i) => {
    const middle = (((p.start + p.end) / 2) + 360) % 360; const half = Math.min(179, (p.end - p.start) / 2 - 1.5);
    const below = middle > 90 && middle < 270; // written the other way round, so it is never upside down
    const r = below ? 44.6 : 42.2; const long = half > 90 ? 1 : 0;
    const d = below ? `M${point(middle + half, r)}A${r} ${r} 0 ${long} 0 ${point(middle - half, r)}` : `M${point(middle - half, r)}A${r} ${r} 0 ${long} 1 ${point(middle + half, r)}`;
    const words = svg('textPath', { href: `#sector${i}`, startOffset: '50%' }, p.name);
    const text = svg('text', { class: 'sector' }, words);
    art.append(svg('path', { id: `sector${i}`, d, fill: 'none' }), text);
    names.push({ text, words, full: p.name, room: ((half * 2) / 57.3) * r });
  });
  art.append(svg('circle', { cx: 50, cy: 50, r: 10, class: 'hub' }), svg('g', { transform: 'translate(38.5 38) scale(.23)' },
    ...[['M43 45h14l5 40H38z', '#fff'], ['M41.7 55h16.6l1.3 10H40.4zM39.2 75h21.6l1.2 10H38z', '#7c4dff'], ['M40 41h20v4H40z', '#4c2fb0'], ['M44 29h12v12H44z', '#ffd27a'], ['M42 29q1-10 8-12 7 2 8 12z', '#7c4dff']].map(([d, fill]) => svg('path', { d, fill }))));

  const el = document.createElement('div'); el.className = 'radar';
  const face = document.createElement('div'); face.className = 'face';
  const beam = document.createElement('div'); beam.className = 'beam';
  beam.style.animationDelay = `${-(performance.now() % TURN)}ms`; // a redraw doesn't make the beam jump
  face.append(beam);
  const dots = document.createElement('div'); dots.setAttribute('role', 'radiogroup'); dots.setAttribute('aria-label', label);

  const choice = (id) => { for (const b of blips) { const on = b.channel.id === id; b.el.setAttribute('aria-checked', String(on)); b.el.tabIndex = on ? 0 : -1; } };
  const pick = (b) => { choice(b.channel.id); fit(); onPick(b.channel); };
  parts.forEach((p, i) => p.channels.forEach((channel, n) => {
    const dot = document.createElement('button');
    dot.type = 'button'; dot.className = `blip${channel.expiresAt ? ' timed' : channel.locked ? ' shut' : ''}`;
    dot.setAttribute('role', 'radio'); dot.setAttribute('aria-label', `${channel.fullName}, ${p.name}, ${describe(channel)}`);
    const name = document.createElement('span'); name.textContent = channel.name;
    dot.append(document.createElement('i'), name);
    const [x, y] = places[i][n];
    dot.style.left = `${x}%`; dot.style.top = `${y}%`;
    const b = { el: dot, name, channel, x, y };
    dot.onclick = () => pick(b);
    blips.push(b); dots.append(dot);
  }));
  dots.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = blips[(blips.findIndex((b) => b.el === document.activeElement) + step + blips.length) % blips.length];
    pick(next); next.el.focus();
  };
  el.append(face, art, dots);

  // Shows a name only where it fits. The others appear when their dot is chosen, pointed at or focused.
  function fit() {
    const size = el.clientWidth;
    if (!size) return;
    for (const { text, words, full, room } of names) {
      text.style.fontSize = `${Math.min(15, size / 24) * (100 / size)}px`;
      words.textContent = full;
      for (let cut = [...full]; cut.length && text.getComputedTextLength() > room;) { cut = cut.slice(0, -1); words.textContent = cut.length ? `${cut.join('')}…` : ''; }
    }
    const px = (n) => (n * size) / 100;
    for (const b of blips) {
      const near = Math.min(44, ...blips.filter((o) => o !== b).map((o) => px(Math.max(Math.abs(o.x - b.x), Math.abs(o.y - b.y)))));
      const hit = Math.max(16, Math.floor(near)); b.el.style.width = `${hit}px`; b.el.style.height = `${hit}px`;
    }
    const boxes = blips.map((b) => ({ of: b, l: px(b.x) - 8, r: px(b.x) + 8, t: px(b.y) - 8, b: px(b.y) + 8 }));
    boxes.push({ l: px(39), r: px(61), t: px(39), b: px(61) });
    const rank = (b) => (b.el.getAttribute('aria-checked') === 'true' ? 0 : b.channel.expiresAt ? 1 : b.channel.locked ? 2 : 3);
    for (const b of [...blips].sort((x, y) => rank(x) - rank(y))) {
      const wide = b.name.offsetWidth / 2; const tall = b.name.offsetHeight;
      const tryAt = (top) => ({ of: b, l: px(b.x) - wide, r: px(b.x) + wide, t: top, b: top + tall });
      const fits = (box) => [[box.l, box.b], [box.r, box.b], [box.l, box.t], [box.r, box.t]].every(([x, y]) => Math.hypot(x - size / 2, y - size / 2) < px(41.5))
        && !boxes.some((o) => o.of !== b && o.l < box.r && o.r > box.l && o.t < box.b && o.b > box.t);
      const under = tryAt(px(b.y) + 8); const over = tryAt(px(b.y) - 8 - tall);
      const box = fits(under) || !fits(over) ? under : over;
      const ok = rank(b) === 0 || fits(box);
      b.el.classList.toggle('over', box === over);
      b.el.classList.toggle('quiet', !ok);
      if (ok) boxes.push(box);
    }
  }
  choice(blips.some((b) => b.channel.id === picked) ? picked : blips[0]?.channel.id);
  new ResizeObserver(fit).observe(el);
  document.fonts?.ready.then(fit);
  return { el, shown: blips.length };
}
