"""Oberflächen-Test „DAS AUGE“: Einzelspieler, Shop mit Vorschau, Mehrspieler mit drei Browsern. Bilder in /tmp/au_*.png"""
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
    (ca, A), (cb, B), (cc, C) = boot(b, 'Ida'), boot(b, 'Jon', 390, 844), boot(b, 'Kim')
    A.click('#bAuge'); A.wait_for_selector('#sAuge:not(.hide)'); A.wait_for_timeout(1500)
    assert A.evaluate("document.body.classList.contains('auge')"); A.screenshot(path='/tmp/au_kammer_leer.png'); log('Kammer „Das Auge“ geöffnet (eigene Welt)')
    # ---------- Einzelspieler ----------
    A.click('#auSolo'); A.wait_for_selector('#sASolo:not(.hide) .atb'); A.wait_for_timeout(300)
    t = A.inner_text('#asBody'); assert 'Es wird behauptet' in t and 'Was dran ist' not in t; A.screenshot(path='/tmp/au_solo_frage.png'); log('Akte: „Es wird behauptet“, Faktenlage noch verborgen')
    for k in range(10):
        A.wait_for_selector('.atb'); A.locator('.atb').nth(k % 6).click(); A.wait_for_selector('#asNext')
        if k == 0: A.wait_for_timeout(700); A.screenshot(path='/tmp/au_solo_aufloesung.png', full_page=True); assert 'Was dran ist' in A.inner_text('#asBody'); log('Auflösung: Faktenlage, Community-Verteilung, Punkte')
        A.click('#asNext')
    A.wait_for_selector('#asAgain'); A.screenshot(path='/tmp/au_solo_ende.png'); log('Einzelspiel-Auswertung nach 10 Akten')
    A.click('#asHome'); A.wait_for_selector('#sAuge:not(.hide)'); ind = int(A.inner_text('#auInd').split()[0].replace('.', '')); assert ind > 0; log(f'{ind} Indizien gutgeschrieben')
    # ---------- Shop ----------
    sql("update c_profile c set indizien = 200000 from players p where p.id=c.user_id and p.name='Ida'"); A.click('#auBack'); A.click('#bAuge'); A.wait_for_timeout(800)
    A.click('#auTabs [data-tab="gad"]'); A.locator('[data-pv="gad"][data-id="allsehend"]').click(); A.wait_for_timeout(1500)
    assert not A.locator('#auTry').is_hidden(); A.screenshot(path='/tmp/au_vorschau_auge.png'); log('Vorschau „Allsehendes Auge“ ohne Kauf'); A.click('#auTryX')
    plan = (('gad', ['monitor'] * 5 + ['faden'] * 3 + ['pinnwand'] * 3 + ['akten'] * 3 + ['kamera'] * 2 + ['enthuellung', 'allsehend']), ('mus', ['c_paranoia']), ('fx', ['leucht', 'flackern', 'lupe']))
    for tb, ids in plan:
        A.click(f'#auTabs [data-tab="{tb}"]')
        for i in ids: A.locator(f'[data-buy="{i}"]').click(); A.wait_for_timeout(350)
    A.wait_for_timeout(3600); A.locator('#auStage').screenshot(path='/tmp/au_kammer_voll.png'); log('voll ausgebaute Kammer')
    assert sql("select (lvl->>'allsehend') from c_profile c join players p on p.id=c.user_id where p.name='Ida'") == '1'
    # ---------- Mehrspieler ----------
    A.click('#auHost'); A.wait_for_selector('#sALobby:not(.hide)'); code = A.inner_text('#alCode').strip()
    for pg in (B, C):
        pg.click('#bAuge'); pg.wait_for_selector('#sAuge:not(.hide)'); pg.fill('#auCode', code); pg.click('#auJoin'); pg.wait_for_selector('#sALobby:not(.hide)')
    A.wait_for_function("!document.querySelector('#alStart').disabled", timeout=8000); A.click('#alTarget [data-t="2"]'); A.wait_for_timeout(600); A.screenshot(path='/tmp/au_lobby.png'); log('Lobby mit 3 Kammern, Ziel 2 Punkte')
    B.evaluate("window.__jumps=0;window.__so=window.scrollTo;window.__st=[];window.scrollTo=(...a)=>{window.__jumps++;window.__st.push(new Error().stack);window.__so(...a)};0"); B.wait_for_timeout(4500); assert B.evaluate('window.__jumps') == 0, B.evaluate('window.__st.slice(0,2)'); log('kein Springen in der Lobby')
    A.click('#alStart')
    for pg in (A, B, C): pg.wait_for_selector('#sAPlay:not(.hide)', timeout=8000)
    pages = {'Ida': A, 'Jon': B, 'Kim': C}; rnd = 0
    while True:
        st = sql(f"select status from s_rooms where code='{code}'")
        if st == 'ended' or rnd > 8: break
        for pg in pages.values(): pg.wait_for_function(f"document.querySelector('#agRound').textContent.includes('Akte {rnd+1} ')", timeout=25000)
        jn = sql(f"select sp.name from s_rooms r join s_players sp on sp.room_id=r.id and sp.user_id=r.judges[r.round+1] where r.code='{code}'")
        J = pages[jn]; W = [pg for n, pg in pages.items() if n != jn]
        assert J.locator('#agTxt').count() == 0
        for i, pg in enumerate(W):
            pg.wait_for_selector('#agTxt'); pg.locator('#agBody .atb').nth(i * 3).click(); pg.fill('#agTxt', ['Dafür gibt es Akten und Untersuchungen.', 'Klingt gut, aber Belege fehlen.'][i]); pg.click('#agSend')
            if rnd == 0 and i == 0: pg.wait_for_timeout(500); pg.screenshot(path='/tmp/au_einordnen.png', full_page=True)
        J.wait_for_selector('.aa.pick', timeout=15000)
        txt = J.inner_text('#agBody'); assert not any(n in txt for n in pages), 'Namen vor der Auflösung sichtbar!'
        if rnd == 0: J.screenshot(path='/tmp/au_beurteilen.png'); log(f'{jn} beurteilt anonym (Stufe + Begründung)')
        J.locator('.aa.pick').first.click()
        for pg in pages.values(): pg.wait_for_selector('.aa.win', timeout=10000)
        if rnd == 0:
            A.wait_for_selector('#agPl .ac.aha', timeout=5000); A.wait_for_timeout(200); A.locator('#agPl').screenshot(path='/tmp/au_aha.png'); log('Aha!-Effekt in der Gewinner-Kammer bei allen')
            B.screenshot(path='/tmp/au_aufloesung_handy.png', full_page=True); log('Auflösung mit Faktenlage auf dem Handy')
        J.click('#agNext'); rnd += 1; A.wait_for_timeout(800)
    for pg in pages.values(): pg.wait_for_selector('#agHome', timeout=30000)
    A.screenshot(path='/tmp/au_ende.png'); log(f'Spielende nach {rnd} Akten (Punkteziel erreicht)')
    print('Fehler im Browser:', errs) if errs else log('keine JavaScript-Fehler')
    assert not errs
    b.close()
print('Oberflächen-Test DAS AUGE bestanden.')
