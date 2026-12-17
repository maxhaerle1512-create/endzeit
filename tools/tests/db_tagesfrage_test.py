"""Tests für Version 1.2 „Ein Bunker“ (Teil 3, Migration 22): kurzes Erwachen und eine Tagesfrage.
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, pathlib
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
ROOT = pathlib.Path(__file__).resolve().parents[2]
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
A, B, C, D = user('Ana'), user('Bea'), user('Cem'), user('Dan')

# ---------- 1. Erwachen: Standard ein Durchgang, lang zwei ----------
code = call(A, 'api_sp_create', {})['code']
for u in (B, C, D): call(u, 'api_sp_join', {'code': code})
st = call(A, 'api_sp_start', {'code': code})
check(st['rounds'] == 4, f"Standard: 4 Spieler, jeder einmal Beurteiler = {st['rounds']} Runden")
judges = sql(f"select judges from s_rooms where code='{code}'").strip('{}').split(',')
check(len(set(judges)) == 4, 'jeder ist genau einmal Beurteiler')
E, F, G = user('Eli'), user('Fay'), user('Gus')
code2 = call(E, 'api_sp_create', {})['code']
for u in (F, G): call(u, 'api_sp_join', {'code': code2})
check(call(E, 'api_sp_start', {'code': code2, 'long': True})['rounds'] == 6, 'lange Variante: 3 Spieler × 2 Durchgänge = 6 Runden')
code3 = call(A, 'api_sp_create', {'mode': 'auge'})['code']
for u in (B, C): call(u, 'api_sp_join', {'code': code3})
check(call(A, 'api_sp_start', {'code': code3, 'long': True, 'target': 2})['rounds'] == 9, 'das Auge bleibt unverändert (bis zu 3 Durchgänge)')

# ---------- 2. Eine Tagesfrage, Thema wechselt täglich ----------
th = [sql(f"select d_theme(date '2026-01-01' + {k})") for k in range(6)]
check(th == ['endzeit', 'erwachen', 'auge'] * 2, f'Thema reihum: {th[:3]}')
check(sql("select d_theme(date '2025-12-31')") == 'auge', 'auch vor dem Startdatum gültig')
today = sql("select d_theme(d_today())")
ts = {m: call(A, 'api_d_today', {'mode': m}) for m in ('endzeit', 'erwachen', 'auge')}
check(len({t['q'] for t in ts.values()}) == 1 and all(t['mode'] == today for t in ts.values()), f'alle drei Kästchen zeigen dieselbe Frage (Thema heute: {today})')
call(A, 'api_d_answer', {'mode': 'auge', 'text': 'Meine Antwort auf die Frage des Tages.'})
check(call(A, 'api_d_today', {'mode': 'endzeit'})['mine'] is not None, 'wer in einem Modus antwortet, hat überall geantwortet')
check(call(B, 'api_d_today', {'mode': 'erwachen'})['count'] == 1, 'alle sehen dieselbe Zahl an Antworten')
call(B, 'api_d_answer', {'mode': 'endzeit', 'text': 'Noch eine Antwort für heute.'})
check(len(call(A, 'api_d_feed', {'mode': 'erwachen'})['items']) == 2, 'ein gemeinsamer Antwort-Strom')
# „Gestern vorn“ kommt aus dem Thema von gestern
y = sql("select d_theme(d_today() - 1)")
qy = sql(f"select (d_question('{y}', d_today() - 1)).id")
sql(f"insert into d_answers (mode, day, qid, user_id, body, likes) values ('{y}', d_today() - 1, {qy}, '{C}', 'Beste Antwort von gestern', 4)")
check(call(D, 'api_d_today', {'mode': 'auge'})['best']['text'] == 'Beste Antwort von gestern', f'„Gestern vorn“ zeigt die Antwort zum Thema von gestern ({y})')
check(err(call, A, 'api_d_today', {'mode': 'bunker'}) != '', 'unbekannter Modus wird weiter abgelehnt')
check(err(call, A, 'api_d_today', {}) != '', 'ohne Modus wird abgelehnt')
ids = [int(sql(f"select (d_question('erwachen', date '2026-01-02' + {3*k})).id")) for k in range(40)]
n = int(sql("select count(*) from d_questions where mode='erwachen' and active"))
check(len(set(ids[:n])) == min(n, 40), f'an Erwachen-Tagen kommen alle {n} Fragen reihum dran')
check(sql("select (d_question('auge', date '2025-12-31')).id is not null") == 't', 'Frage auch vor dem Startdatum')
H, I, J = user('Hal'), user('Ida'), user('Jon')
code4 = call(H, 'api_sp_create', {'mode': 'auge'})['code']
for u in (I, J): call(u, 'api_sp_join', {'code': code4})
check(call(H, 'api_sp_start', {'code': code4, 'long': 'quatsch', 'target': 2})['status'] == 'playing', 'unsinniger Wert für „lang“ stört nicht')
print(f'\nAlle {ok} Prüfungen bestanden.')
