/* ============================================================================
   BekaWpigułce — KONTA, PUNKTY, RANKINGI  (ranking.js)
   ----------------------------------------------------------------------------
   Globalny obiekt `Rank` (backend: Supabase, schemat w supabase/ranking.sql):
     • Rank.openAuth()            — okno ksywki (bez konta, bez e-maila, bez hasła)
     • Rank.award(kind, ref, val) — punkty: visit / task / game / quiz (liczy SERWER)
     • Rank.submitScore(gra, pkt) — najlepszy wynik w turnieju tygodnia
     • Rank.leaderboard(okres), Rank.gameBoard(gra), Rank.myStats(), Rank.lastWeek()
     • Rank.gameOfWeek()          — gra turnieju bieżącego tygodnia (ta sama dla wszystkich)
   Gdy supabase-config.js jest pusty, wszystko działa „na sucho" (Rank.ready = false).
   ========================================================================== */
const Rank = (() => {
  'use strict';
  const cfg = window.__BWP_SUPABASE__ || {};
  const ready = !!(cfg.url && cfg.anonKey && window.supabase && window.supabase.createClient);
  const sb = ready ? window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bkw_sb_auth' }
  }) : null;

  const SCORE_GAMES = ['bloki', 'g2048', 'snake', 'runner', 'lap', 'reflex', 'simon'];
  const GAME_NAMES = { bloki: 'Bloki 10×10', g2048: '2048', snake: 'Wężyk', runner: 'Motorek', lap: 'Złap Mema', reflex: 'Klikolot', simon: 'Powtórz sekwencję' };
  const esc = s => String(s == null ? '' : s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

  let profile = null;            // { nick, avatar } zalogowanego
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(profile); } catch (e) { /* nic */ } });

  /* ---- sesja ----------------------------------------------------------- */
  async function loadProfile() {
    if (!sb) return null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { profile = null; return null; }
    const { data } = await sb.from('profiles').select('nick,avatar').eq('id', session.user.id).maybeSingle();
    profile = data || { nick: (session.user.user_metadata || {}).nick || 'gracz', avatar: '🙂' };
    return profile;
  }
  const whenReady = ready ? loadProfile().catch(() => null) : Promise.resolve(null);
  if (sb) sb.auth.onAuthStateChange((ev) => {
    if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') loadProfile().then(() => { emit(); renderChip(); });
  });

  /* ---- punkty ---------------------------------------------------------- */
  async function award(kind, ref = '', value = 0) {
    if (!sb) return 0;
    await whenReady;
    if (!profile) return 0;
    const { data, error } = await sb.rpc('award', { p_kind: kind, p_ref: ref, p_value: value | 0 });
    if (error || !data) return 0;
    if (typeof UI !== 'undefined') UI.toast(`+${data} pkt do rankingu 🏅`, 'ok', 1600);
    return data;
  }
  async function submitScore(game, score) {
    if (!sb || !SCORE_GAMES.includes(game)) return 0;
    await whenReady;
    if (!profile) return 0;
    const { data } = await sb.rpc('submit_score', { p_game: game, p_score: Math.floor(score) | 0 });
    return data || 0;
  }

  /* ---- odczyty --------------------------------------------------------- */
  const rpc = async (fn, args) => { if (!sb) return []; const { data, error } = await sb.rpc(fn, args); return error ? [] : (data || []); };
  const leaderboard = (period = 'week', limit = 50) => rpc('leaderboard', { p_period: period, p_limit: limit });
  const gameBoard = (game, limit = 20) => rpc('game_leaderboard', { p_game: game, p_limit: limit });
  const lastWeek = () => rpc('last_week_winners', { p_limit: 3 });
  async function myStats() { await whenReady; if (!profile) return null; const r = await rpc('my_stats', {}); return Array.isArray(r) ? null : r; }

  /* Gra turnieju: zależna od numeru tygodnia (pon.–niedz.), identyczna u wszystkich. */
  function gameOfWeek() {
    const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - day);
    const wk = Math.round(d.getTime() / (7 * 864e5));
    const code = SCORE_GAMES[((wk % SCORE_GAMES.length) + SCORE_GAMES.length) % SCORE_GAMES.length];
    return { code, name: GAME_NAMES[code] };
  }

  /* ---- ksywka zamiast konta -------------------------------------------
     Nie ma rejestracji, e-maila ani hasła. Użytkownik podaje ksywkę, a my
     zakładamy anonimową sesję w Supabase (token w przeglądarce). Dzięki temu:
       • punkty i rekordy nadal liczy serwer (RLS + funkcje security definer),
       • wpisanie cudzej ksywki NIE daje dostępu do cudzych punktów — liczy się
         sesja, a nie wpisany tekst; zajęta ksywka dostaje od bazy inną końcówkę.
     Gdy anonimowe logowanie jest w projekcie wyłączone, strona działa dalej —
     ksywka zostaje zapisana lokalnie, a ranking jest tylko do odczytu.       */
  async function signInNick(nick) {
    if (!sb) return null;
    const n = String(nick || '').trim().slice(0, 20);
    const { data: { session } } = await sb.auth.getSession();
    if (session) {                                   // już mamy sesję — tylko zmiana ksywki
      await setNick(n);
      return profile;
    }
    if (!sb.auth.signInAnonymously) return null;
    const { error } = await sb.auth.signInAnonymously({ data: { nick: n } });
    if (error) return null;
    await loadProfile();
    emit(); renderChip();
    try { award('visit'); } catch (e) { /* punkty są dodatkiem, nie wymogiem */ }
    return profile;
  }

  /* Zmiana ksywki istniejącego profilu (polityka RLS: tylko własny wiersz). */
  async function setNick(nick) {
    if (!sb || !profile) return null;
    const n = String(nick || '').trim().slice(0, 20);
    if (!n || n === profile.nick) return profile;
    const { data: free } = await sb.rpc('nick_available', { p_nick: n });
    if (free === false) { UI.toast('Ta ksywka jest już zajęta — wybierz inną', 'err', 3200); return profile; }
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return profile;
    const { error } = await sb.from('profiles').update({ nick: n }).eq('id', session.user.id);
    if (error) { UI.toast('Nie udało się zmienić ksywki', 'err'); return profile; }
    await loadProfile(); emit(); renderChip();
    return profile;
  }

  /* Okno „konto": pokazuje ksywkę albo prosi o nią. */
  function openAuth() {
    if (typeof UI === 'undefined') return;
    const local = (typeof DB !== 'undefined' && DB.users.current()) || null;
    const nick = profile ? profile.nick : (local ? local.name : '');
    const avatar = profile ? profile.avatar : (local ? local.avatar : '🙂');

    if (nick) {
      const body = UI.modal(`
        <p style="margin-bottom:14px">Grasz jako <b>${esc(avatar)} ${esc(nick)}</b>.</p>
        <div class="field"><label for="rkNick">Zmień ksywkę</label>
          <input id="rkNick" maxlength="20" value="${esc(nick)}"></div>
        <p class="gate-err" id="rkErr"></p>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <button class="btn" id="rkSave">Zapisz ksywkę</button>
          <a class="btn btn--ghost" href="ranking.html">Mój ranking 🏆</a>
          <button class="btn btn--ghost" id="rkOut">Wyloguj</button>
        </div>`, { title: '👤 Twoja ksywka' });
      body.querySelector('#rkSave').onclick = async () => {
        const r = UI.cleanNick(body.querySelector('#rkNick').value);
        if (!r.ok) { body.querySelector('#rkErr').textContent = r.err; return; }
        DB.users.login(r.value);
        if (ready) await signInNick(r.value);
        UI.closeModal(); UI.toast('Zapisano ksywkę ✅', 'ok');
        setTimeout(() => location.reload(), 500);
      };
      body.querySelector('#rkOut').onclick = async () => {
        if (sb) { try { await sb.auth.signOut(); } catch (e) {} }
        DB.users.logout();
        UI.closeModal(); UI.toast('Wylogowano', 'info');
        setTimeout(() => location.reload(), 500);
      };
      return;
    }
    UI.askNick({ title: 'Dołącz do beki', lead: 'Podaj swoją ksywkę, aby rozpocząć zabawę.' })
      .then(() => setTimeout(() => location.reload(), 400));
  }

  /* ---- przycisk konta w menu ------------------------------------------ */
  function renderChip() {
    const chip = document.getElementById('userChip');
    if (!chip || !ready) return;
    const local = (typeof DB !== 'undefined' && DB.users.current()) || null;
    const nick = profile ? profile.nick : (local ? local.name : '');
    const avatar = profile ? profile.avatar : (local ? local.avatar : '🙂');
    chip.textContent = nick ? `${avatar} ${nick}` : 'Podaj ksywkę';
    chip.classList.toggle('chip--ghost', !nick);
    chip.onclick = () => openAuth();
  }
  document.addEventListener('DOMContentLoaded', () => { whenReady.then(renderChip); });

  return {
    ready, award, submitScore, leaderboard, gameBoard, lastWeek, myStats, gameOfWeek, openAuth,
    signInNick, setNick,
    onChange: fn => listeners.push(fn), get profile() { return profile; }, whenReady, SCORE_GAMES, GAME_NAMES, esc
  };
})();

window.Rank = Rank; // globalny dostęp dla gier, zadań dnia i powłoki (window.Rank)
