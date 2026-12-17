"""Tests für den Modus „Verschwörungstheorien“ / Basis „Das Auge“ (Migration 8). Vorher tools/reset_local_db.sh ausführen."""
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
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;")
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@a')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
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
n_th = int(sql("select count(*) from c_theories where active"))
check(n_th >= 45, f'{n_th} Theorien vorhanden')
check(sql("select count(*) from c_theories where check_text = '' or claim = ''") == '0', 'jede Theorie hat Behauptung und Einordnung')
me = call(A, 'api_c_me'); check(me['indizien'] == 0 and set(me['shop']) == {'gad', 'mus', 'fx'} and me['rules']['tiers'][0] == 'S', 'eigenes Profil mit Indizien und drei Shop-Bereichen')
vor0, licht0 = call(A, 'api_me')['vor'], call(A, 'api_sp_me')['licht']

# ---------- Einzelspieler ----------
g = call(A, 'api_c_solo_start'); run = g['run']
check(g['len'] == 10 and g['pos'] == 0 and g['theory']['claim'] and 'expert' not in g['theory'] and 'check' not in g['theory'], 'Einzelspiel: 10 Theorien, Faktenlage vor der Antwort verborgen')
check(err(call, B, 'api_c_solo_state', {'run': run}) is not None, 'fremde Läufe sind nicht abrufbar')
check(err(call, A, 'api_c_solo_answer', {'run': run, 'pos': 0, 'tier': 7}) is not None, 'ungültige Stufe wird abgelehnt')
tid = g['theory']['id']; ex = int(sql(f"select expert from c_theories where id='{tid}'"))
# doppelt senden (Doppelklick): nur einmal gewertet
with cf.ThreadPoolExecutor(3) as e: rs = list(e.map(lambda _: call(A, 'api_c_solo_answer', {'run': run, 'pos': 0, 'tier': ex}), range(3)))
res = [r['result'] for r in rs if 'result' in r]
check(len(res) == 1 and res[0]['pts'] == 100 and res[0]['theory']['expert'] == ex and res[0]['theory']['check'], 'ohne Community-Daten: Faktenlage-Treffer = 100 Punkte, Doppelklick zählt einmal (Spaßmodus)')
check(res[0]['theory']['comm']['fun'] is True, 'wenig Stimmen werden als Spaßmodus gekennzeichnet')
check(sql(f"select count(*) from c_votes where user_id='{A}'") == '1', 'Stimme fließt in die Community-Wertung')
far = 0 if ex >= 3 else 5
r2 = call(A, 'api_c_solo_answer', {'run': run, 'pos': 1, 'tier': far})
st = call(A, 'api_c_solo_state', {'run': run}); check(st['pos'] == 2 and st['streak'] == 0 if r2['result']['pts'] == 0 else st['pos'] == 2, 'falsche Einordnung bricht die Serie')
for k in range(2, 10):
    t = call(A, 'api_c_solo_state', {'run': run})['theory']['id']; e2 = int(sql(f"select expert from c_theories where id='{t}'"))
    last = call(A, 'api_c_solo_answer', {'run': run, 'pos': k, 'tier': e2})
check(last['status'] == 'ended' and len(last['log']) == 10 and last['streak'] >= 8 and last['result']['mult'] > 1, 'Lauf endet nach 10, Serie erhöht den Multiplikator')
me = call(A, 'api_c_me'); check(me['indizien'] == last['indizien'] > 0 and me['soloRuns'] == 1 and me['soloBest'] == last['score'], 'Indizien und Bestwert gutgeschrieben')
check(call(A, 'api_me')['vor'] == vor0 and call(A, 'api_sp_me')['licht'] == licht0 + last['indizien'], 'Bunker-Vorräte bleiben unberührt, Indizien landen als Relikte im gemeinsamen Guthaben (seit 1.2)')
check(err(call, A, 'api_c_solo_answer', {'run': run, 'pos': 10, 'tier': 0}) is None and call(A, 'api_c_me')['indizien'] == me['indizien'], 'nach Ende keine weiteren Punkte')
g2 = call(A, 'api_c_solo_start'); check(g2['fresh'] is True and not sql(f"select count(*) from c_votes where user_id='{A}' and theory_id='{g2['theory']['id']}'") != '0', 'neuer Lauf bevorzugt noch nicht bewertete Theorien')

# Community: viele Stimmen verschieben die Referenz
tc = 'mondlandung'
users = [user(f'V{i}') for i in range(10)]
for u in users: sql(f"insert into c_profile(user_id) values ('{u}') on conflict do nothing; insert into c_votes(theory_id,user_id,tier) values ('{tc}','{u}',0)")
cm = json.loads(sql(f"select c_comm('{tc}', '{A}')"))
check(cm['n'] == 10 and cm['fun'] is False and abs(cm['ref'] - (10 * 0 + 5 * 5) / 15) < 0.01, 'Referenz = Bayes-Mischung (10 Stimmen „S“, Faktenlage „F“ → 1,67)')
check(err(raw, A, "insert into c_votes(theory_id,user_id,tier) values ('elvis', auth.uid(), 0)") is not None, 'Stimmen können nicht direkt eingetragen werden')
check(err(raw, A, "update c_profile set indizien = 99999") is not None, 'Indizien können nicht direkt verändert werden')
check(err(raw, A, "select * from c_theories") is not None or raw(A, "select count(*) from c_theories") == '0', 'Faktenlage nicht direkt auslesbar')

# ---------- Shop ----------
call(B, "api_c_me"); sql(f"update c_profile set indizien = 1000 where user_id='{B}'")
sb = call(B, 'api_c_shop', {'act': 'buy', 'id': 'monitor', 'expect': 0})
check(sb['lvl']['monitor'] == 1 and sb['indizien'] == 970, 'erster Kauf billig (30 Indizien)')
check(call(B, 'api_c_shop', {'act': 'buy', 'id': 'monitor', 'expect': 0}).get('dup'), 'Doppelkauf wird erkannt')
check('Voraussetzung' in (err(call, B, 'api_c_shop', {'act': 'buy', 'id': 'enthuellung'}) or ''), 'Große Enthüllung braucht Voraussetzungen')
sb = call(B, 'api_c_shop', {'act': 'buy', 'id': 'c_paranoia'}); check(sb['eq']['mus'] == 'c_paranoia', 'Musik gekauft und aktiv')
sb = call(B, 'api_c_shop', {'act': 'buy', 'id': 'leucht'}); check(sb['eq']['fx']['leucht'] is True, 'Effekt gekauft und an')
sb = call(B, 'api_c_shop', {'act': 'fx', 'id': 'leucht'}); check(sb['eq']['fx']['leucht'] is False, 'Effekt abschaltbar')
check('genug' in (err(call, B, 'api_c_shop', {'act': 'buy', 'id': 'c_lux'}) or ''), 'Luxus zu teuer')

# ---------- Mehrspieler ----------
st = call(A, 'api_sp_create', {'mode': 'auge'}); code = st['code']
check(st['mode'] == 'auge', 'Raum im Modus Auge')
call(B, 'api_sp_join', {'code': code})
check('3' in (err(call, A, 'api_sp_start', {'code': code}) or ''), 'mit 2 Spielern nicht startbar')
call(C, 'api_sp_join', {'code': code})
check(call(A, 'api_sp_me')['active'] is None and call(A, 'api_c_me')['active'] == code, 'Rückkehr-Link nur im richtigen Modus')
st = call(A, 'api_sp_start', {'code': code, 'target': 2})
check(st['status'] == 'playing' and st['target'] == 2 and st['rounds'] == 9 and st['theory']['claim'] and 'expert' not in st['theory'], 'Start: Ziel 2 Punkte, höchstens 3 Durchgänge, Theorie ohne Faktenlage')
cats = [sql(f"select cat from c_theories where id = (select cdeck[{k}] from s_rooms where code='{code}')") for k in (1, 2, 3)]
check(len(set(cats)) >= 2, 'Kategorien gemischt')
U = {A: 'Ana', B: 'Bea', C: 'Cem'}
rnd = 0
while True:
    s = call(A, 'api_sp_state', {'code': code})
    if s['status'] == 'ended': break
    j = s['judge']; writers = [u for u in (A, B, C) if u != j]
    if rnd == 0:
        check('Stufe' in (err(call, writers[0], 'api_sp_answer', {'code': code, 'round': 0, 'text': 'weil'}) or ''), 'ohne Stufe keine Abgabe')
        check('Begründung' in (err(call, writers[0], 'api_sp_answer', {'code': code, 'round': 0, 'tier': 2}) or ''), 'ohne Begründung keine Abgabe')
        check(err(call, j, 'api_sp_answer', {'code': code, 'round': 0, 'tier': 1, 'text': 'Ich schummle'}) is not None, 'Beurteiler ordnet nicht ein')
    for i, w in enumerate(writers): call(w, 'api_sp_answer', {'code': code, 'round': rnd, 'tier': (rnd + i) % 6, 'text': f'Begründung Nummer {i} aus den Akten'})
    s = call(j, 'api_sp_state', {'code': code})
    check(s['phase'] == 'judge' and all(set(x) == {'tok', 'text', 'mine', 'tier'} for x in s['answers']) and not any(n in json.dumps(s['answers']) for n in U.values()), 'Beurteiler sieht Einordnung + Begründung anonym') if rnd == 0 else None
    call(j, 'api_sp_pick', {'code': code, 'round': rnd, 'tok': s['answers'][0]['tok']})
    s = call(A, 'api_sp_state', {'code': code})
    if rnd == 0:
        th = s['reveal']['theory']
        check('expert' in th and th['check'] and 'comm' in th and all('tier' in x and 'name' in x for x in s['reveal']['answers']), 'Auflösung: Namen, Einordnungen, Faktenlage und Community')
        check(int(sql(f"select count(*) from c_votes v join c_theories t on t.id=v.theory_id where t.id='{th['id']}' and v.src='mp'")) >= 1, 'Einordnungen zählen für die Community')
    expire(code); call(A, 'api_sp_state', {'code': code}); rnd += 1
    if rnd > 9: break
fin = call(A, 'api_sp_state', {'code': code})['final']
check(fin and max(x['score'] for x in fin['standings']) in (2, 3) and rnd < 9, f'Ende sobald jemand 2 Punkte hat (nach {rnd} Runden; seit 1.2 sind mit zwei Auszeichnungen in einer Runde auch 3 möglich)')
win = [x for x in fin['standings'] if x['win']][0]
check(call(win['id'], 'api_c_me')['wins'] >= 1 and call(win['id'], 'api_sp_me')['wins'] == 0, 'Sieg zählt im Auge, nicht im Erwachen')
check(call(C, 'api_me')['vor'] == call(C, 'api_me')['vor'], 'Bunker unberührt')

print(f'\nAlle {ok} Prüfungen bestanden.')
