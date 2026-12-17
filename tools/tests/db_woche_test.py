"""Tests für Version 1.1 „Krisenjahr“ (Teil 3, Migration 19): Krise der Woche mit Wochenliste.
Vorher tools/reset_local_db.sh ausführen."""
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

HEAL = True
def tg(card): return j(f"select public.card_target('{card}')")
def full(u): sql(f"update players set bk = jsonb_set(bk, '{{hp}}', to_jsonb(public.bk_maxhp(bk))) where id = '{u}'")
def play(u, st, good=True):
    """spielt die Runde bis zum Ende (Lageentscheidungen mit Nein)"""
    for i, c in enumerate(st['deck']):
        full(u); g = tg(c); t = g['t'] if good else (g['t'] + 3) % 6
        r = call(u, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': t, 's': g['s'], 'r': 1 if g['t'] <= 3 else 0})['result']
        if r.get('dec'): call(u, 'api_solo_decide', {'run': st['run'], 'yes': False, 'after': r['dec']['after']})
    return call(u, 'api_solo_finish', {'run': st['run']})
W = sql("select public.week_id()")

# ---------- 1. Fester Verlauf ----------
check(re.fullmatch(r'\d{4}-W\d{2}', W) is not None, f'Wochenkennung {W}')
d1, d2 = sql(f"select public.week_deck('{W}')::text"), sql(f"select public.week_deck('{W}')::text")
check(d1 == d2 and len(j(f"select to_jsonb(public.week_deck('{W}'))")) == 12, 'die Akten der Woche stehen fest (12 Stück)')
check(sql("select count(distinct public.week_path(w)) from (values ('2026-W50'),('2026-W51'),('2026-W52')) v(w)") == '3', 'drei Wochen hintereinander: drei verschiedene Verläufe')
check(sql("select public.week_deck('2026-W50') <> public.week_deck('2027-W02')") == 't', 'andere Woche, andere Akten')

# ---------- 2. Erster Versuch zählt ----------
A, B, C = user('Ada'), user('Ben'), user('Cleo')
st = call(A, 'api_solo_start', {'mode': 'woche'})
check(st['week'] == {'id': W, 'counts': True} and st['deck'] == j(f"select to_jsonb(public.week_deck('{W}'))") and st['path']['id'] == sql(f"select public.week_path('{W}')"), 'Start: Verlauf und Akten der Woche, erster Versuch zählt')
wk = call(A, 'api_week')
check(wk['played'] and wk['mine'] == {'score': 0, 'surv': None, 'done': False}, 'während der Runde: eingetragen, noch nicht fertig')
sm = play(A, st)
wk = call(A, 'api_week')
check(wk['mine']['done'] and wk['mine']['score'] == sm['tot'] and wk['mine']['surv'] == sm['surv'], 'nach dem Abrechnen: Punkte in der Wochenliste')
st2 = call(A, 'api_solo_start', {'mode': 'woche'})
check(st2['week']['counts'] is False and st2['deck'] == st['deck'], 'zweiter Versuch: gleiche Akten, zählt nicht')
play(A, st2, good=False)
check(call(A, 'api_week')['mine']['score'] == sm['tot'], 'Übungsrunde ändert die Wochenliste nicht')
st3 = call(A, 'api_solo_start')
check(st3.get('week') is None and sql(f"select week is null from solo_runs where id = {st3['run']}") == 't', 'freies Krisenjahr hat nichts mit der Woche zu tun')

# ---------- 3. Liste ----------
stB = call(B, 'api_solo_start', {'mode': 'woche'}); smB = play(B, stB, good=False)
stC = call(C, 'api_solo_start', {'mode': 'woche'}); call(C, 'api_solo_start')   # abgebrochen
wk = call(B, 'api_week')
names = [b['name'] for b in wk['board']]
check(not wk['mates'] and names == ['Ada', 'Ben'], 'ohne Mitspieler: die besten 10 fertigen Versuche (Abgebrochene nicht)')
check([b['me'] for b in wk['board']] == [False, True], 'eigener Eintrag ist markiert')
check(call(C, 'api_week')['mine'] == {'score': 0, 'surv': None, 'done': False}, 'abgebrochener eigener Versuch steht in „mine“')
room = sql(f"insert into rooms (code, host) values ('WOCH1', '{A}') returning id")
sql(f"insert into room_players (room_id, user_id, name) values ({room}, '{A}', 'Ada'), ({room}, '{C}', 'Cleo')")
wk = call(C, 'api_week')
check(wk['mates'] and [b['name'] for b in wk['board']] == ['Ada', 'Cleo'], 'mit Mitspielern: du und deine Mitspieler')
check('neue Woche' in err(call, A, 'api_solo_start', {'mode': 'woche', 'week': '2020-W01'}), 'Seite mit alter Woche: kein Versuch wird verbraucht')

# ---------- 4. Wochensieger ----------
P = '2020-W10'
sql(f"insert into week_results (week, user_id, run_id, score, surv, done) values ('{P}', '{A}', 1, 900, true, true), ('{P}', '{B}', 2, 1200, false, true), ('{P}', '{C}', 3, 5000, true, false)")
sql(f"insert into week_results (week, user_id, run_id, score, surv, done) values ('2020-W11', '{A}', 4, 300, true, true)")
call(A, 'api_week'); call(B, 'api_week'); sql(f"select public.week_award('{P}')")
k = j(f"select coalesce(jsonb_agg(jsonb_build_object('u', user_id, 'kind', kind, 'title', title, 'line', line)), '[]') from keepsakes where kind = 'woche'")
check(sql("select count(*) from keepsakes where kind = 'woche' and title like '%Woche 11%'") == '1', 'alle verpassten Wochen werden nachgeholt')
k = [x for x in k if 'Woche 10' in x['title']]
check(len(k) == 1 and k[0]['u'] == B and '1200 Punkten' in k[0]['line'] and 'Woche 10' in k[0]['title'], 'Sieger ist der beste fertige erste Versuch; Erinnerungsstück genau einmal')
sql(f"select public.week_award('{W}')")
check(sql("select count(*) from keepsakes where kind = 'woche'") == '2' and sql(f"select public.week_closed('{W}')") == 'f', 'laufende Woche wird noch nicht ausgezeichnet')
sql("insert into weeks (week, path_id, deck) values ('2030-W01', 'winter', array['ki']) on conflict do nothing")
check(sql("select public.week_deck('2030-W01')::text") == '{ki}', 'gespeicherte Wochenauswahl bleibt bestehen')
check(any(x['kind'] == 'woche' for x in call(B, 'api_keepsakes')), 'Erinnerungsstück steht in der Vitrine')

# ---------- 5. Zugriff ----------
check('permission denied' in err(sql, "begin; set local role authenticated; select * from week_results; commit;"), 'Wochenliste nicht direkt lesbar')
check('permission denied' in err(sql, "begin; set local role authenticated; select public.solo_start_base('{}'); commit;"), 'interne Startfunktion nicht aufrufbar')
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check("api('api_week')" in app and 'id="bWeek"' in html and "mode==='woche'" in app, 'Seite: Krise der Woche mit Wochenliste')
print(f'\nALLE {ok} PRÜFUNGEN BESTANDEN')
