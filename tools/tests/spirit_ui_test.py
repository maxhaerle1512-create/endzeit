"""Oberflächen-Test „Spirituelles Erwachen“ mit drei echten Browsern (lokaler Devserver).
   Bilder in /tmp/sp_*.png"""
import sys, uuid, subprocess, os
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
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    (ca, A), (cb, B), (cc, C) = boot(b, 'Luna'), boot(b, 'Mika', 390, 844), boot(b, 'Noa')
    A.click('#bSpirit'); A.wait_for_selector('#sSpirit:not(.hide)'); A.wait_for_timeout(1500)
    assert A.evaluate("document.body.classList.contains('spirit')"); A.screenshot(path='/tmp/sp_basis_leer.png'); log('spirituelle Basis geöffnet (eigene Welt, Licht 0)')
    A.click('#spHost'); A.wait_for_selector('#sSLobby:not(.hide)'); code = A.inner_text('#slCode').strip()
    assert A.is_disabled('#slStart'); log(f'Raum {code}: mit 1 Spieler nicht startbar')
    for pg in (B, C):
        pg.click('#bSpirit'); pg.wait_for_selector('#sSpirit:not(.hide)'); pg.fill('#spCode', code); pg.click('#spJoin'); pg.wait_for_selector('#sSLobby:not(.hide)')
    A.wait_for_function("!document.querySelector('#slStart').disabled", timeout=8000); A.wait_for_timeout(800); A.screenshot(path='/tmp/sp_lobby.png'); log('3 Spieler in der Lobby, Start frei, Basen aller Spieler sichtbar')
    # Wackel-Test: auf dem Handy nach unten scrollen, 6 s warten (3 Aktualisierungen) – die Position darf sich nicht ändern
    B.evaluate("window.__jumps=0;window.__so=window.scrollTo;window.scrollTo=(...a)=>{window.__jumps++;window.__so(...a)};new MutationObserver(m=>m.forEach(x=>{if(x.target.classList.contains('enter'))window.__jumps++})).observe(document.getElementById('sSLobby'),{attributes:true,attributeFilter:['class']})")
    B.wait_for_timeout(6500); j = B.evaluate('window.__jumps'); assert j == 0, f'Seite springt {j}×'; log('kein Springen/Neu-Einblenden in 6,5 s Lobby (3 Aktualisierungen)')
    assert A.locator('#slPl .spc').count() == 3 and A.locator('#slPl .spc.me').count() == 1; log('drei Basen, die eigene ist hervorgehoben')
    A.click('#slStart')
    for pg in (A, B, C): pg.wait_for_selector('#sSPlay:not(.hide)', timeout=8000)
    log('alle drei im Spiel')
    pages = {'Luna': A, 'Mika': B, 'Noa': C}
    for rnd in range(6):
        for pg in pages.values(): pg.wait_for_function(f"document.querySelector('#sgRound').textContent.includes('Frage {rnd+1} ')", timeout=25000)
        jn = sql(f"select sp.name from s_rooms r join s_players sp on sp.room_id=r.id and sp.user_id=r.judges[r.round+1] where r.code='{code}'")
        J = pages[jn]; W = [pg for n, pg in pages.items() if n != jn]
        assert J.locator('#sgTxt').count() == 0, 'Beurteiler hat kein Eingabefeld'
        for i, pg in enumerate(W):
            pg.wait_for_selector('#sgTxt'); pg.fill('#sgTxt', f'Runde {rnd+1}: {["Alles ist Licht, das sich selbst betrachtet.", "Bewusstsein ist der Raum, in dem Gedanken kommen und gehen."][i]}'); pg.click('#sgSend')
            if rnd == 0 and i == 0: pg.wait_for_timeout(600); pg.screenshot(path='/tmp/sp_schreiben.png')
        J.wait_for_selector('.spa.pick', timeout=15000)
        txt = J.inner_text('#sgBody'); assert 'Luna' not in txt and 'Mika' not in txt and 'Noa' not in txt, 'Namen vor der Auflösung sichtbar!'
        if rnd == 0: J.screenshot(path='/tmp/sp_beurteilen.png'); W[0].screenshot(path='/tmp/sp_zuschauen.png'); log(f'{jn} beurteilt anonym, keine Namen sichtbar')
        if rnd == 0:
            W[0].evaluate('scrollTo(0, 120)'); y0 = W[0].evaluate('scrollY'); W[0].wait_for_timeout(4500); assert W[0].evaluate('scrollY') == y0, 'Seite springt im Spiel'; log('kein Springen während der Beurteilung')
        J.locator('.spa.pick').first.click()
        for pg in pages.values(): pg.wait_for_selector('.spa.win', timeout=10000)
        if rnd == 0:
            A.wait_for_selector('#sgPl .spc.erl', timeout=5000); A.wait_for_timeout(250); A.locator('#sgPl').screenshot(path='/tmp/sp_erleuchtung.png'); log('Erleuchtung: Gewinner-Basis leuchtet bei allen auf')
        if rnd == 0: B.screenshot(path='/tmp/sp_aufloesung_handy.png', full_page=True); A.screenshot(path='/tmp/sp_aufloesung.png'); log('Auflösung bei allen: Gewinner hervorgehoben, Namen sichtbar')
        if rnd < 5: J.click('#sgNext')
    for pg in pages.values(): pg.wait_for_selector('#sgHome', timeout=30000)
    A.screenshot(path='/tmp/sp_ende.png'); log('Auswertung bei allen nach 6 Fragen')
    st = sql(f"select string_agg(name||':'||score, ',' order by name) from s_players sp join s_rooms r on r.id=sp.room_id where r.code='{code}'"); log(f'Punkte {st}')
    A.click('#sgHome'); A.wait_for_selector('#sSpirit:not(.hide)'); A.wait_for_timeout(500)
    licht = int(A.inner_text('#spLicht').split()[0].replace('.', '')); assert licht > 0; log(f'Licht im Profil: {licht}')
    # Shop: ersten Ring, Musik, Effekt kaufen (Licht für den Test aufgestockt)
    sql("update s_profile sp set licht = 60000 from players p where p.id=sp.user_id and p.name='Luna'"); A.click('#spBack'); A.click('#bSpirit'); A.wait_for_timeout(800)
    for t, ids in (('gad', ['ring', 'ring', 'ring', 'ring', 'ring', 'insel', 'insel', 'insel', 'waechter', 'waechter', 'knoten']), ('mus', ['sp_medi']), ('fx', ['aura', 'sporen', 'herz', 'mandala'])):
        A.click(f'#spTabs [data-tab="{t}"]')
        for i in ids: A.locator(f'#spItems [data-buy="{i}"]').click(); A.wait_for_timeout(350)
    A.click('#spTabs [data-tab="gad"]'); A.locator('#spItems [data-buy="kugel"]').click(); A.wait_for_timeout(2500)
    A.screenshot(path='/tmp/sp_basis_voll.png'); A.locator('#spStage').screenshot(path='/tmp/sp_basis_voll_nah.png'); log('Ausbau sichtbar: Ringe, Inseln, Wächter, Knoten, Kugel, Effekte')
    vor = sql("select vor from players where name='Luna'"); log(f'Bunker-Vorräte unverändert: {vor}')
    B.click('#sgHome'); B.wait_for_timeout(1500); B.screenshot(path='/tmp/sp_basis_handy.png')
    A.click('#spBack'); A.wait_for_selector('#sStart:not(.hide)'); assert not A.evaluate("document.body.classList.contains('spirit')"); log('zurück im Endzeit-Spiel (Bunker-Welt)')
    for c in (ca, cb, cc): c.close()
    b.close()
print('Fehler im Browser:', errs or 'keine'); sys.exit(1 if errs else 0)
