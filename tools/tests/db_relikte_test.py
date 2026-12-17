"""Tests für Version 1.2 „Ein Bunker“ (Teil 1, Migration 20): Relikte statt Licht und Indizien.
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, pathlib
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
ROOT = pathlib.Path(__file__).resolve().parents[2]
MIG = ROOT / 'supabase' / 'migrations' / '20261225000001_relikte.sql'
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
def ind(u): return int(sql(f"select coalesce((select indizien from c_profile where user_id='{u}'),0)"))

# ---------- 1. Einmalige Umrechnung 1:1 (Migration noch einmal auf Altstände anwenden) ----------
A, B, C = user('Ada'), user('Ben'), user('Cem')
sql(f"alter table c_profile disable trigger c_profile_relikte; alter table c_profile disable trigger c_profile_relikte_neu; "
    f"insert into s_profile(user_id, licht) values ('{A}', 120); insert into c_profile(user_id, indizien) values ('{A}', 80); "
    f"insert into c_profile(user_id, indizien) values ('{B}', 55); "
    f"insert into s_profile(user_id, licht) values ('{C}', 40); "
    f"alter table c_profile enable trigger c_profile_relikte; alter table c_profile enable trigger c_profile_relikte_neu;")
check(ind(A) == 80 and ind(B) == 55, 'Altstände mit Indizien angelegt')
sql(MIG.read_text(encoding='utf8'))
check(rel(A) == 200 and ind(A) == 0, 'Licht 120 + Indizien 80 = 200 Relikte')
check(rel(B) == 55 and ind(B) == 0, 'nur Indizien (55): Kammer des Erwachens wird angelegt, 55 Relikte')
check(rel(C) == 40, 'nur Licht (40): bleibt 40 Relikte')
h = json.loads(sql(f"select data from history where user_id='{A}' and kind='relikte_umrechnung'"))
check(h == {'licht': 120, 'indizien': 80, 'relikte': 200}, 'Umrechnung steht im Verlauf')
sql(MIG.read_text(encoding='utf8'))
check(rel(A) == 200 and rel(B) == 55 and int(sql(f"select count(*) from history where user_id='{A}' and kind='relikte_umrechnung'")) == 1, 'zweites Einspielen rechnet nichts doppelt')

# ---------- 2. Ein Guthaben in beiden Kammern ----------
sp, cp = call(A, 'api_sp_me'), call(A, 'api_c_me')
check(sp['relikte'] == sp['licht'] == 200 and cp['relikte'] == cp['indizien'] == 200, 'beide Kammern zeigen 200 Relikte')
sql(f"update c_profile set indizien = indizien + 30 where user_id='{A}'")
check(rel(A) == 230 and ind(A) == 0, 'Indizien-Gutschrift (+30) landet als Relikte')
D = user('Dia'); sql(f"insert into c_profile(user_id, indizien) values ('{D}', 12)")
check(rel(D) == 12 and ind(D) == 0, 'Gutschrift beim Anlegen des Profils landet auch als Relikte')
sql(f"insert into c_profile(user_id, indizien) values ('{D}', 500) on conflict do nothing")
check(rel(D) == 12, 'verworfenes Einfügen (Profil gibt es schon) schreibt nichts gut')
sql(f"update c_profile set indizien = 0 where user_id='{A}'")
check(rel(A) == 230, 'Zurücksetzen nimmt keine Relikte weg')

# ---------- 3. Läden bezahlen mit Relikten ----------
s = call(A, 'api_c_shop', {'act': 'buy', 'id': 'monitor', 'expect': 0})
check(s['lvl']['monitor'] == 1 and s['relikte'] == 200 and rel(A) == 200, 'Auge-Kauf (30) zieht vom gemeinsamen Guthaben ab')
check(call(A, 'api_sp_me')['licht'] == 200, 'die Kammer des Erwachens sieht den Abzug sofort')
s = call(A, 'api_sp_shop', {'act': 'buy', 'id': 'ring'})
check(s['lvl']['ring'] == 1 and s['relikte'] == 175 and call(A, 'api_c_me')['relikte'] == 175, 'Erwachen-Kauf (25) zieht vom selben Guthaben ab')
check(call(A, 'api_c_shop', {'act': 'buy', 'id': 'monitor', 'expect': 0}).get('dup') and rel(A) == 175, 'Doppelkauf kostet nichts')
sql(f"update s_profile set licht = 10 where user_id='{A}'")
check('Nicht genug Relikte' in err(call, A, 'api_c_shop', {'act': 'buy', 'id': 'monitor', 'expect': 1}), 'Auge: „Nicht genug Relikte“')
check('Nicht genug Relikte' in err(call, A, 'api_sp_shop', {'act': 'buy', 'id': 'ring'}), 'Erwachen: „Nicht genug Relikte“')
check(rel(A) == 10 and call(A, 'api_c_me')['lvl']['monitor'] == 1, 'abgelehnter Kauf ändert nichts')

# ---------- 4. Einzelspieler im Auge schreibt Relikte gut ----------
E = user('Eli'); g = call(E, 'api_c_solo_start'); run = g['run']
for k in range(10):
    t = call(E, 'api_c_solo_state', {'run': run})['theory']['id']; e2 = int(sql(f"select expert from c_theories where id='{t}'"))
    last = call(E, 'api_c_solo_answer', {'run': run, 'pos': k, 'tier': e2})
check(last['indizien'] > 0 and rel(E) == last['indizien'] and ind(E) == 0, f"Auge-Einzelspieler: {last['indizien']} Relikte gutgeschrieben")

# ---------- 5. Kein direkter Zugriff ----------
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;\n")
check(err(raw, A, "select public.relikte_of(auth.uid())") != '', 'Hilfsfunktion nicht direkt aufrufbar')
check(err(raw, A, "update s_profile set licht = 99999") != '', 'Relikte nicht direkt veränderbar')
print(f'\nAlle {ok} Prüfungen bestanden.')
