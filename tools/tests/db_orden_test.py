"""Tests für Version 1.2 „Ein Bunker“ (Teil 5, Migration 23): Orden mit Prüfungen.
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, pathlib
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
ROOT = pathlib.Path(__file__).resolve().parents[2]
MIG = ROOT / 'supabase' / 'migrations' / '20261228000001_orden_pruefungen.sql'
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    return json.loads(sql(q))
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return ''
    except RuntimeError as e: return str(e)
def rel(u): return int(sql(f"select coalesce((select licht from s_profile where user_id='{u}'),0)"))
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;\n")
n_code = 0
def match(kind, users, days_ago=0, winner=None, pts=2, runden=8):
    global n_code; n_code += 1; code = f'T{n_code:04d}'
    for u in users:
        d = {'code': code, 'sieg': u == winner, 'punkte': pts, 'runden': runden}
        sql(f"insert into history (user_id, kind, data, created_at) values ('{u}', '{kind}', '{json.dumps(d)}', now() - interval '{days_ago} days')")
def pil(u): return {p['key']: p for p in call(u, 'api_o_me')['pillars']}
def tr(u): return {t['id'] for p in call(u, 'api_o_me')['pillars'] for t in p['trials'] if t['ok']}

# ---------- 1. Aufbau ----------
A, B, C = user('Ada'), user('Ben'), user('Cem')
me = call(A, 'api_o_me'); P = {p['key']: p for p in me['pillars']}
check(all(len(p['trials']) == 6 and p['need'] == 3 and p['done'] == 0 for p in me['pillars']), 'drei Säulen mit je 6 Prüfungen, 3 nötig')
check(all(sum(t['solo'] for t in p['trials']) >= 3 for p in me['pillars']), 'jede Säule hat mindestens 3 Prüfungen allein oder zu zweit')
check([P[k]['n'] for k in ('endzeit', 'erwachen', 'auge')] == ['Säule der Endzeit', 'Säule des Funkraums', 'Säule des Archivs'], 'Säulen heißen Endzeit, Funkraum, Archiv')

# ---------- 2. Umrechnung: je 400 Säulenpunkte = 1 Prüfung ----------
X, Y = user('Xen'), user('Yva')
for d in range(12):
    for k in range(3): match('partie_ende', [X, Y], days_ago=d + 2, winner=X, runden=10)   # X: 35 je Partie, 3 pro Tag
for d in range(4):
    for k in range(3): match('erwachen_ende', [X, Y, A], days_ago=d + 2, winner=X, pts=5)  # X: 45 je Partie
old = {k: json.loads(sql(f"select o_pillar_v1('{X}', '{k}')"))['pts'] for k in ('endzeit', 'erwachen', 'auge')}
check(old == {'endzeit': 1200, 'erwachen': 540, 'auge': 0}, f'alter Stand von Xen: {old}')
sql(MIG.read_text(encoding='utf8'))
p = pil(X)
check(p['endzeit']['credit'] == 3 and p['erwachen']['credit'] == 1 and p['auge']['credit'] == 0, '1200 → 3 Prüfungen, 540 → 1 Prüfung, 0 → 0')
check(p['endzeit']['done'] == 3 and p['endzeit']['pts'] == 1200 and p['erwachen']['pts'] == 400, 'Gutschrift zählt für die Säule')
h = json.loads(sql(f"select data from history where user_id='{X}' and kind='orden_umrechnung'"))
check(h == {'endzeit': 3, 'erwachen': 1, 'auge': 0}, 'Umrechnung steht im Verlauf')
for d in range(3): match('auge_ende', [X, Y, A], days_ago=d + 30, winner=X, pts=5)
sql(MIG.read_text(encoding='utf8'))
check(pil(X)['auge']['credit'] == 0 and int(sql(f"select count(*) from history where user_id='{X}' and kind='orden_umrechnung'")) == 1, 'zweites Einspielen rechnet nicht noch einmal um')
check(pil(Y)['endzeit']['credit'] == 1, 'Mitspieler ohne Siege: 12 × 3 × 20 = 720 → 1 Prüfung')

# ---------- 3. Prüfungen werden erkannt ----------
th = sql("select string_agg(id, ',') from (select id from c_theories where active order by id limit 10) x").split(',')
sql(';'.join(f"insert into c_votes(theory_id,user_id,tier) values ('{t}','{A}',3)" for t in th))
check('a_zehn' in tr(A), '10 Theorien untersucht')
qid = sql("select id from d_questions limit 1")
sql(';'.join(f"insert into d_answers(mode,day,qid,user_id,body) values ('endzeit', d_today() - {d}, {qid}, '{A}', 'Antwort Nummer {d}')" for d in range(5)))
check('f_tage' in tr(A), '5 Tagesfragen beantwortet')
sql(f"insert into history(user_id,kind,data) values ('{A}','hilfslieferung','{{}}')")
check('f_hilfe' in tr(A), 'Hilfslieferung geschickt')
belegt = sql("select string_agg(id, ',') from (select id from c_theories where active and expert <= 1 and id not in (select theory_id from c_votes where user_id = '" + A + "') order by id limit 3) x").split(',')
sql(';'.join(f"insert into c_votes(theory_id,user_id,tier) values ('{t}','{A}',0)" for t in belegt))
r = call(A, 'api_o_me'); a = {p['key']: p for p in r['pillars']}['auge']
check(a['done'] == 2 and 'a_belegt' in r['neu'], '3 belegte Behauptungen erkannt, Archiv: 2 von 3')
check(r['neu'] == ['a_belegt'], 'nur neu Erfülltes wird als neu gemeldet')
check(call(A, 'api_o_me')['neu'] == [], 'beim nächsten Öffnen nichts Neues')
G1, G2, G3 = user('Gil'), user('Gus'), user('Gwen')
tg_, eg = sql("select id || ',' || expert from c_theories where active and id not in (select theory_id from c_votes) order by id limit 1").split(',')
eg = int(eg); wrong = (eg + 3) % 6
sql(';'.join(f"insert into c_votes(theory_id,user_id,tier) values ('{tg_}','{g}',{wrong})" for g in (G1, G2)) + f";insert into c_votes(theory_id,user_id,tier) values ('{tg_}','{G3}',{eg})")
check('a_gegen' not in tr(B), 'ohne eigene Einordnung keine Prüfung')
sql(f"insert into c_votes(theory_id,user_id,tier) values ('{tg_}','{B}',{eg})")
check('a_gegen' in tr(B), 'richtig eingeordnet, während die meisten anderen falsch lagen')
# Eine Prüfung bleibt erfüllt, auch wenn die Daten verschwinden
sql(f"delete from c_votes where user_id = '{A}'")
check({'a_zehn', 'a_belegt'} <= tr(A), 'einmal erfüllt bleibt erfüllt')
# Säule voll mit Gutschrift + Prüfungen
sql(f"update o_profile set credit = '{{\"auge\":1}}' where user_id = '{A}'")
check(pil(A)['auge']['done'] == 3 and pil(A)['auge']['pts'] == 1200, 'Gutschrift 1 + 2 Prüfungen = Säule erfüllt')
sql(f"update o_profile set credit = '{{\"auge\":3}}' where user_id = '{A}'")
check(pil(A)['auge']['done'] == 3, 'mehr als 3 zählt nicht doppelt')

# ---------- 4. Einzelspieler-Prüfungen der Endzeit ----------
def run(u, results, path='winter', fell=False):
    sql(f"insert into solo_runs(user_id, deck, idx, results, status, path_id, fell) values ('{u}', '{{}}', {len(results)}, '{json.dumps(results)}', 'done', {('null' if path is None else repr(path))}, {str(fell).lower()})")
ok_ = {'cls': 'ok', 'scls': 'ok', 'r': 0, 'et': 2}
run(B, [ok_] * 4 + [{'cls': 'near', 'scls': 'ok', 'r': 0, 'et': 2}] + [ok_] * 4)
check('e_serie' not in tr(B), '4 perfekte, dann ein Fehler: noch keine Serie')
run(B, [ok_] * 5, path='fieber')
check('e_serie' in tr(B), '5 perfekte Einschätzungen in Folge')
run(C, [ok_] * 11 + [{'cls': 'ok', 'scls': 'ok', 'r': 2, 'et': 5}])
check('e_ruhe' not in tr(C), 'Vollalarm bei einem Mythos: keine ruhige Partie')
run(C, [{'cls': 'off', 'scls': 'off', 'r': 2, 'et': 1}] * 12, path='fieber')
check('e_ruhe' in tr(C), 'ganze Partie ohne unnötigen Vollalarm')
run(C, [ok_] * 12, path='netz', fell=True)
check('e_verlauf' not in tr(C), 'zusammengebrochen zählt nicht als überstanden')
run(C, [ok_] * 12, path='netz')
check('e_verlauf' in tr(C), '3 verschiedene Krisenverläufe überstanden')
check(err(raw, A, "select public.o_trials_calc(auth.uid())") != '', 'Prüfungsberechnung nicht direkt aufrufbar')
print(f'\nAlle {ok} Prüfungen bestanden.')
