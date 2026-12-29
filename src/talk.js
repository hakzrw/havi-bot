// Understands everyday sentences in English and French, for direct messages without the AI helper.
// It only recognises common requests, and returns null for everything else.
const NUMBERS = { a: 1, an: 1, one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, eight: 8, huit: 8, nine: 9, neuf: 9, ten: 10, dix: 10, twelve: 12, douze: 12, 'twenty four': 24, 'vingt quatre': 24 };
const UNITS = [[/^(m|mins?|minutes?)$/, 1 / 60], [/^(h|hrs?|hours?|heures?)$/, 1], [/^(d|j|days?|jours?|journ[ée]es?)$/, 24], [/^(w|weeks?|semaines?)$/, 168], [/^(months?|mois)$/, 720]];
const LENGTH = /(?:(?:that|which|and|it|qui|et|will|va|should|would)\s+)*(?:(?:last(?:s|ing)?|stays?|durer?|dure|dur[ée]e|rest(?:e|er|era))\s+)?(?:(?:open|ouverte?)\s+)?(?:(?:for|during|within|in|after|of|pendant|pour|dans|de|d['’])\s*)?(?:(?:only|just|the next|about|seulement|environ|les prochaines?)\s+)?(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?|(?:twenty[ -]four|vingt[ -]quatre|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|une?|deux|trois|quatre|cinq|sept|huit|neuf|dix|douze)(?=[\s-]))\s*-?\s*(m|mins?|minutes?|h|hrs?|hours?|heures?|d|j|days?|jours?|journ[ée]es?|w|weeks?|semaines?|months?|mois)(?![\p{L}\p{N}])/iu;
const w = (words) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'iu');
const all = (re) => new RegExp(re.source, 'giu');

const NOUN = 'channels?|chanels?|chan|salons?|rooms?|chat ?rooms?|voice chat|vc|forums?';
const TEMP = w("temporar(?:y|ily)|temp|temporaires?|for a (?:while|bit|short time)|pour un moment|pas permanent|not permanent");
const PERM = w('permanent(?:e|ly)?|perm|forever|pour toujours|not temporary|pas temporaire');
const PRIVATE = w('private|hidden|secret|priv[ée]e?|cach[ée]e?');
const CREATE = w('create|creat|make|add|open|set ?up|build|start|new|want|wanna|need|like|cr[ée]{1,2}[rs]?|cr[ée]ez|fais|faire|ajoute[rz]?|ouvre|ouvrir|veux|voudrais|aimerais|besoin|nouveau|nouvel(?:le)?');
const FRENCH = w("je|j['’]\\S+|tu|un|une|le|la|les|des|du|mon|ma|mes|salons?|cr[ée]e[rz]?|supprime[rz]?|verrouille[rz]?|d[ée]verrouille[rz]?|renomme[rz]?|pour|pendant|heures?|jours?|semaines?|ferme[rz]?|ouvre|bonjour|salut|merci|oui|non|sauvegarde[rz]?|bannis|expulse[rz]?|temporaire|cat[ée]gorie");
const POLITE = all(w("please|pls|plz|thanks?(?: you)?|thx|s['’]il (?:te|vous) pla[iî]t|stp|svp|merci|hey|hi|hello|haki|havi|bonjour|salut|ok(?:ay)?"));
const NOW = all(w('start(?:ing|s)?(?: from| for)?(?: right)? now|from now(?: on)?|right now|now|[àa] partir de maintenant|d[èe]s maintenant|tout de suite|maintenant'));
const LATER = w("(?:start(?:ing|s)?|open(?:ing|s)?|from|beginning|[àa] partir d[eu]|d[èe]s|qui commence|commen[cç]ant)(?: (?:on|at|le|[àa]))? (?:tomorrow|tonight|next|mon|tues?|wednes|thurs?|fri|satur|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\\d+\\S*|demain|ce soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|noon|midi|midnight|minuit)");
const NOT = w("don['’]?t|do not|never|ne|n['’](?=\\S)|jamais");
const ASKING = /^\s*(?:how|why|what|when|who|comment|pourquoi|quand|qui|que|qu['’]est|c['’]est quoi)(?![\p{L}])/iu;
const LEAD = /^(?:(?:my|our|the|a|an|some|new|for|about|to|on|of|is|be|it|with|text|voice|just|mon|ma|mes|notre|nos|le|la|les|un|une|des|du|de|pour|sur|nouveau|nouvelle|textuel|vocal|l['’]|d['’])(?=\s|$)|[ld]['’])\s*/iu;
const TAIL = /\s*(?:\b(?:that|which|will|and|only|for|in|it|to|is|open|with|channel|qui|et|pour|dans|de)|[.,;:!?…-]+)$/iu;

const clean = (text) => {
  let s = text.replace(/\s+/g, ' ').trim();
  s = s.split(/(?:^|\s+)(?:that|which|so that|because|where|who|parce|car|afin|o[ùu]|qui)\s+/iu)[0];
  for (let before = null; before !== s;) { before = s; s = s.replace(/^[\s.,;:!?()-]+/, '').replace(LEAD, '').replace(TAIL, '').trim(); }
  return s.slice(0, 80);
};

export const languageOf = (text) => (FRENCH.test(text) ? 'fr' : 'en');
// Hours, or null.
export function lengthIn(text) {
  const m = text.match(LENGTH);
  if (!m) {
    if (w('until tomorrow|jusqu[\'’][àa] demain').test(text)) return 24;
    return w('overnight|for the night|cette nuit').test(text) ? 12 : null;
  }
  const n = NUMBERS[m[1].toLowerCase().replace('-', ' ')] ?? Number(m[1].replace(',', '.'));
  return n > 0 ? n * UNITS.find(([re]) => re.test(m[2].toLowerCase()))[1] : null;
}
export const kindIn = (text) => {
  const hours = lengthIn(text);
  if (hours) return { temporary: true, hours };
  if (PERM.test(text) && !w('not permanent|pas permanent').test(text)) return { temporary: false };
  return TEMP.test(text) ? { temporary: true } : {};
};
// What is left of an answer such as "movie night, for 3 days" when the length is taken out.
export const nameIn = (text) => clean(text.replace(/["“”«»]/g, '').replace(LENGTH, ' ').replace(all(TEMP), ' ').replace(all(PERM), ' ').replace(NOW, ' ').replace(POLITE, ' '));

const plain = (text) => ` ${text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
// The channel a sentence talks about: a mention, or the longest channel name in it. channels: [{ id, name }]
export function channelIn(text, channels) {
  const id = text.match(/<#(\d+)>/)?.[1];
  if (id) return channels.filter((c) => c.id === id);
  const said = plain(text);
  const hits = channels.map((c) => ({ c, key: plain(c.name) })).filter(({ key }) => key.trim() && said.includes(key));
  const most = Math.max(0, ...hits.map(({ key }) => key.length));
  return hits.filter(({ key }) => key.length === most).map(({ c }) => c);
}

const GROUP_WORDS = [['trial', 'trial mod(?:erator)?s?|modos? test'], ['moderator', 'mod(?:erator)?s?|mod[ée]rateurs?|modos?'], ['admin', 'admins?|administrat(?:or|eur)s?'], ['event', "event (?:team|staff)|[ée]quipe [ée]v[ée]nements?"], ['staff', 'staff|team|[ée]quipe'], ['member', 'members|membres']];
const ONLY = /(?:(?:that|which|qui)\s+)?(?:(?:is\s+)?(?:only|just)\s+(?:for|visible to|open to)|for\s+(?=\S+(?:\s\S+)?\s+only)|r[ée]serv[ée]e?s?\s+(?:aux?|[àa]|pour)|(?:seulement|uniquement)\s+pour|only)\s+(?:the\s+|les?\s+|la\s+|my\s+)?(.{3,60})$/iu;

// Returns { intent, ... } for a request it knows. channels: [{ id, name }], groups of roles that exist, categories: [{ id, name }]
export function understand(text, { channels = [], categories = [] } = {}) {
  const lang = languageOf(text);
  let s = text.replace(/\s+/g, ' ').trim();
  if (!s || s.length > 600 || ASKING.test(s) || NOT.test(s)) return null;
  const made = (intent, rest = {}) => ({ intent, lang, ...rest });
  s = s.replace(POLITE, ' ').replace(/\s+/g, ' ').trim();
  const has = (words) => w(words).test(s);
  const DELETE = 'delete|remove|erase|get rid of|supprime[rz]?|efface[rz]?|enl[èe]ve[rz]?';

  if (has(`${DELETE}|wipe|clear`) && has('all|every|everything|tous|toutes|tout') && has(`${NOUN}|server|serveur|everything|tout`)) return made('startover');
  if (has('restore|restaure[rz]?')) return made('startover');
  if (has("back ?up|sauvegarde[rz]?")) return made('backup');

  const person = s.match(/(?:^|\s)(ban|kick|warn|mute|time ?out|bannis|expulse[rz]?|avertis|rends muet)\s+<?@?!?([^\s>]+)>?\s*(.*)$/iu);
  if (person && !has(NOUN)) {
    const action = { ban: 'ban', bannis: 'ban', kick: 'kick', warn: 'warn', avertis: 'warn', mute: 'timeout', timeout: 'timeout', 'time out': 'timeout', 'rends muet': 'timeout' }[person[1].toLowerCase()] ?? 'kick';
    const hours = action === 'timeout' ? lengthIn(person[3]) : null;
    const reason = (hours ? person[3].replace(LENGTH, ' ') : person[3]).replace(/^\s*(?:for|because(?: of)?|pour|parce qu['’e]\s*)\s*/iu, '').trim();
    return made('moderate', { action, who: person[2], reason, ...(action === 'timeout' ? { minutes: hours ? Math.max(1, Math.round(hours * 60)) : 10 } : {}) });
  }

  const rename = s.match(/(?:^|\s)(?:rename|renomme[rz]?)\s+(.+?)\s+(?:to|as|into|en|par)\s+(.+)$/iu);
  if (rename) { const found = channelIn(rename[1], channels); return made('rename', { found, name: clean(rename[2]) || rename[2].trim() }); }

  if (has('cat[ée]gor(?:y|ies?)') && CREATE.test(s) && !has(NOUN)) {
    const name = s.match(/["“«]\s*([^"”»]+?)\s*["”»]/u)?.[1] ?? clean(s.match(/(?:called|named|nomm[ée]e?|appel[ée]e?|(?:cat[ée]gor(?:y|ie)))\s*:?\s*(.*)$/iu)?.[1].replace(/^(?:called|named|nomm[ée]e?|appel[ée]e?)\s+/iu, '') ?? '');
    return made('category', { name });
  }

  // "a new channel", "a gaming channel", "un salon": something that does not exist yet.
  const fresh = CREATE.test(s) && has(NOUN) && (new RegExp(`(?<![\\p{L}])(?:an?|new|another|une?|nouveaux?|nouvel|\\d+|two|three|deux|trois|some|des)(?![\\p{L}])[^.]*?(?<![\\p{L}])(?:${NOUN})(?![\\p{L}])`, 'iu').test(s) || new RegExp(`(?:create|make|add|cr[ée]e[rz]?|ajoute[rz]?)\\s+(?:\\S+\\s+)?(?:${NOUN})(?![\\p{L}])`, 'iu').test(s));
  if (fresh && !has(DELETE)) {
    if (LATER.test(s)) return made('later');
    const kind = kindIn(s);
    const type = has('voice|vocal|vocaux|vc') ? 'voice' : has('forums?') ? 'forum' : has('stage') ? 'stage' : has('announcements? (?:channel|room)|salon d[\'’]annonces?') ? 'announcement' : 'text';
    let rest = s.replace(LENGTH, ' ').replace(NOW, ' ').replace(/\s+/g, ' ').trim();
    let groups = [];
    const only = rest.match(ONLY) ?? rest.match(/(?<=\s)for\s+(?:the\s+|my\s+)?(\S+(?:\s\S+)?)\s+only\b.*$/iu);
    if (only) {
      let who = only[1];
      for (const [key, words] of GROUP_WORDS) if (w(words).test(who)) { groups.push(key); who = who.replace(all(w(words)), ' '); }
      if (groups.length) rest = rest.replace(only[0], ' ');
    }
    let category = null;
    const place = rest.match(/\s(?:in|under|inside|into|dans|sous)\s+(?:the\s+|my\s+|la\s+|ma\s+)?(?:cat[ée]gor(?:y|ie)\s+)?["“«]?(.+?)["”»]?(?:\s+cat[ée]gor(?:y|ie))?(?=$|[.,!]|\s(?:called|named|for|pour|appel|nomm))/iu);
    if (place) {
      category = channelIn(place[1], categories)[0] ?? null;
      if (category || w('cat[ée]gor(?:y|ie)').test(place[0])) { category ??= { id: null, name: clean(place[1]) }; rest = rest.replace(place[0], ' '); }
    }
    const isPrivate = groups.length > 0 || PRIVATE.test(rest);
    for (const re of [TEMP, PERM, PRIVATE]) rest = rest.replace(all(re), ' ');
    const quoted = rest.match(/["“«]\s*([^"”»]+?)\s*["”»]/u)?.[1];
    const called = rest.match(/(?:called|named|titled|nomm[ée]{1,2}s?|appel[ée]{1,2}s?|qui s['’]appellent?|du nom de|name it|call it|appelle[- ]le)\s*:?\s+(.+)$/iu)?.[1];
    const words = `(?:${NOUN})(?:\\s+(?:textuels?|vocal|vocaux|text|voice))?(?![\\p{L}])`;
    const after = rest.match(new RegExp(`(?<![\\p{L}])${words}\\s*:?\\s*(.+)$`, 'iu'))?.[1];
    const before = rest.match(new RegExp(`(?<![\\p{L}])(?:an?|another|new|une?|nouvel|nouveau|create|make|add)\\s+(?!.*(?<![\\p{L}])(?:a|an|new|un|nouveau)\\s)(.*?)\\s*(?<![\\p{L}])(?:voice\\s+|text\\s+|announcements?\\s+)?${words}`, 'iu'))?.[1];
    const raw = quoted ?? called ?? ([after, before].map((x) => x && !/^\s*(?:for|pour)?\s*\d+\s+(?:people|persons?|members?|personnes?|membres?)/iu.test(x) && clean(x)).find((x) => x && /[\p{L}\p{N}]/u.test(x)) ?? '');
    const many = has('channels|salons|rooms|forums') && (quoted === undefined);
    const names = (many ? raw.split(/\s*[,;]\s*|\s+(?:and|et)\s+/iu) : [raw]).map((x) => (quoted && !many ? x : clean(x))).filter((x) => /[\p{L}\p{N}]/u.test(x)).slice(0, 10);
    const mine = /(?<![\p{L}])(?:my|mon)\s+(?:\S+\s+)?(?:birthday|bday|anniversaire)/iu.test(s);
    return made('create', { names, type, ...kind, private: isPrivate, groups, category, mine });
  }

  const found = channelIn(s, channels);
  if (has(`${DELETE}|cancel|stop|annule[rz]?|retire[rz]?`) && has('timer|minuteur|countdown')) return made('keep', { found });
  const kind = kindIn(s);
  if (has(DELETE)) return found.length || has(NOUN) ? made('delete', { found }) : null;
  if (has('unlock|reopen|re-open|d[ée]verrouille[rz]?|rouvre|rouvrir')) return made('unlock', { found });
  if (has('open|ouvre|ouvrir') && found.length) return made('unlock', { found });
  if (has('keep|garde[rz]?') && found.length) return made('keep', { found });
  if (kind.temporary && has('make|turn|set|close|lock|keep|let|rends|rendre|ferme[rz]?|verrouille[rz]?|mets|mettre|want|wanna|convert|temporary|temporaire') && (found.length || has(NOUN))) return made('timer', { found, hours: kind.hours, ending: 'lock' });
  if (has('lock|close|verrouille[rz]?|ferme[rz]?|bloque[rz]?')) return found.length || has(NOUN) ? made('lock', { found }) : null;
  return null;
}
