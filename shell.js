/* ============================================================================
   BekaWpigułce — WSPÓLNA POWŁOKA  (js/shell.js)
   ----------------------------------------------------------------------------
   Wstrzykuje na KAŻDEJ stronie te same elementy, żeby nie powtarzać kodu:
     • górny pasek nawigacji (sticky) + menu mobilne (szuflada)
     • pasek ogłoszeń (banner)
     • stopkę z linkami social
     • system powiadomień (toast)
     • uniwersalne okno modalne (UI.modal)
     • logowanie użytkownika (nick lub Facebook)
     • ładowanie oficjalnego Facebook SDK (podgląd ostatnich postów)
     • licznik memów w poczekalni (widoczny w menu — „powiadomienie" dla admina)
     • render bloków reklamowych wg ustawień z panelu

   Każda strona ustawia <body data-page="home|memy|rozrywka|filmy|admin">,
   żeby podświetlić aktywną pozycję w menu.
   ========================================================================== */

const UI = (() => {
  'use strict';

  /* ---- definicja menu (jedno źródło prawdy) ----------------------------- */
  const NAV = [
    { key: 'home', label: 'Start', href: 'index.html' },
    { key: 'memy', label: 'Memy', href: 'memy.html' },
    { key: 'odpowiedzi', label: 'Odpowiedzi', href: 'odpowiedzi/' },
    { key: 'rozrywka', label: 'Rozrywka', href: 'rozrywka.html' },
    { key: 'filmy', label: 'Filmy', href: 'filmy.html' },
    { key: 'ranking', label: 'Ranking 🏆', href: 'ranking.html' }
  ];

  /* Podstrony w podkatalogach (np. /odpowiedzi/zagadka-01/) ustawiają
     <body data-base="../../">, żeby linki i grafiki powłoki prowadziły
     do katalogu głównego serwisu. Strony w korzeniu nie ustawiają nic. */
  const base = () => (document.body && document.body.dataset.base) || '';

  /* ====================== POWIADOMIENIA (TOAST) ========================= */
  function toast(msg, type = 'info', ms = 2600) {
    let host = document.getElementById('toastHost');
    if (!host) { host = document.createElement('div'); host.id = 'toastHost'; host.className = 'toast-host'; document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast toast--' + type;
    t.innerHTML = `<span>${msg}</span>`;
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); }, ms);
  }

  /* ====================== OKNO MODALNE ================================== */
  function modal(html, { title = '', wide = false } = {}) {
    closeModal();
    const ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.id = 'uiModal';
    ov.innerHTML = `
      <div class="modal ${wide ? 'modal--wide' : ''}" role="dialog" aria-modal="true">
        <button class="modal-x" aria-label="Zamknij">✕</button>
        ${title ? `<h3 class="modal-h">${title}</h3>` : ''}
        <div class="modal-body">${html}</div>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('show'));
    ov.addEventListener('click', e => { if (e.target === ov) closeModal(); });
    ov.querySelector('.modal-x').addEventListener('click', closeModal);
    document.addEventListener('keydown', escClose);
    return ov.querySelector('.modal-body');
  }
  function escClose(e) { if (e.key === 'Escape') closeModal(); }
  function closeModal() {
    const ov = document.getElementById('uiModal');
    if (ov) { ov.classList.remove('show'); document.removeEventListener('keydown', escClose); setTimeout(() => ov.remove(), 200); }
  }

  /* ====================== KSYWKA UŻYTKOWNIKA ============================ */
  /* Bez kont, bez e-maili, bez haseł — wystarczy ksywka.
     Zwraca Promise z aktualnym użytkownikiem. */
  const NICK_MIN = 2, NICK_MAX = 20;
  const NICK_RE = /^[A-Za-z0-9_.ąćęłńóśźżĄĆĘŁŃÓŚŹŻ -]+$/;

  /* Czyści ksywkę: usuwa znaczniki HTML, sklejone spacje i znaki spoza listy.
     Zwraca { ok, value, err } — ten sam zestaw reguł co w bazie rankingu. */
  function cleanNick(raw) {
    let v = String(raw == null ? '' : raw)
      .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, NICK_MAX);
    if (v.length < NICK_MIN) return { ok: false, value: v, err: 'Ksywka musi mieć min. ' + NICK_MIN + ' znaki.' };
    if (!NICK_RE.test(v)) return { ok: false, value: v, err: 'Dozwolone: litery, cyfry, spacja oraz _ . -' };
    return { ok: true, value: v, err: '' };
  }

  function requireUser() {
    return new Promise(resolve => {
      if (window.Rank && Rank.profile) return resolve({ name: Rank.profile.nick, avatar: Rank.profile.avatar });
      const u = DB.users.current();
      if (u) return resolve(u);
      askNick({ title: 'Podaj swoją ksywkę', lead: 'Bez kont, bez haseł — wystarczy ksywka.' }).then(resolve);
    });
  }

  /* Okno z ksywką. Używane przez powłokę i przez ekran powitalny. */
  function askNick({ title = 'Podaj swoją ksywkę', lead = '', cta = 'ZACZYNAMY!' } = {}) {
    return new Promise(resolve => {
      const body = modal(`
        ${lead ? `<p class="muted" style="margin-bottom:14px">${UI_escape(lead)}</p>` : ''}
        <div class="field"><label for="nick">Twoja ksywka</label>
          <input id="nick" maxlength="${NICK_MAX}" autocomplete="nickname" placeholder="np. mistrz_beki"></div>
        <p class="gate-err" id="nickErr"></p>
        <button class="btn btn--block" id="nickOk">${UI_escape(cta)}</button>
      `, { title });
      const input = body.querySelector('#nick');
      const err = body.querySelector('#nickErr');
      const go = () => {
        const r = cleanNick(input.value);
        if (!r.ok) { err.textContent = r.err; return; }
        saveNick(r.value).then(user => { closeModal(); toast('Cześć ' + user.name + '! 🔥', 'ok'); resolve(user); });
      };
      body.querySelector('#nickOk').onclick = go;
      input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      setTimeout(() => input.focus(), 60);
    });
  }

  /* Zapisuje ksywkę lokalnie (pamiętana przy kolejnych wizytach) i — jeśli
     ranking jest dostępny — zakłada anonimową sesję, żeby liczyć punkty.
     Sama znajomość cudzej ksywki NIE daje dostępu do cudzego konta:
     tożsamość w rankingu trzyma sesja (token), nie wpisany tekst. */
  function saveNick(nick) {
    const local = DB.users.login(nick);
    countNewUser();
    if (window.Rank && Rank.ready && Rank.signInNick) {
      return Rank.signInNick(nick).then(p => p ? { name: p.nick, avatar: p.avatar } : local).catch(() => local);
    }
    return Promise.resolve(local);
  }

  /* ====================== FACEBOOK SDK ================================== */
  /* Ładuje oficjalny SDK. Wtyczki (fb-page / fb-post) renderują się same.
     fb_app_id włącza logowanie; bez niego embed i tak działa. */
  function loadFacebook() {
    const s = DB.settings.get();
    if (document.getElementById('facebook-jssdk')) { if (window.FB) FB.XFBML.parse(); return; }
    window.fbAsyncInit = function () {
      try { FB.init({ appId: s.fb_app_id || undefined, xfbml: true, version: 'v19.0' }); } catch (e) { }
    };
    const js = document.createElement('script');
    js.id = 'facebook-jssdk';
    js.src = 'https://connect.facebook.net/pl_PL/sdk.js#xfbml=1&version=v19.0' + (s.fb_app_id ? '&appId=' + s.fb_app_id : '');
    js.async = true; js.defer = true; js.crossOrigin = 'anonymous';
    document.body.appendChild(js);
    if (!document.getElementById('fb-root')) { const r = document.createElement('div'); r.id = 'fb-root'; document.body.prepend(r); }
  }
  /* ====================== BLOKI REKLAMOWE =============================== */
  /* <div data-ad="top|sidebar|in-feed|footer"></div> -> wypełnia treścią z panelu.
     Pusty/wyłączony slot pokazuje dyskretny placeholder z etykietą. */
  function renderAds() {
    document.querySelectorAll('[data-ad]').forEach(box => {
      const slot = box.getAttribute('data-ad');
      const ad = DB.ads.bySlot(slot);
      const labels = { top: 'baner górny', sidebar: 'boczna', 'in-feed': 'w treści', footer: 'stopka' };
      if (ad && ad.active && ad.html.trim()) {
        const inner = ad.link ? `<a href="${ad.link}" target="_blank" rel="noopener">${ad.html}</a>` : ad.html;
        box.innerHTML = `<div class="ad ad--live">${inner}</div>`;
        box.style.display = '';
      } else {
        /* Brak aktywnej reklamy = slot całkowicie znika ze strony.
           Żadnych ramek-placeholderów — recenzent AdSense nie może widzieć
           pustych miejsc "na reklamy". Po aktywowaniu reklamy w panelu
           slot pojawia się z powrotem automatycznie. */
        box.innerHTML = '';
        box.style.display = 'none';
      }
    });
  }

  /* ====================== RENDER NAWIGACJI / STOPKI ===================== */
  function mountChrome() {
    const s = DB.settings.get();
    const active = document.body.getAttribute('data-page') || 'home';
    const pending = DB.memes.pending().length;
    const u = DB.users.current();

    const B = base();
    const links = NAV.map(n =>
      `<a href="${B}${n.href}" class="${n.key === active ? 'is-active' : ''}">${n.label}</a>`
    ).join('');

    const userChip = u
      ? `<button class="chip" id="userChip" title="Zmień ksywkę / wyloguj">${u.avatar || '🙂'} ${UI_escape(u.name)}</button>`
      : `<button class="chip chip--ghost" id="userChip">Podaj ksywkę</button>`;

    // pasek ogłoszeń
    const banner = s.banner_text
      ? `<div class="banner"><div class="wrap">${UI_escape(s.banner_text)}</div></div>` : '';

    document.body.insertAdjacentHTML('afterbegin', `
      ${banner}
      <header class="nav">
        <div class="nav-in wrap">
          <a class="brand" href="${B}index.html"><img class="brand-logo" src="${B}img/brand/logo-96.png" alt="" width="38" height="38"><span>Beka<b>Wpigułce</b></span></a>
          <nav class="nav-links" id="navLinks">${links}</nav>
          <div class="nav-right">
            <a href="${B}panel-admina.html" class="nav-admin ${active === 'admin' ? 'is-active' : ''}" title="Panel admina">
              ⚙${pending ? `<span class="dot-badge">${pending}</span>` : ''}
            </a>
            ${userChip}
            <button class="burger" id="burger" aria-label="Menu">☰</button>
          </div>
        </div>
        <div class="drawer" id="drawer">${links}
          <a href="${B}panel-admina.html">Panel admina ⚙${pending ? ` (${pending})` : ''}</a>
        </div>
      </header>
    `);

    document.body.insertAdjacentHTML('beforeend', `
      <footer class="foot">
        <div class="wrap foot-in">
          <div>
            <div class="brand brand--lg"><img class="brand-logo" src="${B}img/brand/logo-96.png" alt="" width="48" height="48"><span>Beka<b>Wpigułce</b></span></div>
            <p class="muted">${UI_escape(s.tagline)}</p>
          </div>
          <nav class="foot-links">
            <a href="${B}index.html">Start</a>
            <a href="${B}memy.html">Memy</a>
            <a href="${B}odpowiedzi/">Odpowiedzi</a>
            <a href="${B}ranking.html">Ranking</a>
            <a href="${B}rozrywka.html">Rozrywka</a>
            <a href="${B}filmy.html">Filmy</a>
            <a href="${s.fb_page_url}" target="_blank" rel="noopener">Facebook</a>
            <a href="${s.tiktok_url}" target="_blank" rel="noopener">TikTok</a>
            <a href="${B}o-nas.html">O nas</a>
            <a href="${B}kontakt.html">Kontakt</a>
            <a href="${B}polityka-prywatnosci.html">Polityka prywatności</a>
          </nav>
        </div>
        <div data-ad="footer" class="wrap" style="margin:18px auto 0"></div>
        <p class="foot-copy">© <span id="yr"></span> BekaWpigułce · <a href="${B}panel-admina.html">Panel admina</a></p>
      </footer>
    `);

    // interakcje powłoki
    const drawer = document.getElementById('drawer');
    document.getElementById('burger').onclick = () => drawer.classList.toggle('open');
    document.getElementById('userChip').onclick = () => {
      if (window.Rank && Rank.ready && Rank.openAuth) return Rank.openAuth();
      if (DB.users.current()) {
        DB.users.logout(); toast('Ksywka wyczyszczona', 'info'); setTimeout(() => location.reload(), 500);
      } else requireUser().then(() => location.reload());
    };
    const yr = document.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();

    renderAds();
    maybeInjectAdsense();
    trackVisit();
    welcomeGate();
  }

  /* ====================== LICZNIKI RUCHU ================================
     Abacus (darmowe API, bez klucza i bez rejestracji) — strona jest statyczna,
     więc nie widzi IP. Klucze mają sufiks resetu: zmiana sufiksu = licznik rusza
     od zera (stare klucze zostają w Abacus nietknięte, nic nie jest kasowane).
       wejscia  — każde wyświetlenie strony,
       unikalni — pierwsza wizyta z danego urządzenia (flaga w localStorage),
       nowi     — pierwsze podanie ksywki z danego urządzenia,
       sekcja-* — wejścia na poszczególne zakładki.
     Panel admina nie jest liczony, żeby nie zawyżać własnych statystyk.
     RESET LICZNIKÓW: 18.12.2026. */
  const RESET_TAG = 'reset-20261218';
  const VISIT_KEYS = ['wejscia-' + RESET_TAG, 'unikalni-' + RESET_TAG, 'nowi-' + RESET_TAG];
  const SECTION_KEYS = ['home', 'memy', 'odpowiedzi', 'rozrywka', 'filmy', 'ranking'];
  const ABACUS = 'https://abacus.jasoncameron.dev';
  const ABACUS_NS = 'bekawpigulce.pl';
  const UNIQ_FLAG = 'bkw_uv_' + RESET_TAG;
  const NEW_FLAG = 'bkw_new_' + RESET_TAG;

  const countingOff = () => document.body.dataset.page === 'admin'
    || location.protocol === 'file:'
    || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

  function hit(key) {
    if (countingOff()) return Promise.resolve(false);
    return fetch(ABACUS + '/hit/' + ABACUS_NS + '/' + key).then(r => r.ok).catch(() => false);
  }
  /* Bije licznik tylko raz na urządzenie (flaga w localStorage). */
  function hitOnce(key, flag) {
    if (countingOff()) return;
    try { if (localStorage.getItem(flag)) return; } catch (e) { return hit(key), undefined; }
    hit(key).then(ok => { if (ok) { try { localStorage.setItem(flag, '1'); } catch (e) {} } });
  }
  const countNewUser = () => hitOnce(VISIT_KEYS[2], NEW_FLAG);

  function trackVisit() {
    if (countingOff()) return;
    hit(VISIT_KEYS[0]);
    hitOnce(VISIT_KEYS[1], UNIQ_FLAG);
    const page = document.body.dataset.page || 'home';
    if (SECTION_KEYS.includes(page)) hit('sekcja-' + page + '-' + RESET_TAG);
  }

  /* Po wpisaniu ca-pub w panelu — wstrzykuje skrypt AdSense na każdej stronie
     (włącza reklamy automatyczne bez edycji plików). Nie dubluje skryptu. */
  function maybeInjectAdsense() {
    const id = (DB.settings.get().adsense_client || '').trim();
    if (!/^ca-pub-\d{5,}/.test(id)) return;
    if (document.querySelector('script[data-adsense]')) return;
    const sc = document.createElement('script');
    sc.async = true;
    sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + id;
    sc.crossOrigin = 'anonymous';
    sc.setAttribute('data-adsense', '1');
    document.head.appendChild(sc);
  }

  /* ====================== EKRAN POWITALNY =============================
     Pierwsze wejście = prośba o ksywkę. Przy kolejnych wizytach ksywka jest
     pamiętana, więc ekran się nie pokazuje.
     Podstrony z odpowiedziami ustawiają <body data-welcome="off">, żeby
     wejście prosto z Facebooka od razu pokazywało rozwiązanie. */
  function welcomeGate() {
    if (document.body.dataset.welcome === 'off') return;
    if (document.body.dataset.page === 'admin') return;
    if (DB.users.current()) return;

    const show = () => {
      if (DB.users.current()) return;                      // ksywka doszła z rankingu
      if (window.Rank && Rank.profile) return;
      if (document.getElementById('bwpGate')) return;
      const B = base();
      const ov = document.createElement('div');
      ov.className = 'gate';
      ov.id = 'bwpGate';
      ov.innerHTML = `
        <div class="gate-box" role="dialog" aria-modal="true" aria-labelledby="gateH">
          <img class="gate-logo" src="${B}img/brand/logo-96.png" alt="" width="64" height="64">
          <h2 class="gate-h" id="gateH">Witaj na Beka w pigułce!</h2>
          <p class="muted">Podaj swoją ksywkę, aby rozpocząć zabawę.</p>
          <div class="field">
            <label for="gateNick">Twoja ksywka</label>
            <input id="gateNick" maxlength="20" autocomplete="nickname" placeholder="Wpisz swoją ksywkę">
          </div>
          <p class="gate-err" id="gateErr"></p>
          <button class="btn btn--block" id="gateGo">ZACZYNAMY!</button>
          <p class="micro muted" style="margin-top:12px">Bez konta, bez e-maila, bez hasła.
            Ksywkę zapamiętamy na tym urządzeniu.</p>
        </div>`;
      document.body.appendChild(ov);
      document.body.style.overflow = 'hidden';
      const input = ov.querySelector('#gateNick');
      const err = ov.querySelector('#gateErr');
      const btn = ov.querySelector('#gateGo');
      const go = () => {
        const r = cleanNick(input.value);
        if (!r.ok) { err.textContent = r.err; input.focus(); return; }
        btn.disabled = true;
        saveNick(r.value).then(user => {
          ov.remove();
          document.body.style.overflow = '';
          toast('Cześć ' + user.name + '! 🔥 Miłej zabawy', 'ok', 3000);
          const chip = document.getElementById('userChip');
          if (chip) { chip.textContent = (user.avatar || '🙂') + ' ' + user.name; chip.classList.remove('chip--ghost'); }
        }).catch(() => { btn.disabled = false; err.textContent = 'Coś poszło nie tak — spróbuj jeszcze raz.'; });
      };
      btn.onclick = go;
      input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      setTimeout(() => input.focus(), 80);
    };

    /* Ranking trzyma sesję (Supabase) — daj mu chwilę, zanim zapytamy o ksywkę. */
    if (window.Rank && Rank.ready && Rank.whenReady) {
      let done = false;
      const once = () => { if (!done) { done = true; show(); } };
      Rank.whenReady.then(once).catch(once);
      setTimeout(once, 2500);
    } else show();
  }

  function UI_escape(s) { return DB.util.esc(s); }

  /* auto-montaż po załadowaniu DOM */
  document.addEventListener('DOMContentLoaded', () => { mountChrome(); });

  return { toast, modal, closeModal, requireUser, askNick, cleanNick, saveNick, welcomeGate, loadFacebook,
           renderAds, NAV, VISIT_KEYS, SECTION_KEYS, RESET_TAG, countNewUser };
})();
