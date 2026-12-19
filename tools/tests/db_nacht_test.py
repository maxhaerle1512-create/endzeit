"""Tests für Version 1.0 „Nachtschicht“ (Teil 1, Migration 14): gleiche Startwerte, Energie und Reaktionen im Mehrspieler,
Zeitlimit, Hilfslieferung, Auszeichnungen, neue Belohnung. Vorher tools/reset_local_db.sh ausführen."""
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
    out = json.loads(sql(q))
    # Diese Tests prüfen die Regeln ohne Riss (der hat eigene Tests in db_riss_test.py)
    if fn == 'api_room_start' and isinstance(out, dict) and out.get('status') == 'playing': sql(f"update rooms set riss_idx = '{{}}' where id = {out['rid']}")
    return out
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return ''
    except RuntimeError as e: return str(e)
def target(card): return j(f"select public.card_target('{card}')")
def near(a, b): return sql(f"select public.is_near({a},{b})") == 't'
def far(t): return next(k for k in range(6) if k != t and not near(t, k))
def ids(tier, n): return sql(f"select id from cards c where (public.card_target(c.id)->>'t')::int = {tier} order by id limit {n}").split('\n')

def room(a, b, *more, **opt):
    code = call(a, 'api_room_create', opt)['code']
    for u in (b,) + more: call(u, 'api_room_join', {'code': code})
    call(a, 'api_room_start', {'code': code}); return code
def st(u, code): return call(u, 'api_room_state', {'code': code})
def pl(u, code, who): return next(p for p in st(u, code)['players'] if p['id'] == who)
def setcard(code, card): sql(f"update rooms set deck[idx+1] = '{card}' where code = '{code}'")
def vote(u, code, card, r=0, tier_ok=True, time_ok=True):
    tg = target(card); t = tg['t'] if tier_ok else far(tg['t']); s = tg['s'] if time_ok else (6 if tg['s'] < 3 else 0)
    return call(u, 'api_room_vote', {'code': code, 'idx': st(u, code)['idx'], 't': t, 's': s, 'r': r})
def res(rv, who): return next(x for x in rv['results'] if x['id'] == who)
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def nxt(u, code): call(u, 'api_room_next', {'code': code, 'idx': st(u, code)['idx']}); dec_weiter(code)

# ---------- 1. Werte und gleiche Startwerte ----------
NS = j("select public.g_ns()")
check(NS['hp'] == 200 and NS['energy'] == 16 and NS['cost'] == [0, 2, 4] and NS['secs'] == 30 and NS['len'] == 12, 'Nachtschicht: 200 HP, 16 Energie, 30 s pro Meldung (seit 1.4), 12 Akten')
check(NS['rew'] == {'done': 200, 'perf': 250, 'surv': 100, 'win': 150, 'award': 50} and NS['help'] == {'hp': 20, 'en': 2}, 'Belohnung und Hilfslieferung wie im Konzept')
A, B = user('Ada'), user('Ben')
sql(f"""update players set bk = jsonb_set(jsonb_set(bk,'{{gad}}','{{"akku":1,"funk":1,"sensor":1,"tesla":1}}'),'{{lv}}','{{"gen":5,"cmd":2,"lager":2,"werk":2}}') where id = '{A}'""")
call(A, 'api_me')
code = room(A, B); s0 = st(A, code)
check(s0['hpMax'] == 200 and all(p['hp'] == 200 and p['en'] == 16 for p in s0['players']), 'alle starten mit 200 HP und 16 Energie, egal wie ausgebaut')
check(s0['voteUntil'] and 28000 <= s0['voteUntil'] - s0['now'] <= 30500, 'die Uhr läuft: 30 Sekunden für die erste Meldung')

# ---------- 2. Schaden nach Stufe und Reaktion, gleich für alle ----------
S = ids(0, 3); F = ids(5, 2)
setcard(code, S[0]); vote(A, code, S[0], r=0, tier_ok=False, time_ok=False); vote(B, code, S[0], r=2)
rv = st(A, code)['reveal']; a_, b_ = res(rv, A), res(rv, B)
check(a_['dmg'] == 60 and a_['hp'] == 140 and not a_['blocked'], 'Normalbetrieb bei S: 60 Schaden – gut ausgebaute Bunker schützen nicht mehr (Tesla, Geräte)')
check(b_['dmg'] == 6 and b_['cost'] == 4 and b_['back'] == 2 and b_['energy'] == 14 and b_['hp'] == 194, 'Vollalarm bei S: 6 Schaden, −4 Energie, +2 zurück (Stufe und Zeitpunkt)')
check(a_['p'] < b_['p'] and rv['winner'] == B, 'Punkte wie bisher; Rundensieg wird gezählt')
check(rv['pressure'] == 0 and not rv['bonus'] and not rv['allHit'], 'kein Endzeit-Druck und kein Siegerbonus mehr')
check(st(A, code)['voteUntil'] is None, 'beim Aufdecken steht die Uhr')
nxt(A, code); check(st(A, code)['voteUntil'] - st(A, code)['now'] > 20000, 'nächste Akte: Uhr läuft neu')

# Reaktion bleibt bis zum Aufdecken geheim
setcard(code, S[1]); vote(A, code, S[1], r=1)
s1 = st(B, code); raw = json.dumps(s1)
check('"vote_r"' not in raw and s1['reveal']['idx'] == 0 and sql(f"select vote_r is null from room_players where user_id='{A}'") == 't', 'Reaktion der anderen bleibt bis zum Aufdecken verdeckt')
vote(B, code, S[1], r=0)
rv = st(A, code)['reveal']; check(res(rv, A)['dmg'] == 30 and res(rv, A)['r'] == 1 and res(rv, B)['dmg'] == 60, 'Vorsorge: halber Schaden (30), Normalbetrieb voll (60)')
nxt(A, code)

# Unnötiger Vollalarm und Energie-Grenzen
setcard(code, F[0]); vote(A, code, F[0], r=2); vote(B, code, F[0], r=0)
rv = st(A, code)['reveal']; check(res(rv, A)['waste'] and res(rv, A)['dmg'] == 0 and not res(rv, B)['waste'], 'Vollalarm bei harmloser Akte zählt als unnötig')
nxt(A, code)
sql(f"update room_players set energy = 3 where user_id = '{A}'")
check('Nicht genug Energie' in err(vote, A, code, S[2], 2) and 'Ungültige Reaktion' in err(vote, A, code, S[2], 5), 'zu wenig Energie oder unbekannte Reaktion wird abgelehnt')

# ---------- 3. Zeitlimit ----------
setcard(code, S[2]); vote(A, code, S[2], r=1)
sql(f"update rooms set vote_until = now() - interval '5 seconds' where code = '{code}'")
r_ = vote(B, code, S[2], r=0)
check(r_.get('late') and r_['phase'] == 'reveal' and not res(r_['reveal'], B)['voted'], 'nach Ablauf der Zeit: keine Einordnung mehr, es wird aufgedeckt')
check(res(r_['reveal'], B)['dmg'] == 60 and res(r_['reveal'], A)['dmg'] == 30, 'wer zu spät ist, bekommt den vollen Schaden; die Reaktion der anderen gilt')
nxt(A, code)
sql(f"update rooms set vote_until = now() - interval '5 seconds' where code = '{code}'")
check(call(B, 'api_room_heartbeat', {'code': code})['phase'] == 'reveal', 'auch ohne jede Einordnung deckt die abgelaufene Uhr auf (über das Lebenszeichen)')
nxt(A, code)

# ---------- 4. Notfunk und Hilfslieferung ----------
C = user('Cem'); code = room(A, B, C)
check('nur aus dem Notfunk' in err(call, A, 'api_room_help', {'code': code, 'to': B, 'kind': 'hp'}), 'Hilfslieferung nur aus dem Notfunk')
sql(f"update room_players set hp = 0 where user_id = '{C}'; update room_players set hp = 150, energy = 15 where user_id = '{A}'")
check('Unbekannter Empfänger' in err(call, C, 'api_room_help', {'code': code, 'to': C, 'kind': 'hp'}), 'nicht an sich selbst')
check('Ungültige Lieferung' in err(call, C, 'api_room_help', {'code': code, 'to': A, 'kind': 'vor'}), 'nur HP oder Energie')
h = call(C, 'api_room_help', {'code': code, 'to': A, 'kind': 'en'})
check(h['help']['gain'] == 1 and pl(A, code, A)['en'] == 16, 'Energie-Lieferung: höchstens bis 16 (hier +1)')
check('schon unterwegs' in err(call, C, 'api_room_help', {'code': code, 'to': B, 'kind': 'hp'}), 'nur einmal pro Partie')
check(any('Hilfslieferung an Ada' in m['m'] for m in st(B, code)['msgs']), 'alle sehen die Lieferung im Funk')
sql(f"update room_players set help_used = false, help_eff = 0 where user_id = '{C}'")
h = call(C, 'api_room_help', {'code': code, 'to': A, 'kind': 'hp'})
check(h['help']['gain'] == 20 and pl(A, code, A)['hp'] == 170, 'HP-Lieferung: +20 HP')
sql(f"update room_players set hp = 0 where user_id = '{B}'; update room_players set help_used = false where user_id = '{C}'")
check('schon am Boden' in err(call, C, 'api_room_help', {'code': code, 'to': B, 'kind': 'hp'}), 'Notfunk-Bunker können nichts empfangen')
card = st(A, code)['deck'][st(A, code)['idx']]
vote(C, code, card, r=2); vote(A, code, card); vote(B, code, card)
rv = st(A, code)['reveal']; check(res(rv, C)['dmg'] == 0 and res(rv, C)['r'] == 0 and res(rv, C)['cost'] == 0 and res(rv, C)['p'] > 0, 'im Notfunk: weiter Punkte, kein Schaden, keine Energiekosten')

# Nachbesserungen nach Prüfung
sql(f"update room_players set energy = 16 where user_id = '{A}'")
check('Dieser Bunker ist schon voll versorgt' in err(call, C, 'api_room_help', {'code': code, 'to': A, 'kind': 'en'}), 'wirkungslose Lieferung verbraucht die Gelegenheit nicht')
sql(f"update room_players set hp = 5 where user_id = '{A}'"); nxt(A, code); setcard(code, S[0])
check(st(A, code)['myReact'] is None, 'eigene Reaktion erst nach dem Einordnen gespeichert')
vote(A, code, S[0], r=1); check(st(A, code)['myReact'] == 1 and st(B, code).get('myReact') is None, 'nach Neuladen sieht nur man selbst die eigene Reaktion')
sql(f"update rooms set vote_until = now() - interval '5 seconds' where code = '{code}'")
h = call(C, 'api_room_help', {'code': code, 'to': A, 'kind': 'hp'})
check(h.get('late') and h['phase'] == 'reveal' and res(h['reveal'], A)['dmg'] == 5 and res(h['reveal'], A)['hp'] == 0, 'Uhr abgelaufen: erst aufdecken, Lieferung kommt zu spät; gemeldeter Schaden = tatsächlicher Abzug (5)')
check(call(A, 'api_room_vote', {'code': code, 't': 0, 's': 0}).get('dup'), 'Einordnung ohne Aktennummer wird nicht gewertet')
sql(f"update rooms set reveal = jsonb_set(reveal, '{{decided}}', 'true') where code = '{code}'; update room_players set hp = 50 where user_id = '{B}'")
check('schon entschieden' in err(call, C, 'api_room_help', {'code': code, 'to': B, 'kind': 'hp'}), 'nach der letzten Akte keine Lieferung mehr')

# ---------- 5. Ende: Auszeichnungen und Belohnung ----------
D_, E_ = user('Dan'), user('Eva'); code = room(D_, E_)
for k in range(11):
    c = st(D_, code)['deck'][st(D_, code)['idx']]; vote(D_, code, c, r=0); vote(E_, code, c, r=0, tier_ok=False); nxt(D_, code)
i = st(D_, code)['idx']
sql(f"update room_players set hp = 120, score = 1300, waste = 0, help_eff = 0 where user_id = '{D_}'; update room_players set hp = 0, score = 400, waste = 3, help_eff = 20 where user_id = '{E_}'")
sql(f"update players set vor = 0 where id in ('{D_}','{E_}')")
for u in (D_, E_): call(u, 'api_room_vote', {'code': code, 'idx': i, 't': 5, 's': 6})
nxt(D_, code)
fin = st(D_, code)['final']; S_ = {s['id']: s for s in fin['standings']}
d, e = S_[D_], S_[E_]
check(d['win'] and d['total'] == d['score'] + 200 and e['survBonus'] == 0, 'Sieger nach Punkten, +200 fürs Überleben')
check(sorted(d['awards']) == ['analyst', 'bunker', 'kopf'] and e['awards'] == ['retter'], f"Auszeichnungen: Letzter sicherer Bunker, Bester Analyst, Kühler Kopf, Retter der Nacht ({d['awards']}, {e['awards']})")
check(d['rew']['done'] == 200 and d['rew']['surv'] == 100 and d['rew']['win'] == 150 and d['rew']['awards'] == 150 and 0 <= d['rew']['perf'] <= 250, f"Belohnung: 200 + Leistung + 100 + 150 + 3 × 50 ({d['rew']})")
check(e['rew']['surv'] == 0 and e['rew']['win'] == 0 and e['rew']['awards'] == 50 and e['earn'] == sum(e['rew'].values()), 'Notfunk: keine Überlebens- und Siegesbelohnung, Auszeichnung zählt')
check(all(s['gain'] == s['earn'] - s['lostCap'] for s in S_.values()), 'gutgeschrieben = verdient − was nicht ins Lager passt')
check(e['rew']['perf'] == round(250 * e['score'] / (12 * 130)), 'eigene Leistung: Anteil an den möglichen Punkten × 250')
K1, K2 = user('Kai'), user('Kim'); code = room(K1, K2)
for k in range(12):
    c = st(K1, code)['deck'][st(K1, code)['idx']]; vote(K1, code, c)
    if k < 3: vote(K2, code, c)
    else: sql(f"update rooms set vote_until = now() - interval '5 seconds' where code = '{code}'"); call(K1, 'api_room_heartbeat', {'code': code})
    nxt(K1, code)
S_ = {s['id']: s for s in st(K1, code)['final']['standings']}
check(S_[K2]['rew']['done'] == 50 and S_[K1]['rew']['done'] == 200, f"Abschluss-Vorräte nur für wirklich gespielte Meldungen (3 von 12 = {S_[K2]['rew']['done']})")
check('kopf' not in S_[K2]['awards'], 'wer kaum mitspielt, wird kein Kühler Kopf')
# alle gleich: keine Auszeichnung für alle
G1, G2 = user('Gil'), user('Gus'); code = room(G1, G2)
for k in range(12):
    c = st(G1, code)['deck'][st(G1, code)['idx']]; vote(G1, code, c); vote(G2, code, c); nxt(G1, code)
S_ = {s['id']: s for s in st(G1, code)['final']['standings']}
check(all('kopf' not in s['awards'] and 'retter' not in s['awards'] for s in S_.values()), 'gleich gute Spieler: keine Auszeichnung „Kühler Kopf“ oder „Retter“ geschenkt')
check(all(s['win'] and s['rank'] == 1 for s in S_.values()) or len({s['total'] for s in S_.values()}) == 2, 'Gleichstand teilt Platz 1')

# ---------- 6. Spielseite ----------
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check("api('api_room_vote',{code:mCode,idx:G.i,t:G.sel,s:G.stop,r:G.react})" in app, 'Spielseite schickt die Reaktion auch im Mehrspieler')
check("api_room_help" in app and 'id="helpBox"' in html, 'Spielseite: Hilfslieferung aus dem Notfunk')
check('id="mTimer"' in html and 'voteUntil' in app, 'Spielseite: Uhr für die Meldung')

print(f'\nAlle {ok} Prüfungen bestanden.')
