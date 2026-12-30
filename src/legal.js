// Who runs Haki, for the Privacy Policy and the Terms. It stays in the variables of the host, not in the code.
export function readLegal(env) {
  const read = (key) => String(env[key] ?? '').trim().slice(0, 100); const legal = { who: read('LEGAL_NAME'), mail: read('LEGAL_EMAIL'), country: read('LEGAL_COUNTRY') };
  return legal.who && legal.country && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(legal.mail) ? legal : null;
}
