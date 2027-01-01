// Light or dark. Haki follows the device, and changes along with it, until someone picks one by hand.
const device = matchMedia('(prefers-color-scheme:dark)');
export const theme = () => (['light', 'dark'].includes(localStorage.theme) ? localStorage.theme : 'auto');
// The page itself follows the device when it has no theme of its own, see style.css.
export function wear() { if (theme() === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme(); }
// The button goes to the other theme first, so each press shows something, then to the one the device has, then back to the device.
export function nextTheme() {
  const own = device.matches ? 'dark' : 'light'; const other = own === 'dark' ? 'light' : 'dark'; const next = { auto: other, [other]: own, [own]: 'auto' }[theme()];
  if (next === 'auto') localStorage.removeItem('theme'); else localStorage.theme = next;
  wear(); return next;
}
wear();
