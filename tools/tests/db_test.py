"""Server-Logik-Tests gegen eine lokale Postgres-Datenbank (tools/reset_local_db.sh vorher ausführen)."""
import subprocess, json, uuid, concurrent.futures as cf, os, sys
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    out = json.loads(sql(q))
    # Diese Tests prüfen die Regeln ohne Riss (der hat eigene Tests in db_riss_test.py)
    if fn == 'api_room_start' and isinstance(out, dict) and out.get('status') == 'playing': sql(f"update rooms set riss_idx = '{{}}' where id = {out['rid']}")
    # Diese Tests prüfen den Einzelspieler ohne Krisenverlauf (der hat eigene Tests in db_krisenjahr_test.py)
    if fn == 'api_solo_start' and isinstance(out, dict) and out.get('run'): sql(f"update solo_runs set path_id = null where id = {out['run']}")
    return out
def user(email):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{email}')"); call(u, 'api_me'); return u
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return None
    except RuntimeError as e: return str(e)

A, B, C = user('a@t'), user('b@t'), user('c@t')
call(A, 'api_set_name', {'name': 'Max'}); call(B, 'api_set_name', {'name': 'Ben'}); call(C, 'api_set_name', {'name': 'Cem'})
check(err(call, A, 'api_set_name', {'name': 'x'}) is not None, 'zu kurzer Name wird abgelehnt')
# Wirtschaft
s = call(A, 'api_me'); check(s['vor'] == 300 and s['bk']['hp'] == 150, 'neues Konto: 300 Vorräte, 150 HP')
sql(f"update players set vor=50 where id='{A}'")
check(err(call, A, 'api_room_upgrade', {'room': 'gen', 'expect': 1}) is not None, 'Upgrade ohne genug Vorräte abgelehnt')
sql(f"update players set vor=40000 where id='{A}'")
with cf.ThreadPoolExecutor(6) as ex: res = list(ex.map(lambda _: (lambda: call(A, 'api_room_upgrade', {'room': 'gen', 'expect': 1}))(), range(6)))
s = call(A, 'api_me'); check(s['bk']['lv']['gen'] == 2 and s['vor'] == 40000 - 80, '6 gleichzeitige Klicks = genau 1 Upgrade, 1× bezahlt')
check(s['bk']['hp'] == 190, 'Upgrade erhöht max. HP und HP (+40)')
s = call(A, 'api_gadget_buy', {'id': 'akku', 'expect': 0}); check(s['bk']['gad'].get('akku') == 1, 'Gadget gekauft')
check('Werkstatt' in (err(call, A, 'api_gadget_buy', {'id': 'akku', 'expect': 1}) or ''), 'Gadget-Stufe 2 braucht Werkstatt Lv 2')
check(err(call, A, 'api_gadget_buy', {'id': 'schild', 'expect': 0}) is not None, 'Schild braucht Kommandozentrale Lv 2')
call(A, 'api_gadget_buy', {'id': 'funk', 'expect': 0}); call(A, 'api_gadget_buy', {'id': 'sensor', 'expect': 0})
check('Platz' in (err(call, A, 'api_gadget_buy', {'id': 'abc', 'expect': 0}) or ''), 'Gadget-Plätze begrenzt (3 bei Kommandozentrale Lv 1)')
v0 = call(A, 'api_me')['vor']; s = call(A, 'api_shop', {'id': 'm_heart', 'action': 'buy'}); check(s['vor'] == v0 - 1800 and 'm_heart' in s['own'] and s['eq']['music'] == 'heart', 'Shop-Kauf zieht Preis ab und rüstet aus')
s = call(A, 'api_shop', {'id': 'm_heart', 'action': 'buy'}); check(s.get('dup') and s['vor'] == v0 - 1800, 'doppelter Shop-Kauf wird nicht doppelt bezahlt')
check(err(call, B, 'api_shop', {'id': 'd_hund', 'action': 'toggle'}) is not None, 'nicht gekaufte Deko lässt sich nicht einschalten')
# Manipulation
check('permission' in (err(sql, f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{B}',true); update players set vor=999999; commit;") or ''), 'direktes Ändern von Vorräten verboten')
check(err(sql, f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{B}',true); select public.bk_hit('{{}}'::jsonb,10,'atom'); commit;") is not None, 'interne Funktionen gesperrt')
r = sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{B}',true); select count(*) from players; commit;").split('\n')[-1]
check(r == '1', 'Spieler sieht nur das eigene Profil')
# Reparatur
sql(f"update players set bk = jsonb_set(bk,'{{hp}}','100') where id='{A}'")
s = call(A, 'api_repair', {'target': 'bunker'}); check('rep' in s['bk'] and s['bk']['rep']['amt'] == 90, 'Reparatur startet mit Kosten und Dauer')
check(err(call, A, 'api_repair', {'target': 'gen'}) is not None, 'nur eine Reparatur gleichzeitig')
sql(f"update players set bk = jsonb_set(bk,'{{rep,end}}','0') where id='{A}'")
s = call(A, 'api_me'); check('rep' not in s['bk'] and s['bk']['hp'] == 190, 'fertige Reparatur wird beim nächsten Laden angewendet')
# Einzelspieler
st = call(B, 'api_solo_start'); run = st['run']; deck = st['deck']
check(len(deck) == 12, 'Solo-Runde mit 12 Akten')
check(err(call, B, 'api_solo_answer', {'run': run, 'idx': 3, 't': 1, 's': 1}) is not None, 'Akten können nicht übersprungen werden')
check(err(call, B, 'api_solo_finish', {'run': run}) is not None, 'Runde kann nicht vorzeitig kassiert werden')
tot = 0; fell = False
for i in range(12):
    r = call(B, 'api_solo_answer', {'run': run, 'idx': i, 't': 0, 's': 0})['result']; tot += r['p']
    r2 = call(B, 'api_solo_answer', {'run': run, 'idx': i, 't': 5, 's': 6})
    check(r2.get('dup') and r2['result']['t'] == 0, f'Akte {i+1}: Antwort zählt nur einmal') if i == 0 else None
    if r['fell']: fell = True; break
check(err(call, C, 'api_solo_answer', {'run': run, 'idx': 0, 't': 0, 's': 0}) is not None, 'fremde Runde nicht spielbar')
sm = call(B, 'api_solo_finish', {'run': run}); check(sm['tot'] == tot + sm['energyPts'] and sm['surv'] == (not fell), f"Abschluss: {tot} Punkte, überlebt={not fell}")
sm2 = call(B, 'api_solo_finish', {'run': run}); check(sm2.get('dup') and sm2['state']['vor'] == sm['state']['vor'], 'Abschluss zahlt nur einmal aus')
hist = call(B, 'api_history'); check(any(h['kind'] == 'solo_runde' for h in hist), 'Historie gespeichert')
# Mehrspieler
rs = call(A, 'api_room_create'); code = rs['code']; check(len(code) == 5 and rs['host'], f'Raum {code} erstellt')
check(err(call, A, 'api_room_start', {'code': code}) is not None, 'Start braucht 2 Spieler')
check(err(call, B, 'api_room_state', {'code': code}) is not None, 'Nicht-Mitglied sieht den Raum nicht')
call(B, 'api_room_join', {'code': code.lower()}); call(C, 'api_room_join', {'code': code})
check(err(call, B, 'api_room_start', {'code': code}) is not None, 'nur der Spielleiter startet')
rs = call(A, 'api_room_start', {'code': code}); check(rs['status'] == 'playing' and len(rs['deck']) == 1, 'Partie gestartet (künftige Akten bleiben verborgen)')
D = user('d@t'); check('läuft' in (err(call, D, 'api_room_join', {'code': code}) or ''), 'laufende Partie: Fremde kommen nicht rein')
mp = {A: (0, 0), B: (5, 6), C: (2, 3)}
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def vote(u, i): return call(u, 'api_room_vote', {'code': code, 'idx': i, 't': mp[u][0], 's': mp[u][1]})
rnd = 0
while True:
    st = call(A, 'api_room_state', {'code': code})
    if st['status'] == 'ended': break
    i = st['idx']
    if st['phase'] == 'vote':
        alive = [p['id'] for p in st['players'] if not p['out']]
        with cf.ThreadPoolExecutor(3) as ex: list(ex.map(lambda u: vote(u, i), alive))
        vote(alive[0], i)  # doppelte Stimme
        st = call(A, 'api_room_state', {'code': code})
        check(st['phase'] == 'reveal', f'Akte {i+1}: alle gleichzeitig abgestimmt → Server deckt genau einmal auf') if rnd == 0 else None
        hp_b = {p['id']: p['hp'] for p in call(B, 'api_room_state', {'code': code})['players']}
        hp_a = {p['id']: p['hp'] for p in st['players']}
        check(hp_a == hp_b, 'beide Spieler sehen dieselben HP') if rnd == 0 else None
    st = call(A, 'api_room_next', {'code': code, 'idx': i}); call(A, 'api_room_next', {'code': code, 'idx': i}); dec_weiter(code); rnd += 1
    if rnd > 200: break
fin = call(B, 'api_room_state', {'code': code})
check(fin['status'] == 'ended' and fin['final']['standings'], 'Partie beendet, Endstand für alle gleich gespeichert')
outs = [p for p in fin['players'] if p['out']]
print('   Endstand:', [(s['name'], s['hp'], s['out'], 'Sieg' if s['win'] else 'Niederlage' if s['lose'] else '-') for s in fin['final']['standings']])
check(any(s['win'] for s in fin['final']['standings']), 'es gibt einen Sieger')
n_end = sql(f"select count(*) from history where kind='partie_ende' and data->>'code'='{code}'")
call(A, 'api_room_next', {'code': code}); check(sql(f"select count(*) from history where kind='partie_ende' and data->>'code'='{code}'") == n_end == '3', 'Belohnung/Strafe genau einmal pro Spieler')
# Spielleiter offline
r2 = call(B, 'api_room_create')['code']; call(C, 'api_room_join', {'code': r2}); call(B, 'api_room_start', {'code': r2})
call(C, 'api_room_vote', {'code': r2, 'idx': 0, 't': 1, 's': 1})
st = call(C, 'api_room_state', {'code': r2}); check(st['phase'] == 'vote', 'wartet auf Stimme des Spielleiters')
sql(f"update room_players set last_seen = now() - interval '2 minutes' where user_id='{B}'")
st = call(C, 'api_room_heartbeat', {'code': r2}); check(st['phase'] == 'reveal', 'Spielleiter offline → Partie läuft ohne ihn weiter')
st = call(C, 'api_room_next', {'code': r2}); check(st['phase'] == 'vote' and st['idx'] == 1, 'andere Spieler können weiterschalten, wenn der Spielleiter weg ist')
st = call(B, 'api_room_join', {'code': r2}); check(st['status'] == 'playing' and st['idx'] == 1, 'Spielleiter kommt zurück und ist wieder in der laufenden Partie')
call(C, 'api_room_chat', {'code': r2, 'msg': 'Funk <b>test</b>'}); st = call(B, 'api_room_state', {'code': r2}); check(st['msgs'][-1]['m'] == 'Funk <b>test</b>', 'Funk-Nachricht kommt an (wird im Browser sicher als Text angezeigt)')
check(err(call, C, 'api_room_chat', {'code': r2, 'msg': 'spam'}) is not None, 'Spam-Schutz: max. 1 Nachricht pro Sekunde')
# Fairness und Zugriff (Migration 11)
def as_user(u, q): return sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{u}',true); {q}; commit;").split('\n')[-1]
E1, E2, E3, E4, X = user('e1@t'), user('e2@t'), user('e3@t'), user('e4@t'), user('x@t')
c3 = call(E1, 'api_room_create')['code']; call(E2, 'api_room_join', {'code': c3}); call(E3, 'api_room_join', {'code': c3})
sql(f"update room_players set last_seen = now() - interval '2 minutes' where user_id='{E3}'")
st = call(E1, 'api_room_start', {'code': c3}); rid = st['rid']
check(st['status'] == 'playing' and len(st['players']) == 2 and all(p['id'] != E3 for p in st['players']), 'wer in der Lobby offline war, wird nicht mitgestartet')
check('Kein Zugriff' in (err(call, E3, 'api_room_state', {'code': c3}) or ''), 'der Offline-Spieler ist danach nicht mehr im Raum')
c4 = call(X, 'api_room_create')['code']; call(E4, 'api_room_join', {'code': c4})
sql(f"update room_players set last_seen = now() - interval '2 minutes' where user_id='{E4}'")
check('Mindestens 2' in (err(call, X, 'api_room_start', {'code': c4}) or '') and len(call(X, 'api_room_state', {'code': c4})['players']) == 2, 'ohne 2 erreichbare Spieler startet nichts, und niemand fliegt raus')
call(E2, 'api_room_vote', {'code': c3, 'idx': 0, 't': 4, 's': 2})
check(as_user(E1, f"select coalesce(vote_t::text,'leer') || coalesce(vote_s::text,'leer') || vote_idx from room_players where room_id={rid} and user_id='{E2}'") == 'leerleer0', 'Einordnung der anderen ist vor dem Aufdecken nicht lesbar, nur dass abgestimmt wurde')
check('permission' in (err(as_user, E1, 'select count(*) from room_votes') or ''), 'geheime Stimmen-Tabelle ist für Spieler gesperrt')
st = call(E1, 'api_room_vote', {'code': c3, 'idx': 0, 't': 1, 's': 1}); res = {x['id']: x for x in st['reveal']['results']}
check(st['phase'] == 'reveal' and res[E2]['t'] == 4 and res[E2]['s'] == 2, 'beim Aufdecken zählt die geheime Einordnung')
sql(f"update room_players set last_seen = now() - interval '2 minutes' where user_id='{E1}'")
check('Nur der Spielleiter' in (err(call, X, 'api_room_reveal', {'code': c3}) or ''), 'Raumfremde können nicht aufdecken')
check('Nur der Spielleiter' in (err(call, X, 'api_room_next', {'code': c3}) or ''), 'Raumfremde können nicht weiterschalten, auch wenn der Spielleiter weg ist')
check(err(call, E2, 'api_room_next', {'code': c3}) is None, 'Mitglieder können weiterhin weiterschalten, wenn der Spielleiter weg ist')
st = call(E2, 'api_room_state', {'code': c3})
if st['status'] == 'playing':
    sql(f"update room_players set last_seen = now() where user_id='{E1}'")
    call(E2, 'api_room_vote', {'code': c3, 'idx': st['idx'], 't': 3, 's': 5})
    check(as_user(E1, f"select coalesce(vote_t::text,'leer') || coalesce(vote_s::text,'leer') || vote_idx from room_players where room_id={rid} and user_id='{E2}'") == f"leerleer{st['idx']}", 'auch in späteren Akten bleibt die neue Einordnung bis zum Aufdecken geheim')
    sql(f"update room_players set last_seen = now() - interval '2 minutes' where user_id='{E1}'")
    call(X, 'api_room_leave', {'code': c3})
    check(call(E2, 'api_room_state', {'code': c3})['phase'] == 'vote', 'Raumfremde lösen über "Verlassen" kein Aufdecken aus')
    st = call(E2, 'api_room_reveal', {'code': c3}); res = {x['id']: x for x in st['reveal']['results']}
    check(st['phase'] == 'reveal' and res[E2]['t'] == 3 and res[E2]['s'] == 5, 'Mitglied deckt von Hand auf (Spielleiter weg), die geheime Einordnung zählt')
S = user('s@t'); run = call(S, 'api_solo_start')['run']
sql(f"update solo_runs set fell = true where id = {run}"); f0 = int(sql(f"select falls from players where id='{S}'"))
st = call(S, 'api_solo_start')
check(st.get('nachgeholt') is not None and int(sql(f"select falls from players where id='{S}'")) == f0 + 1, 'Zusammenbruch wird beim Neustart nachträglich abgerechnet')
check(sql(f"select status from solo_runs where id = {run}") == 'done' and st['run'] != run, 'alter Lauf ist abgerechnet, neuer Lauf läuft')
print(f'\nAlle {ok} Prüfungen bestanden.')
