"""Tests für Version 1.2 „Ein Bunker“ (Teil 2, Migration 21): Archiv mit getrennter Faktenlage.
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
def ex(t): return int(sql(f"select expert from c_theories where id='{t}'"))
A = user('Ana')

# ---------- 1. Einzelspieler: nur die Faktenlage zählt ----------
g = call(A, 'api_c_solo_start'); t = g['theory']['id']; e = ex(t); far = 0 if e >= 3 else 5
voters = [user(f'V{i}') for i in range(22)]
sql(';'.join(f"insert into c_profile(user_id) values ('{u}') on conflict do nothing; insert into c_votes(theory_id,user_id,tier) values ('{t}','{u}',{far})" for u in voters))
r = call(A, 'api_c_solo_answer', {'run': g['run'], 'pos': 0, 'tier': e})['result']
check(r['pts'] == 100 and r['dist'] == 0, f'Faktenlage getroffen = 100 Punkte, obwohl 22 andere „{far}“ sagen')
check(r['gdist'] == abs(e - far) and r['theory']['comm']['n'] == 22, f"Abstand zur Gruppe ({r['gdist']}) wird getrennt gezeigt")
t2 = call(A, 'api_c_solo_state', {'run': g['run']})['theory']['id']; e2 = ex(t2)
sql(';'.join(f"insert into c_votes(theory_id,user_id,tier) values ('{t2}','{u}',{(e2 + 3) % 6})" for u in voters))
r = call(A, 'api_c_solo_answer', {'run': g['run'], 'pos': 1, 'tier': (e2 + 3) % 6})['result']
check(r['pts'] == 0 and r['gdist'] == 0, 'mit der Gruppe einig, aber 3 Stufen neben der Faktenlage: 0 Punkte')
st = call(A, 'api_c_solo_answer', {'run': g['run'], 'tier': 0})
check(st.get('dup') and st['pos'] == 2, 'Antwort ohne Position wird nicht gewertet')

# ---------- 2. Gruppe: zwei Auszeichnungen ----------
B, C, D = user('Bea'), user('Cem'), user('Dan')
code = call(A, 'api_sp_create', {'mode': 'auge'})['code']
for u in (B, C, D): call(u, 'api_sp_join', {'code': code})
call(A, 'api_sp_start', {'code': code, 'target': 9})
s = call(A, 'api_sp_state', {'code': code}); j = s['judge']; w = [u for u in (A, B, C, D) if u != j]
th = sql(f"select cdeck[1] from s_rooms where code='{code}'"); e = ex(th)
tiers = [e, e, (e + 3) % 6]
for u, tr in zip(w, tiers): call(u, 'api_sp_answer', {'code': code, 'round': 0, 'tier': tr, 'text': 'Begründung aus den Akten'})
s = call(j, 'api_sp_state', {'code': code}); far_tok = [x['tok'] for x in s['answers'] if x['tier'] == (e + 3) % 6][0]
call(j, 'api_sp_pick', {'code': code, 'round': 0, 'tok': far_tok})
rv = call(A, 'api_sp_state', {'code': code})['reveal']
names = {u: n for u, n in zip((A, B, C, D), ('Ana', 'Bea', 'Cem', 'Dan'))}
check(sorted(rv['aim']) == sorted(names[u] for u in w[:2]), f"treffendste Einordnung: beide Treffer ({', '.join(rv['aim'])})")
check([x['aim'] for x in rv['answers'] if x['id'] == w[2]] == [False] and all(x['aim'] for x in rv['answers'] if x['id'] in w[:2]), 'Markierung an den Antworten stimmt')
sc = {x['id']: x['score'] for x in call(A, 'api_sp_state', {'code': code})['players']}
check(sc[w[0]] == 1 and sc[w[1]] == 1 and sc[w[2]] == 1 and sc[j] == 0, 'je +1 Punkt: zwei für die Einordnung, einer für die beste Begründung')
sql(f"update s_rooms set deadline = now() - interval '10 seconds' where code='{code}'"); call(A, 'api_sp_state', {'code': code})
s = call(A, 'api_sp_state', {'code': code}); j = s['judge']; w = [u for u in (A, B, C, D) if u != j]
e = ex(sql(f"select cdeck[2] from s_rooms where code='{code}'"))
for u in w: call(u, 'api_sp_answer', {'code': code, 'round': 1, 'tier': (e + 3) % 6, 'text': 'weit daneben'})
s = call(j, 'api_sp_state', {'code': code}); call(j, 'api_sp_pick', {'code': code, 'round': 1, 'tok': s['answers'][0]['tok']})
rv = call(A, 'api_sp_state', {'code': code})['reveal']
check(all(x['win'] in (True, False) for x in rv['answers']), 'beste Begründung ist immer ja oder nein')
check(rv['aim'] == [] and not any(x['aim'] for x in rv['answers']), 'alle mehr als eine Stufe daneben: keine Auszeichnung für die Einordnung')
print(f'\nAlle {ok} Prüfungen bestanden.')
