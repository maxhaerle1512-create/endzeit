"""Tests für Migration 4: Gegenstandsschaden, Krisen-Anfälligkeit, Reparatur, Endlos-Mehrspieler,
Rundensieger-Bonus, eindeutige Ereignisse. Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, concurrent.futures as cf, os, sys, collections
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
def j(q): return json.loads(sql(q))
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")

# ---------- Anfälligkeit: zentral definiert, je Krise unterschiedlich ----------
v = lambda i, h: float(sql(f"select public.item_vuln('{i}','{h}')"))
check(v('akku', 'flut') > v('blei', 'flut') * 4, 'Flut: Elektronik (Akkubank) viel anfälliger als Bleipanzerung')
check(v('abc', 'strom') < .2 and v('abc', 'strom') < v('sensor', 'strom') and v('sensor', 'strom') == 1.0, 'Stromstoß: vernetzte Geräte voll anfällig, mechanische kaum')
check(v('faraday', 'cyber') <= .1 and v('repbot', 'cyber') == 1.0, 'Cyberangriff: abgeschirmter Käfig sicher, vernetzter Bot voll anfällig')
check(v('flagge', 'beben') == 1.0 and v('blei', 'beben') < .3, 'Erdbeben: Zerbrechliches leidet, Befestigtes hält')
check(v('wasser', 'hitze') > v('blei', 'hitze') * 5, 'Hitze: Tanks überhitzen, hitzefeste Panzerung nicht')
check(sql("select public.card_hz('meer','klima')") == 'flut' and sql("select public.card_hz('neu','cyber')") == 'cyber', 'Akte→Gefahrenart fest zugeordnet, neue Akten erben die Kategorie')
n_cards = int(sql('select count(*) from cards'))
check(sql("select count(*) from cards where public.card_hz(id, ty) not in (select jsonb_object_keys(public.g_hazards()))") == '0', f'alle {n_cards} Akten haben eine gültige Gefahrenart')

# ---------- Gegenstandsschaden statistisch nach Anfälligkeit ----------
bk = '{"lv":{"gen":3,"cmd":3,"lager":3,"werk":3},"rhp":{},"hp":400,"gad":{"akku":1,"blei":1,"sensor":1}}'
cnt = collections.Counter()
for _ in range(60):
    r = j(f"select public.items_hit('{bk}'::jsonb, 30, 'flut', '[]')")
    for it in r['items']: cnt[it['id']] += it['d']
check(cnt['akku'] > cnt['blei'] * 2, f'Flut-Treffer verteilen sich nach Anfälligkeit (Akku {cnt["akku"]} vs. Blei {cnt["blei"]})')
r = j(f"select public.bk_hit2('{bk}'::jsonb, 40, 'klima', 'flut', '[]')")
hp_dmg = r['dmg']; check(r['bk']['hp'] == 400 - hp_dmg and r['items'], 'Gegenstandsschaden ist ein eigener Topf: Bunker-HP sinken nur um den Treffer selbst')
bkf = bk.replace('"sensor":1', '"sensor":1,"faraday":3')
a = sum(j(f"select public.items_hit('{bk}'::jsonb, 20, 'cyber', '[]')")['items'][0]['d'] for _ in range(1))
fp = j(f"select public.items_hit('{bkf}'::jsonb, 20, 'cyber', '[]')")['items']
check(all(it['prot'] > 0 for it in fp if it['id'] != 'faraday' and it['id'] in ('sensor', 'akku')) or not fp, 'Faraday-Käfig schirmt Elektronik bei Cyberangriffen zusätzlich ab')
dk = j("select public.items_hit('{\"gad\":{}}'::jsonb, 40, 'beben', '[\"flagge\"]')")['items']
check(len(dk) == 1 and dk[0]['id'] == 'flagge', 'sichtbar platzierte Deko (Flagge) kann beschädigt werden')
check(j("select public.items_hit('{\"gad\":{}}'::jsonb, 40, 'beben', '[]')")['items'] == [], 'nicht platzierte Deko und nicht gekaufte Gadgets bleiben unberührt')

# ---------- Wirkung: beschädigte Gadgets schützen schwächer ----------
p_ok = float(sql("select public.bk_prot('{\"lv\":{},\"gad\":{\"abc\":3}}'::jsonb,'bio')"))
p_half = float(sql("select public.bk_prot('{\"lv\":{},\"gad\":{\"abc\":3},\"ihp\":{\"abc\":50}}'::jsonb,'bio')"))
p_dead = float(sql("select public.bk_prot('{\"lv\":{},\"gad\":{\"abc\":3},\"ihp\":{\"abc\":0}}'::jsonb,'bio')"))
check(p_ok > p_half > p_dead == 0, f'ABC-Schutz: intakt {p_ok:.2f} > beschädigt {p_half:.2f} > zerstört {p_dead:.2f}')

# ---------- Reparatur, Besitz bleibt ----------
A = user('Ava'); sql(f"update players set vor=20000, bk = jsonb_set(jsonb_set(bk,'{{gad}}','{{\"akku\":2,\"funk\":1}}'),'{{ihp}}','{{\"akku\":0,\"funk\":55}}') where id='{A}'")
s = call(A, 'api_me'); check(s['bk']['gad']['akku'] == 2 and s['bk']['ihp']['akku'] == 0, 'zerstörtes Gadget bleibt im Besitz (Stufe 2)')
check(err(call, A, 'api_item_repair', {'target': 'tesla'}) is not None, 'nicht beschädigtes/fremdes Gerät: nichts zu reparieren')
v0 = s['vor']; s = call(A, 'api_item_repair', {'target': 'alle'})
cost = v0 - s['vor']; check(cost == 60 + 34 and set(s['bk']['irep']['ids']) == {'akku', 'funk'}, f'Reparatur „alle“: Kosten nach Gerät und Schaden ({cost} Vorräte)')
check(err(call, A, 'api_item_repair', {'target': 'akku'}) is not None, 'nur ein Gegenstands-Auftrag gleichzeitig')
sql(f"update players set bk = jsonb_set(bk,'{{irep,end}}','0') where id='{A}'")
s = call(A, 'api_me'); check(s['bk']['ihp']['akku'] == 100 and s['bk']['ihp']['funk'] == 100 and 'irep' not in s['bk'], 'nach Ablauf: Geräte wieder voll nutzbar, ohne neu zu kaufen')
check(any(h['kind'] == 'gegenstaende_repariert' for h in call(A, 'api_history')), 'Reparatur in der Historie')

# ---------- Zusammenbruch: zerstört statt verloren ----------
col = j("select public.bk_collapse('{\"lv\":{\"gen\":2},\"gad\":{\"akku\":1,\"abc\":2,\"funk\":1}}'::jsonb)")
hurt = [g for g in ('akku', 'abc', 'funk') if col['bk']['ihp'].get(g, 100) == 50]
check(col['bk']['lv']['gen'] == 2 and col['bk']['gad'] == {'akku': 1, 'abc': 2, 'funk': 1} and len(hurt) == 2 == len(col['hurt']), 'Zusammenbruch (mild): Stufen und Besitz bleiben, genau 2 Geräte beschädigt')

# ---------- Einzelspieler bleibt spielbar ----------
B = user('Ben'); st = call(B, 'api_solo_start'); check(len(st['deck']) == 12, 'Einzelspieler: 12 Akten (seit 0.9)')
r = call(B, 'api_solo_answer', {'run': st['run'], 'idx': 0, 't': 5, 's': 6})['result']
check('items' in r and 'hz' in r and r['hz'], 'Einzelspieler-Ergebnis enthält Gefahrenart und Gegenstandsschäden')

# ---------- Mehrspieler: feste 12 Akten, Rundensieger-Bonus, Ereignisse, keine Dauerschäden ----------
P1, P2 = user('Pia'), user('Pit')
sql(f"update players set bk = jsonb_set(bk,'{{gad}}','{{\"akku\":1,\"funk\":1}}'), eq='{{\"tog\":{{\"flagge\":1}}}}', own='[\"d_flagge\"]' where id in ('{P1}','{P2}')")
bk_before = {u: call(u, 'api_me')['bk'] for u in (P1, P2)}
code = call(P1, 'api_room_create')['code']; call(P2, 'api_room_join', {'code': code}); st = call(P1, 'api_room_start', {'code': code})
check(len(st['deck']) == 1 and all(p['bk'] and p['bk']['gad'].get('akku') == 1 for p in st['players']), 'Start: Match-Bunker beider Spieler sichtbar, künftige Akten verborgen')
check(st['len'] == 12 and st['endless'] is False and st['hardcore'] is False, 'feste Länge: 12 Akten, Standard-Regel ohne Hardcore')
seen, rounds, bonus_seen, eids = [], 0, 0, set()
while True:
    st = call(P1, 'api_room_state', {'code': code})
    if st['status'] == 'ended': break
    i = st['idx']; seen.append(st['deck'][i])
    if st['phase'] == 'vote':
        # Runde 1: Pia liegt genau richtig, Pit weit daneben (klarer Rundensieg). Danach beide gleich.
        tg = j(f"select public.card_target('{st['deck'][i]}')")
        far = next(k for k in range(6) if k != tg['t'] and sql(f"select public.is_near({tg['t']}, {k})") == 'f')
        a1, a2 = ((tg['t'], tg['s']), (far, 6 if tg['s'] < 3 else 0)) if i < 1 else ((0, 0), (0, 0))
        me = {p['id']: p for p in st['players']}
        b_before = me[P1]['bonus']
        with cf.ThreadPoolExecutor(4) as ex:
            list(ex.map(lambda x: call(x[0], 'api_room_vote', {'code': code, 'idx': i, 't': x[1][0], 's': x[1][1]}), [(P1, a1), (P2, a2), (P1, a1), (P2, a2)]))
        st = call(P2, 'api_room_state', {'code': code}); rv = st['reveal']
        check(rv['eid'] == f"{st['rid']}:{i}", 'jedes Aufdecken hat eine eindeutige Ereignis-ID') if i == 0 else None
        check(rv.get('ty') and rv.get('why'), 'Auflösung (Kategorie und Erklärung) kommt mit dem Aufdecken') if i == 0 else None
        eids.add(rv['eid'])
        if b_before:
            bonus_seen += 1; mine = [x for x in rv['results'] if x['id'] == P1][0]
            check(mine['bonusUsed'], 'Rundensieger-Bonus wird in der Folgerunde angewendet') if bonus_seen == 1 else None
    # Doppeltes/gleichzeitiges Weiterschalten
    with cf.ThreadPoolExecutor(3) as ex: list(ex.map(lambda u: err(call, u, 'api_room_next', {'code': code, 'idx': i}), [P1, P1, P1]))
    dec_weiter(code)
    rounds += 1
    if rounds > 40: break
fin = call(P2, 'api_room_state', {'code': code})
check(fin['status'] == 'ended' and rounds == 12 and fin['final']['rounds'] == 12, f'Partie endet genau nach 12 Akten ({rounds})')
check(len(set(seen)) == 12, 'zwölf verschiedene Akten in einer Partie')
check(any(s['win'] for s in fin['final']['standings']), 'es gibt einen Sieger')
ev = int(sql(f"select count(*) from room_events where room_id={fin['rid']}"))
check(ev == rounds == len(eids), f'genau ein Ereignis pro Runde ({ev}), trotz doppelter Klicks')
check(int(sql(f"select max(wins) from room_players where room_id={fin['rid']}")) >= 1, 'Rundensiege werden gezählt')
bon = int(sql(f"select count(*) from room_events where room_id={fin['rid']} and (data->>'bonus')::boolean"))
check(bon == 0, f'seit 1.0: kein Siegerbonus pro Runde mehr ({bon}×)')
rec = sql("select string_agg(id, ',') from (select id from cards order by id limit 20) x").split(',')
bt = sql("select array_to_string(public.mp_batch(array(select id from cards order by id limit 20)), ',')").split(',')
check(len(bt) == n_cards and set(bt[-20:]) == set(rec) and len(set(bt)) == n_cards, 'Stapel-Mischer: jede Akte einmal, die 20 zuletzt gespielten ganz hinten')
# Standard-Regel: keine Strafe, keine Schäden am echten Bunker
after = {u: call(u, 'api_me')['bk'] for u in (P1, P2)}
check(all(after[u]['ihp'] == bk_before[u]['ihp'] and after[u]['rhp'] == bk_before[u]['rhp'] and after[u]['hp'] == bk_before[u]['hp'] for u in after), 'Standard-Regel: echter Bunker bleibt unbeschädigt')
check(all(s['loss'] == 0 and not s['items'] and not s['lose'] for s in fin['final']['standings']), 'keine −250 und keine Verlierer-Strafe')
check(all(after[u]['gad'].get('akku') == 1 and after[u]['gad'].get('funk') == 1 for u in after), 'Besitz bleibt nach der Partie erhalten')
call(P1, 'api_room_next', {'code': code})
check(sql(f"select count(*) from history where kind='partie_ende' and data->>'code'='{code}'") == '2', 'Partie-Ende genau einmal verbucht')

# Wiederbeitritt mitten in der Partie liefert den aktuellen Stand inkl. Match-Bunker
Q1, Q2 = user('Qin'), user('Quo'); c2 = call(Q1, 'api_room_create')['code']; call(Q2, 'api_room_join', {'code': c2}); call(Q1, 'api_room_start', {'code': c2})
call(Q1, 'api_room_vote', {'code': c2, 'idx': 0, 't': 0, 's': 0}); call(Q2, 'api_room_vote', {'code': c2, 'idx': 0, 't': 5, 's': 6})
before = call(Q2, 'api_room_state', {'code': c2}); again = call(Q2, 'api_room_join', {'code': c2})
check(again['reveal']['eid'] == before['reveal']['eid'] and [p['hp'] for p in again['players']] == [p['hp'] for p in before['players']], 'erneuter Beitritt: selbe Runde, selbe HP, kein zweiter Schaden')
check(int(sql(f"select count(*) from room_events where room_id={again['rid']}")) == 1, 'Neuladen erzeugt kein weiteres Schadensereignis')
print(f'\nAlle {ok} Prüfungen bestanden.')
