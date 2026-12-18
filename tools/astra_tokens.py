"""Zählt Astras (Codex) Verbrauch pro Tag aus den Protokollen in ~/.codex/sessions.

Aufruf:  py -I tools/astra_tokens.py            (alle Tage)
         py -I tools/astra_tokens.py 2026-12-16 (ab diesem Tag)

Pro Tag: Aufrufe (Text / Bild), gemalte Bilder, Eingabe-Tokens gesamt, davon aus dem
Zwischenspeicher (Cache), ohne Cache, Ausgabe. Am Ende der letzte bekannte Stand von
Astras Limit (5-Stunden-Fenster und Woche), so wie Codex ihn mitprotokolliert.
Bild-Protokolle sind groß (Bilder als Text darin): Zeilen werden nur geparst, wenn sie
ein Zählereignis enthalten.
"""
import json, os, sys, glob
from collections import defaultdict
from datetime import datetime, timezone

ROOT = os.path.join(os.path.expanduser('~'), '.codex', 'sessions')
since = sys.argv[1] if len(sys.argv) > 1 else '0000-00-00'


def local_day(ts):
    t = datetime.fromisoformat(ts.replace('Z', '+00:00'))
    return t.astimezone().strftime('%Y-%m-%d')


days = defaultdict(lambda: defaultdict(int))
origins = defaultdict(int)
last_limit = None  # (zeitpunkt, rate_limits)
for f in glob.glob(os.path.join(ROOT, '**', '*.jsonl'), recursive=True):
    day = None; total = None; images = 0; origin = '?'
    with open(f, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            if '"savedPath"' in line:
                images += line.count('"savedPath"')
            if day is None and '"session_meta"' in line:
                m = json.loads(line)
                day = local_day(m['payload'].get('timestamp') or m['timestamp'])
                origin = m['payload'].get('originator', '?')
            elif '"token_count"' in line and len(line) < 20000:
                m = json.loads(line)
                p = m.get('payload') or {}
                if p.get('type') != 'token_count':
                    continue
                if (p.get('info') or {}).get('total_token_usage'):
                    total = p['info']['total_token_usage']
                if p.get('rate_limits') and (last_limit is None or m['timestamp'] > last_limit[0]):
                    last_limit = (m['timestamp'], p['rate_limits'])
    if day is None or day < since:
        continue
    d = days[day]
    origins[origin] += 1
    d['bild' if images else 'text'] += 1
    d['bilder'] += images
    if total:
        d['ein'] += total.get('input_tokens', 0)
        d['cache'] += total.get('cached_input_tokens', 0)
        d['aus'] += total.get('output_tokens', 0)


def mio(n):
    return f'{n / 1e6:6.2f}'


print('Tag         Text  Bild  Bilder  Eingabe  Cache  ohneCache  Ausgabe   (Tokens in Mio.)')
summe = defaultdict(int)
for day in sorted(days):
    d = days[day]
    for k, v in d.items():
        summe[k] += v
    print(f"{day}  {d['text']:4}  {d['bild']:4}  {d['bilder']:6}  {mio(d['ein'])}  {mio(d['cache'])}   {mio(d['ein'] - d['cache'])}   {mio(d['aus'])}")
if days:
    d = summe
    print(f"{'Summe':10}  {d['text']:4}  {d['bild']:4}  {d['bilder']:6}  {mio(d['ein'])}  {mio(d['cache'])}   {mio(d['ein'] - d['cache'])}   {mio(d['aus'])}")
print('Gestartet von:', ', '.join(f'{k} ({v})' for k, v in sorted(origins.items())) or '-',
      '  (codex_exec = von Claude gestartet)')
if last_limit:
    ts, rl = last_limit
    def part(x, name):
        if not x:
            return ''
        reset = datetime.fromtimestamp(x['resets_at'], timezone.utc).astimezone().strftime('%d.%m. %H:%M')
        return f"{name} {x['used_percent']:.0f} % (neu ab {reset})"
    print(f"Astras Limit, zuletzt gemessen {local_day(ts)}:", part(rl.get('primary'), '5 Stunden'), '|', part(rl.get('secondary'), 'Woche'))
