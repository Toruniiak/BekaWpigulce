# Znane problemy

## 1. Brak 30 grafik z zagadkami (treść zadań)
- **Objaw:** w repozytorium są tylko grafiki z odpowiedziami (`img/gry/odpowiedzi/`).
  Przeszukano całe repo i historię Git — grafik z samymi zagadkami tam nie ma;
  `img/fb/` zawiera wyłącznie zdjęcia z postów Facebooka (nazwy = ID postów).
- **Skutek:** podstrona pokazuje rozwiązanie bez obrazka z zadaniem.
- **Jak naprawić:** wrzucić pliki do `img/gry/odpowiedzi/` i uzupełnić pole `image_task`
  w `tools/gry_data.json`, potem `python3 tools/build_games.py`.
- **Status:** otwarte — grafik nie wymyślamy.

## 2. Zagadki nr 12 i 18 mają błędną treść
- **Źródło:** `CZYTAJ_MNIE.txt` z paczki odpowiedzi oraz same grafiki.
  - #12 (zapałki) — układ zapałek nie został pokazany, zadanie jest niejednoznaczne.
  - #18 (przedmiot na „K") — „kłódka" nie kończy się na K.
- **Obsługa:** obie podstrony mają widoczne ostrzeżenie (`.gry-flag`), odpowiedź nie udaje
  poprawnej. Pole `flag` w `tools/gry_data.json`.
- **Status:** do poprawienia po stronie treści zagadki.

## 3. Anonimowe logowanie w Supabase
- **Objaw:** jeśli w projekcie Supabase wyłączone jest „Anonymous sign-ins", `signInNick()`
  zwróci `null`.
- **Skutek:** ksywka działa (zapis lokalny), ale punkty i ranking są tylko do odczytu.
- **Jak naprawić:** Supabase → Authentication → Providers → włączyć Anonymous sign-ins.
- **Status:** do sprawdzenia na produkcji.

## 4. Liczniki Abacus niesprawdzone na żywo
- **Objaw:** host `abacus.jasoncameron.dev` był zablokowany w środowisku, w którym powstała
  zmiana z 18.12.2026 — nie dało się potwierdzić, że nowe klucze zwracają 0.
- **Sprawdzone lokalnie:** poprawne klucze (`wejscia-reset-20261218` itd.), brak zliczania
  z `localhost` i `file:`, nowe flagi `localStorage`.
- **Jak sprawdzić:** panel admina → Pulpit (kafelki wejść) po wdrożeniu.
