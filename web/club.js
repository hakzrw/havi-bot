// Polls, suggestions, the starboard and the voice rooms.
export function clubPages({ h, t, button, field, select, heading, call, run, openForm, guild, state, when }) {
  const rooms = (types = ['text', 'announcement']) => guild().channels.filter((c) => types.includes(c.type) && (types.includes('voice') || c.canPost));
  const room = (id, saved, like) => { const all = rooms(); return select(id, all.map((c) => [c.id, c.fullName]), all.some((c) => c.id === saved) ? saved : all.find((c) => like?.test(c.name))?.id ?? all[0]?.id); };
  const roomOrNew = (saved, like) => { const all = rooms(); return select('f-channel', [['', t('cl_new')], ...all.map((c) => [c.id, c.fullName])], all.find((c) => c.id === saved)?.id ?? all.find((c) => like.test(c.name))?.id ?? ''); };
  const nameOf = (id) => guild().channels.find((c) => c.id === id)?.fullName ?? t('gone_channel');
  const tag = (text, cls = '') => h('span', { className: `tag ${cls}` }, text);
  const check = (id, label, on) => { const box = h('input', { id, type: 'checkbox', checked: on }); return { box, el: h('label', { className: 'check' }, box, label) }; };
  const status = (x, text, edit) => h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, tag(t(x.on ? 'on' : 'off'), x.on && !x.broken ? 'good' : ''), h('p', { className: 'soft' }, x.broken ? t('desk_broken') : text)), h('div', { className: 'acts' }, button(t(x.on ? 'edit' : 'turnOn'), edit, x.on ? '' : 'main'))));
  const page = (key, help, action, ...rest) => (rooms().length ? [heading(t(key), action), h('p', { className: 'soft' }, t(help)), h('br'), state().keepsData === false ? h('div', { className: 'notice' }, t('life_lost')) : null, ...rest.flat()].filter(Boolean) : [heading(t(key)), h('div', { className: 'empty' }, t('noPost'))]);
  const toggled = (x) => (x.on ? check('f-on', t('cl_on'), true) : { box: { checked: true }, el: null });

  function pollDialog() {
    const question = h('input', { id: 'f-question', maxLength: 300, required: true, autocomplete: 'off' }); const answers = h('textarea', { id: 'f-answers', rows: 4, required: true, placeholder: t('po_hint').replace('|', '\n') });
    const where = room('f-channel', null, /poll|sondage|general|général|chat/i); const hours = select('f-hours', [['1', t('po_1')], ['8', t('po_8')], ['24', t('d1')], ['72', t('po_72')], ['168', t('d7')], ['336', t('po_336')]], '24'); const many = check('f-many', t('po_many'), false);
    openForm(t('po_new'), [field(t('po_question'), question), field(t('po_answers'), answers), h('div', { className: 'two' }, field(t('postIn'), where), field(t('po_time'), hours)), many.el], t('post'),
      () => call('poll', { question: question.value, answers: answers.value.split('\n').map((x) => x.trim()).filter(Boolean), channelId: where.value, hours: Number(hours.value), many: many.box.checked }));
  }
  function ideasDialog() {
    const { ideas } = guild(); const on = toggled(ideas); const where = roomOrNew(ideas.channelId, /suggest|idea|idée/i); const threads = check('f-threads', t('id_threads'), ideas.threads);
    openForm(t('ideas'), [on.el, field(t('postIn'), where), threads.el].filter(Boolean), t('save'), () => call('ideas', { on: on.box.checked, channelId: where.value, threads: threads.box.checked }));
  }
  function starsDialog() {
    const { stars } = guild(); const on = toggled(stars); const where = roomOrNew(stars.channelId, /starboard|étoile/i); const emoji = h('input', { id: 'f-emoji', maxLength: 20, required: true, value: stars.emoji }); const count = h('input', { id: 'f-count', type: 'number', min: 1, max: 100, required: true, value: String(stars.count) });
    openForm(t('stars'), [on.el, field(t('postIn'), where), h('div', { className: 'two' }, field(t('emoji'), emoji), field(t('st_count'), count))].filter(Boolean), t('save'), () => call('stars', { on: on.box.checked, channelId: where.value, emoji: emoji.value, count: Number(count.value) }));
  }
  function roomsDialog() {
    const { rooms: x } = guild(); const on = toggled(x); const list = rooms(['voice']); const where = select('f-channel', [['', t('ro2_new')], ...list.map((c) => [c.id, c.fullName])], list.some((c) => c.id === x.channelId) ? x.channelId : ''); const limit = h('input', { id: 'f-limit', type: 'number', min: 0, max: 99, required: true, value: String(x.limit) });
    openForm(t('rooms'), [on.el, field(t('ro2_where'), where), field(t('ro2_limit'), limit)].filter(Boolean), t('save'), () => call('rooms', { on: on.box.checked, channelId: where.value, limit: Number(limit.value) }));
  }
  return {
    polls(g) {
      return page('polls', 'po_help', button(t('po_new'), pollDialog, 'main'), g.polls.length ? h('section', { className: 'card' }, g.polls.map((p) => { const open = p.endsAt > Date.now(); return h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, `📊 ${p.question}`), tag(t(open ? 'gw_open' : 'gw_over'), open ? 'good' : ''), h('small', {}, `${nameOf(p.channelId)} · ${when(p.endsAt)}`)),
        h('div', { className: 'acts' }, h('a', { className: 'btn', href: `https://discord.com/channels/${g.id}/${p.channelId}/${p.id}`, target: '_blank', rel: 'noreferrer' }, t('inDiscord')), open ? button(t('gw_now'), (e) => run(e.currentTarget, 'pollend', { id: p.id })) : button(t('po_forget'), (e) => run(e.currentTarget, 'pollforget', { id: p.id })))); })) : h('div', { className: 'empty' }, t('po_none')));
    },
    ideas: (g) => page('ideas', 'id_help', null, status(g.ideas, g.ideas.on ? t('id_now').replace('{c}', nameOf(g.ideas.channelId)) : t('id_off'), ideasDialog)),
    stars: (g) => page('stars', 'st_help', null, status(g.stars, g.stars.on ? t('sb_now').replace('{n}', g.stars.count).replace('{e}', g.stars.emoji).replace('{c}', nameOf(g.stars.channelId)) : t('st_off'), starsDialog), g.stars.on && !state().reads ? h('div', { className: 'notice' }, t('st_reads')) : null),
    rooms: (g) => [heading(t('rooms')), h('p', { className: 'soft' }, t('ro2_help')), h('br'), status(g.rooms, g.rooms.on ? t('ro2_now').replace('{c}', nameOf(g.rooms.channelId)) : t('ro2_off'), roomsDialog)],
  };
}
