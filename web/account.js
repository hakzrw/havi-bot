// Two-factor sign-in, for every user.
export function accountPages({ h, t, button, field, when, toast, post, openForm, state }) {
  const code = () => h('input', { id: 'f-code', required: true, maxLength: 20, autocomplete: 'one-time-code', spellcheck: false });
  function showCodes(codes) {
    const text = `Haki: ${t('two_codes')}\n\n${codes.join('\n')}\n`;
    const saved = h('input', { id: 'f-saved', type: 'checkbox', required: true });
    const file = h('a', { className: 'btn', download: 'haki-recovery-codes.txt', href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })) }, t('download'));
    openForm(t('two_codes'), [h('p', {}, t(state().team ? 'app_codesText' : 'two_codesText')), h('pre', { className: 'result codes' }, codes.join('\n')),
      h('div', { className: 'acts' }, button(t('two_copy'), () => navigator.clipboard.writeText(text).then(() => toast(t('two_copied')), () => toast(t('two_copyNo')))), file), h('label', { className: 'check' }, saved, t('two_saved'))], t('two_done'), async () => {});
  }
  async function turnOn(e) {
    const el = e.currentTarget; el.disabled = true;
    let setup;
    try { setup = await post('/api/two/start', {}); } catch (err) { toast(err.message); return; } finally { el.disabled = false; }
    const ns = 'http://www.w3.org/2000/svg'; const { size, path } = setup.picture;
    const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `-4 -4 ${size + 8} ${size + 8}`); svg.setAttribute('class', 'qr'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('two_qr'));
    const dots = document.createElementNS(ns, 'path'); dots.setAttribute('d', path); svg.append(dots);
    const input = code(); let codes;
    openForm(t(state().team ? 'app_title' : 'two_title'), [h('p', {}, t('two_scan')), svg, h('p', { className: 'soft' }, t('two_typed'), h('br'), h('code', { className: 'key' }, setup.secret.match(/.{1,4}/g).join(' '))), field(t('two_code'), input)], t('turnOn'),
      async () => { ({ codes } = await post('/api/two/finish', { code: input.value })); });
    document.getElementById('dialog').addEventListener('close', () => { if (codes) showCodes(codes); }, { once: true });
  }
  function withCode(title, text, label, what, then) {
    const input = code(); let result;
    openForm(title, [h('p', {}, text), field(t('two_code'), input)], label, async () => { result = await post(`/api/two/${what}`, { code: input.value }); });
    document.getElementById('dialog').addEventListener('close', () => { if (result) then?.(result); }, { once: true });
  }
  // Where this person is signed in. Asked for when the card is shown.
  let list = null; let asked = 0;
  function devices() {
    const box = h('div', {});
    const end = async (el, body) => { el.disabled = true; try { await post('/api/sessions', body); toast(t('done')); await read(); } catch (e) { toast(e.message); el.disabled = false; } };
    const show = () => {
      if (!list) { box.replaceChildren(h('p', { className: 'soft' }, t('loading'))); return; }
      box.replaceChildren(...list.map((x) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, x.device ?? t('se_unknown')), x.now ? h('span', { className: 'tag good' }, t('se_now')) : null, h('p', { className: 'soft' }, x.now ? t('se_active') : x.seen ? t('se_seen').replace('{d}', when(x.seen)) : t('se_older'))),
        h('div', { className: 'acts' }, x.now ? button(t('se_out'), async () => { try { await post('/api/signout', {}); } finally { location.replace(state()?.team ? '/dev' : '/login'); } }) : button(t('se_end'), (e) => end(e.currentTarget, { id: x.id }), 'danger')))),
      ...(list.length > 1 ? [h('div', { className: 'end' }, button(t('se_others'), (e) => end(e.currentTarget, {}), 'danger'))] : []));
    };
    const read = async () => { asked = Date.now(); const res = await fetch('/api/sessions').catch(() => null); if (res?.ok) { ({ list } = await res.json()); show(); } };
    show(); if (Date.now() - asked > 3000) read();
    return h('section', { className: 'card' }, h('h2', {}, t('se_title')), h('p', { className: 'soft' }, t('se_text')), h('br'), box);
  }
  return {
    devices,
    card() {
      const two = state()?.two;
      if (!two) return null;
      return h('section', { className: 'card stack' }, h('h2', {}, t(state().team ? 'app_title' : 'two_title'), h('span', { className: two.on ? 'tag good' : 'tag' }, t(two.on ? 'on' : 'off'))), h('p', { className: 'soft' }, t(state().team ? 'app_text' : 'two_text')),
        two.on && !state().team ? h('p', { className: 'soft' }, t('two_left').replace('{n}', two.codes)) : null,
        !two.possible ? h('p', { className: 'notice' }, t(state().operator ? 'two_storageDev' : 'e_no_storage'))
          : h('div', { className: 'acts' }, two.on ? [button(t('two_new'), () => withCode(t('two_new'), t('two_newText'), t('two_new'), 'codes', (r) => showCodes(r.codes))), button(t('turnOff'), () => withCode(t(state().team ? 'app_off' : 'two_off'), t('two_offText'), t('turnOff'), 'off'), 'danger')] : button(t('turnOn'), turnOn, 'main')));
    },
    // Someone wrote "lost phone" to Haki.
    notice() {
      const two = state()?.two;
      if (!two?.resetAt) return null;
      return h('div', { className: 'notice bad' }, h('p', {}, t('two_reset').replace('{d}', when(two.resetAt))), button(t('two_keep'), async (e) => { e.currentTarget.disabled = true; try { await post('/api/two/keep', {}); toast(t('done')); } catch (err) { toast(err.message); } }, 'btn'));
    },
  };
}
