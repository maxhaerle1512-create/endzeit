"""Tests für 1.4 „Gemeinsame Weltlage“ (Teil 2): Lageentscheidung als Abstimmung im Mehrspieler.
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
def room(a, b, *more):
    code = call(a, 'api_room_create', {})['code']
    for u in (b,) + more: call(u, 'api_room_join', {'code': code})
    call(a, 'api_room_start', {'code': code})
    sql(f"update rooms set riss_idx = '{{}}' where code = '{code}'")  # ohne Riss, die Abstimmung steht im Mittelpunkt
    return code
def row(code): return j(f"select to_jsonb(x) from rooms x where code = '{code}'")
def st(u, code): return call(u, 'api_room_state', {'code': code})
def setworld(code, w): sql(f"update rooms set world = '{json.dumps(w)}' where code = '{code}'")
def vote(u, code):
    s = st(u, code); tg = target(s['deck'][s['idx']])
    return call(u, 'api_room_vote', {'code': code, 'idx': s['idx'], 't': tg['t'], 's': tg['s'], 'r': 0})
def play(code, *us):
    """eine Akte: alle ordnen ein (deckt auf), dann weiter"""
    for u in us: vote(u, code)
    check_phase = st(us[0], code)['phase']
    assert check_phase == 'reveal', check_phase
    return call(us[0], 'api_room_next', {'code': code, 'idx': st(us[0], code)['idx']})
def decide(u, code, yes, after=None):
    if after is None: after = (st(u, code)['dec'] or {}).get('after')
    return call(u, 'api_room_decide', {'code': code, 'after': after, 'yes': yes})
def secs_left(code): return float(sql(f"select extract(epoch from vote_until - clock_timestamp()) from rooms where code = '{code}'"))
def decq(code, after): return j(f"select to_jsonb(d) from crisis_decisions d where path_id = (select path_id from rooms where code = '{code}') and after = {after}")
def yes_txt(w, yes): return j(f"select to_jsonb(public.world_yes_txt('{json.dumps(w)}', '{json.dumps(yes)}'))")
def apply(w, yes): return {k: max(0, min(3, w[k] + yes.get(k, 0))) for k in w}
def msgs(u, code): return [m['m'] for m in st(u, code)['msgs'] if m['n'] == '🗳 Lage']
def expire(code): sql(f"update rooms set vote_until = clock_timestamp() - interval '5 seconds' where code = '{code}'")

check(j("select public.g_ns()")['dec'] == 15, '15 Sekunden für die Abstimmung')
A, B, C, D = user('Ada'), user('Ben'), user('Cem'), user('Dora')

# ---------- 1. Nach Meldung 3: Abstimmung statt nächster Akte ----------
code = room(A, B, C); rid = row(code)['id']
play(code, A, B, C); play(code, A, B, C)
check(st(A, code)['idx'] == 2 and st(A, code)['phase'] == 'vote' and st(A, code)['dec'] is None, 'nach Meldung 1 und 2 keine Abstimmung')
for u in (A, B, C): vote(u, code)
setworld(code, {'v': 3, 's': 3, 'r': 3})  # nach dem Aufdecken alles voll: das Plus kann nicht mehr steigen
s = call(A, 'api_room_next', {'code': code, 'idx': 2})
d3 = decq(code, 3); w3 = row(code)['world']
check(s['phase'] == 'dec' and s['idx'] == 2 and row(code)['dec_after'] == 3, 'nach Meldung 3: Phase Abstimmung, die Akte bleibt stehen')
check(s['dec']['q'] == d3['q'] and s['dec']['after'] == 3 and s['dec']['yesTxt'] == yes_txt(w3, d3['yes']) and 'bleibt 3' in s['dec']['yesTxt'],
      f"Frage und Ja-Text bei der aktuellen Weltlage: {s['dec']['q']} · {s['dec']['yesTxt']}")
check(14 <= secs_left(code) <= 15 and abs(s['dec']['until'] - s['now'] - 15000) < 1500 and s['voteUntil'] is None, '15 Sekunden Frist, die Uhr der Meldung ist aus')
check(s['dec']['n'] == 0 and s['dec']['of'] == 3 and s['dec']['mine'] is None and not any(p['dv'] for p in s['players']), 'noch keine Stimme: 0 von 3')
check(call(A, 'api_room_next', {'code': code, 'idx': 2}).get('dup') and st(A, code)['phase'] == 'dec', 'nochmal „Weiter“ ändert nichts')
tg = target(s['deck'][2])
check(call(B, 'api_room_vote', {'code': code, 'idx': 2, 't': tg['t'], 's': tg['s']}).get('dup'), 'Einordnen ist während der Abstimmung gesperrt')

# Stimmen: geheim bis zur Auswertung, die erste zählt
s = decide(A, code, True)
check(s['dec']['n'] == 1 and s['dec']['mine'] is True and s['phase'] == 'dec', 'Ada stimmt Ja: 1 von 3, sie sieht ihre Stimme')
sb = st(B, code)
check(sb['dec']['mine'] is None and sb['dec']['n'] == 1 and [p['dv'] for p in sb['players']] == [True, False, False], 'Ben sieht nur, dass Ada abgestimmt hat, nicht wie')
check(decide(A, code, False).get('dup') and st(A, code)['dec']['mine'] is True and st(A, code)['dec']['n'] == 1, 'zweite Stimme von Ada ohne Wirkung')
check(decide(B, code, True, after=7).get('dup') and st(B, code)['dec']['n'] == 1, 'Stimme für eine andere Abstimmung ohne Wirkung')
check('Ungültige Entscheidung' in err(call, B, 'api_room_decide', {'code': code, 'after': 3, 'yes': 'ja'}), 'nur Ja oder Nein')
check('nicht in diesem Raum' in err(decide, D, code, True, 3), 'wer nicht im Raum ist, stimmt nicht ab')
check(call(B, 'api_room_heartbeat', {'code': code})['phase'] == 'dec', 'Lebenszeichen vor Ablauf: Abstimmung läuft weiter')
check(sql("select bool_or(has_table_privilege('authenticated', 'public.room_dec_votes', 'select'))") == 'f', 'Stimmen sind für Browser nicht lesbar')

# Mehrheit Ja (2 von 3)
decide(B, code, True)
s = decide(C, code, False)
wy = apply(w3, d3['yes'])
check(s['phase'] == 'vote' and s['idx'] == 3 and s['dec'] is None and row(code)['dec_after'] is None, 'alle haben abgestimmt: sofort ausgewertet, weiter mit Akte 4')
check(s['world'] == wy and row(code)['world'] == wy, f"Mehrheit Ja: Weltlage {w3} → {wy} (nicht über 3)")
m = f"Lageentscheidung: Ja (2 von 3 Stimmen). {yes_txt(w3, d3['yes'])}."
check(msgs(B, code) == [m], f'Ergebnis im Funkverkehr: {m}')
check(s['decLast']['after'] == 3 and s['decLast']['yes'] is True and s['decLast']['msg'] == m and s['decLast']['before'] == w3, 'das letzte Ergebnis steht im Zustand')
check(29 <= secs_left(code) <= 30 and s['voteUntil'], 'die Uhr von 30 Sekunden läuft neu')
check(decide(A, code, True, after=3).get('dup') and row(code)['world'] == wy, 'späte Stimme nach der Auswertung ohne Wirkung')

# ---------- 2. Nach Meldung 7: Gleichstand, wer offline ist, hält nicht auf ----------
for _ in range(3): play(code, A, B, C)
for u in (A, B, C): vote(u, code)
w7 = row(code)['world']
s = call(A, 'api_room_next', {'code': code, 'idx': 6})
check(s['phase'] == 'dec' and s['dec']['after'] == 7 and s['dec']['q'] == decq(code, 7)['q'], 'nach Meldung 7: die zweite Abstimmung')
sql(f"update room_players set last_seen = now() - interval '1 hour' where room_id = {rid} and user_id = '{C}'")
decide(A, code, True)
s = decide(B, code, False)
check(s['phase'] == 'vote' and s['idx'] == 7 and s['world'] == w7, 'Cem ist offline: 1 zu 1 reicht zum Auswerten, Gleichstand heißt Nein')
check(msgs(A, code)[-1] == 'Lageentscheidung: Gleichstand (1 zu 1), also Nein. Nichts ändert sich.', 'Funkverkehr: Gleichstand')
call(C, 'api_room_heartbeat', {'code': code})

# ---------- 3. Nach Meldung 10: auch im Notfunk, Zeit um ----------
for _ in range(2): play(code, A, B, C)
sql(f"update room_players set hp = 0 where room_id = {rid} and user_id = '{C}'")
for u in (A, B, C): vote(u, code)
w10 = row(code)['world']; d10 = decq(code, 10)
s = call(A, 'api_room_next', {'code': code, 'idx': 9})
check(s['phase'] == 'dec' and s['dec']['after'] == 10, 'nach Meldung 10: die dritte Abstimmung')
s = decide(C, code, True)
check(s['dec']['mine'] is True and s['dec']['n'] == 1, 'Cem ist im Notfunk und stimmt trotzdem ab')
expire(code)
s = decide(B, code, False)
check(s.get('late') and s['phase'] == 'vote' and s['idx'] == 10, 'Zeit um: Bens Stimme kommt zu spät, die Abstimmung wird ausgewertet')
wy = apply(w10, d10['yes'])
check(s['world'] == wy and row(code)['decisions'][-1]['ny'] == 1 and row(code)['decisions'][-1]['nn'] == 0, 'nur Cems Stimme zählt: Ja')
check(msgs(A, code)[-1] == f"Lageentscheidung: Ja (1 von 1 Stimme). {yes_txt(w10, d10['yes'])}.", 'Funkverkehr: Ja mit einer Stimme')
check([x['after'] for x in row(code)['decisions']] == [3, 7, 10], 'drei Abstimmungen in der Partie gespeichert')

# Ende wie bisher, keine Abstimmung mehr
play(code, A, B, C)
sql(f"update rooms set deck = deck[1:idx+1] where id = {rid}")
for u in (A, B, C): vote(u, code)
call(A, 'api_room_next', {'code': code, 'idx': 11})
f = st(A, code)
check(f['status'] == 'ended' and f['final']['world'] == row(code)['world'] and len(f['final']['standings']) == 3, 'Partie endet wie bisher mit der Weltlage am Ende')

# ---------- 4. Nein, keine Stimme, Verlassen ----------
code2 = room(A, B); rid2 = row(code2)['id']
for _ in range(2): play(code2, A, B)
for u in (A, B): vote(u, code2)
w = row(code2)['world']
call(A, 'api_room_next', {'code': code2, 'idx': 2})
decide(A, code2, False)
s = decide(B, code2, False)
check(s['world'] == w and s['phase'] == 'vote' and msgs(A, code2) == ['Lageentscheidung: Nein (0 von 2 Stimmen für Ja). Nichts ändert sich.'], 'Mehrheit Nein: nichts ändert sich')
for _ in range(3): play(code2, A, B)
for u in (A, B): vote(u, code2)
call(A, 'api_room_next', {'code': code2, 'idx': 6})
decide(A, code2, True)
check(st(A, code2)['phase'] == 'dec', 'Ben hat noch nicht abgestimmt')
call(B, 'api_room_leave', {'code': code2})
s = st(A, code2)
check(s['phase'] == 'vote' and s['idx'] == 7 and msgs(A, code2)[-1].startswith('Lageentscheidung: Ja (1 von 1 Stimme).'), 'Ben verlässt die Partie: Adas Stimme entscheidet sofort')
for _ in range(3):
    vote(A, code2)  # Ben ist offline, Ada allein deckt auf
    call(A, 'api_room_next', {'code': code2, 'idx': st(A, code2)['idx']})
check(st(A, code2)['phase'] == 'dec' and st(A, code2)['dec']['after'] == 10, 'nach Meldung 10 auch mit nur einem Spieler online')
w = row(code2)['world']
check(call(A, 'api_room_heartbeat', {'code': code2})['phase'] == 'dec', 'ohne Stimme und vor Ablauf wird nicht ausgewertet')
expire(code2)
s = call(A, 'api_room_heartbeat', {'code': code2})
check(s['phase'] == 'vote' and s['idx'] == 10 and s['world'] == w, 'Zeit um ohne Stimme: Lebenszeichen wertet aus, Nein')
check(msgs(A, code2)[-1] == 'Lageentscheidung: Niemand hat abgestimmt, also Nein. Nichts ändert sich.', 'Funkverkehr: niemand hat abgestimmt')

# ---------- 5. Keine Abstimmung: ohne Weltlage, Partie schon entschieden ----------
code3 = room(A, B)
sql(f"update rooms set world = null where code = '{code3}'")
for _ in range(3): s = play(code3, A, B)
check(s['phase'] == 'vote' and s['idx'] == 3 and s['dec'] is None and row(code3)['dec_after'] is None, 'Partie ohne Weltlage (vor 1.4): keine Abstimmung')
code4 = room(A, B)
sql(f"update rooms set deck = deck[1:3] where code = '{code4}'")
for _ in range(2): play(code4, A, B)
s = play(code4, A, B)
check(s['status'] == 'ended' and row(code4)['dec_after'] is None and row(code4)['decisions'] == [], 'nach der letzten Meldung: Ende statt Abstimmung')

# ---------- 6. Rechte ----------
for fn in ('room_dec_view', 'room_dec_close'):
    check(sql(f"select bool_or(has_function_privilege('authenticated', p.oid, 'execute')) from pg_proc p where proname = '{fn}' and pronamespace = 'public'::regnamespace") == 'f', f'{fn} ist für Browser nicht aufrufbar')
check(sql("select bool_or(has_function_privilege('authenticated', p.oid, 'execute')) from pg_proc p where proname = 'api_room_decide' and pronamespace = 'public'::regnamespace") == 't', 'api_room_decide ist aufrufbar')

print(f'\nALLE {ok} PRÜFUNGEN GRÜN')
