// The storm window on the home page: a lighthouse in the rain, drawn here and moved by style.css.
// Each layer is its own drawing: [class, viewBox, shapes]. Phones move whole pictures smoothly, but not the shapes inside one.
const wave = (high) => `q37.500 -${high} 75 0${'t75 0'.repeat(17)}`;
const LAYERS = [
  ['', '0 0 500 500', '<defs><linearGradient id="storm-bsky" x2="0" y2="1"><stop stop-color="#11183f"/><stop offset=".7" stop-color="#3c4a9c"/><stop offset="1" stop-color="#7f86d8"/></linearGradient></defs><path d="M0 0H500V500H0z" fill="url(#storm-bsky)"/>'],
  ['move bolt', '0 0 500 500', '<path d="M0 0H500V360H0z" fill="#dfe6ff"/><path d="M118 96l-22 52h20l-26 62 58 -78h-24l20 -36z" fill="#fff6d8"/>'],
  ['move drift', '-60 0 640 130', '<path d="M-60 86q10 -44 62 -40 22 -40 76 -22 40 -24 74 14 48 -4 52 42 -10 24 -40 20H-30q-28 2 -30 -14z" fill="#232d66"/><path d="M300 70q14 -36 56 -30 24 -34 70 -14 46 -14 62 26 46 4 44 38 -8 18 -34 16H326q-28 -6 -26 -36z" fill="#1b2456"/>'],
  ['move wave w1', '0 300 900 200', '<path d="M0 338q50 -20 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V500H0z" fill="#4a58b4"/>'],
  ['move rain far', '-40 -200 700 1000', '<path d="M0 -200l-6 20M0 0l-6 20M0 200l-6 20M0 400l-6 20M0 600l-6 20M58 -162l-6 20M58 38l-6 20M58 238l-6 20M58 438l-6 20M58 638l-6 20M116 -124l-6 20M116 76l-6 20M116 276l-6 20M116 476l-6 20M116 676l-6 20M174 -86l-6 20M174 114l-6 20M174 314l-6 20M174 514l-6 20M174 714l-6 20M232 -48l-6 20M232 152l-6 20M232 352l-6 20M232 552l-6 20M232 752l-6 20M290 -10l-6 20M290 190l-6 20M290 390l-6 20M290 590l-6 20M290 790l-6 20M348 -172l-6 20M348 28l-6 20M348 228l-6 20M348 428l-6 20M348 628l-6 20M406 -134l-6 20M406 66l-6 20M406 266l-6 20M406 466l-6 20M406 666l-6 20M464 -96l-6 20M464 104l-6 20M464 304l-6 20M464 504l-6 20M464 704l-6 20M522 -58l-6 20M522 142l-6 20M522 342l-6 20M522 542l-6 20M522 742l-6 20M580 -20l-6 20M580 180l-6 20M580 380l-6 20M580 580l-6 20M580 780l-6 20M638 -182l-6 20M638 18l-6 20M638 218l-6 20M638 418l-6 20M638 618l-6 20" stroke="#c6d2ff" stroke-width="1.500" opacity=".4" stroke-linecap="round"/>'],
  ['move turn', '-191.6 73.600 907.200 129.600', '<defs><linearGradient id="storm-br"><stop stop-color="#ffe2a0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient><linearGradient id="storm-bl" x1="1" x2="0"><stop stop-color="#ffe2a0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient></defs><g transform="translate(262 138.400) scale(1.080)"><path d="M0 -5L420 -55V42L0 5z" fill="url(#storm-br)" opacity="0.75"/><path d="M0 -5L-420 -55V42L0 5z" fill="url(#storm-bl)" opacity="0.75"/></g>'],
  ['move flash', '195 71.400 134 134', '<defs><radialGradient id="storm-bg"><stop stop-color="#fff3cf"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs><circle cx="262" cy="138.400" r="67" fill="url(#storm-bg)"/>'],
  ['', '0 0 500 500', '<g transform="translate(262 362) scale(1.080)"><path d="M-110 70q14 -56 62 -62 18 -16 50 -12h40q34 6 48 34 24 8 34 40z" fill="#1d2560"/><path d="M16 -4h26q34 6 48 34 24 8 34 40H60q-2 -44 -44 -74z" fill="#121742"/><path d="M-34.0 0H34.0L22.0 -180H-22.0z" fill="#f6f2ff"/><path d="M-31.6 -36H31.6L29.2 -72H-29.2z" fill="#7c4dff"/><path d="M-26.8 -108H26.8L24.4 -144H-24.4z" fill="#7c4dff"/><path d="M8 -180H22L34 0H12z" fill="#1c1150" opacity=".38"/><path d="M-9 0v-22q0-10 9-10t9 10v22z" fill="#2a1a6b"/><path d="M-5 -86h9v14h-9zM-4 -158h8v13h-8z" fill="#ffd27a"/><path d="M-32 -190h64v10h-64z" fill="#3b2596"/><path d="M-29 -190v-13h58v13M-20 -203v13M20 -203v13" fill="none" stroke="#5b43c0" stroke-width="2"/><path d="M-15 -224h30v34h-30z" fill="#ffe3a0"/><path d="M-15 -224v34M-5 -224v34M5 -224v34M15 -224v34" stroke="#3b2596" stroke-width="2.500"/><path d="M-20 -224q2 -22 20 -28 18 6 20 28z" fill="#7c4dff"/><path d="M3 -251q15 7 17 27h-11q0 -17 -6 -27z" fill="#4a2bb8"/><path d="M0 -252v-14" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round"/></g>'],
  ['move wave w2', '0 300 900 200', '<path d="M0 388q50 -30 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V500H0z" fill="#33409a"/>'],
  ['move wave w3', '0 300 900 200', '<path d="M0 420q50 -34 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V500H0z" fill="#252f7c"/>'],
  ['move wave w4', '0 300 900 200', '<path d="M0 456q50 -30 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V500H0z" fill="#171e5a"/>'],
  ['move rain', '-40 -200 700 1000', '<path d="M-20 -140l-9 30M-20 60l-9 30M-20 260l-9 30M-20 460l-9 30M-20 660l-9 30M26 -118l-9 30M26 82l-9 30M26 282l-9 30M26 482l-9 30M26 682l-9 30M72 -196l-9 30M72 4l-9 30M72 204l-9 30M72 404l-9 30M72 604l-9 30M118 -174l-9 30M118 26l-9 30M118 226l-9 30M118 426l-9 30M118 626l-9 30M164 -152l-9 30M164 48l-9 30M164 248l-9 30M164 448l-9 30M164 648l-9 30M210 -130l-9 30M210 70l-9 30M210 270l-9 30M210 470l-9 30M210 670l-9 30M256 -108l-9 30M256 92l-9 30M256 292l-9 30M256 492l-9 30M256 692l-9 30M302 -186l-9 30M302 14l-9 30M302 214l-9 30M302 414l-9 30M302 614l-9 30M348 -164l-9 30M348 36l-9 30M348 236l-9 30M348 436l-9 30M348 636l-9 30M394 -142l-9 30M394 58l-9 30M394 258l-9 30M394 458l-9 30M394 658l-9 30M440 -120l-9 30M440 80l-9 30M440 280l-9 30M440 480l-9 30M440 680l-9 30M486 -198l-9 30M486 2l-9 30M486 202l-9 30M486 402l-9 30M486 602l-9 30M532 -176l-9 30M532 24l-9 30M532 224l-9 30M532 424l-9 30M532 624l-9 30M578 -154l-9 30M578 46l-9 30M578 246l-9 30M578 446l-9 30M578 646l-9 30M624 -132l-9 30M624 68l-9 30M624 268l-9 30M624 468l-9 30M624 668l-9 30" stroke="#e8edff" stroke-width="2" opacity=".45" stroke-linecap="round"/>'],
  ['', '0 0 500 500', '<path d="M60 150A212 212 0 0 1 190 48" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity=".28"/>'],
];

// The same lighthouse on a calm evening, for the home page. It is drawn from the right edge, so a wider window only shows more sea.
const CALM = [
  ['', '0 0 1000 196', '<defs><linearGradient id="calm-sky" x2="0" y2="1"><stop stop-color="var(--sky1)"/><stop offset=".62" stop-color="var(--sky2)"/><stop offset="1" stop-color="var(--sky3)"/></linearGradient></defs><path d="M0 0H1000V196H0z" fill="url(#calm-sky)"/>'],
  ['move turn', '0 0 1844 130', '<defs><linearGradient id="calm-r"><stop stop-color="#ffe2a0" stop-opacity=".75"/><stop offset=".14" stop-color="#ffe2a0" stop-opacity=".4"/><stop offset=".3" stop-color="#ffe2a0" stop-opacity=".12"/><stop offset=".5" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient><linearGradient id="calm-l" x1="1" x2="0"><stop stop-color="#ffe2a0" stop-opacity=".75"/><stop offset=".14" stop-color="#ffe2a0" stop-opacity=".4"/><stop offset=".3" stop-color="#ffe2a0" stop-opacity=".12"/><stop offset=".5" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient></defs><path d="M922 63L1844 -90V220L922 67z" fill="url(#calm-r)"/><path d="M922 63L0 -90V220L922 67z" fill="url(#calm-l)"/>'],
  ['move wave w1', '-20 140 1350 60', `<path d="M-20 148${wave(10)}V200H-20z" fill="var(--sea1)"/>`],
  ['', '0 0 1000 196', '<path d="M866 172q16-22 42-24h30q26 4 40 24z" fill="#1a1450"/><g transform="translate(922 152) scale(.42)"><path d="M-34 0H34L22 -180H-22z" fill="#f6f2ff"/><path d="M-31.600 -36H31.600L29.200 -72H-29.200zM-26.800 -108H26.800L24.400 -144H-24.400z" fill="#7c4dff"/><path d="M8 -180H22L34 0H12z" fill="#1c1150" opacity=".32"/><path d="M-9 0v-22q0-10 9-10t9 10v22z" fill="#2a1a6b"/><path d="M-32 -190h64v10h-64z" fill="#3b2596"/><path d="M-15 -224h30v34h-30z" fill="#ffe3a0"/><path d="M-5 -224v34M5 -224v34" stroke="#3b2596" stroke-width="2.500"/><path d="M-20 -224q2 -22 20 -28 18 6 20 28z" fill="#7c4dff"/><path d="M0 -252v-14" stroke="#c4b5fd" stroke-width="3"/></g>'],
  ['move wave w2', '-20 150 1350 60', `<path d="M-20 166${wave(10)}V210H-20z" fill="var(--sea2)"/>`],
  ['move wave w3', '-20 150 1350 60', `<path d="M-20 182${wave(8)}V210H-20z" fill="var(--sea3)"/>`],
];

const PAUSE = 'M6 4h4v16H6zM14 4h4v16h-4z'; const PLAY = 'M7 4l13 8-13 8z';
const node = (text) => document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);

export function scene({ h, label, calm = false }) {
  // The storm is 500 units wide, the calm sea 1000 by 196. Each layer gets its place in percent, so it always keeps its shape.
  const [wide, high] = calm ? [1000, 196] : [500, 500];
  const glass = h('div', { className: 'pane', 'aria-hidden': 'true' }, (calm ? CALM : LAYERS).map(([name, box, shapes]) => {
    const [x, y, width, height] = box.split(' ').map((n, i) => `${(n / (i % 2 ? high : wide)) * 100}%`);
    const layer = node(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="${name}">${shapes}</svg>`);
    Object.assign(layer.style, { left: x, top: y, width, height });
    return layer;
  }));
  const button = h('button', { type: 'button', className: 'hold' });
  const el = h('div', { className: calm ? 'storm calm' : 'storm' }, calm ? null : h('div', { className: 'rivets', 'aria-hidden': 'true' }, Array.from({ length: 8 }, () => h('i'))), glass, button);
  const show = () => {
    // People who asked their device for less movement (some battery savers ask too) start with a still scene and can play it.
    const paused = localStorage.scenePaused ? localStorage.scenePaused === '1' : matchMedia('(prefers-reduced-motion:reduce)').matches;
    el.classList.toggle('paused', paused);
    button.replaceChildren(node(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${paused ? PLAY : PAUSE}"/></svg>`));
    button.setAttribute('aria-label', label(paused)); button.title = label(paused);
  };
  button.onclick = () => { localStorage.scenePaused = el.classList.contains('paused') ? '0' : '1'; show(); };
  show();
  return { el, show };
}
