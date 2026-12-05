"""Tests für den Modus „Der Orden“ (Migration 9): Riss, Kaninchenbau, Echos, Ränge, Rätsel.
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o /dev/null\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    return json.loads(sql(q))
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o /dev/null\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;")
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@o')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return None
    except RuntimeError as e: return str(e)
def expire(code): sql(f"update o_rooms set deadline = now() - interval '10 seconds' where code='{code}'")
def bw(u): return int(sql(f"select bw from o_profile where user_id='{u}'") or 0)

A, B, C, D = user('Ana'), user('Bea'), user('Cem'), user('Dan')
U = [A, B, C, D]

# ---------- Profil, Rang, Rätsel ----------
me = call(A, 'api_o_me')
check(me['bw'] == 0 and me['rang'] == 0 and len(me['ranks']) == 5 and len(me['riddles']) == 4 and me['klarheit'] == 2, 'Profil startet als Novize mit 2 Klarheit')
check('Reihe' in (err(call, A, 'api_o_solve', {'nr': 2, 'answer': 'spiegel'}) or ''), 'Rätsel nur der Reihe nach')
r = call(A, 'api_o_solve', {'nr': 1, 'answer': 'falsch'}); check(r['solved'] is False, 'falsche Antwort wird abgelehnt')
r = call(A, 'api_o_solve', {'nr': 1, 'answer': ' Se-hen '}); check(r['solved'] and 1 in r['init'] and r['rang'] == 0, 'Rätsel 1 gelöst, Rang bleibt ohne genug Bewusstsein')
sql(f"select o_add('{A}', 600, 'test')")
check(call(A, 'api_o_me')['rang'] == 1 and call(A, 'api_o_me')['klarheit'] == 3, 'mit 600 Bewusstsein + Rätsel 1 → Suchender, +1 Klarheit')
check(err(raw, A, "update o_profile set bw = 99999") is not None, 'Bewusstsein kann nicht direkt verändert werden')
check(err(raw, A, "select * from o_riddles") is not None, 'Rätsel-Lösungen sind nicht lesbar')
for _ in range(8): call(B, 'api_o_solve', {'nr': 1, 'answer': 'x'})
check('Versuche' in (err(call, B, 'api_o_solve', {'nr': 1, 'answer': 'sehen'}) or ''), 'höchstens 8 Versuche in 10 Minuten')

# ---------- Der Riss ----------
st = call(A, 'api_o_create', {'mode': 'riss'}); code = st['code']
check(st['mode'] == 'riss' and st['status'] == 'lobby', 'Riss-Raum erstellt')
call(B, 'api_o_join', {'code': code})
check('3' in (err(call, A, 'api_o_start', {'code': code}) or ''), 'Riss: mindestens 3 Spieler')
call(C, 'api_o_join', {'code': code}); call(D, 'api_o_join', {'code': code})
check(err(call, B, 'api_o_start', {'code': code}) is not None, 'nur der Spielleiter startet')
st = call(A, 'api_o_start', {'code': code})
check(st['status'] == 'playing' and st['phase'] == 'h1' and st['rounds'] == 3 and st['hand']['text'], 'Start: 3 Szenen, jeder bekommt seine Version')
check(err(raw, A, "select * from o_hands") is not None and err(raw, A, "select * from o_secret") is not None, 'Hände und Geheimnis sind nicht direkt lesbar')
texts = {u: call(u, 'api_o_state', {'code': code})['hand']['text'] for u in U}
check(len(set(texts.values())) == 2, 'genau zwei Versionen der Szene im Umlauf')
rid = sql(f"select id from o_rooms where code='{code}'")
info = json.loads(sql(f"select data->'r0' from o_secret where room_id={rid}"))
odd = info['odd']
check(len(odd) == 1, 'bei 4 Spielern lebt einer in der anderen Zeitlinie')
check('Farben' in (err(call, A, 'api_o_act', {'code': code, 'round': 0, 'act': 'hint', 'text': 'Es ist alles rot'}) or ''), 'Farbwörter sind verboten')
check('Zahlen' in (err(call, A, 'api_o_act', {'code': code, 'round': 0, 'act': 'hint', 'text': 'Es ist 3 Uhr'}) or ''), 'Ziffern sind verboten')
scene = json.loads(sql(f"select slots from r_scenes where id={info['scene']}"))
word = next(w for sl in scene for w in sl if len(w) >= 4 and not any(ch.isdigit() for ch in w))
check('direkt' in (err(call, A, 'api_o_act', {'code': code, 'round': 0, 'act': 'hint', 'text': 'Da ist ' + word}) or ''), 'Details aus der Szene sind verboten')
for i, u in enumerate(U[:3]): call(u, 'api_o_act', {'code': code, 'round': 0, 'act': 'hint', 'text': f'Stimmung ist ruhig Nummer {"abc"[i]}'})
s = call(A, 'api_o_state', {'code': code})
check(s['phase'] == 'h1' and len([h for h in s['hints'] if not h['me']]) == 0, 'fremde Hinweise bleiben bis zum Ende der Runde verdeckt')
call(D, 'api_o_act', {'code': code, 'round': 0, 'act': 'hint', 'text': 'fühlt sich vertraut an'})
s = call(A, 'api_o_state', {'code': code})
check(s['phase'] == 'h2' and len(s['hints']) == 4, 'alle haben geschrieben → zweite Hinweisrunde, erste Hinweise sichtbar')
expire(code); s = call(A, 'api_o_state', {'code': code})
check(s['phase'] == 'vote', 'Zeit abgelaufen → Abstimmung')
o = odd[0]; others = [u for u in U if u != o]
check(err(call, A, 'api_o_act', {'code': code, 'round': 0, 'act': 'vote', 'target': A}) is not None, 'man kann nicht für sich selbst stimmen')
before = {u: int(sql(f"select score from o_players where room_id={rid} and user_id='{u}'")) for u in U}
# zwei finden den Anderen, einer nicht; der Andere ahnt es selbst
call(others[0], 'api_o_act', {'code': code, 'round': 0, 'act': 'vote', 'target': o})
call(others[1], 'api_o_act', {'code': code, 'round': 0, 'act': 'vote', 'target': o})
call(others[2], 'api_o_act', {'code': code, 'round': 0, 'act': 'vote', 'target': others[0]})
s = call(o, 'api_o_act', {'code': code, 'round': 0, 'act': 'vote', 'target': others[2], 'self': True})
check(s['phase'] == 'reveal' and s['reveal']['wOrig'] != s['reveal']['wAlt'], 'alle haben gewählt → Auflösung mit beiden Versionen')
pts = s['reveal']['pts']
check(pts[others[0]] == 25 and pts[others[1]] == 25, 'Treffer: 5 fürs Mitmachen + 20 fürs Finden')
check(pts[others[2]] == 5, 'falsch gewählt: nur Teilnahme')
check(pts[o] == 5 + 40, 'Anderer wurde gefunden, hat es aber selbst geahnt: +40')
check(s['reveal']['odd'][0]['caught'] is True, 'Auflösung zeigt: gefunden')
check(err(sql, f"insert into o_events(room_id,round,data) values ({rid},0,'{{}}')") is not None, 'jede Runde wird genau einmal ausgewertet')
s = call(A, 'api_o_next', {'code': code, 'round': 0})
check(s['round'] == 1 and s['phase'] == 'h1', 'Spielleiter → nächste Szene')
for rnd in (1, 2):
    expire(code); call(A, 'api_o_state', {'code': code}); expire(code); call(A, 'api_o_state', {'code': code}); expire(code)
    s = call(A, 'api_o_state', {'code': code}); check(s['phase'] == 'reveal' and s['round'] == rnd, f'Szene {rnd + 1} läuft per Zeitablauf durch')
    sql(f"update o_rooms set deadline = now() - interval '1 second' where code='{code}'")
    s = call(A, 'api_o_state', {'code': code})
check(s['status'] == 'ended' and len(s['final']['standings']) == 4, 'nach 3 Szenen: Endstand')
before_end = {u: (45 if u == o else 25 if u in others[:2] else 5) for u in U}
st_ = {x['id']: x for x in s['final']['standings']}
check(all(bw(u) >= st_[u]['bw'] for u in U) and st_[o]['bw'] == 45 + 25 and st_[o]['win'] and all(x['score'] == before_end[x['id']] for x in st_.values()), 'Bewusstsein landet im Profil (inkl. Siegbonus)')
check(int(sql(f"select games from o_profile where user_id='{B}'")) == 1, 'Partie gezählt')

# ---------- Kaninchenbau ----------
st = call(B, 'api_o_create', {'mode': 'kb'}); kc = st['code']
for u in (A, C, D): call(u, 'api_o_join', {'code': kc})
st = call(B, 'api_o_start', {'code': kc})
check(st['phase'] == 'ermitteln' and len(st['pub']['opts']) == 3 and len(st['hand']['clues']) == 2, 'Fall startet: 3 Theorien, je 2 Spuren')
krid = sql(f"select id from o_rooms where code='{kc}'")
sec = json.loads(sql(f"select data from o_secret where room_id={krid}"))
sl = sec['sleeper']; inv = [u for u in U if u != sl]
hands = {u: call(u, 'api_o_state', {'code': kc})['hand'] for u in U}
check(hands[sl]['sleeper'] is True and hands[sl]['decoy'] and all(not hands[u]['sleeper'] for u in inv), 'genau einer ist Schläfer und kennt seine falsche Fährte')
check(all(not sec['toks'][c['tok']] for u in inv for c in hands[u]['clues']) and all(sec['toks'][c['tok']] for c in hands[sl]['clues']), 'Ermittler haben echte, der Schläfer falsche Spuren')
check(err(call, inv[0], 'api_o_act', {'code': kc, 'round': 0, 'act': 'pin', 'tok': hands[sl]['clues'][0]['tok']}) is not None, 'fremde Spuren kann man nicht anpinnen')
s = call(sl, 'api_o_act', {'code': kc, 'round': 0, 'act': 'pin', 'tok': hands[sl]['clues'][0]['tok']})
fake_post = s['board'][-1]['id']
check('tok' not in s['board'][-1]['body'], 'Pinnwand verrät keine geheimen Kennungen')
s = call(inv[0], 'api_o_act', {'code': kc, 'round': 0, 'act': 'pin', 'tok': hands[inv[0]]['clues'][0]['tok']}); real_post = s['board'][-1]['id']
call(inv[1], 'api_o_act', {'code': kc, 'round': 0, 'act': 'note', 'text': 'Ich glaube, das ist Strom.'})
s = call(inv[1], 'api_o_act', {'code': kc, 'round': 0, 'act': 'link', 'a': fake_post, 'b': real_post})
check(any(b['kind'] == 'link' for b in s['board']) and any(b['kind'] == 'note' for b in s['board']), 'Notizen und rote Fäden erscheinen auf der Pinnwand')
s = call(inv[1], 'api_o_act', {'code': kc, 'round': 0, 'act': 'check', 'post': fake_post})
check(s['checks'][str(fake_post)] is True and s['klarheit'] == 2, 'entlarvte Fälschung kostet keine Klarheit')
s = call(inv[1], 'api_o_act', {'code': kc, 'round': 0, 'act': 'check', 'post': real_post})
check(s['checks'][str(real_post)] is False and s['klarheit'] == 1, 'echte Spur prüfen kostet 1 Klarheit')
check(str(fake_post) not in call(inv[2], 'api_o_state', {'code': kc})['checks'], 'Prüfergebnisse sieht nur, wer geprüft hat')
nh = next(u for u in U if u != B)
check(err(call, nh, 'api_o_next', {'code': kc, 'round': 0, 'phase': 'ermitteln'}) is None and call(nh, 'api_o_state', {'code': kc})['phase'] == 'ermitteln', 'nur der Spielleiter beendet die Ermittlung früher')
s = call(B, 'api_o_next', {'code': kc, 'round': 0, 'phase': 'ermitteln'}); check(s['phase'] == 'vote', 'Spielleiter → Abstimmung')
truek = sec['perm'].index(sec['truth'])
for u in inv[:2]: call(u, 'api_o_act', {'code': kc, 'round': 0, 'act': 'vote', 'theory': truek, 'sleeper': sl})
call(inv[2], 'api_o_act', {'code': kc, 'round': 0, 'act': 'vote', 'theory': truek, 'sleeper': inv[0]})
s = call(sl, 'api_o_act', {'code': kc, 'round': 0, 'act': 'vote', 'theory': (truek + 1) % 3, 'sleeper': inv[0]})
rv = s['reveal']
check(s['phase'] == 'reveal' and rv['correct'] is True and rv['caught'] is True and rv['sleeperName'], 'Gruppe findet Wahrheit und Schläfer')
check(rv['pts'][inv[1]] == 40 + 20 + 5 and rv['pts'][inv[0]] == 40 + 20 + 2 and rv['pts'][sl] == 0, 'Punkte: Theorie, Schläfer, Fälschung, echte Spur; Schläfer geht leer aus')
check(fake_post in rv['fakes'] and 'story' in rv['truth'], 'Auflösung zeigt Fälschungen und die Geschichte')
sql(f"update o_rooms set deadline = now() - interval '1 second' where code='{kc}'")
s = call(B, 'api_o_state', {'code': kc}); check(s['status'] == 'ended', 'nach der Auflösung: Ende')

# Schläfer gewinnt
st = call(C, 'api_o_create', {'mode': 'kb'}); k2 = st['code']
for u in (A, B, D): call(u, 'api_o_join', {'code': k2})
call(C, 'api_o_start', {'code': k2})
sec = json.loads(sql(f"select data from o_secret where room_id=(select id from o_rooms where code='{k2}')")); sl = sec['sleeper']; truek = sec['perm'].index(sec['truth'])
expire(k2); call(C, 'api_o_state', {'code': k2})
inv = [u for u in U if u != sl]
for i, u in enumerate(inv): call(u, 'api_o_act', {'code': k2, 'round': 0, 'act': 'vote', 'theory': (truek + 1 + (i % 2)) % 3, 'sleeper': inv[(i + 1) % 3]})
s = call(sl, 'api_o_act', {'code': k2, 'round': 0, 'act': 'vote', 'theory': (truek + 1) % 3, 'sleeper': inv[0]})
check(s['reveal']['correct'] is False and s['reveal']['caught'] is False and s['reveal']['pts'][sl] == 70, 'Schläfer führt alle in die Irre und bleibt unentdeckt: +70')

# ---------- Echos ----------
check('Seher' in (err(call, A, 'api_e_start', {'zone': 2}) or ''), 'Zone 2 erst ab Seher')
j = call(B, 'api_e_start', {'zone': 1})
check(j['status'] == 'active' and j['pos'] == 1 and j['place']['name'] == 'Die Schwelle' and j['side'] in ('licht', 'schatten'), 'Reise beginnt an der Schwelle, Seite zugelost')
week = sql("select e_week()")
right = int(sql(f"select e_door(101, '{week}')"))
wrong = (right + 1) % 3
b0 = bw(B)
j = call(B, 'api_e_choose', {'id': j['id'], 'pos': 1, 'door': right})
check(j['pos'] == 2 and j['res']['ok'] and bw(B) == b0 + 10 and j['canEcho']['place'] == 101, 'richtige Tür: weiter, +10, Echo möglich')
check(err(call, B, 'api_e_echo', {'id': j['id'], 'verb': 'nimm', 'door': right, 'extra': 'Wach auf.'}) is not None, 'Hüter-Bausteine sind gesperrt')
sql(f"update e_journeys set side='licht' where id={j['id']}")
j = call(B, 'api_e_echo', {'id': j['id'], 'verb': 'nimm', 'door': right, 'extra': 'Vertrau mir.'})
check(j['left'] and j['canEcho'] is None, 'Echo hinterlassen (einmal pro Ort und Woche)')
sql(f"update e_journeys set side='schatten' where id={j['id']}")
call(B, 'api_e_echo', {'id': j['id'], 'verb': 'nimm', 'door': wrong})
check(int(sql(f"select count(*) from e_echos where user_id='{B}'")) == 1, 'zweites Echo am selben Ort wird ignoriert')
# Ein Schatten-Echo von Cem am selben Ort
jc = call(C, 'api_e_start', {'zone': 1}); sql(f"update e_journeys set side='schatten' where id={jc['id']}")
jc = call(C, 'api_e_choose', {'id': jc['id'], 'pos': 1, 'door': right})
call(C, 'api_e_echo', {'id': jc['id'], 'verb': 'nimm', 'door': wrong, 'extra': 'Es ist eine Falle.'})
eb = sql(f"select id from e_echos where user_id='{B}'"); ec = sql(f"select id from e_echos where user_id='{C}'")
# Dan sieht beide Echos
jd = call(D, 'api_e_start', {'zone': 1})
check(len(jd['echos']) == 2 and all('Durchgang' in e['text'] for e in jd['echos']), 'Echos anderer erscheinen am Ort')
check(err(raw, D, "select * from e_echos") is not None, 'Echos sind nicht direkt lesbar (Seite bleibt geheim)')
b1, c1, d1 = bw(B), bw(C), bw(D)
jd = call(D, 'api_e_choose', {'id': jd['id'], 'pos': 1, 'door': right, 'flags': [int(ec)]})
res = {e['id']: e for e in jd['res']['echos']}
check(res[int(eb)]['truth'] and not res[int(ec)]['truth'] and res[int(ec)]['side'] == 'schatten', 'nach der Wahl: Wahrheit und Seite werden aufgedeckt')
check(bw(D) == d1 + 10 + 5 and bw(B) == b1 + 3 and bw(C) == c1, 'Lüge erkannt +5; Licht-Echo befolgt → Autor +3; entlarvter Schatten bekommt nichts')
# Jemand fällt auf den Schatten herein
A2 = user('Eva'); ja = call(A2, 'api_e_start', {'zone': 1})
ja = call(A2, 'api_e_choose', {'id': ja['id'], 'pos': 1, 'door': wrong})
check(ja['status'] == 'fallen' and ja['res']['ok'] is False and bw(C) == c1 + 3, 'falsche Tür: Reise endet; befolgte Lüge → Schatten-Autor +3')
check(err(call, A2, 'api_e_echo', {'id': ja['id'], 'verb': 'nimm', 'door': 0}) is not None, 'nach einem Sturz kein Echo')
# Ganze Zone schaffen
jb = call(B, 'api_e_start', {'zone': 1}); b2 = bw(B); fr0 = len(call(B, 'api_o_me')['frag'])
for pos in range(1, 9):
    pid = 100 + pos
    jb = call(B, 'api_e_choose', {'id': jb['id'], 'pos': pos, 'door': int(sql(f"select e_door({pid}, '{week}')"))})
check(jb['status'] == 'done' and jb['res']['zone'] and bw(B) == b2 + 7 * 10 + 50, 'Zone geschafft: +10 je neuem Ort, +50 Abschluss')
check(len(call(B, 'api_o_me')['frag']) == fr0 + 1, 'Zonenabschluss bringt ein Fragment')
check('LEGEIPS' in sql("select text from e_places where id=108"), 'Spiegelsaal trägt das Rätselwort')
jb = call(B, 'api_e_start', {'zone': 1}); b3 = bw(B)
jb = call(B, 'api_e_choose', {'id': jb['id'], 'pos': 1, 'door': right})
check(bw(B) == b3, 'derselbe Ort gibt pro Woche nur einmal Bewusstsein')
check(call(B, 'api_e_choose', {'id': jb['id'], 'pos': 1, 'door': right}).get('dup'), 'doppelter Klick wird ignoriert')

# ---------- Ränge bis ganz oben ----------
sql(f"select o_add('{D}', 20000, 'test')")
check(call(D, 'api_o_me')['rang'] == 0, 'ohne Rätsel kein Aufstieg, egal wie viel Bewusstsein')
for nr, ans in ((1, 'sehen'), (2, 'Spiegel'), (3, 'schatten'), (4, '3:33')):
    r = call(D, 'api_o_solve', {'nr': nr, 'answer': ans})
check(r['rang'] == 4 and r['klarheit'] == 4, 'alle vier Rätsel → Erwachter, 4 Klarheit')
jd = call(D, 'api_e_start', {'zone': 2})
check(jd['place']['name'] == 'Der Garten der Erinnerung' and 'Wach auf.' in jd['extras'], 'Seher+: Zone 2 offen, Hüter-Bausteine verfügbar')

print(f'Alle {ok} Prüfungen bestanden.')
