// The checklist on the home page, and the test of the whole server.
const MONTH = 30 * 86_400_000;
export function readyPart({ h, t, button, count, call, run, go, may, state, openForm, redraw, hidden, hide }) {
  let shown = false; // stays open after a redraw
  function steps(g) {
    const fine = g.tested && !g.tested.bad && g.tested.at > Date.now() - MONTH;
    return [
      { id: 'perms', ok: !g.missing.length, must: true, act: g.missing.length ? h('a', { className: 'btn main', href: g.access, target: '_blank', rel: 'noreferrer' }, t('giveAccess')) : null, text: `${t('lacks')} ${g.missing.map((p) => t(`n_${p}`)).join(', ')}` },
      { id: 'backup', ok: g.backups.length > 0, must: true, text: t('rd_backupText'), act: may('backup') && button(t('open'), () => go('backups')) },
      { id: 'raid', ok: g.guard.raid.on, text: t('rd_raidText'), act: may('guard') && (state().joins ? button(t('turnOn'), (e) => run(e.currentTarget, 'guard', { kind: 'raid', on: true }), 'main') : button(t('open'), () => go('guard'))) },
      { id: 'log', ok: Boolean(g.logChannelId), text: t('rd_logText'), act: may('logs') && button(t('choose'), () => go('logs')) },
      { id: 'welcome', ok: g.welcome.on, text: t('rd_welcomeText'), act: may('welcome') && button(t('open'), () => go('welcome')) },
      { id: 'rules', ok: Boolean(g.door.rulesMessageId), text: t('rd_rulesText'), act: may('rules') && button(t('open'), () => go('rules')) },
      { id: 'test', ok: Boolean(fine), must: true, text: g.tested?.bad ? t('rd_testBad').replace('{n}', count(g.tested.bad, 'nThings')) : t('rd_testText'), act: may('checkup') && button(t(g.tested ? 'ck_again' : 'ck_start'), test) },
    ].filter((x) => x.ok || x.must || !hidden(g, x.id));
  }
  // Runs it while the window is open, then shows what it found.
  function test() {
    const box = h('div', { className: 'stack', role: 'status' }, h('p', { className: 'soft' }, t('ck_run'))); 
    openForm(t('ck_title'), [box], t('two_done'), async () => {}, false, () => t('two_done')); document.querySelector('#dialog .end button').remove();
    const line = (x) => h('div', { className: 'row' }, h('span', { className: x.ok ? 'step done' : 'step bad', 'aria-hidden': 'true' }, x.ok ? '✓' : '!'), h('div', { className: 'what' }, h('b', {}, t(x.what)), x.ok ? null : h('p', { className: 'soft' }, t(`ck_${x.why}`))),
      x.ok ? null : h('div', { className: 'acts' }, button(t('open'), () => { document.getElementById('dialog').close(); go(x.what); })));
    call('checkup', {}).then((made) => {
      const bad = made.list.filter((x) => !x.ok);
      box.replaceChildren(...[
        made.missing && h('p', { className: 'notice bad' }, t('ck_access')),
        made.list.length ? h('div', {}, [...bad, ...made.list.filter((x) => x.ok)].map(line)) : null,
        h('p', {}, h('b', {}, bad.length ? t('ck_bad').replace('{n}', count(bad.length, 'nThings')) : t(made.list.length ? 'ck_allOk' : 'ck_none'))),
        made.sent ? h('p', { className: 'result' }, t('ck_sent')) : made.sent === false ? h('p', { className: 'notice' }, t('ck_closed')) : null,
      ].filter(Boolean));
    }, (e) => box.replaceChildren(h('p', { className: 'error' }, e.message)));
  }
  // The steps that are still open, as rows of the list on the home page.
  const todo = (g) => steps(g).filter((x) => !x.ok).map((x) => ({ icon: 'check', title: t(`rd_${x.id}`), text: x.text, act: x.act || null, hide: x.must ? null : { label: `${t('rd_skip')}: ${t(`rd_${x.id}`)}`, title: t('rd_skip'), act: () => { hide(g, x.id); redraw(); } } }));
  // How far the server is. Opens to show what is done.
  function progress(g) {
    const all = steps(g); const done = all.filter((x) => x.ok); const checked = done.some((x) => x.id === 'test');
    return h('details', { className: 'ready', open: shown, ontoggle: (e) => { shown = e.currentTarget.open; } }, h('summary', {}, h('b', {}, t(done.length === all.length ? 'rd_done' : 'rd_title')), h('span', { className: 'track', 'aria-hidden': 'true' }, all.map((x, n) => h('i', { className: n < done.length ? 'on' : '' }))), h('span', { className: 'soft' }, t('rd_of').replace('{a}', done.length).replace('{b}', all.length))),
      h('ul', { className: 'dones' }, done.map((x) => h('li', {}, t(`rd_${x.id}`)))), checked && may('checkup') ? button(t('ck_again'), test) : null);
  }
  return { todo, progress, test };
}
