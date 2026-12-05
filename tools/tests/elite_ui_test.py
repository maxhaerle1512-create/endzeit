"""Oberflächen-Test: Der Orden (Säulen, Aufnahme in die Elite) und Tagesfragen mit Scroll-Feed.
   Lokaler Devserver. Bilder in /tmp/el_*.png"""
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
n = [0]
def matches(u, kind, k, days0, win=True, pts=3, runden=8):
    for d in range(k):
        for _ in range(3):
            n[0] += 1; code = f'U{n[0]:05d}'
            for x in [u, 'x1', 'x2']:
                who = u if x == u else sql(f"select id from players where name<>'' and id<>'{u}' limit 1 offset {0 if x == 'x1' else 1}")
                data = json.dumps({'code': code, 'sieg': win and x == u, 'punkte': pts, 'runden': runden})
                sql(f"insert into history (user_id, kind, data, created_at) values ('{who}','{kind}','{data}', now() - interval '{days0 + d} days')")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    (ca, A), (cb, B), (cc, C) = boot(b, 'Rhea'), boot(b, 'Sol', 390, 844), boot(b, 'Tao')
    A.wait_for_timeout(1000); A.screenshot(path='/tmp/el_start.png'); assert 'Elite' in A.inner_text('#mOrSt') or '%' in A.inner_text('#mOrSt'); log('Startkarte zeigt Ladung und Elite-Zahl')
    A.click('#mOr'); A.wait_for_selector('#sOrden:not(.hide)'); A.wait_for_timeout(1500)
    assert A.locator('.opil').count() == 3 and 'niemand' in A.inner_text('#orRare'); A.screenshot(path='/tmp/el_orden_leer.png', full_page=True); log('drei leere Säulen, noch niemand Elite')
    ra = uid('Rhea')
    matches(ra, 'partie_ende', 5, 2, runden=10); matches(ra, 'erwachen_ende', 3, 2); matches(ra, 'auge_ende', 1, 2)
    A.click('#orBack'); A.click('#mOr'); A.wait_for_timeout(1500)
    pc = [int(x.inner_text().replace('%', '').strip()) for x in A.locator('.opil .row .sm').all()]
    assert pc[0] > pc[1] > pc[2] > 0, pc; A.screenshot(path='/tmp/el_orden_teil.png', full_page=True); log(f'Säulen teilweise geladen: {pc} %')
    B.click('#mOr'); B.wait_for_selector('#sOrden:not(.hide)'); B.wait_for_timeout(1200); B.screenshot(path='/tmp/el_orden_handy.png', full_page=True); log('Orden auf dem Handy')
    # bis zur Elite grinden
    matches(ra, 'partie_ende', 8, 10, runden=10); matches(ra, 'erwachen_ende', 10, 10, pts=5); matches(ra, 'auge_ende', 12, 10, pts=5)
    A.click('#orBack'); A.click('#mOr'); A.wait_for_selector('#eliteOv:not(.hide)', timeout=8000); A.wait_for_timeout(3800)
    A.screenshot(path='/tmp/el_aufnahme.png'); log('Aufnahme-Sequenz: ELITE, Auserwählter Nr. 1')
    A.click('#eliteOk'); A.wait_for_timeout(1500); assert 'ELITE' in A.inner_text('#orTitle') and A.locator('#orList li.me').count() == 1
    A.screenshot(path='/tmp/el_halle.png', full_page=True); log('Halle der Elite offen, eigener Name in der Liste')
    B.click('#orBack'); B.click('#mOr'); B.wait_for_timeout(1200); assert 'Rhea' in B.inner_text('#orList') and '1 von' in B.inner_text('#orRare').replace('Erst ', ''); log('andere sehen: 1 von 3 ist Elite, Name in der Halle')
    # ---------- Tagesfrage ----------
    for pg, name in ((A, 'Rhea'), (B, 'Sol'), (C, 'Tao')):
        if pg is not C: pg.click('#orBack')
        pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)'); pg.wait_for_selector('[data-dq="endzeit"] .dqgo', timeout=8000)
    A.screenshot(path='/tmp/el_dq_box.png', full_page=True); log('Tagesfrage-Kästchen im Endzeit-Modus')
    texts = {'Sol': 'Ich glaube, KI ist gefährlicher als die meisten denken.', 'Tao': 'Panik bringt nichts – vorbereitet sein schon.', 'Rhea': 'Am gefährlichsten ist, dass niemand zuhört.'}
    for pg, name in ((B, 'Sol'), (C, 'Tao'), (A, 'Rhea')):
        pg.click('[data-dq="endzeit"] .dqgo'); pg.wait_for_selector('#dqTxt'); pg.fill('#dqTxt', texts[name]); pg.click('#dqSend'); pg.wait_for_selector('.dqcard')
    A.wait_for_timeout(600); A.screenshot(path='/tmp/el_dq_kopf.png'); log('nach dem Antworten: Feed beginnt mit eigener Antwort')
    A.evaluate("document.getElementById('dqFeed').scrollBy(0, document.getElementById('dqFeed').clientHeight)"); A.wait_for_timeout(900)
    A.screenshot(path='/tmp/el_dq_karte.png'); log('Wischen: eine Antwort pro Bildschirm')
    heart = A.locator('[data-like]').first; heart.click(); A.wait_for_timeout(700)
    assert 'on' in heart.get_attribute('class'); log('Like gesetzt')
    B.evaluate("document.getElementById('dqFeed').scrollBy(0, 9999)"); B.wait_for_timeout(1200); B.screenshot(path='/tmp/el_dq_handy.png'); log('Feed auf dem Handy bis zum Ende')
    A.click('#dqClose'); A.wait_for_timeout(500); assert 'geantwortet' in A.inner_text('[data-dq="endzeit"]')
    A.click('#ezBack'); A.click('#mSp'); A.wait_for_selector('[data-dq="erwachen"] .dqgo', timeout=8000)
    A.click('#spBack'); A.click('#mAu'); A.wait_for_selector('[data-dq="auge"] .dqgo', timeout=8000); A.screenshot(path='/tmp/el_dq_auge.png', full_page=True)
    log('Tagesfrage auch bei Erwachen und DAS AUGE')
    b.close()
if errs: print('JS-FEHLER:', *errs, sep='\n'); sys.exit(1)
print('Oberflächen-Test Elite & Tagesfrage bestanden.')
