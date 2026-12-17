"""Tests für Version 1.1 „Krisenjahr“ (Teil 1, Migration 17): Krisenverläufe, Weltlage, Folgen und Lageentscheidungen
im Einzelspieler. Vorher tools/reset_local_db.sh ausführen."""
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

HEAL = True
def tg(card): return j(f"select public.card_target('{card}')")
def ids(tier, ty=None, n=1):
    q = f"select id from cards c where (public.card_target(c.id)->>'t')::int = {tier}" + (f" and c.ty = '{ty}'" if ty else '') + f" order by id limit {n}"
    return sql(q).split('\n')
def setdeck(st, cards): sql(f"update solo_runs set deck = array{cards}::text[] where id = {st['run']}")
def world(st): return j(f"select world from solo_runs where id = {st['run']}")
def setworld(st, w): sql(f"update solo_runs set world = '{json.dumps(w)}' where id = {st['run']}")
def ans(u, st, i, card, r=0, exact=True):
    if HEAL: sql(f"update players set bk = jsonb_set(bk, '{{hp}}', to_jsonb(public.bk_maxhp(bk))) where id = '{u}'")  # Test: Bunker nicht zusammenbrechen lassen
    g = tg(card); t = g['t'] if exact else (g['t'] + 3) % 6
    return call(u, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': t, 's': g['s'], 'r': r})['result']

# ---------- 1. Inhalte ----------
P = sql("select id from crisis_paths where not hidden order by id").split('\n')
check(P == ['fieber', 'netz', 'winter'], 'drei Krisenverläufe: Fieberjahr, Lautes Netz, Schwarzer Winter')
for p in P:
    n = sql(f"select string_agg(c::text, ',' order by pos) from (select pos, count(*) c from crisis_slots where path_id = '{p}' group by pos) x").split(',')
    check(len(n) == 12 and all(2 <= int(x) <= 3 for x in n), f'{p}: 12 Plätze mit je 2 bis 3 austauschbaren Akten')
    check(sql(f"select count(*) from crisis_slots where path_id = '{p}'") == sql(f"select count(distinct card_id) from crisis_slots where path_id = '{p}'"), f'{p}: keine Akte doppelt im Verlauf')
    myth = int(sql(f"select count(distinct pos) from crisis_slots s where path_id = '{p}' and (public.card_target(s.card_id)->>'t')::int >= 4"))
    check(3 <= myth <= 4, f'{p}: {myth} Plätze mit Mythen oder Übertreibungen')
    check(sql(f"select string_agg(after::text, ',' order by after) from crisis_decisions where path_id = '{p}'") == '3,7,10', f'{p}: Lageentscheidungen nach Meldung 3, 7 und 10')

# ---------- 2. Start ----------
A = user('Ada')
st = call(A, 'api_solo_start', {'path': 'winter'})
check(st['path']['name'] == 'Schwarzer Winter' and st['path']['intro'].startswith('Winter 2042') and len(st['path']['phases']) == 12, 'Start mit Verlauf: Name, Lagebericht, Abschnitte')
check(st['world'] == {'v': 2, 's': 2, 'r': 2} and st['energy'] == 16, 'Weltwerte starten bei 2, Energie 16')
check(all(sql(f"select count(*) from crisis_slots where path_id = 'winter' and pos = {k + 1} and card_id = '{c}'") == '1' for k, c in enumerate(st['deck'])), 'je Platz eine Akte aus den austauschbaren')
st2 = call(A, 'api_solo_start')
check(st2['path']['id'] in P and len(st2['deck']) == 12, 'freies Krisenjahr: zufälliger Verlauf')

# ---------- 3. Folgen ----------
st = call(A, 'api_solo_start', {'path': 'winter'})
K, CY, M, F = ids(1, 'klima')[0], ids(1, 'cyber')[0], ids(4)[0], ids(5)[0]
setdeck(st, [K, CY, F, K, K, K, K, K, K, K, K, K])
r = ans(A, st, 0, K, r=0)
check(r['folge'] == {'k': 'v', 'name': 'Versorgung', 'd': -1, 'to': 1} and r['world']['v'] == 1, 'Klima-Gefahr im Normalbetrieb: Versorgung −1')
r = ans(A, st, 1, CY, r=1)
check(r['folge'] is None and r['world'] == {'v': 1, 's': 2, 'r': 2}, 'mit Vorsorge keine Folge')
r = ans(A, st, 2, F, r=2)
check(r['calm'] and r['world']['r'] == 1 and r['folge'] is None, 'Vollalarm bei einer F-Akte: Ruhe −1')
check(r['dec']['after'] == 3 and r['dec']['q'] == 'Rationierst du das Wasser?' and 'Versorgung +1' in r['dec']['yesTxt'], 'nach Meldung 3 kommt die Lageentscheidung')
check('Lageentscheidung' in err(ans, A, st, 3, K), 'erst entscheiden, dann weiter')
d = call(A, 'api_solo_decide', {'run': st['run'], 'yes': True, 'after': 3})
check(d['dec'] is None and d['world'] == {'v': 2, 's': 2, 'r': 0}, 'Ja: Versorgung +1, Ruhe −1')
check(call(A, 'api_solo_decide', {'run': st['run'], 'yes': True, 'after': 3}).get('dup') and world(st) == {'v': 2, 's': 2, 'r': 0}, 'doppelte Entscheidung zählt nicht')

# ---------- 4. Kosten bei 0 ----------
check('Nicht genug' not in err(ans, A, st, 3, K, 2) and j(f"select results->3->'cost' from solo_runs where id = {st['run']}") == 5, 'Ruhe 0: Vollalarm kostet 5')
setworld(st, {'v': 0, 's': 2, 'r': 2})
r = ans(A, st, 4, K, r=1)
check(r['cost'] == 3, 'Versorgung 0: Vorsorge kostet 3')
setworld(st, {'v': 0, 's': 2, 'r': 2}); sql(f"update solo_runs set energy = 2 where id = {st['run']}")
check('Nicht genug Energie' in err(ans, A, st, 5, K, 1), 'mit 2 Energie reicht es bei Versorgung 0 nicht für Vorsorge')
r = ans(A, st, 5, K, r=0)
check(r['world']['v'] == 0 and r['folge'] is None, 'Werte fallen nicht unter 0 (keine Folge mehr anzeigen)')
r = ans(A, st, 6, K, r=0)
check(r['dec']['after'] == 7, 'nach Meldung 7 die zweite Entscheidung')
check('Ungültige' in err(call, A, 'api_solo_decide', {'run': st['run'], 'after': 7}), 'Entscheidung ohne Ja/Nein wird abgelehnt')
check(call(A, 'api_solo_decide', {'run': st['run'], 'yes': True, 'after': 3}).get('dup') and call(A, 'api_solo_decide', {'run': st['run'], 'yes': True, 'after': 3})['dec']['after'] == 7, 'verspätete Antwort für Meldung 3 beantwortet nicht die Entscheidung nach 7')
d = call(A, 'api_solo_decide', {'run': st['run'], 'yes': False, 'after': 7})
check(d['world'] == world(st) and not d['yes'], 'Nein ändert nichts')
setworld(st, {'v': 3, 's': 3, 'r': 3})
for i in range(7, 10): ans(A, st, i, K, r=1)
sql(f"update solo_runs set world = '{{\"v\":3,\"s\":3,\"r\":3}}' where id = {st['run']}")
check(j(f"select public.solo_dec(r) from solo_runs r where id = {st['run']}")['yesTxt'] == 'Ruhe bleibt 3, Versorgung −1', 'Ja-Text zeigt nur, was wirklich möglich ist')
call(A, 'api_solo_decide', {'run': st['run'], 'yes': True, 'after': 10})
check(world(st) == {'v': 2, 's': 3, 'r': 3}, 'Werte steigen nicht über 3 (Ruhe +1 bei 3 bleibt 3)')

# ---------- 5. Zusammenbruch: keine Entscheidung; alte Runden ohne Verlauf ----------
st = call(A, 'api_solo_start', {'path': 'fieber'}); S = ids(0)[0]
setdeck(st, [S] * 12)
HEAL = False; sql(f"update players set bk = jsonb_set(bk, '{{hp}}', '1') where id = '{A}'")
for i in range(3):
    r = ans(A, st, i, S, r=0)
    if r['fell']: break
check(r['fell'] and r.get('dec') is None and sql(f"select dec_after is null from solo_runs where id = {st['run']}") == 't', 'Bunker gefallen: keine Lageentscheidung')
call(A, 'api_solo_finish', {'run': st['run']}); HEAL = True
st = call(A, 'api_solo_start', {'path': 'netz'}); sql(f"update solo_runs set path_id = null where id = {st['run']}")
setdeck(st, [K] * 12)
r = ans(A, st, 0, K, r=0)
check(r['folge'] is None and r['world'] is None, 'alte Runden ohne Verlauf: keine Folgen, keine Weltlage')
for i in range(1, 3): r = ans(A, st, i, K, r=0)
check(r.get('dec') is None, 'alte Runden ohne Verlauf: keine Lageentscheidung')
check('permission denied' in err(sql, "begin; set local role authenticated; select * from crisis_slots; commit;"), 'Verläufe sind nicht direkt lesbar (keine Vorschau auf kommende Akten)')

# ---------- 6. Seite ----------
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check('api_solo_decide' in app and 'id="decOv"' in html and 'acost(' in app and 'Folge:' in app, 'Seite: Lageentscheidung, Kosten nach Weltlage, Folgen beim Aufdecken')
print(f'\nALLE {ok} PRÜFUNGEN BESTANDEN')
