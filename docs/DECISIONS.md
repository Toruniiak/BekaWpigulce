# Decyzje architektoniczne

## 2026-12-18 — statyczne podstrony odpowiedzi zamiast `?a=slug`
**Decyzja:** każda odpowiedź ma własny katalog z `index.html`
(`odpowiedzi/zagadka-01/`), generowany skryptem, zamiast jednej strony z parametrem w URL.
**Dlaczego:** crawler Facebooka nie wykonuje JavaScriptu — przy `odpowiedzi.html?a=slug`
wszystkie linki miałyby ten sam tytuł i obrazek w podglądzie. Statyczny HTML daje unikalne
`title`, `description` i Open Graph oraz natychmiastowe wyświetlenie treści.
**Konsekwencja:** po zmianie danych trzeba uruchomić `python3 tools/build_games.py`.
Nie edytujemy ręcznie `gry.js` ani plików w `odpowiedzi/`.

## 2026-12-18 — jedno źródło prawdy: `tools/gry_data.json`
**Decyzja:** gry opisuje jeden plik JSON (nazwa, kategoria, odpowiedź, wyjaśnienie, grafiki,
status publikacji), a generator tworzy z niego dane dla przeglądarki i wszystkie podstrony.
**Dlaczego:** dodanie 30, 100 czy 500 kolejnych gier ma nie wymagać przebudowy strony.
**Konsekwencja:** struktura katalogów i nawigacja nie zależą od liczby gier.

## 2026-12-18 — ksywka + anonimowa sesja zamiast konta e-mail/hasło
**Decyzja:** użytkownik podaje tylko ksywkę. Lokalnie trafia do `localStorage`, a gdy ranking
jest dostępny — zakładamy anonimową sesję Supabase z ksywką w metadanych.
**Dlaczego:** użytkownik nie ma zakładać konta, a ranking ma dalej liczyć punkty po stronie
serwera. Tożsamość trzyma token sesji, więc wpisanie cudzej ksywki nie daje dostępu do cudzych
punktów; zajęta ksywka dostaje od bazy inną końcówkę (trigger `handle_new_user`).
**Konsekwencja:** wymaga włączonego „Anonymous sign-ins" w Supabase; bez tego strona działa,
ale ranking jest tylko do odczytu.

## 2026-12-18 — reset liczników przez nowe klucze, bez kasowania danych
**Decyzja:** liczniki Abacus dostały sufiks `reset-20261218`; stare klucze zostają nietknięte.
Nie podbijamy `RESET_EPOCH` w `db.js`.
**Dlaczego:** podbicie `RESET_EPOCH` czyści u każdego odwiedzającego ksywkę, głosy, ulubione
i rekordy w grach — to kasowanie danych użytkowników, a nie reset statystyk ruchu.
**Konsekwencja:** statystyki startują od zera, a dane użytkowników i treści zostają.
