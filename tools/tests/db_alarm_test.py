"""Tests für Version 0.9 „Alarmstufe“ (Migration 13): Energie, drei Reaktionen, Energie-Rückgabe,
Schaden nach Reaktion, Restenergie als Punkte, 12 Akten. Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, re, pathlib
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
ROOT = pathlib.Path(__file__).resolve().parents[2]
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    out = json.loads(sql(q))
    # Diese Tests prüfen den Einzelspieler ohne Krisenverlauf (der hat eigene Tests in db_krisenjahr_test.py)
    if fn == 'api_solo_start' and isinstance(out, dict) and out.get('run'): sql(f"update solo_runs set path_id = null where id = {out['run']}")
    return out
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return ''
    except RuntimeError as e: return str(e)
def target(card): return j(f"select public.card_target('{card}')")
def near(a, b): return sql(f"select public.is_near({a},{b})") == 't'
def far(t): return next(k for k in range(6) if k != t and not near(t, k))
def ids(tier, n): return sql(f"select id from cards c where (public.card_target(c.id)->>'t')::int = {tier} order by id limit {n}").split('\n')
def deck(u, cards):
    st = call(u, 'api_solo_start'); arr = ','.join(f"'{c}'" for c in cards)
    sql(f"update solo_runs set deck = array[{arr}]::text[] where id = {st['run']}"); return st
def ans(u, st, i, card, r, tier_ok, time_ok, omit_r=False):
    tg = target(card); t = tg['t'] if tier_ok else far(tg['t']); s = tg['s'] if time_ok else (6 if tg['s'] < 3 else 0)
    a = {'run': st['run'], 'idx': i, 't': t, 's': s}
    if not omit_r: a['r'] = r
    return call(u, 'api_solo_answer', a)['result']

# ---------- 1. Werte ----------
AL = j("select public.g_alarm()")
check(AL['start'] == 16 and AL['max'] == 16 and AL['cost'] == [0, 2, 4] and AL['energyPts'] == 10 and AL['cards'] == 12, 'Energie 16 (höchstens 16), Reaktionen kosten 0 / 2 / 4, Restenergie 10 Punkte, 12 Akten')
st = call(user('Neu'), 'api_solo_start')
check(len(st['deck']) == 12 and st['energy'] == 16 and st['energyMax'] == 16, 'neue Partie: 12 Akten und 16 Energie')

# ---------- 2. Schadenstabelle und Energie ----------
S_, A_, B_, C_, D_, F_ = ids(0, 3), ids(1, 1), ids(2, 1), ids(3, 1), ids(4, 1), ids(5, 5)
U = user('Ute'); st = deck(U, S_ + A_ + B_ + C_ + D_ + F_)
plan = [  # (Reaktion, Stufe richtig, Zeit richtig, erwarteter Grundschaden, erwartete Energie danach, Rückgabe)
    (0, True, True, 60, 16, 0),    # S Normalbetrieb: voller Schaden; +1 für die Zeit verfällt, Energie ist schon voll (16)
    (1, True, True, 30, 16, 2),    # S Vorsorge: halber Schaden, −2 +2
    (2, False, False, 6, 12, 0),   # S Vollalarm, falsch eingeschätzt: 10 % Schaden, −4
    (2, True, False, 4, 9, 1),     # A Vollalarm: 4, −4 +1 (Stufe richtig und vorbereitet)
    (1, True, True, 15, 9, 2),     # B Vorsorge: 15
    (0, False, False, 24, 9, 0),   # C Normalbetrieb: 24
    (2, True, True, 1, 7, 2),      # D Vollalarm: 1
]
res = []
for i, (r, to, so, base, en, back) in enumerate(plan):
    x = ans(U, st, i, st_card := (S_ + A_ + B_ + C_ + D_ + F_)[i], r, to, so); res.append(x)
    check(x['base'] == base and x['dmg'] == base and x['energy'] == en and x['back'] == back and x['cost'] == AL['cost'][r],
          f"Akte {i+1} (Stufe {'SABCDF'[target(st_card)['t']]}, Reaktion {['Normalbetrieb','Vorsorge','Vollalarm'][r]}): Schaden {base}, Energie {en}")
x = call(U, 'api_solo_answer', {'run': st['run'], 'idx': 7, 't': 0, 's': target(F_[0])['s'], 'r': 0})['result']
check(x['dmg'] == 0 and not x['threat'] and not x['panic'], 'keine Panikstrafe mehr: Mythos als Katastrophe eingestuft kostet keine HP')
en = x['energy']; check(en == 8, 'richtiger Zeitpunkt gibt auch im Normalbetrieb +1 Energie')
for i in range(8, 12): en = ans(U, st, i, F_[i - 7], 0, True, True)['energy']
sm = call(U, 'api_solo_finish', {'run': st['run']})
check(sm['surv'] and sm['energy'] == en == 12 and sm['energyPts'] == 120, 'Restenergie zählt am Ende: 12 × 10 = 120 Punkte')
check(sm['tot'] == sum(r['p'] for r in sm['results']) + 120, 'Gesamtpunkte = Akten + Restenergie')

# ---------- 3. Grenzen ----------
V = user('Vera'); st = deck(V, F_ + F_ + F_[:2])
x = ans(V, st, 0, F_[0], None, False, False, omit_r=True)
check(x['r'] == 0 and x['cost'] == 0, 'ohne Reaktion (alte Seite im Browser) zählt Normalbetrieb')
for i in range(1, 5): en = ans(V, st, i, (F_ + F_ + F_[:2])[i], 2, False, False)['energy']
check(en == 0, 'viermal Vollalarm ohne Treffer: Energie 0')
check('Nicht genug Energie' in err(ans, V, st, 5, F_[0], 1, False, False), 'ohne Energie keine Vorsorge')
check('Ungültige Reaktion' in err(ans, V, st, 5, F_[0], 3, False, False), 'unbekannte Reaktion wird abgelehnt')
check(ans(V, st, 5, F_[0], 0, False, False)['cost'] == 0, 'Normalbetrieb geht immer')

# ---------- 4. Zusammenbruch: keine Restenergie-Punkte ----------
Z = user('Zak'); sql(f"update players set bk = jsonb_set(bk,'{{hp}}','1') where id='{Z}'"); st = deck(Z, S_ + F_ + F_[:4])
x = ans(Z, st, 0, S_[0], 0, False, False); check(x['fell'], 'Normalbetrieb bei einer S-Akte mit 1 HP: Bunker fällt')
sm = call(Z, 'api_solo_finish', {'run': st['run']})
check(not sm['surv'] and sm['energyPts'] == 0, 'nach einem Zusammenbruch gibt es keine Punkte für Restenergie')

# ---------- 5. Oberfläche ----------
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check("r:G.react" in app and 'id="prep"' in html and html.count('<button class="pbtn" data-r=') == 3, 'Spielseite: drei Reaktions-Tasten, die Reaktion geht an den Server')
check('const N=12' in app, 'Spielseite rechnet mit 12 Akten')
print(f'\n{ok} Prüfungen bestanden.')
