// The lighthouse at dusk, drawn here and moved by style.css. It is behind the top of the public home page and of Home in the dashboard.
// Each layer is [class, attributes, shapes], and style.css gives it its place. On the public page the words sit in the middle, so the stars stay on the two sides.
const GLEAM = '<stop stop-color="#ffe2a0" stop-opacity=".62"/><stop offset=".35" stop-color="#ffd98c" stop-opacity=".25"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>';
const stars = (list) => list.map(([x, y, r, o]) => `<circle cx="${x}%" cy="${y}%" r="${r}" opacity="${o}"/>`).join('');
const swell = (name, long, rise, fill) => [`move swell ${name}`, '', `<defs><pattern id="dusk-${name}" width="${long}" height="80" patternUnits="userSpaceOnUse"><path d="M0 ${rise}q${long / 4} -${rise * 2} ${long / 2} 0t${long / 2} 0V80H0z" fill="${fill}"/></pattern></defs><rect width="100%" height="100%" fill="url(#dusk-${name})"/>`];
const DUSK = [
  ['stars', 'fill="#fff"', stars([[6, 22, 1.1, 0.7], [14, 52, 0.9, 0.5], [22, 12, 1.4, 0.8], [31, 70, 1, 0.5], [38, 34, 1.2, 0.7], [47, 88, 0.8, 0.4], [55, 18, 0.9, 0.6], [62, 58, 1.5, 0.8], [70, 40, 0.8, 0.5], [78, 9, 1.1, 0.7], [84, 78, 1, 0.4], [92, 30, 1.3, 0.6], [10, 84, 1, 0.4], [26, 44, 0.8, 0.5], [51, 50, 1, 0.5], [73, 92, 0.9, 0.3]])],
  ['stars east', 'fill="#fff"', stars([[5, 36, 1, 0.5], [12, 10, 1.3, 0.8], [19, 64, 0.9, 0.5], [28, 26, 1.1, 0.7], [35, 82, 1, 0.4], [43, 48, 1.4, 0.7], [50, 14, 0.8, 0.5], [58, 72, 1, 0.5], [66, 30, 1.2, 0.7], [74, 56, 0.9, 0.5], [81, 20, 1.5, 0.8], [88, 86, 0.9, 0.4], [95, 44, 1.1, 0.6], [22, 92, 0.8, 0.3], [61, 6, 1, 0.6], [90, 8, 0.9, 0.5]])],
  ['hills', 'viewBox="0 0 1000 64" preserveAspectRatio="none"', '<path d="M0 30C100 -2 200 26 270 46S360 64 400 64H0zM1000 22C880 -4 800 34 730 50S640 64 610 64H1000z" fill="#5a3796" opacity=".75"/>'],
  ['move turn', 'viewBox="0 0 200 100" preserveAspectRatio="none"', `<defs><linearGradient id="dusk-r">${GLEAM}</linearGradient><linearGradient id="dusk-l" x1="1" x2="0">${GLEAM}</linearGradient></defs><path d="M100 46L200 0V100L100 54z" fill="url(#dusk-r)"/><path d="M100 46L0 0V100L100 54z" fill="url(#dusk-l)"/>`],
  ['move flash', 'viewBox="0 0 2 2"', '<defs><radialGradient id="dusk-g"><stop stop-color="#fff3cf"/><stop offset=".3" stop-color="#ffd27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs><circle cx="1" cy="1" r="1" fill="url(#dusk-g)"/>'],
  ['tower', 'viewBox="-125 -270 250 345"', '<path d="M-110 70q14 -56 62 -62 18 -16 50 -12h40q34 6 48 34 24 8 34 40z" fill="#1d2560"/><path d="M16 -4h26q34 6 48 34 24 8 34 40H60q-2 -44 -44 -74z" fill="#121742"/><path d="M-34.0 0H34.0L22.0 -180H-22.0z" fill="#f6f2ff"/><path d="M-31.6 -36H31.6L29.2 -72H-29.2z" fill="#7c4dff"/><path d="M-26.8 -108H26.8L24.4 -144H-24.4z" fill="#7c4dff"/><path d="M8 -180H22L34 0H12z" fill="#1c1150" opacity=".38"/><path d="M-9 0v-22q0-10 9-10t9 10v22z" fill="#2a1a6b"/><path d="M-5 -86h9v14h-9zM-4 -158h8v13h-8z" fill="#ffd27a"/><path d="M-32 -190h64v10h-64z" fill="#3b2596"/><path d="M-29 -190v-13h58v13M-20 -203v13M20 -203v13" fill="none" stroke="#5b43c0" stroke-width="2"/><path d="M-15 -224h30v34h-30z" fill="#ffe3a0"/><path d="M-15 -224v34M-5 -224v34M5 -224v34M15 -224v34" stroke="#3b2596" stroke-width="2.500"/><path d="M-20 -224q2 -22 20 -28 18 6 20 28z" fill="#7c4dff"/><path d="M3 -251q15 7 17 27h-11q0 -17 -6 -27z" fill="#4a2bb8"/><path d="M0 -252v-14" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round"/>'],
  swell('w1', 400, 7, '#2c2172'),
  swell('w2', 320, 6, '#1b1650'),
];

const node = (text) => document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);

// It always moves, and stays still for people who asked their device for less movement.
export function scene({ h }) {
  const el = h('div', { className: 'storm dusk', 'aria-hidden': 'true' }, h('div', { className: 'pane' }, DUSK.map(([name, how, shapes]) => node(`<svg xmlns="http://www.w3.org/2000/svg" class="${name}" ${how}>${shapes}</svg>`))));
  const less = matchMedia('(prefers-reduced-motion:reduce)'); const still = () => el.classList.toggle('paused', less.matches);
  less.addEventListener('change', still); still();
  return { el };
}
