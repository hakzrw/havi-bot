// Says in plain words what a recorded error was about. The words are in text.js, as why_err_<kind>.
const KINDS = [
  ['disk', /ENOSPC|no space left/i],
  ['ai', /anthropic|x-api-key|credit balance|overloaded_error/i],
  ['key', /TokenInvalid|invalid token|DiscordAPIError\[0\]: 401|401: Unauthorized/i],
  ['dm', /\[50007\]|Cannot send messages to this user/i],
  ['allowed', /\[5000[13]\]|Missing (Permissions|Access)/i],
  ['late', /\[(10062|40060)\]|Unknown interaction|already been acknowledged/i],
  ['gone', /\[100\d\d\]|Unknown (Channel|Message|Member|User|Role|Guild|Emoji|Webhook|Invite)/i],
  ['busy', /RateLimit|rate limit|429/i],
  ['link', /ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|socket hang up|fetch failed|other side closed|UND_ERR|handshake|AbortError|Timeout|\b50[0234]\b|Service Unavailable|Bad Gateway/i],
];
export const ERROR_KINDS = [...KINDS.map(([k]) => k), 'other'];
export const kindOf = (text) => KINDS.find(([, test]) => test.test(text))?.[0] ?? 'other';
// How bad it is: it stopped Haki, it keeps coming, or it is over.
export const badness = (e, now = Date.now()) => (e.crash ? 'stopped' : ['disk', 'key'].includes(kindOf(e.text)) ? 'serious' : e.n >= 10 && now - e.at < 864e5 ? 'often' : 'fine');
