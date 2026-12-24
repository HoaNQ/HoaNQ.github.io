// Reads a challenge link and finds its puzzle, exactly as the app does. No DOM here: test/site_test.dart runs this file.
// Same rules as lib/share/share_link.dart, lib/core/codes.dart, schedule.dart, random.dart and puzzle.dart.
(function (root) {
  'use strict';
  const SIZES = [5, 7, 10, 12, 15, 20];
  const TIERS = 'EMHX';
  // Size and tier of the Daily by weekday, Monday first; then the Weekly.
  const DAILY = ['7E', '7M', '10E', '10M', '10H', '10X', '12M'];
  const WEEKLY = '12H';
  const MAX_FRAGMENT = 1000;
  const MAX_SECONDS = 359999;

  const LINK = /^(fl-[0-9a-z]+(?:-\d+){0,2}|\d{1,3}x\d{1,3}:[0-9a-z]+)(?![0-9a-z])((?:&(?:amp;)?[a-z]{1,8}=[0-9a-z-]{0,40}){0,12})/i;

  function int(s, from, to) {
    if (s === undefined || !/^\d{1,6}$/.test(s)) return null;
    const v = Number(s);
    return v < from || v > to ? null : v;
  }

  function quarters(s, t) {
    const v = (s || '').split('-').map((x) => int(x, 0, MAX_SECONDS));
    if (t === null || v.length !== 4 || v.includes(null)) return null;
    return v.every((x, i) => x <= (i === 3 ? t : v[i + 1])) ? v : null;
  }

  // The text after "#", not trusted. Null, or { code, short | board, t, q, h, k } in which every value was checked.
  function parse(fragment) {
    if (typeof fragment !== 'string' || fragment.length > MAX_FRAGMENT) return null;
    const plain = fragment.replace(/%(3a|26|3d)/gi, (m) => ({ '%3a': ':', '%26': '&', '%3d': '=' })[m.toLowerCase()]);
    const m = LINK.exec(plain);
    if (!m) return null;
    const short = readShort(m[1].toUpperCase());
    const board = short ? null : readBoard(m[1].toLowerCase());
    if (!short && !board) return null;
    const a = new Map();
    for (const p of m[2].matchAll(/&(?:amp;)?([a-z]+)=([^&]*)/gi)) {
      const name = p[1].toLowerCase();
      if (!a.has(name)) a.set(name, p[2].toLowerCase());
    }
    const t = int(a.get('t'), 1, MAX_SECONDS);
    return {
      code: short ? short.code : m[1].toLowerCase(),
      short, board, t,
      q: quarters(a.get('q'), t),
      h: int(a.get('h'), 0, 999),
      k: ['t', 'i', 'c'].includes(a.get('k')) ? a.get('k') : null,
    };
  }

  function readShort(s) {
    let m;
    if ((m = /^FL-([DW])(\d{1,5})$/.exec(s))) {
      const n = Number(m[2]);
      if (n < 1 || (m[1] === 'W' && m[2].length > 4)) return null;
      // Daily #1 is Tuesday 1 December 2026, so n % 7 is the weekday. Pure counting: no clock, no time zone.
      return m[1] === 'D'
        ? { type: 'daily', number: n, file: DAILY[n % 7], turn: Math.floor((n - 1) / 7), code: 'FL-D' + n }
        : { type: 'weekly', number: n, file: WEEKLY, turn: n - 1, code: 'FL-W' + n };
    }
    if ((m = /^FL-J(\d\d)-(\d\d)$/.exec(s))) {
      const stage = Number(m[1]), level = Number(m[2]);
      if (stage < 1 || stage > 16 || level < 1 || level > 40) return null;
      return { type: 'journey', stage, number: level, file: 'J' + m[1], code: s };
    }
    if ((m = /^FL-B(\d{1,2})([EMHX])-(\d{1,3})-([1-8])$/.exec(s))) {
      const size = Number(m[1]), n = Number(m[3]);
      if (!SIZES.includes(size) || n < 1) return null;
      return { type: 'bank', number: n, symmetry: Number(m[4]) - 1, file: size + m[2], code: `FL-B${size}${m[2]}-${n}-${m[4]}` };
    }
    return null;
  }

  function readBoard(s) {
    const m = /^(\d+)x(\d+):(.*)$/.exec(s);
    if (!m) return null;
    const w = Number(m[1]), h = Number(m[2]);
    return w < 5 || h < 5 || w > 20 || h > 20 ? null : readTask(w, h, m[3]);
  }

  // Digits are clues, a to z skip 1 to 26 cells. A clue is 0 to 3, or -1 for an empty cell.
  function readTask(w, h, task) {
    const clues = [];
    for (const c of task) {
      if (c >= '0' && c <= '3') clues.push(Number(c));
      else if (c >= 'a' && c <= 'z') for (let i = c.charCodeAt(0) - 96; i > 0; i--) clues.push(-1);
      else return null;
      if (clues.length > w * h) return null;
    }
    return clues.length === w * h ? { w, h, clues } : null;
  }

  function shuffledOrder(size, tier, count) {
    let state = (0x46454e4c + size * 100 + TIERS.indexOf(tier)) >>> 0;
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (t ^ (t >>> 14)) >>> 0;
    };
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = next() % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // sym & 4: mirror first; then sym & 3 clockwise quarter turns.
  function transformed(p, sym) {
    let { w, h, clues } = p;
    if (sym & 4) clues = clues.map((_, i) => clues[i - (i % w) + w - 1 - (i % w)]);
    for (let k = sym & 3; k > 0; k--) {
      const old = clues, ow = w, oh = h;
      w = oh;
      h = ow;
      clues = old.map((_, i) => old[(oh - 1 - (i % w)) * ow + Math.floor(i / w)]);
    }
    return { w, h, clues };
  }

  // The puzzle of a built-in code, from the text of data/<short.file>.txt. Null when the file has no such puzzle.
  // Bank file: one task a line, line number = puzzle number. Journey file: "<size> <tier of each 10 levels>", 40 tasks.
  function open(short, text) {
    const lines = text.trim().split('\n');
    if (short.type === 'journey') {
      const [size, beds] = lines[0].split(' ');
      const p = readTask(Number(size), Number(size), lines[short.number] || '');
      return p && { ...p, tier: beds[Math.floor((short.number - 1) / 10)] };
    }
    const size = parseInt(short.file, 10), tier = short.file.slice(-1), count = lines.length;
    const bank = short.type === 'bank';
    const index = bank ? short.number - 1 : shuffledOrder(size, tier, count)[short.turn % count];
    const sym = bank ? short.symmetry : Math.floor(short.turn / count) % 8;
    const p = index < count ? readTask(size, size, lines[index]) : null;
    return p && { ...transformed(p, sym), tier };
  }

  // Google Play install referrer, before URL encoding:
  //   utm_source=fenloop&utm_campaign=<t|i|c|link>&code=<code>[&t=..][&q=a-b-c-d][&h=..][&k=..]
  // e.g. utm_source=fenloop&utm_campaign=t&code=FL-D25&t=372&q=60-150-255-372&h=1&k=t
  // The store link carries it as referrer=<encodeURIComponent of that text>. On the first launch the app gives what the
  // Install Referrer API returns to ShareLink.read (lib/ui/install_referrer.dart), so the marks must follow the code.
  function referrer(link) {
    const marks = [['t', link.t], ['q', link.q && link.q.join('-')], ['h', link.h], ['k', link.k]];
    return `utm_source=fenloop&utm_campaign=${link.k || 'link'}&code=${link.code}` +
      marks.filter((m) => m[1] !== null).map((m) => `&${m[0]}=${m[1]}`).join('');
  }

  const api = { parse, open, referrer };
  if (typeof module === 'object') module.exports = api;
  else root.FenPuzzle = api;
})(this);
