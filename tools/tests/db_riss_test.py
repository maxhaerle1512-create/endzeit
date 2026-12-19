"""Tests für Version 1.0 „Nachtschicht“ (Teil 2, Migration 15): Der Riss – veränderte Fassungen, Funkphase,
Faktencheck, Verdacht, Korrektur und Wertung. Vorher tools/reset_local_db.sh ausführen."""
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

def room(a, b, *more, **opt):
    code = call(a, 'api_room_create', opt)['code']
    for u in (b,) + more: call(u, 'api_room_join', {'code': code})
    call(a, 'api_room_start', {'code': code}); return code
def st(u, code): return call(u, 'api_room_state', {'code': code})
def res(rv, who): return next(x for x in rv['results'] if x['id'] == who)
def rid(code): return sql(f"select id from rooms where code = '{code}'")
def riss_here(code, card, holders):
    """aktuelle Meldung zum Riss machen: card, holders = {uid: v}"""
    r = rid(code)
    sql(f"update rooms set deck[idx+1] = '{card}', riss_idx = array[idx] where id = {r}; delete from room_riss where room_id = {r};")
    for u, v in holders.items(): sql(f"insert into room_riss (room_id, idx, user_id, v) select id, idx, '{u}', {v} from rooms where id = {r}")
def vt(u, code, t, s, r=0): return call(u, 'api_room_vote', {'code': code, 'idx': st(u, code)['idx'], 't': t, 's': s, 'r': r})
def act(u, code, a, **kw):
    # langsame Testläufe: alle im Raum gelten als online (sonst deckt der Server ohne die „Abwesenden“ auf)
    sql(f"update room_players set last_seen = now() where room_id = (select id from rooms where code = '{code}')")
    return call(u, 'api_room_riss', dict(code=code, idx=st(u, code)['idx'], act=a, **kw))
def decide_now(code): sql(f"update rooms set vote_until = clock_timestamp() + interval '9 seconds' where code = '{code}'")
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def nxt(u, code): call(u, 'api_room_next', {'code': code, 'idx': st(u, code)['idx']}); dec_weiter(code)
def V(card, v): return j(f"select to_jsonb(x) from riss_variants x where card_id = '{card}' and v = {v}")

RS = j("select public.g_ns()->'riss'")
check(RS == {'min': 2, 'max': 3, 'funk': 30, 'decide': 10, 'checks': 2, 'own': 50, 'other': 30, 'fix': 20, 'false': -15}, 'Riss-Werte wie im Konzept')
check(sql("select count(*) from riss_variants where v > 0") == '24' and sql("select count(distinct card_id) from riss_variants") == '12', '24 freigegebene Fassungen für 12 Akten')

# ---------- 1. Verteilung beim Start ----------
A, B, C = user('Ada'), user('Ben'), user('Cem')
for _ in range(4):
    code = room(A, B)
    r = j(f"select to_jsonb(x) from rooms x where code = '{code}'")
    ri = r['riss_idx']; lo, hi = (1, 1) if r['path_id'] == 'fieber' else (2, 3)  # seit 1.4: Fieberjahr hat nur einen Platz mit Fassungen
    check(lo <= len(ri) <= hi and 0 not in ri and len(set(r['deck'])) == len(r['deck']) == 12, f"Start ({r['path_id']}): {len(ri)} Riss-Meldungen, nie die erste, keine Akte doppelt")
    check(all(sql(f"select count(*) from riss_variants where v > 0 and card_id = '{r['deck'][i]}'") == '2' for i in ri), 'an jeder Riss-Stelle liegt eine Akte mit Fassungen')
    check(all(sql(f"select count(*) from room_riss where room_id = {r['id']} and idx = {i}") in ('1', '2') for i in ri) and sql(f"select count(*) from room_riss where room_id = {r['id']} and not (idx = any(array{ri}::int[]))") == '0', 'mindestens einer bekommt eine veränderte Fassung, nur an Riss-Stellen')
    call(A, 'api_room_leave', {'code': code}); call(B, 'api_room_leave', {'code': code})
code = room(A, B, C); r = rid(code)
check(all(1 <= int(n) <= 3 for n in sql(f"select count(*) from room_riss where room_id = {r} group by idx").split('\n')), 'zu dritt: an jeder Riss-Stelle mindestens einer mit veränderter Fassung')

# ---------- 2. Geheim: jeder sieht nur seine Fassung ----------
riss_here(code, 'sonne', {B: 1})
sa, sb = st(A, code), st(B, code)
check(sb['myText'] == V('sonne', 1)['body'] and sa['myText'] == V('sonne', 0)['body'], 'Ben bekommt den veränderten Text, Ada den echten: beide gleich beliefert')
check(not sa['riss'] and not sb['riss'] and 'why' not in json.dumps(sb) and sb.get('funkUntil') is None, 'während der Einordnung verrät nichts, dass es ein Riss ist')
check('permission denied' in err(sql, "begin; set local role authenticated; select * from riss_variants; commit;") and
      'permission denied' in err(sql, "begin; set local role authenticated; select * from room_riss; commit;"), 'Fassungen und Verteilung sind für Browser nicht lesbar')

# ---------- 3. Funkphase ----------
real = j("select public.card_target('sonne')"); v1 = V('sonne', 1)
vt(A, code, real['t'], real['s'], r=1); vt(B, code, v1['tier'], v1['s'], r=0)
check(st(A, code)['phase'] == 'vote', 'Cem fehlt noch: weiter Einordnung')
vt(C, code, 5, 6, r=0)
s = st(A, code)
check(s['phase'] == 'funk' and s['riss'] and 38000 <= s['funkUntil'] - s['now'] <= 40500, 'alle haben eingeordnet: Funkphase, 40 Sekunden (30 Funk + 10 Entscheidung)')
check(any('Riss in der Leitung' in m['m'] for m in s['msgs']), 'Funk meldet den Riss')
check(all(p.get('t') is None for p in s['players']) and sql(f"select count(*) from room_players where room_id={r} and vote_t is not null") == '0', 'Einordnungen bleiben in der Funkphase verdeckt')
check(all('Noch Funkphase' in err(act, A, code, x, to=B) for x in ('check', 'suspect', 'done')), 'in den ersten 30 Sekunden nur schreiben, auch „Fertig“ geht noch nicht')
check('Erst nach der Funkphase' in err(call, A, 'api_room_reveal', {'code': code, 'idx': s['idx'], 'phase': 'funk'}), 'Spielleiter kann die Funkphase nicht überspringen')
check(st(A, code)['myVote'] is not None and st(A, code)['myVote']['t'] == real['t'], 'nach dem Neuladen kennt der Browser die eigene Einordnung')
check('permission denied' in err(call, A, 'room_riss_v', {}) or 'permission denied' in err(sql, f"begin; set local role authenticated; select public.room_riss_v({r}, 0, '{B}'); commit;"), 'interne Riss-Funktionen sind für Browser gesperrt')
check('dup' in vt(A, code, 0, 0) , 'zweite Einordnung in der Funkphase zählt nicht')

# ---------- 4. Entscheidung ----------
decide_now(code)
cb = act(B, code, 'check'); ca = act(A, code, 'check')
check(cb['check'] == {'real': False} and ca['check'] == {'real': True}, 'Faktencheck: Ben erfährt „verändert“, Ada „echt“')
check(cb['checks'] == 1 and 'schon geprüft' in err(act, B, code, 'check'), 'ein Faktencheck pro Akte, danach 1 übrig')
check(st(B, code)['myRiss']['checked'] and st(B, code)['myRiss']['real'] is False and st(A, code)['myRiss']['real'] is True, 'Ergebnis bleibt nach dem Neuladen sichtbar')
unk = err(act, A, code, 'suspect', to=str(uuid.uuid4()))
act(B, code, 'suspect', to=B); act(C, code, 'suspect', to=B); act(A, code, 'suspect', to=C)
check('schon jemanden' in err(act, A, code, 'suspect', to=B) and 'Unbekannter' in unk, 'ein Verdacht pro Akte, nur gegen Mitspieler')
act(B, code, 'change', t=real['t'], s=real['s'])
check('Ungültige Einordnung' in err(act, C, code, 'change', t=9, s=0), 'ungültige Korrektur wird abgelehnt')
check(st(A, code)['players'][0].get('t2') is None and 'sus' not in json.dumps(st(A, code)['players']), 'Verdacht und Korrektur der anderen bleiben geheim')
hp0 = {u: sql(f"select hp from room_players where user_id='{u}' and room_id={r}") for u in (A, B, C)}
decide_now(code)  # Uhr im Test neu stellen, die vielen Aufrufe davor brauchen Zeit
act(A, code, 'done'); act(B, code, 'done')
check(st(A, code)['phase'] == 'funk' and next(p for p in st(A, code)['players'] if p['id'] == A)['done'], 'Fertig gedrückt: warten auf Cem')
sql(f"update room_players set last_seen = now() where room_id = {r}")  # langsame Testläufe: Cem gilt sonst als offline
check(act(A, code, 'change', t=0, s=0).get('dup') and sql(f"select t2 is null from room_riss_acts where room_id = {r} and user_id = '{A}'") == 't', 'nach „Fertig“ steht die Entscheidung')
act(C, code, 'done')
rv = st(A, code)['reveal']; a_, b_, c_ = res(rv, A), res(rv, B), res(rv, C)
check(st(A, code)['phase'] == 'reveal' and rv['riss']['variants'][0]['v'] == 1 and rv['riss']['variants'][0]['why'] == v1['why'], 'alle fertig: Aufdecken mit der veränderten Fassung und was gefälscht war')
check(b_['v'] == 1 and a_['v'] == 0 and c_['v'] == 0, 'Aufdecken zeigt, wer welche Fassung hatte')
check(b_['p'] == 130 and a_['p'] == 130, 'passend zur eigenen Fassung: beide volle Punkte für die Einordnung')
check(b_['rp'] == 50 + 20 and b_['susOk'] and b_['fix'], 'Ben: eigene veränderte Fassung erkannt +50, Antwort richtig korrigiert +20')
check(c_['rp'] == 30 and a_['rp'] == -15 and not a_['susOk'], 'Cem erkennt Ben +30, Ada verdächtigt Cem zu Unrecht −15')
base = rv['base']
check(b_['dmg'] == round(base) and a_['dmg'] == round(base * 0.5), 'Schaden nach der echten Fassung: Ben ungeschützt voll, Ada halb')
check(sql(f"select score from room_players where user_id='{B}' and room_id={r}") == str(130 + 70) and sql(f"select score from room_players where user_id='{A}' and room_id={r}") == str(130 - 15), 'Punkte werden gutgeschrieben')
check(sql(f"select count(*) from votes where card_id='sonne' and user_id='{B}'") == '0' and sql(f"select count(*) from votes where card_id='sonne' and user_id='{A}'") == '1', 'nur Einordnungen der echten Fassung zählen für die Community')
nxt(A, code)

# ---------- 5. Normale Meldung: kein Funk ----------
sql(f"update rooms set riss_idx = '{{}}' where id = {r}")
card = st(A, code)['deck'][-1]
for u in (A, B, C): vt(u, code, 0, 0)
check(st(A, code)['phase'] == 'reveal' and st(A, code)['reveal'].get('riss') is None, 'ohne Riss wird wie gewohnt sofort aufgedeckt')
nxt(A, code)

# ---------- 6. Zeit um, Faktenchecks aufgebraucht ----------
riss_here(code, 'ozon', {C: 2})
for u in (A, B, C): vt(u, code, 3, 1)
decide_now(code); act(B, code, 'check')
check(st(B, code)['checks'] == 0 and 'Keine Faktenchecks mehr' in err(lambda: (sql(f"delete from room_riss_acts where user_id='{B}'"), act(B, code, 'check'))), 'nach 2 Faktenchecks ist Schluss')
sql(f"update rooms set vote_until = clock_timestamp() - interval '2 seconds' where id = {r}")
lt = act(A, code, 'suspect', to=C)
check(lt.get('late') and st(A, code)['phase'] == 'reveal', 'Zeit um: zu späte Entscheidung zählt nicht, es wird aufgedeckt')
check(res(st(A, code)['reveal'], A).get('sus') is None, 'der zu späte Verdacht wurde nicht gewertet')
nxt(A, code)

# Spielleiter kann die Funkphase beenden; Heartbeat deckt nach Ablauf auf
riss_here(code, 'kabel', {A: 1})
for u in (A, B, C): vt(u, code, 2, 3)
check(st(A, code)['phase'] == 'funk', 'Funkphase')
check(call(A, 'api_room_reveal', {'code': code, 'idx': st(A, code)['idx'], 'phase': 'vote'}).get('dup') and st(A, code)['phase'] == 'funk', 'doppelter Aufdeck-Klick überspringt die Funkphase nicht')
decide_now(code); call(A, 'api_room_reveal', {'code': code, 'idx': st(A, code)['idx'], 'phase': 'funk'})
check(st(A, code)['phase'] == 'reveal', 'Spielleiter kann in der Entscheidung vorzeitig aufdecken')
nxt(A, code)
riss_here(code, 'vulkan', {A: 2})
for u in (A, B, C): vt(u, code, 2, 3)
sql(f"update rooms set vote_until = clock_timestamp() - interval '2 seconds' where id = {r}")
call(B, 'api_room_heartbeat', {'code': code})
check(st(A, code)['phase'] == 'reveal', 'Funkphase abgelaufen: Heartbeat deckt auf')

# ---------- 7. Seite ----------
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check('api_room_riss' in app and 'myText' in app and 'funkUntil' in app, 'Seite nutzt Riss-Schnittstelle, eigenen Text und Funk-Uhr')
check('id="rissBox"' in html, 'Seite hat das Riss-Feld')
check(not any(V(c, v)['why'] in app + (ROOT / 'web' / 'cards.js').read_text(encoding='utf8') for c in ('sonne', 'ozon') for v in (1, 2)), 'veränderte Fassungen stehen nicht im Browser-Code')
print(f'\nALLE {ok} PRÜFUNGEN BESTANDEN')
