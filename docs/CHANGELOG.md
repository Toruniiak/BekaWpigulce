# Changelog

## 2026-12-18 — powrót do ksywki, reset liczników, zakładka Odpowiedzi

**Cel:** przywrócić logowanie przez ksywkę, wyzerować statystyki, dodać zakładkę ODPOWIEDZI
z 30 grafikami i własnymi adresami URL pod linki z Facebooka oraz przygotować strukturę
pod kolejne gry.

**Zmienione pliki**
- `shell.js` — ksywka zamiast konta (walidacja, ochrona przed HTML/XSS), ekran powitalny,
  nowe klucze liczników (`reset-20261218`), liczniki sekcji i nowych użytkowników,
  obsługa `data-base` dla podstron w podkatalogach, usunięty `fbLogin`.
- `ranking.js` — `openAuth()` pyta o ksywkę; `signInNick()` (anonimowa sesja Supabase)
  i `setNick()` zamiast rejestracji e-mail + hasło.
- `ranking-page.js`, `codziennie.js` — teksty „Załóż konto" → „Podaj ksywkę".
- `home.js` — sekcja odpowiedzi na stronie głównej czyta `gry.js`.
- `admin.js` — kafelki „Nowi użytkownicy" i „Wejścia w sekcje".
- `odpowiedzi.js`, `odpowiedzi.html` — strona stała się archiwum; linki prowadzą do `odpowiedzi/`.
- `index.html` + pozostałe strony — nowe linki, `gry.js`, podbita wersja zasobów (`?v=20261218a`).
- `style.css` — style `gry-*` (siatka, podstrona) i `gate-*` (ekran powitalny).
- **Nowe:** `tools/gry_data.json`, `tools/build_games.py`, `gry.js`,
  `odpowiedzi/index.html`, `odpowiedzi/zagadka-01..30/index.html`,
  `img/gry/odpowiedzi/*.png|.webp` + miniatury.

**Testy:** 49 automatycznych sprawdzeń w Chromium (desktop 1280×900 i mobile 390×844) —
ekran powitalny i walidacja ksywki, pamiętanie ksywki, nawigacja, 30 adresów URL (HTTP 200),
zgodność odpowiedź↔wyjaśnienie dla 30/30, unikalne meta i Open Graph, ładowanie grafik,
wejście „prosto z Facebooka" bez logowania, brak poziomego przewijania na telefonie,
klucze liczników, brak błędów w konsoli. Wszystkie przeszły.

**Nierozwiązane:** brak 30 grafik z zagadkami (tylko odpowiedzi); liczników Abacus nie dało się
sprawdzić na żywo — host jest zablokowany w środowisku, w którym powstała ta zmiana.
