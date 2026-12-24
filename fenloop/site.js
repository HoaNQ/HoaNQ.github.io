// Shared by every page: language, store buttons, copy buttons. No cookies, no storage, no counters, no other site.
(function () {
  'use strict';

  // Fill in when the app is live; an empty address shows "Coming soon". tool/site/check_links.py checks them.
  //   appStore:      https://apps.apple.com/app/id<number>    (iPhone, iPad and Mac share the bundle id)
  //   providerToken: the number after pt= in an App Store Connect campaign link
  //   googlePlay:    https://play.google.com/store/apps/details?id=vn.annam.fenloop
  const STORES = { appStore: '', providerToken: '', googlePlay: '' };

  const root = document.documentElement;

  function setLang(lang) {
    root.lang = root.dataset.lang = lang;
    document.title = root.dataset[lang === 'vi' ? 'titleVi' : 'titleEn'];
    for (const b of document.querySelectorAll('[data-set-lang]')) {
      b.setAttribute('aria-pressed', String(b.dataset.setLang === lang));
    }
  }

  function firstLang() {
    const asked = new URLSearchParams(location.search).get('lang');
    if (asked === 'vi' || asked === 'en') return asked;
    return /^vi\b/i.test(navigator.language || '') ? 'vi' : 'en';
  }

  function platform() {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'android';
    return /iPhone|iPad|iPod|Macintosh/i.test(ua) ? 'apple' : 'other';
  }

  // campaign: at most 40 characters, shown by App Store Connect. referrer: see c/puzzle.js.
  function storeUrl(store, campaign, referrer) {
    if (!STORES[store]) return '';
    const url = new URL(STORES[store]);
    if (store === 'appStore') {
      if (STORES.providerToken) url.searchParams.set('pt', STORES.providerToken);
      url.searchParams.set('ct', campaign);
      url.searchParams.set('mt', '8');
      return url.href;
    }
    return `${url.href}&referrer=${encodeURIComponent(referrer)}`;
  }

  function both(en, vi) {
    return [['en', en], ['vi', vi]].map(([lang, text]) => {
      const s = document.createElement('span');
      s.className = s.lang = lang;
      s.textContent = text;
      return s;
    });
  }

  // Fills a box with the store buttons of this device; both stores on other systems.
  function showStores(box, campaign, referrer) {
    const at = platform();
    const names = { appStore: 'App Store', googlePlay: 'Google Play' };
    const shown = at === 'apple' ? ['appStore'] : at === 'android' ? ['googlePlay'] : ['appStore', 'googlePlay'];
    box.replaceChildren(...shown.map((store) => {
      const url = storeUrl(store, campaign, referrer);
      const el = document.createElement(url ? 'a' : 'p');
      el.className = url ? 'button' : 'soon';
      if (url) el.href = url;
      const name = document.createElement('b');
      name.textContent = names[store];
      el.append(name);
      if (!url) el.append(' · ', ...both('Coming soon', 'Sắp có'));
      return el;
    }));
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const t = document.createElement('textarea');
      t.value = text;
      t.className = 'off-screen';
      document.body.append(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    }
  }

  window.FenSite = { showStores, copy };
  root.dataset.lang = firstLang();
  document.addEventListener('DOMContentLoaded', () => {
    setLang(root.dataset.lang);
    for (const b of document.querySelectorAll('[data-set-lang]')) {
      b.addEventListener('click', () => setLang(b.dataset.setLang));
    }
    for (const box of document.querySelectorAll('[data-stores]')) {
      const campaign = box.dataset.stores;
      showStores(box, campaign, `utm_source=fenloop&utm_campaign=${campaign}`);
    }
  });
})();
