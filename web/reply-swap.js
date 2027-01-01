// Remembers which part of an answer came from a saved reply. Picking another one replaces only that part, and "Undo" puts the last one back.
// What someone typed before or after it always stays.
export function replySwap(first = '') {
  let text = first; let part = null; // { start, end, title, past }, where past is { words, title, past }
  const put = (words, title, past) => { text = text.slice(0, part.start) + words + text.slice(part.end); part = { start: part.start, end: part.start + words.length, title, past }; };
  return {
    get text() { return text; },
    get title() { return part?.title ?? null; },
    get past() { return part?.past ?? null; },
    get on() { return Boolean(part); },
    // Someone typed: the part moves or grows with it.
    typed(now) {
      if (now === text) return;
      const old = text; text = now; if (!part) return;
      const most = Math.min(old.length, now.length); let a = 0; while (a < most && old[a] === now[a]) a += 1;
      let b = 0; while (b < most - a && old[old.length - 1 - b] === now[now.length - 1 - b]) b += 1;
      const stop = old.length - b; const more = now.length - old.length;
      if (stop <= part.start) { part.start += more; part.end += more; } else if (a < part.end) { part.start = Math.min(part.start, a); part.end = Math.max(part.end, stop) + more; }
      if (!now.slice(part.start, part.end).trim()) part = null;
    },
    // Says false when the answer would be too long.
    use(words, title, max = 2000) {
      if (part) {
        if (text.length - (part.end - part.start) + words.length > max) return false;
        put(words, title, { words: text.slice(part.start, part.end), title: part.title, past: part.past }); return true;
      }
      const typed = text.trim() ? `${text.trimEnd()}\n\n` : ''; if (typed.length + words.length > max) return false;
      text = typed + words; part = { start: typed.length, end: text.length, title, past: null }; return true;
    },
    undo() {
      if (!part) return;
      if (part.past) { const { words, title, past } = part.past; put(words, title, past); return; }
      text = [text.slice(0, part.start).trimEnd(), text.slice(part.end).trimStart()].filter(Boolean).join('\n\n'); part = null;
    },
  };
}
