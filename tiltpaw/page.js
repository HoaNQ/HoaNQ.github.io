// The page behind a shared link. Text from the link only ever becomes a text node.
"use strict";
(() => {
  const APPLE_APP_ID = "6853658248", APPLE_PROVIDER_ID = "119249436", PACKAGE = "vn.annam.tiltpaw";
  const FACES = ["😿", "🐱", "😺", "😸", "🙀"];
  const T = {
    en: {
      shelf: "A friend's shelf", tiers: {de: "Easy", tb: "Medium", vua: "Medium", kho: "Hard", cg: "Expert"},
      goals: {clear: "Clear the shelf", chick: "Rescue", ice: "Break the ice", order: "Orders"},
      cats: "Friend's cats", faces: ["tip only", "pop", "×2 chain", "×3 or ×4 chain", "cat chaos"],
      move: (k, face) => `Move ${k}: ${face}`, moves: n => n === 1 ? "Friend: 1 move" : `Friend: ${n} moves`,
      stars: n => n === 1 ? "1 star" : `${n} stars`,
      daily: n => `Daily #${n}`, tomorrow: "This shelf opens tomorrow", later: "This shelf isn't open yet",
      duel: " challenges you to a Cat Duel", someone: "Friend's cat", rule: "First to win 3 shelves",
      unreadable: "The cat can't read this link", update: "Update the app to play this duel",
      open: "Open in Tiltpaw", copy: "Copy code", copied: "Copied. Open Tiltpaw and tap Paste.",
      select: "Copy this link, then open Tiltpaw and tap Paste.", link: "Link",
    },
    vi: {
      shelf: "Kệ của bạn bè", tiers: {de: "Dễ", tb: "Vừa", vua: "Vừa", kho: "Khó", cg: "Chuyên gia"},
      goals: {clear: "Dọn kệ", chick: "Giải cứu", ice: "Phá băng", order: "Đơn hàng"},
      cats: "Mặt mèo của bạn bè", faces: ["chỉ đổ kệ", "nổ", "chuỗi ×2", "chuỗi ×3 hoặc ×4", "mèo quậy"],
      move: (k, face) => `Lượt ${k}: ${face}`, moves: n => `Bạn bè: ${n} lượt`, stars: n => `${n} sao`,
      daily: n => `Hằng ngày #${n}`, tomorrow: "Kệ này mở vào ngày mai", later: "Kệ này chưa mở",
      duel: " mời bạn Đấu mèo", someone: "Mèo của bạn bè", rule: "Ai thắng 3 kệ trước thì thắng",
      unreadable: "Mèo không đọc được link này", update: "Cần cập nhật app để chơi trận này",
      open: "Mở trong Tiltpaw", copy: "Chép mã", copied: "Đã chép. Mở Tiltpaw rồi bấm Dán.",
      select: "Chép link này, rồi mở Tiltpaw và bấm Dán.", link: "Link",
    },
  };
  const lang = /^vi\b/i.test(navigator.language || "") ? "vi" : "en", L = T[lang];
  const $ = id => document.getElementById(id);
  const make = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };

  function stores(x) {
    const apple = mt => `https://apps.apple.com/app/id${APPLE_APP_ID}?pt=${APPLE_PROVIDER_ID}&ct=share_${x.via || "txt"}&mt=${mt}`;
    const ios = ["App Store", apple(8)], mac = ["Mac App Store", apple(12)];
    const play = ["Google Play", `https://play.google.com/store/apps/details?id=${PACKAGE}&referrer=${encodeURIComponent(Tiltpaw.referrer(x))}`];
    const ua = navigator.userAgent;
    if (/Android/.test(ua)) return [play, ios, mac];
    // An iPad says it is a Mac, but a Mac has no touch screen.
    if (/Macintosh/.test(ua) && !(navigator.maxTouchPoints > 1)) return [mac, ios, play];
    return [ios, play, mac];
  }

  function copy(link) {
    const box = $("link");
    const byHand = () => {
      $("status").textContent = L.select;
      box.value = link;
      box.hidden = false;
      box.focus();
      box.select();
    };
    if (!navigator.clipboard) return byHand();
    navigator.clipboard.writeText(link).then(() => { $("status").textContent = L.copied; }, byHand);
  }

  function buttons(x) {
    const box = $("buttons"), others = make("div", "", "others");
    box.textContent = "";
    stores(x).forEach(([label, href], i) => {
      const a = make("a", label, i ? "button" : "button main");
      a.href = href;
      (i ? others : box).appendChild(a);
    });
    if (x.kind === "shelf" || x.kind === "duel") {
      const open = make("button", L.open, "button"), code = make("button", L.copy, "button");
      open.onclick = () => { location.href = Tiltpaw.schemeLink(x); };
      code.onclick = () => copy(Tiltpaw.webLink(x));
      box.appendChild(open);
      box.appendChild(code);
    }
    box.appendChild(others);
  }

  function shelf(x, today) {
    const [tier, goal] = x.code.split("-"), day = Tiltpaw.dayOf(x.code, today);
    // The way to win today's shelf, or one of a day to come, goes no further.
    if (day !== null && day >= today) x.trace = null;
    $("title").textContent = L.shelf;
    $("about").textContent = L.tiers[tier] + " · " + L.goals[goal];
    $("day").textContent = day === null || day < today ? "" : day === today ? L.daily(day) : day === today + 1 ? L.tomorrow : L.later;
    if (x.faces) {
      $("cats").textContent = L.cats;
      Array.from(x.faces, Number).forEach((f, i) => {
        const li = make("li"), face = make("span", FACES[f]);
        face.setAttribute("aria-hidden", "true");
        li.appendChild(face);
        li.appendChild(make("span", L.move(i + 1, L.faces[f]), "heard"));
        $("faces").appendChild(li);
      });
      if (x.faces.length === 30 && x.moves > 30) $("more").textContent = "+" + (x.moves - 30);
    }
    if (x.moves) $("score").appendChild(make("span", L.moves(x.moves)));
    if (x.stars) {
      const stars = make("span", "★".repeat(x.stars) + "☆".repeat(3 - x.stars), "stars");
      stars.setAttribute("aria-hidden", "true");
      $("score").appendChild(stars);
      $("score").appendChild(make("span", L.stars(x.stars), "heard"));
    }
  }

  function render() {
    const x = Tiltpaw.read(location.hash);
    document.documentElement.lang = lang;
    for (const id of ["title", "about", "day", "cats", "faces", "more", "score", "status"]) $(id).textContent = "";
    $("link").hidden = true;
    $("link").setAttribute("aria-label", L.link);
    if (x.kind === "shelf") {
      shelf(x, Tiltpaw.today(new Date()));
    } else if (x.kind === "duel") {
      // No score and no number of moves here: the friend has not played yet.
      $("title").appendChild(make("bdi", x.name || L.someone));
      $("title").appendChild(document.createTextNode(L.duel));
      $("about").textContent = L.rule;
    } else {
      $("title").textContent = L[x.kind];
    }
    $("friend").hidden = !(x.faces || x.moves || x.stars);
    $("day").hidden = !$("day").textContent;
    if (x.kind === "shelf" || x.kind === "duel") $("picture").src = `/tiltpaw/${x.kind}.svg`;
    buttons(x);
  }
  addEventListener("hashchange", render);
  render();
})();
