// Phone and video calls in the team chat. Sound and picture go straight between the browsers.
export function callArea({ h, t, icon, toast, state, lang, people, title, onTyping, onChange }) {
  const conn = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  const box = document.getElementById('call'); const rings = document.getElementById('rings');
  let line = null; let ice = []; let now = null; let clock = null; let tune = null;
  // now: { room, video, at, peers: Map, mic, cam, own: MediaStream, screen, small, waiting }
  async function ask(what, body = {}, keepalive = false) {
    let res; try { res = await fetch('/api/support/call', { method: 'POST', keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, what, conn }) }); } catch { throw new Error(t('offline')); }
    const data = await res.json().catch(() => ({ code: 'unknown' }));
    if (!res.ok) throw new Error(t(typeof data.code === 'string' ? `e_${data.code}` : 'offline'));
    return data;
  }
  function connect() {
    if (line || !state()?.team || !window.EventSource) return;
    line = new EventSource(`/api/support/live?conn=${conn}`);
    line.onmessage = (e) => { const x = JSON.parse(e.data); handle(x).catch((err) => console.warn('Call:', err.message)); };
    // The browser tries again by itself, except after a refusal.
    line.onerror = () => { if (line?.readyState === EventSource.CLOSED) { line = null; setTimeout(connect, 15_000); } };
  }
  async function handle(x) {
    if (x.what === 'hello') { ice = x.ice; if (now?.ready && x.room !== now.room) { close(); toast(t('ca_over')); } } // the line was gone for too long
    else if (x.what === 'typing') onTyping(x);
    else if (x.what === 'ring') ringing(x);
    else if (x.what === 'quiet') quiet(x.room);
    else if (x.what === 'moved') { close(); toast(t('ca_moved')); }
    else if (!now) return;
    else if (x.what === 'over') { close(); toast(t(x.why === 'no_answer' ? 'ca_noAnswer' : 'ca_over')); }
    else if (x.what === 'joined') { peer(x, false); if (now.peers.size === 1) { now.at = Date.now(); hush(); } draw(); }
    else if (x.what === 'left') { gone(x.from); draw(); }
    else if (x.what === 'state') { const p = now.peers.get(x.from); if (p) { p.mic = x.mic; p.cam = x.cam; draw(); } }
    else if (x.what === 'signal') { const p = now.peers.get(x.from); if (p) { p.queue = p.queue.then(() => signal(p, x.data)).catch((err) => console.warn('Call:', err.message)); await p.queue; } }
  }

  // The bell of an incoming call. Browsers only allow the sound after a first click on the page.
  function beep(kind) {
    hush();
    try {
      const audio = new AudioContext(); const play = () => { for (const [i, f] of (kind === 'in' ? [660, 880, 660, 880] : [440]).entries()) { const o = audio.createOscillator(); const g = audio.createGain(); const at = audio.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(kind === 'in' ? 0.12 : 0.05, at + 0.02); g.gain.linearRampToValueAtTime(0, at + (kind === 'in' ? 0.16 : 0.9)); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 1); } };
      play(); const timer = setInterval(play, kind === 'in' ? 2200 : 3500); tune = () => { clearInterval(timer); audio.close().catch(() => {}); };
    } catch { /* no sound */ }
  }
  function hush() { tune?.(); tune = null; }
  function ringing(x) {
    if (now?.room === x.room || [...rings.children].some((c) => c.dataset.room === x.room)) return;
    const card = h('div', { className: 'ring', role: 'alertdialog', 'aria-label': t('ca_from').replace('{n}', x.name) }, h('div', { className: 'who' }, h('b', {}, x.name), h('small', {}, t(!x.room.startsWith('dm:') ? 'ca_ringTeam' : x.video ? 'ca_ringVideo' : 'ca_ring'))),
      h('button', { type: 'button', className: 'main round', 'aria-label': t('ca_answer'), title: t('ca_answer'), onclick: () => { quiet(x.room); start(x.room, false); } }, icon('phone')),
      h('button', { type: 'button', className: 'main round', 'aria-label': t('ca_answerVideo'), title: t('ca_answerVideo'), onclick: () => { quiet(x.room); start(x.room, true); } }, icon('video')),
      h('button', { type: 'button', className: 'round hang', 'aria-label': t('ca_decline'), title: t('ca_decline'), onclick: () => { quiet(x.room); ask('decline', { room: x.room }).catch(() => {}); } }, icon('hang')));
    card.dataset.room = x.room; rings.append(card); if (!now) beep('in');
  }
  function quiet(room) { for (const c of [...rings.children]) if (c.dataset.room === room) c.remove(); if (!rings.children.length && !now?.waiting) hush(); }

  // The microphone and the camera
  async function media(video) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('ca_noMedia'));
    const sound = { echoCancellation: true, noiseSuppression: true }; const picture = { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };
    try { return await navigator.mediaDevices.getUserMedia({ audio: sound, video: video && picture }); } catch (e) {
      if (video) { try { const s = await navigator.mediaDevices.getUserMedia({ audio: sound }); toast(t('ca_noCamera')); return s; } catch { /* told below */ } }
      throw new Error(t(e.name === 'NotAllowedError' ? 'ca_blocked' : 'ca_noMic'));
    }
  }
  async function start(room, video) {
    if (now?.room === room) { now.small = false; draw(); return; }
    if (now) await hangUp();
    let own; try { own = await media(video); } catch (e) { toast(e.message); return; }
    const cam = own.getVideoTracks().length > 0;
    now = { room, video, at: Date.now(), peers: new Map(), mic: true, cam, own, screen: null, small: false, waiting: true }; const mine = now;
    try {
      const r = await ask('join', { room, video, mic: true, cam });
      if (now !== mine) { stop(own); ask('leave').catch(() => {}); return; }
      now.at = r.peers.length ? r.at : now.at; now.ready = true;
      for (const p of r.peers) peer(p, true);
      if (!now.peers.size) beep('out');
      clock = setInterval(time, 1000); draw(); onChange();
    } catch (e) { stop(own); now = null; draw(); toast(e.message); }
  }
  const stop = (stream) => { for (const track of stream?.getTracks() ?? []) track.stop(); };
  const picture = () => now.screen?.getVideoTracks()[0] ?? (now.cam ? now.own.getVideoTracks()[0] : null) ?? null;

  // One connection for each other person. Whoever came last makes the offer.
  function peer({ conn: id, userId, name, mic, cam }, first) {
    gone(id);
    const pc = new RTCPeerConnection({ iceServers: ice }); const stream = new MediaStream(); const sound = new Audio(); sound.autoplay = true;
    const p = { id, userId, name, mic, cam, pc, first, stream, queue: Promise.resolve(), early: [], sound, video: h('video', { autoplay: true, playsInline: true }), problem: false };
    p.video.muted = true; p.video.srcObject = stream; now.peers.set(id, p); now.waiting = false; hush();
    // The sound has its own player: a video without a picture stays silent.
    pc.ontrack = (e) => { if (e.track.kind === 'audio') { sound.srcObject = new MediaStream([e.track]); sound.play().catch(() => {}); } else { stream.addTrack(e.track); p.video.play().catch(() => {}); } };
    pc.onicecandidate = (e) => { if (e.candidate) tell(p, { candidate: e.candidate }); };
    pc.onconnectionstatechange = () => {
      clearTimeout(p.late);
      if (pc.connectionState === 'connected') { p.problem = false; draw(); }
      else if (pc.connectionState === 'failed') { p.problem = true; draw(); if (first) offer(p, true).catch(() => {}); }
    };
    p.late = setTimeout(() => { if (pc.connectionState !== 'connected') { p.problem = true; draw(); } }, 20_000);
    // Both lines exist from the start, so the camera can go on later without a new offer.
    if (first) { pc.addTransceiver(now.own.getAudioTracks()[0] ?? 'audio', { direction: 'sendrecv' }); pc.addTransceiver(picture() ?? 'video', { direction: 'sendrecv' }); offer(p).catch((err) => console.warn('Call:', err.message)); }
  }
  const tell = (p, data) => ask('signal', { to: p.id, data }).catch(() => {});
  async function offer(p, again = false) { await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: again })); await tell(p, { description: p.pc.localDescription }); }
  async function signal(p, { description, candidate }) {
    if (candidate) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(candidate).catch(() => {}); else p.early.push(candidate); return; }
    if (!description) return;
    await p.pc.setRemoteDescription(description);
    for (const c of p.early.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    if (description.type !== 'offer') return;
    for (const line2 of p.pc.getTransceivers()) { line2.direction = 'sendrecv'; await line2.sender.replaceTrack(line2.receiver.track.kind === 'audio' ? now.own.getAudioTracks()[0] ?? null : picture()); }
    await p.pc.setLocalDescription(await p.pc.createAnswer());
    await tell(p, { description: p.pc.localDescription });
  }
  function gone(id) { const p = now?.peers.get(id); if (!p) return; clearTimeout(p.late); p.pc.close(); p.sound.srcObject = null; p.video.srcObject = null; p.video.remove(); now.peers.delete(id); }
  function close() {
    if (!now) return;
    for (const id of [...now.peers.keys()]) gone(id);
    stop(now.own); stop(now.screen); clearInterval(clock); hush(); now = null; mirror.srcObject = null; draw(); onChange();
  }
  async function hangUp() { close(); await ask('leave').catch(() => {}); onChange(); }

  // The buttons
  const share = () => ask('state', { mic: now.mic, cam: now.cam || Boolean(now.screen) }).catch(() => {});
  async function swap() { const track = picture(); await Promise.all([...now.peers.values()].map((p) => p.pc.getTransceivers().find((x) => x.receiver.track.kind === 'video')?.sender.replaceTrack(track))); await share(); draw(); }
  function mute() { now.mic = !now.mic; for (const x of now.own.getAudioTracks()) x.enabled = now.mic; share(); draw(); }
  async function camera() {
    const mine = now;
    if (now.cam) { for (const x of now.own.getVideoTracks()) { x.stop(); now.own.removeTrack(x); } now.cam = false; await swap(); return; }
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } }); if (now !== mine) { stop(s); return; } now.own.addTrack(s.getVideoTracks()[0]); now.cam = true; await swap(); } catch { toast(t('ca_noCamera')); }
  }
  async function present() {
    const mine = now;
    if (now.screen) { stop(now.screen); now.screen = null; await swap(); return; }
    try { const s = await navigator.mediaDevices.getDisplayMedia({ video: true }); if (now !== mine) { stop(s); return; } now.screen = s; s.getVideoTracks()[0].onended = () => { if (now === mine && now.screen === s) { now.screen = null; swap(); } }; await swap(); } catch { /* they changed their mind */ }
  }

  const mirror = h('video', { autoplay: true, playsInline: true, muted: true }); mirror.muted = true;
  const long = () => { const s = Math.max(0, Math.floor((Date.now() - now.at) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function time() { const el = document.getElementById('call-time'); if (el && now) el.textContent = now.waiting ? t('ca_calling') : long(); }
  function draw() {
    box.hidden = !now; if (!now) { box.replaceChildren(); return; }
    box.className = now.small ? 'small' : ''; const other = people()?.find((x) => x.room === now.room);
    const track = picture(); if (track) { if (mirror.srcObject?.getVideoTracks()[0] !== track) mirror.srcObject = new MediaStream([track]); } else mirror.srcObject = null;
    mirror.className = now.screen ? 'screen' : 'self';
    const tile = (name, video, on, mic, problem) => h('div', { className: on ? 'tile' : 'tile dark' }, video, on ? null : h('span', { className: 'initial', 'aria-hidden': 'true' }, name[0].toUpperCase()), h('div', { className: 'name' }, mic ? null : icon('muted'), h('span', {}, name)), problem ? h('p', { className: 'problem' }, t('ca_problem')) : null);
    const tiles = [...now.peers.values()].map((p) => tile(p.name, p.video, p.cam, p.mic, p.problem));
    const control = (i, label, act, on, cls = '') => h('button', { type: 'button', className: `round ${cls}`, 'aria-label': t(label), title: t(label), ...(on === null ? {} : { 'aria-pressed': String(on) }), onclick: act }, icon(i));
    const focus = document.activeElement?.closest?.('#call') ? document.activeElement.title : null;
    box.replaceChildren(h('div', { className: 'callHead' }, h('div', { className: 'who' }, h('b', {}, other?.name ?? title(now.room)), h('small', { id: 'call-time' }, now.waiting ? t('ca_calling') : long())), control(now.small ? 'grow' : 'shrink', now.small ? 'ca_grow' : 'ca_shrink', () => { now.small = !now.small; draw(); }, null)),
      h('div', { className: `grid n${Math.min(6, tiles.length + 1)}` }, tiles, tile(t('ca_me'), mirror, Boolean(track), now.mic, false)),
      h('div', { className: 'controls' }, control(now.mic ? 'mic' : 'muted', now.mic ? 'ca_mute' : 'ca_unmute', mute, !now.mic), control(now.cam ? 'video' : 'novideo', now.cam ? 'ca_camOff' : 'ca_camOn', camera, now.cam), navigator.mediaDevices?.getDisplayMedia ? control('screen', now.screen ? 'ca_screenOff' : 'ca_screen', present, Boolean(now.screen)) : null, control('hang', 'ca_hang', hangUp, null, 'hang')));
    // A video that moved in the page has to start again.
    for (const v of box.querySelectorAll('video')) if (v.srcObject) v.play().catch(() => {});
    if (focus) [...box.querySelectorAll('button')].find((x) => x.title === focus)?.focus();
  }
  addEventListener('pagehide', () => { if (now) ask('leave', {}, true).catch(() => {}); });
  return { connect, start, room: () => now?.room ?? null, redraw: () => { if (now) draw(); } };
}

// A voice message: press, talk, press again.
export function recorder({ h, t, icon, toast, done, change }) {
  let rec = null; let stream = null; let parts = []; let at = 0; let keep = false; let timer = null;
  const KINDS = [['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/webm;codecs=opus', 'weba'], ['audio/mp4', 'm4a'], ['audio/ogg;codecs=opus', 'ogg'], ['audio/webm', 'weba']];
  const MAX = 5 * 60_000;
  const time = () => { const s = Math.floor((Date.now() - at) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  async function begin() {
    if (rec || stream) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast(t('ca_noMedia')); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast(t(e.name === 'NotAllowedError' ? 'ca_blocked' : 'ca_noMic')); return; }
    const [type, end] = KINDS.find(([k]) => MediaRecorder.isTypeSupported(k)) ?? ['', 'weba'];
    rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48_000 }); parts = []; keep = false; at = Date.now();
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { for (const x of stream.getTracks()) x.stop(); clearInterval(timer); const long = Date.now() - at; const all = new Blob(parts, { type: type.split(';')[0] }); rec = null; stream = null; change(); if (keep && all.size && long > 600) done(new File([all], `voice.${end}`)); };
    rec.start(1000); change();
    timer = setInterval(() => { const el = document.getElementById('rec-time'); if (el) el.textContent = time(); if (Date.now() - at > MAX) finish(true); }, 250);
  }
  function finish(send) { if (!rec || rec.state === 'inactive') return; keep = send; rec.stop(); }
  const bar = () => h('div', { className: 'write recording', role: 'status' }, h('button', { type: 'button', className: 'plus', 'aria-label': t('vm_drop'), title: t('vm_drop'), onclick: () => finish(false) }, icon('bin')), h('i', { className: 'blink', 'aria-hidden': 'true' }), h('span', {}, t('vm_now')), h('b', { id: 'rec-time' }, time()), h('button', { type: 'button', className: 'main send', 'aria-label': t('vm_send'), title: t('vm_send'), onclick: () => finish(true) }, icon('send')));
  return { begin, bar, on: () => Boolean(rec) };
}
