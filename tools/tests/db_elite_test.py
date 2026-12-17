"""Tests für den Weg in die Elite (Säulen aus Mehrspieler-Partien) und die Tagesfragen (Migration 10).
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys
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
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@e')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return None
    except RuntimeError as e: return str(e)
n_code = 0
def match(kind, users, days_ago=0, winner=None, pts=2, runden=8):
    """Simuliert eine beendete Mehrspieler-Partie in der (serverseitigen) Historie."""
    global n_code; n_code += 1; code = f'T{n_code:04d}'
    for u in users:
        d = {'code': code, 'sieg': u == winner, 'punkte': pts, 'runden': runden}
        sql(f"insert into history (user_id, kind, data, created_at) values ('{u}', '{kind}', '{json.dumps(d)}', now() - interval '{days_ago} days')")
def pil(u): return {p['key']: p for p in call(u, 'api_o_me')['pillars']}

A, B, C, D = user('Ada'), user('Ben'), user('Cleo'), user('Dio')
me = call(A, 'api_o_me')
check(len(me['pillars']) == 3 and all(p['pts'] == 0 and p['max'] == 1200 for p in me['pillars']) and not me['elite'], 'drei leere Säulen, noch nicht Elite')

# ---------- Säulen (seit 1.2: Prüfungen statt Punkte, Details in db_orden_test) ----------
match('erwachen_ende', [A, B, C], winner=A, pts=3)
check(pil(A)['erwachen']['pts'] == 0, 'seit 1.2: Partien allein laden keine Säule mehr, es zählen Prüfungen')
check(err(raw, A, "update o_profile set elite_at = now()") is not None, 'Elite kann man sich nicht selbst eintragen')
check(err(raw, A, "insert into history (user_id, kind, data) values (auth.uid(), 'erwachen_ende', '{}')") is not None, 'Historie kann man nicht selbst fälschen')
check(err(raw, A, "insert into o_trials (user_id, id) values (auth.uid(), 'a_zehn')") is not None, 'Prüfungen kann man nicht selbst eintragen')

# ---------- Bis zur Elite (Prüfungen per Gutschrift simuliert) ----------
def full(u): sql(f"update o_profile set credit = '{{\"endzeit\":3,\"erwachen\":3,\"auge\":3}}', nacht_at = now() where user_id = '{u}'")   # seit 1.2: letzte Nacht bestanden
call(D, 'api_o_me'); sql(f"update o_profile set credit = '{{\"endzeit\":3,\"erwachen\":3,\"auge\":2}}' where user_id = '{D}'")
r = call(D, 'api_o_me')
check(not r['elite'] and [p['done'] for p in r['pillars']] == [3, 3, 2], 'zwei Säulen voll, eine nicht: noch nicht Elite')
full(D); r = call(D, 'api_o_me')
check(r['elite'] and r['newElite'] and r['eliteNr'] == 1 and r['charge'] == 100, 'alle drei Säulen voll → Elite, Auserwählter Nr. 1')
check(call(D, 'api_o_me')['newElite'] is True, 'Aufnahme-Sequenz wartet, bis sie gezeigt wurde')
call(D, 'api_o_ack')
check(call(D, 'api_o_me')['newElite'] is False and call(D, 'api_o_me')['eliteNr'] == 1, 'Aufnahme passiert genau einmal')
call(B, 'api_o_me'); full(B); r = call(B, 'api_o_me')
check(r['eliteNr'] == 2 and r['eliteCount'] == 2 and r['players'] == 4 and r['elitePct'] == 50.0, 'Nummern fortlaufend, Anteil der Elite wird berechnet')
el = call(A, 'api_o_elite')
check([x['nr'] for x in el] == [1, 2] and el[0]['name'] == 'Dio' and not el[0]['me'], 'Liste der Auserwählten')

# ---------- Tagesfragen ----------
t = call(A, 'api_d_today', {'mode': 'endzeit'})
check(t['q'] and t['mine'] is None and t['count'] == 0, 'Endzeit hat eine Tagesfrage')
qs = {m: call(A, 'api_d_today', {'mode': m})['q'] for m in ('endzeit', 'erwachen', 'auge')}
check(len(set(qs.values())) == 1, 'seit 1.2: eine Tagesfrage für alle Modi')
check(sql("select (d_question(d_theme(d_today()), d_today())).id <> (d_question(d_theme(d_today()), d_today() + 3)).id") == 't', 'beim nächsten Tag mit demselben Thema kommt eine andere Frage')
check(err(call, A, 'api_d_today', {'mode': 'bunker'}) is not None, 'unbekannter Modus wird abgelehnt')
check('antworten' in (err(call, A, 'api_d_feed', {'mode': 'endzeit'}) or ''), 'fremde Antworten erst nach der eigenen')
check(err(call, A, 'api_d_answer', {'mode': 'endzeit', 'text': 'ja'}) is not None, 'zu kurze Antwort wird abgelehnt')
check(err(call, A, 'api_d_answer', {'mode': 'endzeit', 'text': 'Schau auf www.beispiel.de'}) is not None, 'keine Links')
t = call(A, 'api_d_answer', {'mode': 'endzeit', 'text': 'KI ist gefährlich, wenn wir sie blind machen lassen.'})
check(t['mine']['text'].startswith('KI ist') and t['count'] == 1, 'Antwort abgeschickt')
t = call(A, 'api_d_answer', {'mode': 'endzeit', 'text': 'KI ist nur so gefährlich wie die Menschen, die sie bauen.'})
check(t['count'] == 1 and 'Menschen' in t['mine']['text'], 'Antwort lässt sich ändern, zählt aber nur einmal')
for u, txt in ((B, 'Atomkrieg ist schlimmer als KI.'), (C, 'Ich glaube, wir kriegen das hin.'), (D, 'Wer Angst hat, denkt nicht klar.')):
    call(u, 'api_d_answer', {'mode': 'endzeit', 'text': txt})
f = call(A, 'api_d_feed', {'mode': 'endzeit', 'limit': 10})
check(f['total'] == 4 and len(f['items']) == 4 and sum(1 for x in f['items'] if x['mine']) == 1, 'nach eigener Antwort: alle Antworten zum Scrollen')
check([x['id'] for x in f['items']] == [x['id'] for x in call(A, 'api_d_feed', {'mode': 'endzeit'})['items']], 'Reihenfolge bleibt beim Nachladen stabil')
p1 = call(A, 'api_d_feed', {'mode': 'endzeit', 'limit': 2}); p2 = call(A, 'api_d_feed', {'mode': 'endzeit', 'limit': 2, 'offset': 2})
check(len({x['id'] for x in p1['items'] + p2['items']}) == 4, 'Nachladen in Häppchen ohne Doppelte')
bid = next(x['id'] for x in f['items'] if x['name'] == 'Ben'); aid = next(x['id'] for x in f['items'] if x['mine'])
r = call(A, 'api_d_like', {'id': bid}); check(r['liked'] and r['likes'] == 1, 'Like')
r = call(A, 'api_d_like', {'id': bid}); check(not r['liked'] and r['likes'] == 0, 'zweites Tippen nimmt das Like zurück')
call(A, 'api_d_like', {'id': bid}); call(C, 'api_d_like', {'id': bid})
check(err(call, A, 'api_d_like', {'id': aid}) is not None, 'eigene Antwort kann man nicht liken')
E = user('Eli'); check(err(call, E, 'api_d_like', {'id': bid}) is not None, 'liken erst nach eigener Antwort')
check(err(raw, A, "select * from d_answers") is not None, 'Antworten sind nicht direkt lesbar')
for u in (A, C, D): call(u, 'api_d_report', {'id': bid})
call(A, 'api_d_report', {'id': bid})
check(int(sql(f"select reports from d_answers where id={bid}")) == 3, 'jede Person meldet nur einmal')
check(all(x['id'] != bid for x in call(C, 'api_d_feed', {'mode': 'endzeit'})['items']), 'ab 3 Meldungen für andere verborgen')
check(any(x['id'] == bid for x in call(B, 'api_d_feed', {'mode': 'endzeit'})['items']), 'der Verfasser sieht seine Antwort weiter')
# Antwort des Tages von gestern
sql(f"update d_answers set day = day - 1, mode = d_theme(d_today() - 1) where id = {aid}"); sql(f"update d_answers set likes = 5 where id = {aid}")  # seit 1.2: Thema von gestern
t = call(D, 'api_d_today', {'mode': 'endzeit'})
check(t['best'] and t['best']['name'] == 'Ada' and t['best']['likes'] == 5, 'Antwort des Tages von gestern (meiste Likes)')
check(call(A, 'api_d_today', {'mode': 'endzeit'})['mine'] is None, 'gestern zählt nicht als heute beantwortet')

print(f'Alle {ok} Prüfungen bestanden.')
