"""Tests für 1.4 „Gemeinsame Weltlage“ (Teil 1): Krisenverlauf und gemeinsame Weltlage im Mehrspieler.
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
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a, **kw):
    try: fn(*a, **kw); return ''
    except RuntimeError as e: return str(e)

def target(card): return j(f"select public.card_target('{card}')")
def room(a, b, *more, riss=False):
    code = call(a, 'api_room_create', {})['code']
    for u in (b,) + more: call(u, 'api_room_join', {'code': code})
    call(a, 'api_room_start', {'code': code})
    if not riss: sql(f"update rooms set riss_idx = '{{}}' where code = '{code}'")  # Regeln ohne Riss prüfen
    return code
def row(code): return j(f"select to_jsonb(x) from rooms x where code = '{code}'")
def st(u, code): return call(u, 'api_room_state', {'code': code})
def res(rv, who): return next(x for x in rv['results'] if x['id'] == who)
def setcard(code, card): sql(f"update rooms set deck[idx+1] = '{card}' where code = '{code}'")
def setworld(code, w): sql(f"update rooms set world = '{json.dumps(w)}' where code = '{code}'")
def vote(u, code, card, r=0):
    tg = target(card)
    return call(u, 'api_room_vote', {'code': code, 'idx': st(u, code)['idx'], 't': tg['t'], 's': tg['s'], 'r': r})
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def nxt(u, code): call(u, 'api_room_next', {'code': code, 'idx': st(u, code)['idx']}); dec_weiter(code)
def leave_all(code, *us):
    sql(f"update rooms set status = 'ended' where code = '{code}'")

GW = j("select public.g_world()")
FOLGE = GW['folge']
# eine echte Gefahr (S bis C) mit Folge für den Strom, eine harmlose Akte (D oder F)
STROM = sql("select id from cards c where (public.card_target(c.id)->>'t')::int <= 3 and public.card_target(c.id)->>'ty' in ('cyber','kosmos') order by id limit 2").split('\n')
HARMLOS = sql("select id from cards c where (public.card_target(c.id)->>'t')::int >= 4 order by id limit 2").split('\n')
VERS = sql("select id from cards c where (public.card_target(c.id)->>'t')::int <= 3 and public.card_target(c.id)->>'ty' in ('klima','bio') order by id limit 1")
check(len(STROM) == 2 and len(HARMLOS) == 2 and VERS, 'Testakten gefunden')

# ---------- 1. Start: Krisenverlauf und Weltlage ----------
check(j("select public.g_ns()")['secs'] == 30, '30 Sekunden pro Meldung')
A, B, C = user('Ada'), user('Ben'), user('Cem')
code0 = call(A, 'api_room_create', {})['code']; call(B, 'api_room_join', {'code': code0})
lob = st(A, code0)
check(lob['world'] is None and lob['path'] is None, 'im Warteraum gibt es noch keine Weltlage und keinen Verlauf')
call(A, 'api_room_start', {'code': code0})
r0 = row(code0); s0 = st(B, code0)
check(r0['path_id'] in ('winter', 'fieber', 'netz') and r0['world'] == {'v': 2, 's': 2, 'r': 2}, f"Start: Krisenverlauf {r0['path_id']}, Weltlage 2 / 2 / 2")
slots = j(f"select jsonb_agg(jsonb_build_array(pos, card_id)) from crisis_slots where path_id = '{r0['path_id']}'")
check(len(r0['deck']) == 12 and all([k + 1, c] in slots for k, c in enumerate(r0['deck'])), 'jede Akte gehört an ihren Platz im Verlauf')
check(s0['world'] == r0['world'] and s0['path']['name'] and len(s0['path']['phases']) == 12 and s0['path']['phases'][0] == 'Frühwarnung', 'alle sehen Weltlage, Name und Abschnitte des Verlaufs')
check(sql(f"select count(*) from history where kind = 'partie_start' and data->>'verlauf' = '{r0['path_id']}'") == '2', 'die Historie merkt sich den Verlauf')
check(sql("select count(*) from crisis_paths where hidden") == '1', 'es gibt einen versteckten Verlauf (die letzte Nacht)')

# nie die letzte Nacht, nicht zweimal hintereinander derselbe Verlauf (vom Spielleiter aus gesehen); Riss passt zum Verlauf
seen = {r0['path_id']}; last = r0['path_id']; decks = [r0['deck']]; leave_all(code0)
for _ in range(20):  # bis alle drei Verläufe vorkamen (Zufall), höchstens 20 Räume
    if seen == {'winter', 'fieber', 'netz'} and _ >= 4: break
    c = room(A, B, riss=True); r = row(c)
    check(r['path_id'] != last and r['path_id'] in ('winter', 'fieber', 'netz'), f"neuer Raum: {r['path_id']} (nicht wieder {last}, nie die letzte Nacht)")
    ri = r['riss_idx']
    ok_pos = [int(x) for x in sql(f"select distinct pos from crisis_slots cs where path_id = '{r['path_id']}' and pos >= 2 and exists (select 1 from riss_variants rv where rv.card_id = cs.card_id)").split('\n')]
    lo, hi = (1, 1) if r['path_id'] == 'fieber' else (2, 3)
    check(lo <= len(ri) <= hi and all(i + 1 in ok_pos for i in ri) and all(sql(f"select count(*) from riss_variants where card_id = '{r['deck'][i]}'") != '0' for i in ri),
          f"Riss im Verlauf {r['path_id']}: {len(ri)}× nur an passenden Plätzen, dort liegt eine Akte mit Fassungen")
    check(len(set(r['deck'])) == 12 and all([k + 1, cd] in j(f"select jsonb_agg(jsonb_build_array(pos, card_id)) from crisis_slots where path_id = '{r['path_id']}'") for k, cd in enumerate(r['deck'])), 'auch mit Riss bleibt jede Akte an ihrem Platz')
    recent = set(decks[-1]) | set(decks[-2] if len(decks) > 1 else [])
    alts = j(f"select jsonb_object_agg(pos, cs) from (select pos, jsonb_agg(card_id) cs from crisis_slots where path_id = '{r['path_id']}' group by pos) z")
    check(all(r['deck'][k] not in recent for k in range(12) if k not in ri and any(x not in recent for x in alts[str(k + 1)])),
          'je Platz eine Akte, die die beiden zuletzt nicht hatten (wenn es eine gibt)')
    seen.add(r['path_id']); last = r['path_id']; decks.append(r['deck']); leave_all(c)
check(seen == {'winter', 'fieber', 'netz'}, 'alle drei Verläufe kommen vor')

# ---------- 2. Gemeinsame Folge ----------
code = room(A, B, C); rid = row(code)['id']
fk = FOLGE[target(STROM[0])['ty']]
setcard(code, STROM[0]); vote(A, code, STROM[0], 0); vote(B, code, STROM[0], 0); vote(C, code, STROM[0], 1)
rv = st(A, code)['reveal']
check(rv['wl'] == {'folge': {'k': fk, 'name': GW['names'][fk], 'd': -1, 'to': 1, 'n': 2, 'of': 3}} and rv['world'][fk] == 1, '2 von 3 im Normalbetrieb bei echter Gefahr: der passende Wert sinkt für alle um 1')
check(all(st(u, code)['world'][fk] == 1 for u in (A, B, C)) and row(code)['world'][fk] == 1, 'alle sehen die neue Weltlage')
nxt(A, code)
setcard(code, STROM[1]); vote(A, code, STROM[1], 0); vote(B, code, STROM[1], 1); vote(C, code, STROM[1], 2)
rv = st(A, code)['reveal']; fk1 = FOLGE[target(STROM[1])['ty']]
check(rv['wl'] == {'hold': {'k': fk1, 'name': GW['names'][fk1], 'n': 2, 'of': 3}} and rv['world'] == row(code)['world'] and rv['world'][fk] == 1, 'nur 1 von 3 im Normalbetrieb: Weltlage hält')
nxt(A, code)
setcard(code, HARMLOS[0]); vote(A, code, HARMLOS[0], 2); vote(B, code, HARMLOS[0], 2); vote(C, code, HARMLOS[0], 0)
rv = st(A, code)['reveal']
check(rv['wl'] == {'calm': {'k': 'r', 'name': 'Ruhe', 'd': -1, 'to': 1, 'n': 2, 'of': 3}} and rv['world']['r'] == 1, '2 von 3 geben Vollalarm bei einer harmlosen Akte: die Ruhe sinkt')
nxt(A, code)
setcard(code, HARMLOS[1]); vote(A, code, HARMLOS[1], 2); vote(B, code, HARMLOS[1], 0); vote(C, code, HARMLOS[1], 1)
rv = st(A, code)['reveal']
check(rv['wl'] is None and rv['world']['r'] == 1, '1 von 3 gibt Vollalarm bei harmloser Akte: nichts passiert')
nxt(A, code)

# Notfunk und wer nicht einordnet, zählen nicht mit
w0 = row(code)['world']
sql(f"update room_players set hp = 0 where room_id = {rid} and user_id = '{C}'")
setcard(code, VERS); vote(A, code, VERS, 1); vote(C, code, VERS, 0)
check(st(A, code)['phase'] == 'vote', 'Ben hat noch nicht eingeordnet')
call(A, 'api_room_reveal', {'code': code, 'idx': st(A, code)['idx']})
rv = st(A, code)['reveal']; fv = FOLGE[target(VERS)['ty']]
check(rv['wl'] == {'hold': {'k': fv, 'name': GW['names'][fv], 'n': 1, 'of': 1}} and rv['world'] == w0, 'Notfunk (Cem) und wer nicht eingeordnet hat (Ben) zählen nicht: 1 von 1 vorbereitet, Weltlage hält')
nxt(A, code)
setcard(code, VERS); vote(A, code, VERS, 0); vote(B, code, VERS, 1); vote(C, code, VERS, 0)
rv = st(A, code)['reveal']
check(rv['wl']['folge']['n'] == 1 and rv['wl']['folge']['of'] == 2 and rv['world'][fv] == w0[fv] - 1, 'Gleichstand (1 von 2 im Normalbetrieb) reicht: der Wert sinkt')
nxt(A, code)
sql(f"update room_players set hp = 150 where room_id = {rid} and user_id = '{C}'")

# nicht unter 0
setworld(code, {'v': 0, 's': 0, 'r': 0})
setcard(code, STROM[0]); vote(A, code, STROM[0], 0); vote(B, code, STROM[0], 0); vote(C, code, STROM[0], 0)
rv = st(A, code)['reveal']
check(rv['world'] == {'v': 0, 's': 0, 'r': 0} and rv['wl'] is None, 'Werte fallen nicht unter 0 (dann keine Meldung)')
nxt(A, code)

# ---------- 3. Kosten nach der Weltlage ----------
setworld(code, {'v': 0, 's': 2, 'r': 0})
sql(f"update room_players set energy = 2 where room_id = {rid} and user_id = '{A}'; update room_players set energy = 4 where room_id = {rid} and user_id = '{B}'; update room_players set energy = 16 where room_id = {rid} and user_id = '{C}'")
setcard(code, STROM[0])
check('Nicht genug Energie' in err(vote, A, code, STROM[0], 1) and 'Nicht genug Energie' in err(vote, B, code, STROM[0], 2), 'Versorgung 0: Vorsorge kostet 3; Ruhe 0: Vollalarm kostet 5')
sql(f"update room_players set energy = 3 where room_id = {rid} and user_id = '{A}'; update room_players set energy = 5 where room_id = {rid} and user_id = '{B}'")
vote(A, code, STROM[0], 1); vote(B, code, STROM[0], 2); vote(C, code, STROM[0], 1)
rv = st(A, code)['reveal']
check(res(rv, A)['cost'] == 3 and res(rv, B)['cost'] == 5 and res(rv, C)['cost'] == 3, 'beim Aufdecken werden 3 und 5 Energie abgezogen, für alle gleich')
nxt(A, code)

# ---------- 4. Partien ohne Weltlage (liefen schon beim Einspielen) ----------
sql(f"update rooms set world = null where id = {rid}")
sql(f"update room_players set energy = 2 where room_id = {rid} and user_id = '{A}'")
setcard(code, STROM[0]); vote(A, code, STROM[0], 1); vote(B, code, STROM[0], 0); vote(C, code, STROM[0], 0)
rv = st(A, code)['reveal']
check(res(rv, A)['cost'] == 2 and rv['wl'] is None and rv['world'] is None and st(A, code)['world'] is None, 'ohne Weltlage: alte Kosten, keine Folgen')
nxt(A, code)

# ---------- 5. Ende ----------
setworld(code, {'v': 1, 's': 0, 'r': 2})
sql(f"update rooms set deck = deck[1:idx+1] where id = {rid}")
card = row(code)['deck'][-1]
vote(A, code, card, 0); vote(B, code, card, 0); vote(C, code, card, 0)
wend = row(code)['world']
nxt(A, code)
f = st(A, code)['final']
check(st(A, code)['status'] == 'ended' and f['world'] == wend and f['path'] == j(f"select to_jsonb(name) from crisis_paths where id = '{row(code)['path_id']}'"), 'Endstand zeigt die Weltlage am Ende und den Verlauf')
check(len(f['standings']) == 3 and all('earn' in x for x in f['standings']), 'Belohnung wie bisher')

# ---------- 6. Rechte ----------
for fn in ('room_cost', 'path_info', 'room_riss_setup', 'room_riss_setup_base'):
    check(sql(f"select bool_or(has_function_privilege('authenticated', p.oid, 'execute')) from pg_proc p where proname = '{fn}' and pronamespace = 'public'::regnamespace") == 'f', f'{fn} ist für Browser nicht aufrufbar')

print(f'\nALLE {ok} PRÜFUNGEN GRÜN')
