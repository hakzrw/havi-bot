// The list that opens under every <select>: cards with a line about each choice, and a search box on long lists.
// The <select> stays in the page and keeps the value, so forms, labels and "onchange" work as always.
// A browser without popovers shows its own list. `about` tells more about an option: { label, sub, emoji, pic, letter, color, group }.
const LONG = 7;
const plain = (x) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

// The options in the order of the list: first those without a group, then group by group.
export function grouped(rows) {
  const groups = new Map([['', []]]);
  for (const row of rows) { const key = row.group ?? ''; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); }
  return [...groups].filter(([, list]) => list.length);
}
// Every word must be somewhere in the choice, whatever the accents and capitals.
export const matching = (rows, words) => { const all = plain(words).split(/\s+/); return rows.filter((r) => { const text = plain([r.label, r.sub, r.group].filter(Boolean).join(' ')); return all.every((w) => text.includes(w)); }); };

export function dropdowns({ h, t, icon, about }) {
  let open = null; const sheet = matchMedia('(max-width:760px)');
  const usable = (el) => { const s = el?.closest?.('select'); return s && !s.disabled && !s.multiple && !s.closest('[inert]') && 'showPopover' in HTMLElement.prototype ? s : null; };
  const close = () => open?.shell.hidePopover();

  function show(select, byKey) {
    close();
    const rows = [...select.options].filter((o) => !o.hidden).map((o) => ({ option: o, value: o.value, label: o.textContent, group: o.parentElement.label, on: o.selected, ...about(select, o) })).filter((r) => !r.skip);
    if (!rows.length) return;
    const name = select.getAttribute('aria-label') || [...(select.labels?.[0]?.childNodes ?? [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim() || t('dd_choose');
    const list = h('div', { className: 'choices', role: 'listbox', id: 'choices', tabIndex: -1, 'aria-label': name });
    const find = rows.length > LONG ? h('input', { type: 'search', autocomplete: 'off', placeholder: t('dd_find'), 'aria-label': t('dd_find'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'choices' }) : null;
    const panel = h('div', { className: 'panel' }, h('b', { className: 'name' }, name), find && h('div', { className: 'findOne' }, icon('search'), find), list);
    const shell = h('div', { className: 'picker', popover: 'auto' }, panel);
    let seen = rows; let at = -1; let cards = [];

    const mark = (i, scroll = true) => {
      cards[at]?.classList.remove('at'); at = i; const card = cards[i]; card?.classList.add('at');
      for (const el of [find, list]) if (card) el?.setAttribute('aria-activedescendant', card.id); else el?.removeAttribute('aria-activedescendant');
      if (scroll) card?.scrollIntoView({ block: 'nearest' });
    };
    const take = (row) => {
      if (!row || row.option.disabled) return;
      // The page may have been drawn again in the meantime, with a new <select> in the same place.
      const target = select.isConnected ? select : select.id && document.getElementById(select.id);
      close(); if (!target || target.value === row.value) return;
      target.value = row.value; if (target.value !== row.value) return;
      for (const type of ['input', 'change']) target.dispatchEvent(new Event(type, { bubbles: true }));
    };
    const draw = () => {
      const groups = grouped(seen); seen = groups.flatMap(([, part]) => part); cards = [];
      const card = (r) => {
        const el = h('div', { className: 'choice', role: 'option', id: `choice${cards.length}`, 'aria-selected': String(r.on), 'aria-disabled': String(r.option.disabled) },
          r.pic ? h('img', { className: 'pic', src: r.pic, alt: '' }) : r.letter ? h('span', { className: 'pic', 'aria-hidden': 'true' }, r.letter) : r.emoji ? h('span', { className: 'emo', 'aria-hidden': 'true' }, r.emoji) : null,
          h('span', { className: 'words' }, h('b', {}, r.label), r.sub ? h('small', {}, r.sub) : null), h('i', {}));
        if (r.color) { const spot = h('span', { className: 'spot' }); spot.style.background = r.color; el.prepend(spot); }
        const i = cards.push(el) - 1; el.addEventListener('pointermove', () => { if (at !== i) mark(i, false); }); el.addEventListener('click', () => take(r)); return el;
      };
      list.replaceChildren(...groups.map(([title, part], n) => (title ? h('div', { role: 'group', 'aria-labelledby': `choices${n}` }, h('p', { id: `choices${n}` }, title), part.map(card)) : h('div', { role: 'presentation' }, part.map(card)))), ...(seen.length ? [] : [h('p', { role: 'status' }, t('dd_none'))]));
    };
    // Under the field, or above it when there is more room. On a phone the list comes up from the bottom, above the keyboard.
    const place = () => {
      const view = window.visualViewport; const s = panel.style;
      if (sheet.matches) { for (const k of ['left', 'top', 'width']) s[k] = ''; s.bottom = `${Math.max(0, innerHeight - view.offsetTop - view.height)}px`; s.maxHeight = `${view.height * 0.8}px`; return; }
      if (!select.isConnected) return;
      const box = (select.closest('#server') ?? select).getBoundingClientRect(); const width = Math.min(Math.max(box.width, 330), innerWidth - 24); const under = innerHeight - box.bottom - 20; const over = box.top - 20;
      s.width = `${width}px`; s.maxHeight = '470px'; const up = under < Math.min(panel.offsetHeight, 470) && over > under;
      s.maxHeight = `${Math.min(470, Math.max(160, up ? over : under))}px`; s.left = `${Math.max(12, Math.min(box.left, innerWidth - width - 12))}px`;
      s.top = up ? 'auto' : `${box.bottom + 8}px`; s.bottom = up ? `${innerHeight - box.top + 8}px` : 'auto';
    };

    let typed = ''; let typing;
    shell.addEventListener('keydown', (e) => {
      e.stopPropagation(); const last = seen.length - 1; const step = { ArrowDown: at >= last ? 0 : at + 1, ArrowUp: at <= 0 ? last : at - 1, PageDown: Math.min(last, at + 6), PageUp: Math.max(0, at - 6), ...(e.target === find ? {} : { Home: 0, End: last }) }[e.key];
      if (e.isComposing) return;
      if (step !== undefined) { e.preventDefault(); if (seen.length) mark(step); } else if (e.key === 'Enter' || (e.key === ' ' && e.target !== find)) { e.preventDefault(); take(seen[at]); } else if (e.key === 'Tab') { e.preventDefault(); close(); } else if (e.target !== find && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Typing goes to the choice that starts with it, like in any list.
        if (find) { find.focus(); return; }
        typed += plain(e.key); clearTimeout(typing); typing = setTimeout(() => { typed = ''; }, 700); const i = seen.findIndex((r) => plain(r.label).startsWith(typed)); if (i >= 0) mark(i);
      }
    });
    find?.addEventListener('input', () => { seen = find.value.trim() ? matching(rows, find.value) : rows; draw(); mark(seen.length ? 0 : -1); list.scrollTop = 0; place(); });
    shell.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === shell) close(); });
    const views = [[window, 'resize'], [window, 'scroll'], [window.visualViewport, 'resize']];
    shell.addEventListener('toggle', (e) => {
      if (e.newState !== 'closed') return;
      for (const [on, type] of views) on?.removeEventListener(type, place); shell.remove();
    });
    // Runs before the choice is passed on, so the page can move the cursor itself after it.
    shell.addEventListener('beforetoggle', (e) => { if (e.newState === 'closed') { open = null; select.classList.remove('open'); if (select.isConnected && !matchMedia('(pointer:coarse)').matches) select.focus({ preventScroll: true }); } });

    // A dialog makes everything outside of it unreachable, so its lists go inside.
    draw(); (select.closest('dialog') ?? document.body).append(shell); shell.showPopover(); open = { shell, select }; select.classList.add('open');
    for (const [on, type] of views) on?.addEventListener(type, place);
    place(); (find && (byKey || !matchMedia('(pointer:coarse)').matches) ? find : list).focus({ preventScroll: true });
    mark(seen.findIndex((r) => r.on)); if (at < 0 && byKey) mark(0);
  }

  document.addEventListener('mousedown', (e) => { const s = e.button === 0 && usable(e.target); if (s) { e.preventDefault(); show(s); } }, true);
  // On a phone, a tap opens the list and a swipe still scrolls the page.
  let from = null;
  document.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { capture: true, passive: true });
  document.addEventListener('touchend', (e) => {
    const s = usable(e.target); const to = e.changedTouches[0]; if (!s || !from || !e.cancelable || Math.hypot(to.clientX - from[0], to.clientY - from[1]) > 10) return;
    e.preventDefault(); show(s);
  }, { capture: true, passive: false });
  document.addEventListener('keydown', (e) => { const s = ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key) && !e.ctrlKey && !e.metaKey && usable(e.target); if (s) { e.preventDefault(); show(s, true); } }, true);
  return { isOpen: () => Boolean(open), close };
}
