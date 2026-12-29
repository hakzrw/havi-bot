// Sign-in with Discord. It asks only who the person is; Havi checks their rights in each server itself.
const API = 'https://discord.com/api/v10';

export function makeSignIn(clientId, clientSecret, fetcher = fetch) {
  return async (code, redirectUri) => {
    const res = await fetcher(`${API}/oauth2/token`, {
      method: 'POST', signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
    });
    if (!res.ok) throw new Error(`Discord answered ${res.status}. Check DISCORD_CLIENT_SECRET and the redirect address.`);
    const { access_token: token } = await res.json();
    const me = await fetcher(`${API}/users/@me`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    if (!me.ok) throw new Error(`Discord answered ${me.status}`);
    const { id } = await me.json();
    return /^\d{15,22}$/.test(id) ? id : null;
  };
}

// Reading who joins needs a switch in the Developer Portal. Asking for it while it is off would stop Havi from starting.
export async function seesJoins(token, fetcher = fetch) {
  try {
    const res = await fetcher(`${API}/applications/@me`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(15_000) });
    return res.ok && ((await res.json()).flags & ((1 << 14) | (1 << 15))) !== 0;
  } catch { return false; }
}
