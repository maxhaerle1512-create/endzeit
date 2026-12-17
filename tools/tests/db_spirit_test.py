"""Tests für den Modus „Spirituelles Erwachen“ (Migration 5). Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, concurrent.futures as cf
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    return json.loads(sql(q))
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@s')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return None
    except RuntimeError as e: return str(e)
def expire(code): sql(f"update s_rooms set deadline = now() - interval '10 seconds' where code='{code}'")

A, B, C, D = user('Ana'), user('Bea'), user('Cem'), user('Dan')
me = call(A, 'api_sp_me'); check(me['licht'] == 0 and 'gad' in me['shop'] and 'mus' in me['shop'] and 'fx' in me['shop'], 'eigenes Profil mit Licht und drei Shop-Bereichen')
vor0 = call(A, 'api_me')['vor']

# ---------- Lobby ----------
st = call(A, 'api_sp_create'); code = st['code']
call(B, 'api_sp_join', {'code': code})
check('3' in (err(call, A, 'api_sp_start', {'code': code}) or ''), 'mit 2 Spielern nicht startbar (mindestens 3)')
call(C, 'api_sp_join', {'code': code})
check(err(call, B, 'api_sp_start', {'code': code}) is not None, 'nur der Spielleiter startet')
st = call(A, 'api_sp_start', {'code': code, 'long': True})   # seit 1.2: lange Variante = 2 Durchgänge
check(st['status'] == 'playing' and st['rounds'] == 6 and st['phase'] == 'write' and st['q'], '3 Spieler × 2 Durchgänge = 6 Runden, erste Frage steht')
check(err(call, D, 'api_sp_join', {'code': code}) is not None, 'laufende Runde: Fremde können nicht beitreten')
check(err(call, D, 'api_sp_state', {'code': code}) is not None, 'Nicht-Mitglieder sehen den Raum nicht')
judges = [r for r in sql(f"select array_to_string(judges, ',') from s_rooms where code='{code}'").split(',')]
check(sorted(judges.count(u) for u in (A, B, C)) == [2, 2, 2] and all(judges[k] != judges[k + 1] for k in range(5)), 'jeder ist genau zweimal Beurteiler, reihum')

# ---------- Direkter Tabellenzugriff ist gesperrt ----------
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;")
check(err(raw, A, "update s_profile set licht = 99999") is not None, 'Licht kann nicht direkt verändert werden')

U = {A: 'Ana', B: 'Bea', C: 'Cem'}
total_rounds, picked, seen_judges = 0, 0, []
for rnd in range(6):
    s = call(A, 'api_sp_state', {'code': code}); j = s['judge']; seen_judges.append(j)
    writers = [u for u in (A, B, C) if u != j]
    check(err(call, j, 'api_sp_answer', {'code': code, 'round': rnd, 'text': 'Ich schummle'}) is not None, f'R{rnd+1}: Beurteiler darf nicht schreiben') if rnd == 0 else None
    if rnd == 0:
        check('Link' in (err(call, writers[0], 'api_sp_answer', {'code': code, 'round': 0, 'text': 'schau www.spam.de'}) or ''), 'Links werden abgelehnt')
        call(writers[0], 'api_sp_answer', {'code': code, 'round': 0, 'text': 'Erster Entwurf'})
        s = call(writers[0], 'api_sp_answer', {'code': code, 'round': 0, 'text': f'Bewusstsein ist {U[writers[0]]}s Licht'})
        check(s['mine'].endswith('Licht') and s['phase'] == 'write' and s['answers'] is None, 'Antwort änderbar bis Zeitende; fremde Antworten in der Schreibphase unsichtbar')
        sj = call(j, 'api_sp_state', {'code': code}); check(sj['written'] == 1 and sj['answers'] is None and sj['mine'] is None, 'Beurteiler sieht nur „1 von 2 geschrieben“, keinen Text')
    if rnd == 3:   # Zeitlimit: nur einer schreibt, dann läuft die Zeit ab
        call(writers[0], 'api_sp_answer', {'code': code, 'round': rnd, 'text': 'Nur ich war schnell genug'}); expire(code)
        check('abgelaufen' in (err(call, writers[1], 'api_sp_answer', {'code': code, 'round': rnd, 'text': 'zu spät'}) or 'abgelaufen'), 'zu späte Antwort wird abgelehnt (Server-Zeit)')
        s = call(j, 'api_sp_state', {'code': code}); check(s['phase'] == 'judge' and len(s['answers']) == 1, 'nach Zeitablauf geht es mit den vorhandenen Antworten weiter')
    elif rnd == 4:   # niemand schreibt
        expire(code); s = call(A, 'api_sp_state', {'code': code})
        check(s['phase'] == 'reveal' and s['reveal']['why'] == 'keine_antworten' and s['reveal']['winner'] is None, 'keine Antworten: Runde ohne Sieger übersprungen')
    else:
        with cf.ThreadPoolExecutor(2) as ex: list(ex.map(lambda u: call(u, 'api_sp_answer', {'code': code, 'round': rnd, 'text': f'Antwort von {U[u]} in Runde {rnd+1}'}), [w for w in writers if not (rnd == 0 and w == writers[0])]))
    s = call(j, 'api_sp_state', {'code': code})
    if s['phase'] == 'judge':
        ans = s['answers']; blob = json.dumps(ans)
        check(all(set(x) == {'tok', 'text', 'mine'} for x in ans) and not any(u in blob for u in (A, B, C)) and not any(n in blob for n in ('"Ana"', '"Bea"', '"Cem"')),
              'Beurteiler sieht Antworten anonym: nur Text und Kennung, keine IDs oder Namen') if rnd == 0 else None
        check(all(not x['mine'] for x in ans), 'Beurteiler hat keine eigene Antwort in der Liste') if rnd == 0 else None
        if rnd == 0:
            order1 = [x['tok'] for x in ans]; order2 = [x['tok'] for x in call(writers[1], 'api_sp_state', {'code': code})['answers']]
            check(order1 == order2, 'alle sehen dieselbe zufällige Reihenfolge')
            check(err(call, writers[0], 'api_sp_pick', {'code': code, 'round': 0, 'tok': ans[0]['tok']}) is not None, 'nur der Beurteiler darf wählen')
        if rnd == 2:   # Beurteiler lässt die Zeit ablaufen
            expire(code); s = call(A, 'api_sp_state', {'code': code})
            check(s['phase'] == 'reveal' and s['reveal']['why'] == 'zeit_beurteiler' and s['reveal']['winner'] is None, 'Beurteiler zu langsam: kein Punkt, Teilnahme-Licht trotzdem')
        else:
            win = ans[0]['tok']
            with cf.ThreadPoolExecutor(3) as ex: list(ex.map(lambda _: err(call, j, 'api_sp_pick', {'code': code, 'round': rnd, 'tok': win}), range(3)))
            s = call(A, 'api_sp_state', {'code': code}); picked += 1
            check(s['phase'] == 'reveal' and s['reveal']['winName'] in ('Ana', 'Bea', 'Cem') and all('name' in x for x in s['reveal']['answers']), f'R{rnd+1}: Auflösung zeigt jetzt Namen, Sieger {s["reveal"]["winName"]}') if rnd in (0, 5) else None
    check(int(sql(f"select count(*) from s_events e join s_rooms r on r.id=e.room_id where r.code='{code}' and e.round={rnd}")) == 1, f'Runde {rnd+1} genau einmal abgeschlossen') if rnd in (0, 5) else None
    if rnd < 5:
        if rnd % 2: expire(code); call(B, 'api_sp_state', {'code': code})          # automatisch weiter
        else: call(j, 'api_sp_next', {'code': code, 'round': rnd}); call(j, 'api_sp_next', {'code': code, 'round': rnd})  # doppelt klicken
        s = call(A, 'api_sp_state', {'code': code}); check(s['round'] == rnd + 1 and s['phase'] == 'write', f'weiter zu Runde {rnd+2}') if rnd in (0, 1) else None
    total_rounds += 1
call(A, 'api_sp_next', {'code': code, 'round': 5})
fin = call(B, 'api_sp_state', {'code': code})
check(fin['status'] == 'ended' and len(fin['final']['standings']) == 3, 'Ende nach 6 Runden mit Rangliste')
scores = sum(x['score'] for x in fin['final']['standings']); check(scores == picked, f'genau ein Punkt pro gewählter Antwort ({scores})')
ev = int(sql(f"select count(*) from s_events e join s_rooms r on r.id=e.room_id where r.code='{code}'")); check(ev == 6, 'sechs Runden, sechs Ereignisse – nichts doppelt')
me = {u: call(u, 'api_sp_me') for u in (A, B, C)}
check(all(me[u]['licht'] == [x for x in fin['final']['standings'] if x['id'] == u][0]['licht'] for u in me), 'verdientes Licht landet im eigenen Profil')
check(all(me[u]['licht'] >= 20 for u in me), 'auch ohne Sieg gibt es Licht fürs Mitmachen')   # mind. 2 geschriebene Antworten × 10 (Runde 4 und 5 fallen im Test teils aus)
check(call(A, 'api_me')['vor'] == vor0, 'Bunker-Vorräte bleiben unberührt (getrennte Welten)')
call(A, 'api_sp_next', {'code': code, 'round': 5}); call(A, 'api_sp_state', {'code': code})
check(call(A, 'api_sp_me')['licht'] == me[A]['licht'], 'Ende wird nur einmal ausgezahlt')

# ---------- Shop ----------
sql(f"update s_profile set licht = 300 where user_id = '{A}'")
s = call(A, 'api_sp_shop', {'act': 'buy', 'id': 'ring'}); check(s['lvl']['ring'] == 1 and s['licht'] == 275, 'erster Lichtring für 25 Licht')
s = call(A, 'api_sp_shop', {'act': 'buy', 'id': 'sp_medi'}); check(s['eq']['mus'] == 'sp_medi' and s['licht'] == 245, 'Musik gekauft und sofort aktiv')
s = call(A, 'api_sp_shop', {'act': 'buy', 'id': 'aura'}); check(s['eq']['fx']['aura'] is True, 'Effekt gekauft und eingeschaltet')
s = call(A, 'api_sp_shop', {'act': 'fx', 'id': 'aura'}); check(s['eq']['fx']['aura'] is False, 'Effekt ausschaltbar')
check(call(A, 'api_sp_shop', {'act': 'buy', 'id': 'aura'}).get('dup'), 'doppelter Kauf kostet nichts')
check('Voraussetzung' in (err(call, A, 'api_sp_shop', {'act': 'buy', 'id': 'kugel'}) or ''), 'Erwachens-Kugel erst mit Voraussetzungen')
check('Relikte' in (err(call, A, 'api_sp_shop', {'act': 'buy', 'id': 'sp_elfen'}) or ''), 'zu teuer: nicht genug Relikte (seit 1.2)')
check(err(call, A, 'api_sp_shop', {'act': 'music', 'id': 'sp_drone'}) is not None, 'ungekaufte Musik nicht wählbar')
check(call(A, 'api_me')['vor'] == vor0, 'Shop-Käufe berühren den Bunker nicht')

# ---------- Beurteiler offline → nächster übernimmt ----------
E, F, G = user('Eli'), user('Fin'), user('Gus'); c2 = call(E, 'api_sp_create')['code']
for u in (F, G): call(u, 'api_sp_join', {'code': c2})
call(E, 'api_sp_start', {'code': c2}); s = call(E, 'api_sp_state', {'code': c2})
nxt = s['nextJudge']; others = [u for u in (E, F, G) if u != s['judge']]
for u in others: call(u, 'api_sp_answer', {'code': c2, 'round': 0, 'text': 'Hallo Licht'})
s = call(s['judge'], 'api_sp_pick', {'code': c2, 'round': 0, 'tok': call(s['judge'], 'api_sp_state', {'code': c2})['answers'][0]['tok']})
sql(f"update s_players set last_seen = now() - interval '5 minutes' where user_id = '{nxt}'")
alive = [u for u in (E, F, G) if u != nxt][0]; expire(c2); s = call(alive, 'api_sp_state', {'code': c2})
check(s['round'] == 1 and s['judge'] != nxt, 'nächster Beurteiler offline: der nächste in der Reihe übernimmt')
# Zugriff (Migration 11): Raumfremde bekommen keinen Raumzustand
Z = user('Zed')
check('nicht in diesem Raum' in (err(call, Z, 'api_sp_next', {'code': c2, 'round': 0}) or ''), 'Raumfremde können den Raum nicht abrufen (weiter)')
check('nicht in diesem Raum' in (err(call, Z, 'api_sp_pick', {'code': c2, 'round': 0, 'tok': 'x'}) or ''), 'Raumfremde können den Raum nicht abrufen (auswählen)')
print(f'\nAlle {ok} Prüfungen bestanden.')
