import { NICHES, rulesFor, welcomeFor } from '/niches.js';

// The pages about newcomers: the captcha, the rules and the welcome messages.
export function doorPages({ h, t, button, field, select, heading, call, run, toast, openForm, guild, state, lang, niche, markdown }) {
  let roomDraft = null; let readDraft = null; let rulesDraft = null; let welcomeDraft = null; // what is being typed, per server
  const tag = (on, good = true) => h('span', { className: on ? good ? 'tag good' : 'tag time' : 'tag' }, t(on ? 'on' : 'off'));
  // Haki refuses this too: without seeing the members, it can't let them in.
  const blocked = (g) => g.members > 2 && !state().joins && !g.door.on;
  const warn = (g) => (blocked(g) ? h('p', { className: 'notice bad' }, t('door_everyone')) : null);
  const channelName = (id) => guild().channels.find((c) => c.id === id)?.fullName;
  // Turning it on hides the server from people without the role, so it always asks first.
  function openDoor(change) {
    const g = guild();
    const info = select('f-info', [['', t('door_infoAuto')], ...g.categories.filter((c) => c.access.mode !== 'private').map((c) => [c.id, c.name])], g.door.infoId ?? '');
    const keep = h('input', { id: 'f-keep', type: 'checkbox', checked: true });
    let made;
    openForm(t('door_onTitle'), [h('p', {}, t('door_onText')), field(t('door_info'), info), h('p', { className: 'soft' }, t('door_infoHelp')),
      g.door.on ? null : state().joins ? h('label', { className: 'check' }, keep, t('door_keep')) : null].filter(Boolean), t('turnOn'),
    async () => { made = await call('door', { ...change, infoId: info.value, keep: keep.checked }); }, false, () => t(made.adding ? 'door_adding' : 'done'));
  }
  const flip = (key) => (e) => { const on = !guild().door[key]; if (on && !guild().door.on) openDoor({ [key]: true }); else run(e.currentTarget, 'door', { [key]: on }); };
  const part = (key) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t(`door_${key}`)), tag(guild().door[key]), h('p', { className: 'soft' }, t(`door_${key}Text`))),
    h('div', { className: 'acts' }, Object.assign(button(t(guild().door[key] ? 'turnOff' : 'turnOn'), flip(key), guild().door[key] ? '' : 'main'), { disabled: blocked(guild()) })));
  const trouble = (g) => (g.door.broken ? h('div', { className: 'notice bad' }, h('p', {}, t('door_broken')), button(t('door_repair'), (e) => run(e.currentTarget, 'door', {}), 'btn')) : g.door.adding ? h('div', { className: 'notice' }, t('door_adding')) : null);

  return {
    verify(g) {
      const { door } = g; const role = g.roles.find((r) => r.id === door.roleId)?.name;
      return [heading(t('verify')), h('p', { className: 'soft' }, t('door_help')), h('br'), trouble(g), warn(g),
        h('section', { className: 'card' }, part('captcha'), part('accept')),
        h('section', { className: 'card stack' }, h('div', { className: 'cat flat' }, h('h2', {}, t('door_how')), door.on ? button(t('edit'), () => openDoor({})) : null),
          h('ol', { className: 'steps3' }, ['door_s1', 'door_s2', 'door_s3', 'door_s4'].map((k) => h('li', {}, t(k)))),
          door.on ? h('p', { className: 'result' }, t('door_now').replace('{c}', channelName(door.verifyId) ?? '?').replace('{k}', g.categories.find((c) => c.id === door.infoId)?.name ?? '?').replace('{r}', role ?? '?')) : null)].filter(Boolean);
    },
    rules(g) {
      const draft = rulesDraft?.id === g.id ? rulesDraft : { id: g.id, niche: niche(), text: g.door.rules };
      const kind = select('r-niche', NICHES.map((k) => [k, t(`niche_${k}`)]), draft.niche);
      const area = h('textarea', { id: 'a-text', rows: 14, maxLength: 3500, value: draft.text, 'aria-label': t('rules') });
      const list = h('ol', { className: 'rules' });
      const show = () => { rulesDraft = { id: g.id, niche: kind.value, text: area.value }; list.replaceChildren(...area.value.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => h('li', {}, x))); };
      area.oninput = show;
      kind.onchange = show;
      const fill = () => { area.value = rulesFor(kind.value, lang()); show(); toast(t('rules_filled')); };
      show(); if (draft.text === g.door.rules && draft.niche === niche()) rulesDraft = null;
      const targets = g.channels.filter((c) => c.type === 'text' && c.canPost);
      const where = select('a-where', [...(targets.some((c) => c.id === g.door.rulesId) ? [] : [['', t('rules_new')]]), ...targets.map((c) => [c.id, c.fullName])], roomDraft?.id === g.id ? roomDraft.room : targets.some((c) => c.id === g.door.rulesId) ? g.door.rulesId : '');
      where.disabled = g.door.on; where.onchange = () => { roomDraft = { id: g.id, room: where.value }; };
      const read = h('input', { id: 'a-read', type: 'checkbox', checked: readDraft?.id === g.id ? readDraft.on : g.door.read }); const press = h('span', { className: 'btn', hidden: !read.checked }, `✅ ${t('door_acceptBtn')}`);
      read.onchange = () => { readDraft = { id: g.id, on: read.checked }; press.hidden = !read.checked; };
      const save = (post) => async (e) => { const el = e.currentTarget; el.disabled = true; try { await call('rules', { rules: area.value, niche: kind.value, post, read: read.checked, ...(post && where.value ? { channelId: where.value } : {}) }); rulesDraft = null; roomDraft = null; readDraft = null; toast(t(post ? 'rules_posted' : 'done')); } catch (err) { toast(err.message); } finally { el.disabled = false; } };
      return [heading(t('rules')), h('p', { className: 'soft' }, t('rules_help')), h('br'), trouble(g),
        h('section', { className: 'card' }, h('div', { className: 'two' }, field(t('niche'), kind), h('div', { className: 'low' }, button(t('rules_fill'), fill)))),
        h('section', { className: 'card compose' }, h('div', { className: 'stack' }, field(t('rules_text'), area), h('p', { className: 'soft' }, t('rules_noRole')), field(t('rules_where'), where), g.door.on && h('p', { className: 'soft' }, t('rules_fixed')), !g.door.accept && h('label', { className: 'check' }, read, t('rules_read')), h('div', { className: 'end' }, button(t('save'), save(false)), button(t('rules_post'), save(true), 'main'))),
          h('div', {}, h('p', { className: 'label' }, t('preview')), h('br'), h('div', { className: 'embed' }, h('b', {}, `📜 ${t('rules')}`), list), !g.door.accept && press)),
        h('section', { className: 'card' }, part('accept'))].filter(Boolean);
    },
    welcome(g) {
      const targets = g.channels.filter((c) => ['text', 'announcement'].includes(c.type) && c.canPost);
      if (!targets.length) return [heading(t('welcome')), h('div', { className: 'empty' }, t('noPost'))];
      const w = welcomeDraft?.id === g.id ? welcomeDraft : { ...g.welcome, id: g.id };
      const on = h('input', { type: 'checkbox', id: 'w-on', checked: w.on }); const bye = h('input', { type: 'checkbox', id: 'w-bye', checked: w.bye }); const card = h('input', { type: 'checkbox', id: 'w-card', checked: w.card });
      const channel = select('w-channel', targets.map((c) => [c.id, c.fullName]), w.channelId ?? targets.find((c) => /welcome|bienvenue/i.test(c.name))?.id ?? targets[0].id);
      const text = h('textarea', { id: 'team-text', rows: 4, maxLength: 1500, value: w.text }); const byeText = h('textarea', { id: 'w-byetext', rows: 3, maxLength: 1500, value: w.byeText });
      const body = h('div', { className: 'body' }); const byeField = field(t('welcome_byeText'), byeText);
      const drawn = h('img', { className: 'drawn', src: `/api/guilds/${g.id}/card/welcome`, alt: '' }); drawn.onerror = () => drawn.remove();
      const fill = (x) => x.replaceAll('{user}', `@${g.owner}`).replaceAll('{name}', g.owner).replaceAll('{server}', g.name).replaceAll('{count}', String(g.members));
      const read = () => ({ on: on.checked, bye: bye.checked, card: card.checked, channelId: channel.value, text: text.value, byeText: byeText.value });
      const draw = () => { byeField.hidden = !bye.checked; body.replaceChildren(h('b', {}, state().bot.name), h('span', { className: 'app' }, 'APP'), ...markdown(fill(text.value)), ...(card.checked ? [drawn] : [])); };
      const typed = () => { welcomeDraft = { ...read(), id: g.id }; draw(); };
      for (const el of [on, bye, card, channel, text, byeText]) { el.oninput = typed; el.onchange = typed; } draw();
      const save = (test) => async (e) => { const el = e.currentTarget; el.disabled = true; try { await call('welcome', { ...read(), test }); welcomeDraft = null; toast(t(test ? 'welcome_tested' : 'done')); } catch (err) { toast(err.message); } finally { el.disabled = false; } };
      return [heading(t('welcome')), h('p', { className: 'soft' }, t('welcome_help')), h('br'),
        !state().joins && !g.door.on ? h('div', { className: 'notice' }, t('welcome_need')) : !state().joins ? h('div', { className: 'notice' }, t('welcome_byeOff')) : null,
        h('section', { className: 'card compose' }, h('div', { className: 'stack' }, h('label', { className: 'check' }, on, t('welcome_on')), field(t('postIn'), channel), field(t('message'), text),
          h('div', { className: 'acts' }, button(t('welcome_idea'), () => { text.value = welcomeFor(niche(), lang()); typed(); })), h('p', { className: 'soft' }, t('welcome_words')), h('label', { className: 'check' }, card, t('welcome_card')),
          h('label', { className: 'check' }, bye, t('welcome_bye')), byeField, h('div', { className: 'end' }, button(t('welcome_test'), save(true)), button(t('save'), save(false), 'main'))),
        h('div', {}, h('p', { className: 'label' }, t('preview')), h('br'), h('div', { className: 'preview' }, h('img', { src: state().bot.avatar, alt: '' }), body)))].filter(Boolean);
    },
  };
}
