// The landing page of a challenge link: draws the clues of its puzzle. It has no solution of any puzzle to show.
// The fragment comes from anyone: only values checked by FenPuzzle.parse are used, and only as text.
(function () {
  'use strict';
  const TIER = { E: ['Easy', 'Dễ'], M: ['Medium', 'Vừa'], H: ['Hard', 'Khó'], X: ['Expert', 'Chuyên gia'] };
  const STAGE = [
    ['Garden Gate', 'Cổng Vườn'], ['Hen Yard', 'Sân Gà'], ['Herb Beds', 'Vườn Rau Thơm'],
    ['Old Orchard', 'Vườn Cây Cũ'], ['Sheep Pasture', 'Đồng Cừu'], ['Barley Terraces', 'Ruộng Lúa Mạch'],
    ['Tea Hill', 'Đồi Chè'], ['Beehive Row', 'Dãy Tổ Ong'], ['Windmill Field', 'Đồng Cối Gió'],
    ['Lavender Rows', 'Luống Oải Hương'], ['Corn Field', 'Ruộng Ngô'], ['Hedge Maze', 'Mê Cung Hàng Giậu'],
    ['Vineyard', 'Vườn Nho'], ['High Meadow', 'Đồng Cỏ Cao'], ['Frost Field', 'Đồng Sương'],
    ['Harvest Home', 'Ngày Mùa'],
  ];
  const $ = (id) => document.getElementById(id);
  let turn = 0;

  // Writes a text in both languages; the page shows one of them.
  function put(id, en, vi) {
    $(id).querySelector('.en').textContent = en;
    $(id).querySelector('.vi').textContent = vi;
  }

  function nameOf(link) {
    const s = link.short;
    if (!s) return ['Imported', 'Câu nhập'];
    if (s.type === 'daily') return [`Daily #${s.number}`, `Hằng ngày #${s.number}`];
    if (s.type === 'weekly') return [`Weekly #${s.number}`, `Tuần #${s.number}`];
    if (s.type === 'bank') return [`Quick Play, puzzle ${s.number}`, `Chơi nhanh, câu ${s.number}`];
    const [en, vi] = STAGE[s.stage - 1];
    return [`${en} · Level ${s.number}`, `${vi} · Màn ${s.number}`];
  }

  function clock(s) {
    const two = (n) => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
  }

  // Posts and numbers only, like a board before the first move.
  function draw(p) {
    const el = (name, attrs) => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      return e;
    };
    const P = 40, large = Math.max(p.w, p.h) > 12;
    const svg = $('board');
    svg.setAttribute('viewBox', `-14 -14 ${p.w * P + 28} ${p.h * P + 28}`);
    const furrows = [], posts = [], clues = [];
    for (let y = 0.25; y < p.h; y += 0.5) furrows.push(`M4 ${y * P}H${p.w * P - 4}`);
    for (let y = 0; y <= p.h; y++) {
      for (let x = 0; x <= p.w; x++) posts.push(el('circle', { cx: x * P, cy: y * P, r: large ? 4 : 3.4 }));
    }
    p.clues.forEach((k, i) => {
      if (k < 0) return;
      const t = el('text', { x: ((i % p.w) + 0.5) * P, y: (Math.floor(i / p.w) + 0.75) * P });
      t.textContent = String(k);
      clues.push(t);
    });
    const group = (name, items) => {
      const g = el('g', { class: name });
      g.append(...items);
      return g;
    };
    svg.replaceChildren(
      el('path', { class: 'furrows', d: furrows.join('') }), group('posts', posts), group(large ? 'clues large' : 'clues', clues));
  }

  function state(name) {
    document.body.dataset.state = name;
  }

  async function show() {
    const mine = ++turn;
    const link = FenPuzzle.parse(location.hash.slice(1));
    FenSite.showStores($('stores'), 'challenge_' + ((link && link.k) || 'link'),
      link ? FenPuzzle.referrer(link) : 'utm_source=fenloop&utm_campaign=link');
    if (!link) return state('none');
    state('loading');
    $('copied').hidden = true;
    let p = link.board;
    if (!p) {
      try {
        const r = await fetch(`data/${link.short.file}.txt`);
        if (r.ok) p = FenPuzzle.open(link.short, await r.text());
        else if (r.status !== 404) throw new Error(String(r.status));
      } catch (_) {
        if (mine === turn) state('failed');
        return;
      }
      if (mine !== turn) return;
      if (!p) return state('none');
    }
    const size = `${p.w}×${p.h}`, tier = TIER[p.tier] || ['', ''];
    put('name', ...nameOf(link));
    put('level', `${size} ${tier[0]}`.trim(), `${size} ${tier[1]}`.trim());
    $('time').hidden = link.t === null;
    if (link.t !== null) put('time', `Sender ${clock(link.t)}`, `Người gửi ${clock(link.t)}`);
    $('code').textContent = link.code;
    draw(p);
    state('ready');
  }

  $('copy').addEventListener('click', async () => {
    const ok = await FenSite.copy($('code').textContent);
    if (!ok) getSelection().selectAllChildren($('code'));
    $('copied').hidden = !ok;
  });
  $('retry').addEventListener('click', show);
  addEventListener('hashchange', show);
  show();
})();
