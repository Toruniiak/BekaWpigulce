# BekaWpigułce — stan projektu

_Ostatnia aktualizacja: 2026-12-18_

## Czym jest projekt
Statyczna strona (GitHub Pages, domena `bekawpigulce.pl`) — czysty HTML/CSS/JS, bez frameworka
i bez kroku budowania po stronie serwera. Dane:

| Źródło | Plik | Opis |
|---|---|---|
| Treść publikowana z panelu | `content.js` | `window.__BWP_CONTENT__` |
| Posty z Facebooka | `fb-content.js`, `fb-stats.js` | generuje `tools/fb_sync.py` w GitHub Actions |
| Gry i odpowiedzi | `gry.js` | generuje `tools/build_games.py` z `tools/gry_data.json` |
| Konta/ranking | Supabase (`supabase/ranking.sql`) | profile, punkty, wyniki gier |
| Liczniki ruchu | Abacus (`abacus.jasoncameron.dev`) | klucze z sufiksem resetu |

## Co działa
- Zakładki: Start, Memy, **Odpowiedzi**, Rozrywka, Filmy, Ranking.
- **Identyfikacja przez ksywkę** — bez konta, e-maila i hasła. Ekran powitalny przy pierwszym
  wejściu, ksywka pamiętana w `localStorage` (`bwp_user`), opcjonalnie anonimowa sesja Supabase
  (punkty i ranking). Logika: `shell.js` (`welcomeGate`, `askNick`, `cleanNick`, `saveNick`)
  oraz `ranking.js` (`signInNick`, `setNick`, `openAuth`).
- **30 odpowiedzi do zagadek** — `odpowiedzi/` (lista + filtr kategorii) oraz 30 statycznych
  podstron `odpowiedzi/zagadka-NN/` z własnym `title`, `description`, Open Graph i JSON-LD.
- Liczniki: wejścia, unikalni odwiedzający, nowi użytkownicy, wejścia w sekcje — widoczne
  w panelu admina (Pulpit).

## Najbliższe zadania
- Uzupełnić 30 **grafik z zagadkami** (`image_task` w `tools/gry_data.json`) — w repozytorium
  są tylko grafiki z odpowiedziami.
- Poprawić treść zagadek nr 12 i 18 (patrz `docs/KNOWN_ISSUES.md`).
