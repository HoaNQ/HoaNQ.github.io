// Reads a shared link like lib/core/share_read.dart; both run test/fixtures/share_cases.json. All of it is untrusted.
"use strict";
const Tiltpaw = (() => {
  const WEB = "https://hoanq.github.io/tiltpaw/", SCHEME = "tiltpaw://", VIAS = ["img", "clip", "txt", "qr"];
  const REFERRER_MAX = 512, DUEL_MAX = 800, DAYS = 728;

  const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let codes = null;
  function index(code) {
    if (!codes) {
      codes = new Map();
      for (const cell in TiltpawBank.cells) {
        let seed = 0, gap = 0;
        for (const c of TiltpawBank.cells[cell]) {
          const digit = ABC.indexOf(c);
          gap = gap * 32 + digit % 32;
          if (digit > 31) continue;
          seed += gap;
          gap = 0;
          codes.set(cell + "-" + seed.toString(36), codes.size);
        }
      }
    }
    return codes.has(code) ? codes.get(code) : -1;
  }
  const inBank = code => index(code) >= 0;
  const today = now => (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 27)) / 864e5;
  function dayOf(code, today) {
    const i = index(code);
    if (i < 0) return null;
    const pair = ABC[i >> 6] + ABC[i & 63];
    let first = 0;
    for (let d = 0; d < DAYS && !first; d++) if (TiltpawBank.days.substr(d * 2, 2) === pair) first = d + 1;
    if (!first) return null;
    return today + 2 < first ? first : first + Math.floor((today + 2 - first) / DAYS) * DAYS;
  }

  const cellsOf = code => code.startsWith("de") ? 48 : code.startsWith("tb") ? 63 : 80;
  function readTrace(code, trace) {
    if (!/^([0-9a-z]{2})+$/.test(trace)) return null;
    for (let i = 0; i < trace.length; i += 2) if (parseInt(trace.substr(i, 2), 36) >> 2 > cellsOf(code)) return null;
    return trace;
  }
  function readShelf(text, known) {
    const m = /((?:de|tb|vua|kho|cg)-(?:clear|chick|ice|order)-[0-9a-z]{1,7})(~[^,\s]*)?(,\S*)?/
      .exec(text.toLowerCase().replace(/%7e/g, "~"));
    if (!m || !known(m[1])) return null;
    const tail = /[^0-9a-z]+$/, fields = new Map();
    for (const f of (m[3] || "").split(",")) {
      const at = f.indexOf("="), key = f.slice(0, at);
      if (at > 0 && !fields.has(key)) fields.set(key, f.slice(at + 1).replace(tail, ""));
    }
    const field = (key, form) => fields.has(key) && form.test(fields.get(key)) ? fields.get(key) : null;
    const number = v => v === null ? null : +v;
    return {
      kind: "shelf",
      code: m[1],
      trace: m[2] ? readTrace(m[1], m[2].slice(1).replace(tail, "")) : null,
      moves: number(field("m", /^[1-9]\d{0,3}$/)),
      stars: number(field("st", /^[1-3]$/)),
      faces: field("g", /^[0-4]{1,30}$/),
      via: field("s", /^(?:img|clip|txt|qr)$/),
    };
  }

  const HIDDEN = new RegExp("[\\p{Cc}\\p{Cs}\\u2028\\u2029\\u061C\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069" +
    "\\u00AD\\u034F\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180F\\u200B\\u200C\\u2060-\\u2065\\u206A-\\u206F\\u3164" +
    "\\uFE00-\\uFE0E\\uFEFF\\uFFA0\\uFFF0-\\uFFFB\\u{E0000}-\\u{E0FFF}]", "gu");
  const PICTURE = /\p{Extended_Pictographic}/u;
  function cleanName(text) {
    const all = Array.from(text.replace(HIDDEN, ""));
    // A joiner or picture mark outside an emoji is invisible. (No lookbehind: older Safari.)
    const kept = all.filter((c, i) => {
      const before = all[i - 1] || "", after = all[i + 1] || "";
      if (c === "\u200D") return (PICTURE.test(before) || /[\u{1F3FB}-\u{1F3FF}\uFE0F]/u.test(before)) && PICTURE.test(after);
      return c !== "\uFE0F" || PICTURE.test(before) || /[0-9#*]/.test(before);
    }).join("").normalize("NFC").replace(/\s+/g, " ").trim();
    const letters = typeof Intl === "object" && Intl.Segmenter
      ? Array.from(new Intl.Segmenter("en", {granularity: "grapheme"}).segment(kept), s => s.segment) : Array.from(kept);
    let name = "", bytes = 0;
    for (const letter of letters.slice(0, 12)) {
      bytes += encodeURIComponent(letter).replace(/%../g, "x").length;
      if (bytes > 48) break;
      name += letter;
    }
    return name.trim();
  }
  function readName(raw) {
    if (/[^\0-\x7f]/.test(raw)) return null;
    try { return cleanName(decodeURIComponent(raw)) || null; } catch (e) { return null; }
  }
  const encodeName = name =>
    encodeURIComponent(name).replace(/[!~*'()]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

  // Checks that need the shelves' move limits (`needsPool`) are left to the app.
  function readDuel(payload) {
    if ((WEB + "d/#" + payload).length > DUEL_MAX) return null;
    // Split before decoding, so a cat's name cannot add a field.
    const parts = payload.split(","), fields = new Map(), code = parts.shift().toLowerCase();
    for (const part of parts) {
      const at = part.indexOf("="), key = part.slice(0, at).toLowerCase(), value = part.slice(at + 1);
      if (at < 1 || fields.has(key)) return null;
      fields.set(key, key === "n" ? value : value.toLowerCase());
    }
    const get = key => fields.has(key) ? fields.get(key) : null;
    const ok = (key, form, must) => get(key) === null ? !must : form.test(get(key));
    if (!/^dau1-(de|tb|kho|cg)-[0-9a-z]{8}$/.test(code) || !ok("j", /^[0-9a-z]{1,3}$/, true) ||
        !ok("a", /^[0-9a-z]{4}$/, true) || !ok("b", /^[0-9a-z]{4}$/) || !ok("f", /^[ab]$/, true) ||
        !ok("t", /^[1-6](-[0-9a-z]{8})?$/) || !ok("r", /^[0-9a-z]{8}-[0-9a-z]{4}-([2-9]|[1-9][0-9]{1,2})$/)) return null;
    const p = get("p") === null ? [] : get("p").split("."), q = get("q") === null ? [] : get("q").split(".");
    const b = get("b"), from = get("f"), x = p.length, y = q.length;
    if (!p.concat(q).every(r => /^(?:[0-9a-z]{1,30}|[0-9a-z]{0,30}_0)(_h)?(_p)?$/.test(r)) || x > 7 || y > 7) return null;
    const fits = b === null ? from === "a" && x === 1 && y === 0
      : x === y ? x >= 3 : from === "a" ? x === y + 1 && x % 2 === 1 : y === x + 1 && y % 2 === 0;
    if (!fits) return null;
    const prank = (get("t") || "").split("-"), pair = get("r");
    return {
      kind: "duel", code, day: parseInt(get("j"), 36), a: get("a"), b, from, p: p.join("."), q: q.join("."),
      prank: prank[0] ? +prank[0] : null, prankOf: prank[1] || null,
      pair: pair && pair.slice(0, 13), round: pair ? +pair.slice(14) : 1,
      name: get("n") === null ? null : readName(get("n")), via: VIAS.includes(get("s")) ? get("s") : null,
    };
  }

  // A duel code goes first, then a shelf code. Never throws.
  function read(text, known) {
    const duel = /dau1-(?:de|tb|kho|cg)-[0-9a-z]{8}\S*/i.exec(text);
    if (duel) return readDuel(duel[0].replace(/[^0-9a-zA-Z]+$/, "")) || {kind: "unreadable"};
    if (/dau([2-9]|[1-9]\d+)-/i.test(text)) return {kind: "update"};
    return readShelf(text, known || inBank) || {kind: "unreadable"};
  }

  // Links to hand on are written anew from what was read.
  function payload(x, named) {
    const via = x.via ? ",s=" + x.via : "";
    if (x.kind === "shelf") return x.code + (x.trace ? "~" + x.trace : "") + (x.moves ? ",m=" + x.moves : "") +
      (x.stars ? ",st=" + x.stars : "") + (x.faces ? ",g=" + x.faces : "") + via;
    return x.code + ",j=" + x.day.toString(36) + ",a=" + x.a + (x.b ? ",b=" + x.b : "") + ",f=" + x.from + ",p=" + x.p +
      (x.q ? ",q=" + x.q : "") + (x.prank ? ",t=" + x.prank + (x.prankOf ? "-" + x.prankOf : "") : "") +
      (x.pair ? ",r=" + x.pair + "-" + x.round : "") + (named && x.name ? ",n=" + encodeName(x.name) : "") + via;
  }
  function path(x) {
    if (x.kind === "duel") return "d/#" + payload(x, true);
    const top = Math.max(0, ...Array.from(x.faces || "", Number));
    return "c/" + (top ? top + "/" : "") + "#" + payload(x);
  }
  // For Google Play: no cat's name; too long: without the trace, then only the code.
  function referrer(x) {
    const start = "utm_source=share&utm_medium=" + (x.via || "txt");
    if (x.kind !== "shelf" && x.kind !== "duel") return start;
    const full = payload(x, false), short = full.replace(/~[0-9a-z]+/, "");
    const build = p => start + "&tiltpaw=" + encodeURIComponent(p);
    return [full, short].map(build).find(r => encodeURIComponent(r).length <= REFERRER_MAX) || build(short.split(",")[0]);
  }

  return {read, inBank, today, dayOf, referrer, cleanName,
    webLink: x => WEB + path(x), schemeLink: x => SCHEME + path(x)};
})();
