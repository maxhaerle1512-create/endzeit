"""Oberflächen-Test „Der Orden“ mit drei echten Browsern (lokaler Devserver).
   Prüft Tempel, Echos, Der Riss und Der Kaninchenbau. Bilder in /tmp/or_*.png"""
import sys, uuid, subprocess, os, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787/'
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-Atq', '-c']
def sql(q): return subprocess.run(PG + [q], capture_output=True, text=True).stdout.strip()
errs = []
def log(m): print('ok ·', m, flush=True)
def boot(b, name, w=1100, h=900):
    ctx = b.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.goto(URL); pg.wait_for_timeout(400); pg.click('#intro'); pg.wait_for_timeout(200); pg.click('#skip')
    pg.wait_for_selector('#authbox:not(.hide)'); pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName', name); pg.fill('#aMail', f'{name.lower()}{uuid.uuid4().hex[:5]}@t.de'); pg.fill('#aPw', 'geheim1234'); pg.click('#aGo')
    pg.wait_for_selector('#sStart:not(.hide)', timeout=15000); return ctx, pg
def uid(name): return sql(f"select id from players where name='{name}'")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    (ca, A), (cb, B), (cc, C) = boot(b, 'Orla'), boot(b, 'Pim', 390, 844), boot(b, 'Quin')
    A.wait_for_timeout(1200); A.screenshot(path='/tmp/or_start.png'); assert A.locator('#mOr').is_visible(); log('Startseite zeigt den vierten Modus „Der Orden“')
    B.wait_for_timeout(600); B.screenshot(path='/tmp/or_start_handy.png', full_page=True)
    A.click('#mOr'); A.wait_for_selector('#sOrden:not(.hide)'); A.wait_for_timeout(1500)
    assert A.evaluate("document.body.classList.contains('orden')") and 'Novize' in A.inner_text('#orRang'); A.screenshot(path='/tmp/or_tempel.png', full_page=True); log('Tempel geöffnet: Novize, eigene Welt')
    # Rätsel 1 (Säulen) lösen
    A.fill('#orRid form input', 'Sehen'); A.click('#orRid form button'); A.wait_for_timeout(800)
    assert A.locator('#orRid .ori.done').count() == 1; log('Initiationsrätsel 1 im Tempel gelöst')
    # ---------- Echos ----------
    A.click('#orZ1'); A.wait_for_selector('#sOEcho:not(.hide)'); A.wait_for_selector('.ordoor')
    assert 'Die Schwelle' in A.inner_text('#oeBody'); A.screenshot(path='/tmp/or_echo_ort.png', full_page=True); log('Echo-Reise beginnt an der Schwelle')
    wk = sql("select e_week()"); right = int(sql(f"select e_door(101,'{wk}')"))
    A.locator('.ordoor').nth(right).click(); A.wait_for_selector('#ebGo'); A.screenshot(path='/tmp/or_echo_bau.png', full_page=True); log('richtige Tür → Echo-Baukasten')
    A.select_option('#ebV', 'nimm'); A.select_option('#ebD', str(right)); A.click('#ebGo'); A.wait_for_timeout(600)
    assert 'Das Wartezimmer' in A.inner_text('#oeBody'); log('Echo hinterlassen, weiter zum Wartezimmer')
    B.click('#mOr'); B.wait_for_selector('#sOrden:not(.hide)'); B.click('#orZ1'); B.wait_for_selector('.orecho')
    assert 'Nimm' in B.inner_text('.orecho'); B.screenshot(path='/tmp/or_echo_handy.png', full_page=True); log('anderer Spieler sieht das Echo (Handy)')
    B.locator('.ordoor').nth((right + 1) % 3).click(); B.wait_for_selector('.orres.hot'); assert 'erwachst am Anfang' in B.inner_text('#oeBody'); log('falsche Tür → Reise endet, Echo als wahr aufgedeckt')
    B.click('#oeCont'); B.click('#oeHome'); B.wait_for_selector('#sOrden:not(.hide)')
    A.click('#oeBack'); A.wait_for_selector('#sOrden:not(.hide)')
    # ---------- Der Riss ----------
    A.click('[data-orhost="riss"]'); A.wait_for_selector('#sOLobby:not(.hide)'); code = A.inner_text('#olCode').strip()
    for pg in (B, C):
        if pg is C: pg.click('#mOr'); pg.wait_for_selector('#sOrden:not(.hide)')
        pg.fill('#orRc', code); pg.click('[data-orjoin="orRc"]'); pg.wait_for_selector('#sOLobby:not(.hide)')
    A.wait_for_function("!document.querySelector('#olStart').disabled", timeout=8000); A.screenshot(path='/tmp/or_riss_lobby.png'); log(f'Riss-Raum {code} mit 3 Spielern')
    A.click('#olStart')
    for pg in (A, B, C): pg.wait_for_selector('#rhT', timeout=10000)
    A.screenshot(path='/tmp/or_riss_szene.png', full_page=True); log('alle sehen ihre Version der Szene')
    A.fill('#rhT', 'Das ist blau'); A.click('#rhF button'); A.wait_for_timeout(700); assert 'Farben' in A.inner_text('body'); log('Farbwort wird freundlich abgelehnt')
    for i, pg in enumerate((A, B, C)):
        pg.fill('#rhT', ['Es wirkt friedlich', 'Irgendwie einsam', 'Ich fühle mich beobachtet'][i]); pg.click('#rhF button')
    for pg in (A, B, C): pg.wait_for_function("document.querySelector('#opBody').textContent.includes('Hinweis 2 von 2')", timeout=10000)
    B.screenshot(path='/tmp/or_riss_h2_handy.png', full_page=True); log('Hinweisrunde 2, Hinweise aus Runde 1 sichtbar')
    for i, pg in enumerate((A, B, C)):
        pg.fill('#rhT', ['Alles an seinem Platz', 'Es riecht nach Regen', 'Zu still für diese Uhrzeit'][i]); pg.click('#rhF button')
    for pg in (A, B, C): pg.wait_for_selector('#rvP', timeout=10000)
    rid = sql(f"select id from o_rooms where code='{code}'"); odd = json.loads(sql(f"select data->'r0'->'odd' from o_secret where room_id={rid}"))[0]
    names = {uid('Orla'): A, uid('Pim'): B, uid('Quin'): C}; oddname = sql(f"select name from players where id='{odd}'")
    for u, pg in names.items():
        pg.locator('#rvP button', has_text=oddname).first.click() if u != odd else pg.locator('#rvP button').first.click()
        if u == odd: pg.check('#rvSelf')
        pg.click('#rvGo')
    for pg in (A, B, C): pg.wait_for_selector('.orvers', timeout=10000)
    A.screenshot(path='/tmp/or_riss_aufloesung.png', full_page=True); assert A.locator('.orvers mark').count() == 2; log(f'Auflösung: beide Versionen, Unterschied markiert ({oddname} war anders)')
    import time
    for rnd in (1, 2):
        A.click('#rvNx'); t0 = time.time()
        while sql(f"select phase||round from o_rooms where code='{code}'") != f'reveal{rnd}':
            assert time.time() - t0 < 40, 'Szene läuft nicht per Zeitablauf durch'
            sql(f"update o_rooms set deadline=now()-interval '10 seconds' where code='{code}' and phase<>'reveal'"); A.wait_for_timeout(1200)
        A.wait_for_function(f"document.querySelector('#opTitle').textContent.includes('Szene {rnd + 1}') && !!document.querySelector('.orvers')", timeout=10000)
    sql(f"update o_rooms set deadline=now()-interval '1 second' where code='{code}'")
    for pg in (A, B, C): pg.wait_for_selector('#opHome', timeout=15000)
    A.screenshot(path='/tmp/or_riss_ende.png'); log('Endstand nach 3 Szenen')
    A.click('#opHome'); A.wait_for_selector('#sOrden:not(.hide)'); bw = int(sql(f"select bw from o_profile where user_id='{uid('Orla')}'")); assert bw > 0; log(f'Bewusstsein im Tempel: {bw}')
    # ---------- Der Kaninchenbau ----------
    B.click('#opHome'); C.click('#opHome')
    A.click('[data-orhost="kb"]'); A.wait_for_selector('#sOLobby:not(.hide)'); kc = A.inner_text('#olCode').strip()
    for pg in (B, C): pg.wait_for_selector('#sOrden:not(.hide)'); pg.fill('#orKc', kc); pg.click('[data-orjoin="orKc"]'); pg.wait_for_selector('#sOLobby:not(.hide)')
    A.wait_for_function("!document.querySelector('#olStart').disabled", timeout=8000); A.click('#olStart')
    for pg in (A, B, C): pg.wait_for_selector('#kbHand [data-pin]', timeout=10000)
    for pg in (A, B, C): pg.locator('#kbHand [data-pin]').first.click(); pg.wait_for_timeout(300)
    A.fill('#kbNt', 'Ich glaube nicht an Zufall.'); A.click('#kbN button')
    A.wait_for_function("document.querySelectorAll('#kbC .orclue').length>=3", timeout=8000)
    others = A.locator('#kbC .orclue:not(.mine)'); others.nth(0).click(); A.wait_for_selector('#ktChk'); A.click('#ktChk'); A.wait_for_timeout(900)
    assert A.locator('#kbC .stamp').count() >= 1; log('Spur geprüft: Stempel ECHT/FÄLSCHUNG nur für mich')
    A.locator('#kbC .orclue:not(.mine)').nth(0).click(); A.locator('#kbC .orclue:not(.mine)').nth(1).click(); A.wait_for_timeout(1200)
    A.wait_for_function("document.querySelectorAll('#kbS path').length>=1", timeout=5000)
    A.screenshot(path='/tmp/or_kb_pinnwand.png', full_page=True); B.screenshot(path='/tmp/or_kb_handy.png', full_page=True); log('Pinnwand mit Notiz und rotem Faden')
    A.click('#kbVote')
    for pg in (A, B, C): pg.wait_for_selector('#kvT', timeout=8000)
    for pg in (A, B, C):
        pg.locator('#kvT button').first.click(); pg.locator('#kvS button').first.click(); pg.click('#kvGo')
    for pg in (A, B, C): pg.wait_for_selector('.orres', timeout=10000)
    A.screenshot(path='/tmp/or_kb_aufloesung.png', full_page=True); log('Auflösung: Wahrheit, Schläfer, Fälschungen markiert')
    A.click('#kbEnd'); A.wait_for_selector('#opHome', timeout=8000); log('Auswertung Kaninchenbau')
    A.click('#opHome'); A.wait_for_selector('#sOrden:not(.hide)'); A.wait_for_timeout(1200); A.screenshot(path='/tmp/or_tempel_danach.png', full_page=True)
    b.close()
if errs: print('JS-FEHLER:', *errs, sep='\n'); sys.exit(1)
print('Oberflächen-Test Orden bestanden.')
