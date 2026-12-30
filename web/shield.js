// The filters under Moderation (bad words, scam pictures, adult servers in a status) and the page with the server logs.
export function shieldPages({ h, t, button, field, select, heading, state, run, call, toast, openForm, render, guild }) {
  const tag = (on, live = true) => h('span', { className: on && live ? 'tag good' : 'tag' }, t(on ? 'on' : 'off'));
  const need = (key) => h('div', { className: 'notice' }, h('p', {}, t(state().operator ? `sh_${key}Owner` : `sh_${key}Other`)),
    state().operator && h('a', { className: 'btn', href: 'https://discord.com/developers/applications', target: '_blank', rel: 'noreferrer' }, t('portal')));
  const list = (area) => area.value.split('\n').map((w) => w.trim()).filter(Boolean);
  function words(f) {
    const own = h('textarea', { id: 'f-own', rows: 7, value: f.words.join('\n') }); const free = h('textarea', { id: 'f-free', rows: 4, value: f.allowed.join('\n') });
    const on = h('input', { id: 'f-on', type: 'checkbox', checked: true, hidden: f.on });
    openForm(t('sh_words'), [h('p', { className: 'soft' }, t('sh_ownHelp')), field(t('sh_own'), own), field(t('sh_free'), free), h('p', { className: 'soft' }, t('sh_freeHelp')), f.on ? null : h('label', { className: 'check' }, on, t('sh_wordsOn'))].filter(Boolean), t('save'),
      async () => { await call('censor', { on: f.on || on.checked, words: list(own), allowed: list(free) }); render(); });
  }
  function sites(allowed) {
    const area = h('textarea', { id: 'f-sites', rows: 7, value: allowed.join('\n') });
    openForm(t('sh_sites'), [h('p', { className: 'soft' }, t('sh_sitesHelp')), field(t('sh_sites'), area)], t('save'), () => call('shield', { allowed: list(area) }));
  }
  const logRoom = (g) => g.channels.find((c) => c.id === g.logChannelId)?.fullName;
  return {
    cards(g, safety) {
      const f = safety?.automod?.features.censor; const { scam, hold, status, links, allowed } = g.shield; const room = logRoom(g);
      const flip = (action, body) => (e) => run(e.currentTarget, action, body);
      return [
        h('section', { className: 'card' }, h('h2', {}, t('sh_words')), h('p', { className: 'soft' }, t('sh_wordsText')),
          !safety ? h('p', {}, t('loading')) : !f ? h('p', { className: 'notice' }, t('amNone')) : h('div', { className: 'row' },
            h('div', { className: 'what' }, h('b', {}, t('sh_filter')), tag(f.on), h('small', {}, t('sh_count').replace('{n}', f.built).replace('{o}', f.words.length))),
            h('div', { className: 'acts' }, button(t('sh_edit'), () => words(f)), button(t(f.on ? 'turnOff' : 'turnOn'), flip('censor', { on: !f.on }), f.on ? '' : 'main')))),
        h('section', { className: 'card' }, h('h2', {}, t('sh_scams')), !state().reads && need('reads'),
          h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('sh_scam')), tag(scam, state().reads), h('p', { className: 'soft' }, t('sh_scamText'))),
            h('div', { className: 'acts' }, button(t(scam ? 'turnOff' : 'turnOn'), flip('shield', { scam: !scam }), scam ? '' : 'main'))),
          h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('sh_links')), tag(links, state().reads), h('p', { className: 'soft' }, t('sh_linksText'))),
            h('div', { className: 'acts' }, button(t('sh_sites'), () => sites(allowed)), button(t(links ? 'turnOff' : 'turnOn'), flip('shield', { links: !links }), links ? '' : 'main'))),
          (scam || links) && h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('sh_hold')), tag(hold), h('p', { className: 'soft' }, t('sh_holdText'))),
            h('div', { className: 'acts' }, button(t(hold ? 'turnOff' : 'turnOn'), flip('shield', { hold: !hold }))))),
        h('section', { className: 'card' }, h('h2', {}, t('sh_adult')), !state().statuses && need('statuses'),
          h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('sh_status')), tag(status, state().statuses), h('p', { className: 'soft' }, t('sh_statusText'))),
            h('div', { className: 'acts' }, button(t(status ? 'turnOff' : 'turnOn'), flip('shield', { status: !status }), status ? '' : 'main')))),
        h('p', { className: 'soft' }, room ? t('sh_room').replace('{c}', room) : t('sh_noRoom')), h('br'),
      ];
    },
    logs(g) {
      const { on, kinds, broken } = g.logs;
      const rooms = g.channels.filter((c) => c.type === 'text' && c.canPost);
      const room = select('l-room', [['', t('lg_new')], ...rooms.map((c) => [c.id, c.fullName])], rooms.some((c) => c.id === g.logChannelId) ? g.logChannelId : '');
      room.onchange = () => { if (g.logChannelId && !room.value) run(room, 'logchannel', { channelId: '' }); else if (room.value) run(room, 'logs', { channelId: room.value }); };
      const turn = async (e) => { const el = e.currentTarget; el.disabled = true; try { const { name } = await call('logs', { on: !on }); toast(on ? t('done') : t('lg_ready').replace('{c}', name)); } catch (err) { toast(err.message); } finally { el.disabled = false; } };
      const box = (k) => { const el = h('input', { type: 'checkbox', id: `l-${k}`, checked: kinds[k] }); el.onchange = () => run(el, 'logs', { kinds: { [k]: el.checked } }); return h('label', { className: 'check' }, el, h('span', {}, h('b', {}, t(`lg_${k}`)), h('br'), h('small', { className: 'soft' }, t(`lg_${k}Text`)))); };
      return [heading(t('logs')), h('p', { className: 'soft' }, t('lg_help')), h('br'),
        on && broken && h('div', { className: 'notice bad' }, t('lg_broken')),
        h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('logs')), tag(on), h('p', { className: 'soft' }, t('lg_who'))), h('div', { className: 'acts' }, button(t(on ? 'turnOff' : 'turnOn'), turn, on ? '' : 'main'))), h('br'), field(t('logTitle'), room)),
        h('section', { className: 'card' }, h('h2', {}, t('lg_what')), ['messages', 'members', 'voice', 'server'].map(box), h('p', { className: 'soft' }, t('lg_always'))),
        on && kinds.messages && !state().reads && need('reads'), on && kinds.members && !state().joins && h('div', { className: 'notice' }, t('lg_joins'))].filter(Boolean);
    },
  };
}
