// Two-factor sign-in, for every user.
export function accountPages({ h, t, button, field, when, toast, post, openForm, state }) {
  const code = () => h('input', { id: 'f-code', required: true, maxLength: 20, autocomplete: 'one-time-code', spellcheck: false });
  function showCodes(codes) {
    const text = `Havi: ${t('two_codes')}\n\n${codes.join('\n')}\n`;
    const saved = h('input', { id: 'f-saved', type: 'checkbox', required: true });
    const file = h('a', { className: 'btn', download: 'havi-recovery-codes.txt', href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })) }, t('download'));
    openForm(t('two_codes'), [h('p', {}, t('two_codesText')), h('pre', { className: 'result codes' }, codes.join('\n')),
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
    openForm(t('two_title'), [h('p', {}, t('two_scan')), svg, h('p', { className: 'soft' }, t('two_typed'), h('br'), h('code', { className: 'key' }, setup.secret.match(/.{1,4}/g).join(' '))), field(t('two_code'), input)], t('turnOn'),
      async () => { ({ codes } = await post('/api/two/finish', { code: input.value })); });
    document.getElementById('dialog').addEventListener('close', () => { if (codes) showCodes(codes); }, { once: true });
  }
  function withCode(title, text, label, what, then) {
    const input = code(); let result;
    openForm(title, [h('p', {}, text), field(t('two_code'), input)], label, async () => { result = await post(`/api/two/${what}`, { code: input.value }); });
    document.getElementById('dialog').addEventListener('close', () => { if (result) then?.(result); }, { once: true });
  }
  return {
    card() {
      const two = state()?.two;
      if (!two) return null;
      return h('section', { className: 'card stack' }, h('h2', {}, t('two_title'), h('span', { className: two.on ? 'tag good' : 'tag' }, t(two.on ? 'on' : 'off'))), h('p', { className: 'soft' }, t('two_text')),
        two.on ? h('p', { className: 'soft' }, t('two_left').replace('{n}', two.codes)) : null,
        !two.possible ? h('p', { className: 'notice' }, t(state().operator ? 'two_storageDev' : 'e_no_storage'))
          : h('div', { className: 'acts' }, two.on ? [button(t('two_new'), () => withCode(t('two_new'), t('two_newText'), t('two_new'), 'codes', (r) => showCodes(r.codes))), button(t('turnOff'), () => withCode(t('two_off'), t('two_offText'), t('turnOff'), 'off'), 'danger')] : button(t('turnOn'), turnOn, 'main')));
    },
    // Someone wrote "lost phone" to Havi.
    notice() {
      const two = state()?.two;
      if (!two?.resetAt) return null;
      return h('div', { className: 'notice bad' }, h('p', {}, t('two_reset').replace('{d}', when(two.resetAt))), button(t('two_keep'), async (e) => { e.currentTarget.disabled = true; try { await post('/api/two/keep', {}); toast(t('done')); } catch (err) { toast(err.message); } }, 'btn'));
    },
  };
}
