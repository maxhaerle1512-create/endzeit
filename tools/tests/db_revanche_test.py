"""Tests für Version 0.8 „Revanche“ (Migration 12): Preise, Reparatur, milder Zusammenbruch, Grundschaden,
Lösungen nur auf dem Server, ehrliche Abrechnung, keine Wiederholungen im Solo, Mehrspieler mit 12 Akten,
Notfunk, Sieg nach Punkten und Hardcore-Regel. Vorher tools/reset_local_db.sh ausführen."""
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
    # Diese Tests prüfen den Einzelspieler ohne Krisenverlauf (der hat eigene Tests in db_krisenjahr_test.py)
    if fn == 'api_solo_start' and isinstance(out, dict) and out.get('run'): sql(f"update solo_runs set path_id = null where id = {out['run']}")
    return out
def as_role(role, q): return sql(f"begin; set local role {role};\n{q};\ncommit;")
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return None
    except RuntimeError as e: return str(e)
def target(card): return j(f"select public.card_target('{card}')")
def near(a, b): return sql(f"select public.is_near({a},{b})") == 't'
def far(t): return next(k for k in range(6) if k != t and not near(t, k))
def exact(card): tg = target(card); return tg['t'], tg['s']
def bad(card):
    """Weit daneben (seit 0.9 ohne Panikstrafe: Schaden kommt nur von echten Gefahren im Normalbetrieb)."""
    tg = target(card); return (0 if tg['t'] >= 4 else far(tg['t'])), (6 if tg['s'] < 3 else 0)
def guard(card, energy):
    """Sinnvolle Reaktion (seit 0.9): bei echter Gefahr Vollalarm/Vorsorge, solange die Energie reicht."""
    t = target(card)['t']
    return 0 if t >= 4 else 2 if energy >= 4 else 1 if energy >= 2 else 0

# ---------- 1. Preise ----------
R = j("select public.g_rooms()"); G = j("select public.g_gads()")
check(R['gen'][0] == 80 and R['gen'][1] == 195 and G['abc']['pr'][0] == 234, 'Preise ~13 %: Generator 2 → 80, Generator 3 → 195, ABC-Filter 1 → 234')
check(sum(map(sum, R.values())) == 7559 and sum(sum(g['pr']) for g in G.values()) == 22971, 'alle Räume zusammen 7.559 (vorher 58.100), alle Geräte 22.971 (vorher 176.700)')
check(sql("select array_to_string(public.g_caps(), ',')") == '1500,3000,6000,12000,25000', 'Lager-Grenzen bleiben vorerst (teure Shop-Artikel bleiben kaufbar)')
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8')
check(all(re.search(rf"\b{k}:\{{n:'[^']*',c:\[{','.join(map(str, v))}\]", app) for k, v in R.items()), 'Browser zeigt dieselben Raum-Preise wie der Server')
check(all(re.search(rf"id:'{k}'[^}}]*pr:\[{','.join(map(str, g['pr']))}\]", app) for k, g in G.items()), 'Browser zeigt dieselben Geräte-Preise wie der Server')
A = user('Ari'); sql(f"update players set vor=100 where id='{A}'")
s = call(A, 'api_room_upgrade', {'room': 'gen', 'expect': 1}); check(s['bk']['lv']['gen'] == 2 and s['vor'] == 20, 'erster Ausbau schon nach einer Partie bezahlbar (80 Vorräte)')

# ---------- 2. Reparatur: günstig und in Sekunden ----------
B = user('Bea'); sql(f"update players set vor=1000, bk = jsonb_set(jsonb_set(bk,'{{hp}}','50'),'{{rhp,gen}}','0') where id='{B}'")
s = call(B, 'api_repair', {'target': 'bunker'})
check(1000 - s['vor'] == 90 and 3 <= s['bk']['rep']['dur'] <= 12, f"Bunker: 100 HP für 90 Vorräte (vorher 600), fertig in {s['bk']['rep']['dur']} s")
sql(f"update players set bk = jsonb_set(bk,'{{rep,end}}','0') where id='{B}'"); v0 = call(B, 'api_me')['vor']
s = call(B, 'api_repair', {'target': 'gen'}); check(v0 - s['vor'] == 30 and s['bk']['rep']['dur'] <= 12, 'Raum: 40 Raum-HP für 30 Vorräte (vorher 200), wenige Sekunden')
check(int(sql("select public.rep_secs('{}'::jsonb, 5000)")) == 12 and int(sql("select public.rep_secs('{}'::jsonb, 0)")) == 3, 'Reparaturdauer immer zwischen 3 und 12 Sekunden')

# ---------- 3. Grundschaden ----------
check(sql("select array_to_string(public.g_base(), ',')") == '60,42,30,24,12,0', 'Grundschaden: S 60, A 42, B 30, C 24, D 12, F 0 (B und C getauscht)')

# ---------- 4. Lösungen nur auf dem Server ----------
for col in ('tier', 'z', 'ty', 'why', 'help', 'src'):
    check('permission' in (err(as_role, 'authenticated', f"select {col} from public.cards limit 1") or ''), f'Browser kann cards.{col} nicht lesen')
check('permission' in (err(as_role, 'anon', 'select tier, z from public.cards limit 1') or ''), 'auch ohne Anmeldung keine Lösung lesbar')
check(as_role('anon', 'select count(*) from (select id, title from public.cards) x').split('\n')[-1] == '53', 'Kennung und Titel bleiben lesbar (53 Akten)')
cj = (ROOT / 'web' / 'cards.js').read_text(encoding='utf8')
check('map(a=>({id:a[0],t:a[1],txt:a[2]}))' in cj and not re.search(r'\b(tier|why|help|src|z|ty):', cj.split('window.DK_CARDS')[1]), 'cards.js enthält nur Titel und Lagetext, keine Lösung')
check(not re.search(r'c\.(tier|ty|why|help|src)\b|byId\[[^\]]+\]\.(tier|ty)\b', app), 'app.js liest keine Lösung mehr aus den Akten')
C = user('Cem'); st = call(C, 'api_solo_start'); raw = json.dumps(st)
check(all(f'"{k}"' not in raw for k in ('tier', 'why', 'ty', 'et', 'es')), 'Start einer Runde verrät keine Lösung')
r = call(C, 'api_solo_answer', {'run': st['run'], 'idx': 0, 't': 2, 's': 2})['result']
tg = target(st['deck'][0])
check(r['ty'] == tg['ty'] and r['why'] and r['src'] and r['et'] == tg['t'] and r['es'] == tg['s'], 'Lösung und Kategorie kommen mit der Auswertung')

# ---------- 5. Nachbar-Stufen: Browser nutzt dieselbe Regel wie der Server ----------
srv = {f'{a}-{b}' for a in range(6) for b in range(a + 1, 6) if near(a, b)}
m = re.search(r"NEAR=new Set\(\[([^\]]*)\]\)", app); cli = set(re.findall(r"'(\d-\d)'", m.group(1))) if m else set()
check(srv == cli and len(srv) == 7, 'Nachbar-Stufen im Browser = is_near auf dem Server')
check(re.search(r"near\(G\.sel,k\)\?'nb'", app), 'Browser markiert Nachbar-Stufen beim Antippen')

# ---------- 6. Ehrliche Abrechnung ----------
def play(u, how, react=None):
    st = call(u, 'api_solo_start'); last = None; en = st['energy']
    for i in range(len(st['deck'])):
        t, s_ = how(st['deck'][i]); r_ = react(st['deck'][i], en) if react else 0
        last = call(u, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': t, 's': s_, 'r': r_})['result']; en = last['energy']
        if last['fell']: break
    return st, call(u, 'api_solo_finish', {'run': st['run']})
D = user('Dan'); v0 = call(D, 'api_me')['vor']
st, sm = play(D, exact, guard)
check(sm['surv'] and sm['gain'] > 0 and sm['gain'] == sm['state']['vor'] - v0, f"Gewinn-Feld stimmt beim Überleben (+{sm['gain']}, vorher kam hier 0 heraus)")
check(sm['gain'] == sm['earn'] + sm['bonus'] - sm['penalty'] - sm['lostCap'] and sm['bonus'] == round(sm['earn'] * .25) and sm['penalty'] == 0, 'verdient + Bonus − Verluste − Lager voll = tatsächliche Veränderung')
E = user('Eva'); sql(f"update players set vor=1450 where id='{E}'")
st, sm = play(E, exact, guard)
check(sm['lostCap'] > 0 and sm['gain'] == 50 and sm['state']['vor'] == 1500, f"volles Lager: {sm['lostCap']} verdorben, ehrlich ausgewiesen")

# ---------- 7. Milder Zusammenbruch ----------
F = user('Fin')
sql(f"""update players set vor=1000, bk = jsonb_set(jsonb_set(jsonb_set(bk,'{{lv}}','{{"gen":3,"cmd":2,"lager":2,"werk":2}}'),
  '{{gad}}','{{"akku":1,"funk":1,"sensor":1}}'),'{{hp}}','1') where id='{F}'""")
f0 = call(F, 'api_me')
st, sm = play(F, lambda c: (bad(c)[0], target(c)['s']))
s = sm['state']
check(not sm['surv'] and s['falls'] == f0['falls'] + 1, 'Bunker bricht zusammen')
check(s['bk']['lv'] == f0['bk']['lv'], 'keine Raumstufe geht verloren')
check(s['vor'] == 1000 + sm['gain'] and sm['gain'] >= 0, f"gesparte Vorräte bleiben ({s['vor']}, keine Halbierung)")
check(sm['bonus'] == 0 and sm['penalty'] == sm['earn'] // 2 and sm['gain'] == sm['earn'] - sm['penalty'] - sm['lostCap'], 'stattdessen: kein Überlebensbonus, halbe Rundenbelohnung')
hurt = sm['col']['hurt']  # Treffer während der Runde dürfen Geräte zusätzlich abnutzen (altes Schadenssystem)
check(1 <= len(hurt) <= 2 and all(h['hp'] == 50 and s['bk']['ihp'][h['id']] <= 50 for h in hurt) and all(s['bk']['gad'][g] == 1 for g in ('akku', 'funk', 'sensor')), f'Zusammenbruch beschädigt höchstens 2 Geräte ({len(hurt)}), Besitz bleibt')
check(s['bk']['hp'] > 0 and call(F, 'api_solo_start')['run'], 'nach dem Zusammenbruch geht es sofort weiter')

# ---------- 8. Einzelspieler: keine schnellen Wiederholungen ----------
W = user('Wim'); decks = []
for _ in range(3):
    st, sm = play(W, exact, guard); decks.append(set(st['deck']))
check(not decks[1] & decks[0], 'zweite Partie: keine Akte aus der ersten')
# seit 1.1 (Krisenverläufe mit 2–3 Akten je Platz) lässt sich nicht jede Wiederholung aus zwei Partien vermeiden
check(len(decks[2] & (decks[0] | decks[1])) <= 4, "dritte Partie: höchstens 4 Akten aus den letzten zwei")

# Fertig gespielte, aber nicht abgeschlossene Runde: Belohnung geht beim nächsten Start nicht verloren
V = user('Vic'); st = call(V, 'api_solo_start'); v0 = call(V, 'api_me')['vor']
en = st['energy']
for i in range(12): t, s_ = exact(st['deck'][i]); en = call(V, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': t, 's': s_, 'r': guard(st['deck'][i], en)})['result']['energy']
check('Falsche Akte' in (err(call, V, 'api_solo_answer', {'run': st['run'], 'idx': 12, 't': 0, 's': 0}) or '')
      and 'Falsche Akte' in (err(call, V, 'api_solo_answer', {'run': st['run'], 't': 0, 's': 0}) or ''), 'keine Antwort hinter der letzten Akte oder ohne Nummer')
call(V, 'api_solo_start')
check(sql(f"select status from solo_runs where id = {st['run']}") == 'done' and call(V, 'api_me')['vor'] > v0, 'beantwortete Runde wird beim Neustart nachträglich abgerechnet')

# ---------- 9. Mehrspieler: 12 Akten, Notfunk, Sieg nach Punkten ----------
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def room(a, b, **opt):
    code = call(a, 'api_room_create', opt)['code']; call(b, 'api_room_join', {'code': code}); call(a, 'api_room_start', {'code': code}); return code
def rnd(code, host, votes):
    st = call(host, 'api_room_state', {'code': code}); i = st['idx']; card = st['deck'][i]
    for u, how in votes.items(): t, s_ = how(card); call(u, 'api_room_vote', {'code': code, 'idx': i, 't': t, 's': s_})
    st = call(host, 'api_room_state', {'code': code}); call(host, 'api_room_next', {'code': code, 'idx': i}); dec_weiter(code); return st
X1, X2 = user('Xia'), user('Xor'); code = room(X1, X2)
sql(f"update room_players set hp = 1 where user_id = '{X2}'")  # seit 1.0: 200 HP, Schaden nach Stufe – direkt an den Rand setzen
while [p for p in call(X2, 'api_room_state', {'code': code})['players'] if p['id'] == X2][0]['hp'] > 0: rv = rnd(code, X1, {X1: exact, X2: bad})['reveal']
p2 = [p for p in call(X2, 'api_room_state', {'code': code})['players'] if p['id'] == X2][0]
check(p2['hp'] == 0 and p2['notfunk'] and not p2['out'], 'auf 0 HP: Notfunk statt Ausscheiden')
sc = p2['score']; st = rnd(code, X1, {X1: exact, X2: exact})
mine = [x for x in st['reveal']['results'] if x['id'] == X2][0]
check(mine['voted'] and mine['p'] > 0 and mine['dmg'] == 0 and mine['hp'] == 0, 'im Notfunk: weiter einordnen, Punkte sammeln, kein weiterer Schaden')
n = call(X1, 'api_room_state', {'code': code})['idx']
while call(X1, 'api_room_state', {'code': code})['status'] != 'ended' and n < 30:
    sql(f"update room_players set hp = 200 where user_id = '{X1}'")  # seit 1.0 trifft jede gefährliche Akte – X1 soll überleben
    rnd(code, X1, {X1: exact, X2: exact}); n += 1
fin = call(X2, 'api_room_state', {'code': code})['final']; S_ = {s['id']: s for s in fin['standings']}
check(n == 12 and fin['rounds'] == 12, 'Partie endet nach genau 12 Akten')
check(S_[X1]['survBonus'] == 200 and S_[X2]['survBonus'] == 0 and all(s['total'] == s['score'] + s['survBonus'] for s in S_.values()), 'Überleben bringt +200 Bonuspunkte')
check(S_[X1]['win'] and not S_[X2]['win'] and S_[X1]['rank'] == 1, 'Sieger ist, wer die meisten Punkte hat')
check(all(s['loss'] == 0 and not s['lose'] for s in S_.values()), 'keine −250 mehr für den Verlierer')
# Punkte schlagen HP: wer im Notfunk mehr Punkte hat, gewinnt trotzdem
Y1, Y2 = user('Yul'), user('Yve'); code = room(Y1, Y2)
for _ in range(11): rnd(code, Y1, {Y1: exact, Y2: exact})
st = call(Y1, 'api_room_state', {'code': code}); i = st['idx']
sql(f"update room_players set score = 100, hp = 1000 where user_id='{Y1}'; update room_players set score = 500, hp = 0 where user_id='{Y2}'")   # Y1 überlebt die letzte Akte sicher
for u in (Y1, Y2): call(u, 'api_room_vote', {'code': code, 'idx': i, 't': 5, 's': 6})
call(Y1, 'api_room_next', {'code': code, 'idx': i})
fin = call(Y1, 'api_room_state', {'code': code})['final']; S_ = {s['id']: s for s in fin['standings']}
check(S_[Y2]['win'] and S_[Y2]['total'] > S_[Y1]['total'] and S_[Y1]['survBonus'] == 200, 'mehr Punkte schlagen Überleben (500 gegen 100 + 200)')
# Gleichstand: beide teilen sich Platz 1; Siegerbonus bei vollem Lager ehrlich abgerechnet
Z1, Z2 = user('Zoe'), user('Zed'); code = room(Z1, Z2)
for _ in range(11): rnd(code, Z1, {Z1: exact, Z2: exact})
i = call(Z1, 'api_room_state', {'code': code})['idx']
sql(f"update room_players set score = 300, hp = 50 where user_id in ('{Z1}','{Z2}'); update players set vor = 1480 where id = '{Z1}'")
for u in (Z1, Z2): call(u, 'api_room_vote', {'code': code, 'idx': i, 't': 5, 's': 6})
call(Z1, 'api_room_next', {'code': code, 'idx': i})
S_ = {s['id']: s for s in call(Z1, 'api_room_state', {'code': code})['final']['standings']}
check(all(s['win'] and s['rank'] == 1 for s in S_.values()), 'Gleichstand: beide gewinnen und stehen auf Platz 1')
check(S_[Z1]['rew']['win'] == 150 and S_[Z1]['lostCap'] > 0 and all(s['earn'] + s['bonus'] - s['lostCap'] == s['gain'] for s in S_.values())
      and call(Z1, 'api_me')['vor'] == 1500, f"Mehrspieler-Abrechnung stimmt auch bei vollem Lager (verdient {S_[Z1]['earn']} inkl. 150 Gesamtsieg, verdorben {S_[Z1]['lostCap']})")

# ---------- 10. Hardcore-Regel ----------
H1, H2 = user('Hal'), user('Hex')
sql(f"""update players set bk = jsonb_set(jsonb_set(bk,'{{gad}}','{{"akku":1,"funk":1,"sensor":1}}'),'{{lv}}','{{"gen":2,"cmd":2,"lager":2,"werk":2}}') where id in ('{H1}','{H2}')""")
for u in (H1, H2): call(u, 'api_me')
real0 = {u: call(u, 'api_me')['bk'] for u in (H1, H2)}
code = call(H1, 'api_room_create', {'hardcore': True})['code']
check(call(H1, 'api_room_state', {'code': code})['hardcore'], 'Hardcore-Regel beim Erstellen wählbar und für alle sichtbar')
call(H2, 'api_room_join', {'code': code}); call(H1, 'api_room_start', {'code': code})
for _ in range(12): rnd(code, H1, {H1: exact, H2: bad})
fin = call(H1, 'api_room_state', {'code': code}); check(fin['status'] == 'ended' and fin['final']['hardcore'], 'Hardcore-Partie beendet')
S_ = {s['id']: s for s in fin['final']['standings']}; real = call(H2, 'api_me')['bk']
check(S_[H2]['hpLoss'] > 0 and real['hp'] == real0[H2]['hp'] - S_[H2]['hpLoss'] and real['hp'] >= 1, f"Hardcore: Kernschaden landet im echten Bunker (−{S_[H2]['hpLoss']} HP)")
check(all(real['ihp'].get(it['id'], 100) == max(0, real0[H2]['ihp'].get(it['id'], 100) - it['d']) for it in S_[H2]['items']), 'Hardcore: Geräteschäden landen im echten Bunker')
check(all(real['rhp'][x['id']] == real0[H2]['rhp'][x['id']] - x['d'] and real['rhp'][x['id']] >= 1 for x in S_[H2]['rooms']) and S_[H2]['rooms'], 'Hardcore: Raumschäden landen im echten Bunker')
check(real['lv'] == real0[H2]['lv'] and real['gad'] == real0[H2]['gad'], 'Hardcore: keine Stufe und kein Gerät geht verloren')
check(S_[H2]['loss'] == 0 and S_[H2]['gain'] >= 0, 'Hardcore: keine −250')
# gemeldeter Schaden = echter Abzug, auch wenn der echte Bunker schon fast leer ist
code = call(H1, 'api_room_create', {'hardcore': True})['code']; call(H2, 'api_room_join', {'code': code}); call(H1, 'api_room_start', {'code': code})
sql(f"update players set bk = jsonb_set(bk,'{{hp}}','5') where id = '{H2}'; update room_players set hp = 5 where user_id = '{H2}'")   # auch in der Partie fast leer
for _ in range(12): rnd(code, H1, {H1: exact, H2: bad})
s2 = {s['id']: s for s in call(H1, 'api_room_state', {'code': code})['final']['standings']}[H2]; real = call(H2, 'api_me')['bk']
check(real['hp'] == 1 and 0 < s2['hpLoss'] <= 5, f"Hardcore: gemeldeter Kernschaden ({s2['hpLoss']}) = echter Abzug, Kern bleibt bei 1")
check(sql(f"select (data->>'runden')::int < 12 from history where kind='partie_ende' and user_id='{H2}' and data->>'code'='{code}'") == 't', 'Orden zählt nur überlebte Runden')

# ---------- 11. Orden: unfertiges Elite-Spiel ausgeblendet ----------
html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check(re.search(r'class="orfinal[^"]*\bhide\b', html), 'Orden: Vorschau „Das Spiel der Elite“ ist ausgeblendet')

print(f'\nAlle {ok} Prüfungen bestanden.')
