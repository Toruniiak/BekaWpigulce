#!/usr/bin/env python3
"""BekaWpigułce — generator podstron z grami i odpowiedziami.

Jedno źródło prawdy: tools/gry_data.json.
Skrypt:
  1. przenosi/optymalizuje grafiki do img/gry/<zestaw>/,
  2. generuje gry.js (dane dla przeglądarki),
  3. generuje statyczne podstrony: odpowiedzi/index.html oraz
     odpowiedzi/<slug>-NN/index.html (własne meta title/description + Open Graph),
  4. generuje docs/LINKI-ODPOWIEDZI.txt — listę linków do komentarzy na Facebooku.

Dodanie kolejnych gier = dopisanie wpisów do gry_data.json i ponowne
uruchomienie skryptu. Nic więcej nie trzeba przebudowywać.

Użycie:
    python3 tools/build_games.py --src <katalog_z_grafikami>
    python3 tools/build_games.py            # bez kopiowania grafik
"""
import argparse
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'gry_data.json')
SITE = 'https://bekawpigulce.pl'
ASSET_V = '20261218a'

try:
    from PIL import Image
except ImportError:
    Image = None


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def head(title, desc, canonical, og_image, base, og_type='article'):
    """Wspólna głowa dokumentu — identyczna oprawa jak na reszcie strony."""
    return f"""<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{esc(canonical)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,600;0,800;0,900;1,900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="icon" href="{base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" href="{base}img/brand/favicon-32.png">
<link rel="apple-touch-icon" href="{base}img/brand/apple-touch-icon.png">
<meta name="theme-color" content="#0E0E0E">
<meta property="og:site_name" content="BekaWpigułce">
<meta property="og:locale" content="pl_PL">
<meta property="og:type" content="{og_type}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{esc(canonical)}">
<meta property="og:image" content="{esc(og_image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{esc(og_image)}">
<link rel="stylesheet" href="{base}style.css?v={ASSET_V}">
</head>"""


def tail(base):
    """Powłoka (menu + stopka) — te same pliki co na pozostałych stronach.
    Bez fb-content.js i Supabase: podstrony odpowiedzi mają ładować się błyskawicznie
    także przy wejściu prosto z Facebooka."""
    return f"""
<script src="{base}content.js?v={ASSET_V}"></script>
<script src="{base}db.js?v={ASSET_V}"></script>
<script src="{base}shell.js?v={ASSET_V}"></script>
<script src="{base}gry.js?v={ASSET_V}"></script>
</body>
</html>
"""


def card(g, img_prefix='', link_prefix=None):
    """Kafelek odpowiedzi. img_prefix — droga do katalogu głównego serwisu,
    link_prefix — droga do linkowanej podstrony (domyślnie taka sama)."""
    thumb = img_prefix + g['thumb']
    if link_prefix is None:
        link_prefix = img_prefix
    return f"""      <a class="gry-card" href="{link_prefix}{g['path']}/">
        <span class="gry-thumb"><img src="{esc(thumb)}" alt="Odpowiedź: {esc(g['title'])}"
          width="540" height="675" loading="lazy" decoding="async"></span>
        <span class="gry-card-body">
          <span class="gry-nr">#{g['nr']:02d} · {esc(g['category_name'])}</span>
          <span class="gry-h">{esc(g['title'])}</span>
          <span class="gry-go">Zobacz odpowiedź →</span>
        </span>
      </a>"""


def build_hub(games, zestaw, out_dir):
    base = '../'
    title = 'Odpowiedzi do zagadek i gier — BekaWpigułce ✅'
    desc = ('Rozwiązania wszystkich zagadek i gier Beka w pigułce. '
            f'{len(games)} odpowiedzi z wyjaśnieniem — sprawdź, czy miałeś rację.')
    canonical = f'{SITE}/odpowiedzi/'
    og = f'{SITE}/img/brand/og-image.png'

    cats = []
    for g in games:
        if g['category_name'] not in cats:
            cats.append(g['category_name'])

    html = head(title, desc, canonical, og, base, og_type='website')
    html += f"""
<body data-page="odpowiedzi" data-base="{base}" data-welcome="off">

<main class="wrap" style="padding-top:26px">
  <span class="eyebrow">Strefa odpowiedzi</span>
  <h1 class="gry-title">Odpowiedzi <span class="ac">do zagadek</span> ✅</h1>
  <p class="muted" style="max-width:62ch;margin-top:8px">Komplet rozwiązań zagadek, które wrzucamy
    na Facebooku. Każda odpowiedź ma własną stronę — możesz ją wysłać znajomemu jednym linkiem.</p>

  <div class="wrap" style="margin:18px 0;padding:0"><div data-ad="top"></div></div>

  <div class="gry-filters" id="gryFilters">
    <button class="fchip on" data-cat="">Wszystkie ({len(games)})</button>
    {''.join(f'<button class="fchip" data-cat="{esc(c)}">{esc(c)}</button>' for c in cats)}
  </div>

  <section class="gry-grid" id="gryGrid">
{chr(10).join(card(g, base) for g in games)}
  </section>

  <div class="wrap" style="margin:22px 0;padding:0"><div data-ad="in-feed"></div></div>

  <div class="card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between">
    <div><span class="eyebrow red">Codziennie nowe</span>
      <h2 class="card-h" style="margin:4px 0 2px">Nie przegap kolejnych zagadek 🔥</h2>
      <p class="muted" style="max-width:48ch">Wrzucamy je codziennie na Facebooku. Obserwuj, zgadnij,
        a odpowiedź sprawdź tutaj.</p></div>
    <a class="btn btn--fb" href="https://www.facebook.com/Bekawpigulce" target="_blank" rel="noopener">Obserwuj na Facebooku</a>
  </div>

  <p class="muted micro" style="margin-top:22px">Szukasz odpowiedzi do starszych zagadek z Facebooka?
    <a href="{base}odpowiedzi.html">Zobacz archiwum odpowiedzi →</a></p>
</main>

<script>
/* filtr kategorii — czysty JS, bez bibliotek */
(function () {{
  var bar = document.getElementById('gryFilters'), grid = document.getElementById('gryGrid');
  if (!bar || !grid) return;
  bar.addEventListener('click', function (e) {{
    var b = e.target.closest('[data-cat]'); if (!b) return;
    var cat = b.dataset.cat;
    bar.querySelectorAll('[data-cat]').forEach(function (x) {{ x.classList.toggle('on', x === b); }});
    grid.querySelectorAll('.gry-card').forEach(function (c) {{
      c.hidden = !!cat && c.querySelector('.gry-nr').textContent.indexOf(cat) < 0;
    }});
  }});
}})();
</script>"""
    html += tail(base)
    write(os.path.join(out_dir, 'index.html'), html)


def build_page(g, games, out_dir):
    base = '../../'
    i = games.index(g)
    prev_g = games[i - 1] if i > 0 else games[-1]
    next_g = games[(i + 1) % len(games)]

    title = f"{g['title']} — odpowiedź: {g['answer']} | BekaWpigułce"
    desc = f"Rozwiązanie zagadki „{g['title']}”. Poprawna odpowiedź: {g['answer']}. {g['explain']}"
    canonical = f"{SITE}/{g['path']}/"
    og = f"{SITE}/{g['image_answer']}"

    html = head(title, desc, canonical, og, base)
    html += f"""
<body data-page="odpowiedzi" data-base="{base}" data-welcome="off">

<main class="wrap" id="ansRoot" style="padding-top:24px">
  <a class="ans-back" href="{base}odpowiedzi/">← Wszystkie odpowiedzi</a>
  <span class="eyebrow">Zagadka #{g['nr']:02d} · {esc(g['category_name'])}</span>
  <h1 class="ans-title">{esc(g['title'])}</h1>

  <div class="wrap" style="margin:14px 0;padding:0"><div data-ad="top"></div></div>

  <figure class="gry-figure">
    <picture>
      <source srcset="{base}{g['webp_answer']}" type="image/webp">
      <img src="{base}{g['image_answer']}" alt="Odpowiedź do zagadki: {esc(g['title'])}"
           width="1080" height="1350" fetchpriority="high" decoding="async">
    </picture>
    <figcaption class="muted micro">Grafika z rozwiązaniem · BekaWpigułce</figcaption>
  </figure>

  <div class="ans-reveal">
    <div class="ans-reveal-lab">✅ Poprawna odpowiedź</div>
    <div class="ans-reveal-val">{esc(g['answer'])}</div>
    <div class="ans-explain">{esc(g['explain'])}</div>
  </div>
{(f'''  <p class="gry-flag">⚠️ {esc(g["flag"])}</p>
''' if g.get('flag') else '')}
  <div class="ans-share">
    <span class="muted micro">Podziel się:</span>
    <a class="btn btn--sm btn--fb" href="https://www.facebook.com/sharer/sharer.php?u={SITE}/{g['path']}/" target="_blank" rel="noopener">Facebook</a>
    <a class="btn btn--sm btn--ghost" href="https://twitter.com/intent/tweet?url={SITE}/{g['path']}/" target="_blank" rel="noopener">X</a>
  </div>

  <nav class="gry-nav">
    <a class="btn btn--ghost btn--sm" href="{base}{prev_g['path']}/">← #{prev_g['nr']:02d}</a>
    <a class="btn btn--sm" href="{base}odpowiedzi/">Wszystkie zagadki</a>
    <a class="btn btn--ghost btn--sm" href="{base}{next_g['path']}/">#{next_g['nr']:02d} →</a>
  </nav>

  <div class="wrap" style="margin:20px 0;padding:0"><div data-ad="in-feed"></div></div>

  <section class="block" style="padding-top:4px">
    <div class="sec-head"><h2 class="sec-h">Inne <span class="ac">zagadki</span></h2>
      <a class="sec-link" href="{base}odpowiedzi/">Wszystkie →</a></div>
    <div class="gry-grid">
{chr(10).join(card(x, base) for x in (games[(i + 1) % len(games)], games[(i + 2) % len(games)], games[(i + 3) % len(games)], games[(i + 4) % len(games)]))}
    </div>
  </section>

  <div class="card" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between">
    <div><h2 class="card-h" style="margin-bottom:2px">Codziennie nowa zagadka 🔥</h2>
      <p class="muted">Wpadnij na nasz Facebook po kolejną dawkę.</p></div>
    <a class="btn btn--fb" href="https://www.facebook.com/Bekawpigulce" target="_blank" rel="noopener">Obserwuj na Facebooku</a>
  </div>
</main>

<script type="application/ld+json">
{json.dumps({
    "@context": "https://schema.org",
    "@type": "Question",
    "name": g['title'],
    "url": canonical,
    "acceptedAnswer": {"@type": "Answer", "text": f"{g['answer']}. {g['explain']}"}
}, ensure_ascii=False)}
</script>"""
    html += tail(base)
    write(os.path.join(out_dir, 'index.html'), html)


def build_links(games, generated_at):
    """Lista linków do wklejania w komentarzach na Facebooku.
    Generowana z tych samych danych co podstrony, więc nie da się jej rozjechać."""
    L = []
    L.append('LINKI DO ODPOWIEDZI — BekaWpigułce')
    L.append('Wygenerowane: %s · %d zagadek' % (generated_at[:10], len(games)))
    L.append('Wklejaj link w komentarzu pod odpowiednim postem na Facebooku.')
    L.append('Plik generuje tools/build_games.py — nie edytuj ręcznie.')
    L.append('=' * 72)
    L.append('')
    L.append('--- SAME LINKI (do szybkiego kopiowania) ---')
    L.append('')
    for g in games:
        L.append('%s/%s/' % (SITE, g['path']))
    L.append('')
    L.append('=' * 72)
    L.append('')
    L.append('--- LINKI Z OPISEM (żeby dopasować do właściwego posta) ---')
    L.append('')
    for g in games:
        L.append('ZAGADKA #%02d — %s' % (g['nr'], g['title']))
        L.append('  Kategoria:   %s' % g['category_name'])
        L.append('  Odpowiedź:   %s' % g['answer'])
        L.append('  Wyjaśnienie: %s' % g['explain'])
        if g.get('flag'):
            L.append('  UWAGA: %s' % g['flag'])
        L.append('  LINK: %s/%s/' % (SITE, g['path']))
        L.append('')
    L.append('=' * 72)
    L.append('Wszystkie odpowiedzi: %s/odpowiedzi/' % SITE)
    L.append('')
    return '\n'.join(L)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', help='katalog z plikami NN_odpowiedz.png')
    args = ap.parse_args()

    data = json.load(open(DATA, encoding='utf-8'))
    zestaw = data['sets'][0]
    cats = data['categories']
    img_dir = os.path.join(ROOT, 'img', 'gry', zestaw['base_path'])
    thumb_dir = os.path.join(img_dir, 'thumb')
    missing = []

    games = []
    for g in data['games']:
        nr = g['nr']
        slug = f"{zestaw['slug']}-{nr:02d}"
        rel_png = f"img/gry/{zestaw['base_path']}/{slug}.png"
        rel_webp = f"img/gry/{zestaw['base_path']}/{slug}.webp"
        rel_thumb = f"img/gry/{zestaw['base_path']}/thumb/{slug}.webp"

        if args.src:
            src = os.path.join(args.src, f'{nr:02d}_odpowiedz.png')
            if os.path.exists(src):
                os.makedirs(thumb_dir, exist_ok=True)
                shutil.copyfile(src, os.path.join(ROOT, rel_png))
                if Image:
                    im = Image.open(src).convert('RGB')
                    im.save(os.path.join(ROOT, rel_webp), 'WEBP', quality=86, method=6)
                    t = im.copy()
                    t.thumbnail((540, 540 * 10), Image.LANCZOS)
                    t.save(os.path.join(ROOT, rel_thumb), 'WEBP', quality=80, method=6)
            else:
                missing.append(src)

        if not os.path.exists(os.path.join(ROOT, rel_png)):
            missing.append(rel_png)
        has_webp = os.path.exists(os.path.join(ROOT, rel_webp))
        has_thumb = os.path.exists(os.path.join(ROOT, rel_thumb))

        games.append({
            'id': slug,
            'nr': nr,
            'slug': slug,
            'path': f"{zestaw['base_path']}/{slug}",
            'title': g['title'],
            'category': g['category'],
            'category_name': cats.get(g['category'], g['category']),
            'answer': g['answer'],
            'explain': g['explain'],
            'flag': g.get('flag', ''),
            'image_task': g.get('image_task', ''),
            'image_answer': rel_png,
            'webp_answer': rel_webp if has_webp else rel_png,
            'thumb': rel_thumb if has_thumb else rel_png,
            'published': g.get('published', True),
        })

    pub = [g for g in games if g['published']]
    out_root = os.path.join(ROOT, zestaw['base_path'])
    build_hub(pub, zestaw, out_root)
    for g in pub:
        build_page(g, pub, os.path.join(ROOT, g['path']))

    payload = {
        'version': data['version'],
        'generated_at': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'categories': cats,
        'sets': data['sets'],
        'games': games,
    }
    write(os.path.join(ROOT, 'gry.js'),
          '/* BekaWpigułce — GRY I ODPOWIEDZI. Plik generowany przez tools/build_games.py.\n'
          '   NIE edytuj ręcznie — zmieniaj tools/gry_data.json i uruchom generator. */\n'
          'window.__BWP_GRY__ = ' + json.dumps(payload, ensure_ascii=False) + ';\n')

    write(os.path.join(ROOT, 'docs', 'LINKI-ODPOWIEDZI.txt'),
          build_links(pub, payload['generated_at']))

    print(f'OK: {len(pub)} gier · {len(pub) + 1} podstron · gry.js · docs/LINKI-ODPOWIEDZI.txt')
    if missing:
        print('BRAKUJĄCE PLIKI:', file=sys.stderr)
        for m in sorted(set(missing)):
            print('  -', m, file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
