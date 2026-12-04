"""Shops: neue Artikel, Luxus-Artikel, Anprobieren/Vorschau (Bunker- und spiritueller Shop), Erleuchtung bei Kauf.
   Bilder in /tmp/shop_*.png"""
import sys, uuid, subprocess, os
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787/'
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-Atq', '-c']
def sql(q): return subprocess.run(PG + [q], capture_output=True, text=True).stdout.strip()
errs = []
def log(m): print('ok ·', m, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1100, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
    name = 'Shopper' + uuid.uuid4().hex[:4]
    pg.goto(URL); pg.wait_for_timeout(400); pg.click('#intro'); pg.wait_for_timeout(200); pg.click('#skip')
    pg.wait_for_selector('#authbox:not(.hide)'); pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName', name); pg.fill('#aMail', f'{name.lower()}@t.de'); pg.fill('#aPw', 'geheim1234'); pg.click('#aGo')
    pg.wait_for_selector('#sStart:not(.hide)'); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)')
    sql(f"update players set vor = 25000, bk = jsonb_set(bk,'{{lv}}','{{\"gen\":5,\"cmd\":5,\"lager\":5,\"werk\":5}}') where name='{name}'")
    pg.click('#bShop'); pg.wait_for_selector('#sShop:not(.hide)'); pg.wait_for_timeout(1200)
    pg.click('#shTabs [data-cat="vis"]'); pg.wait_for_timeout(300)
    n = pg.locator('#shList .shi').count(); lux = pg.locator('#shList .shi.lux').count(); log(f'Visuals: {n} Artikel, davon {lux} Luxus')
    pg.locator('[data-prev="t_diamant"]').click(); pg.wait_for_timeout(600)
    assert pg.evaluate("document.body.classList.contains('th-diamant')") and pg.is_visible('#tryBar'); pg.screenshot(path='/tmp/shop_vorschau_diamant.png'); log('Diamant-Thema anprobiert (ohne Kauf)')
    pg.click('#tryStop'); pg.wait_for_timeout(300); assert not pg.evaluate("document.body.classList.contains('th-diamant')"); log('Vorschau beendet, altes Thema zurück')
    pg.locator('[data-prev="f_aurora"]').click(); pg.wait_for_timeout(800); pg.screenshot(path='/tmp/shop_vorschau_aurora.png'); pg.click('#tryStop')
    pg.locator('[data-prev="p_gold"]').click(); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/shop_vorschau_gold.png'); pg.click('#tryStop'); log('Polarlicht und Goldregen anprobiert')
    pg.click('#shTabs [data-cat="bunker"]'); pg.wait_for_timeout(300)
    pg.locator('[data-prev="d_statue"]').click(); pg.wait_for_selector('#tryBox:not(.hide)'); pg.wait_for_timeout(1800); pg.locator('#tryBox').screenshot(path='/tmp/shop_vorschau_statue.png'); log('Goldene Statue am eigenen Bunker angesehen')
    pg.locator('#tryBuy').click(); pg.wait_for_timeout(1200); vor = int(sql(f"select vor from players where name='{name}'")); assert vor == 0, vor; log('Luxus-Statue aus der Vorschau gekauft (25.000 Vorräte)')
    pg.click('#shTabs [data-cat="sound"]'); pg.wait_for_timeout(300); pg.locator('[data-prev="m_symph"]').click(); pg.wait_for_timeout(500)
    assert pg.evaluate("SFX.track") == 'symph'; pg.click('#tryStop'); pg.wait_for_timeout(200); assert pg.evaluate("SFX.track") != 'symph'; log('Symphonie probegehört, danach wieder eigene Musik')
    pg.click('#shBack'); pg.wait_for_selector('#sEndzeit:not(.hide)'); pg.click('#bBunker'); pg.wait_for_selector('#sBunker:not(.hide)'); pg.wait_for_timeout(800)
    pg.locator('#bkNav [data-v="gad"]').click() if pg.locator('#bkNav [data-v="gad"]').count() else None; pg.wait_for_timeout(400)
    if pg.locator('[data-gview]').count():
        pg.locator('[data-gview="tesla"]').click(); pg.wait_for_selector('#tryBox:not(.hide)'); pg.wait_for_timeout(1500); pg.locator('#tryBox').screenshot(path='/tmp/shop_gadget_tesla.png'); pg.click('#tryStop'); log('Gadget (Tesla-Turm) am eigenen Bunker angesehen')
    # Spiritueller Shop
    pg.click('#bkBack') if pg.locator('#bkBack').count() else pg.evaluate("APP.renderStart()")
    pg.wait_for_timeout(500); pg.evaluate("APP.renderStart()"); pg.click('#mSp'); pg.wait_for_selector('#sSpirit:not(.hide)'); pg.wait_for_timeout(800)
    sql(f"update s_profile sp set licht = 160000, lvl='{{\"ring\":5,\"insel\":3,\"waechter\":2,\"kugel\":1,\"portal\":2}}' from players p where p.id=sp.user_id and p.name='{name}'")
    pg.click('#spBack'); pg.click('#mSp'); pg.wait_for_timeout(1000)
    pg.locator('#spItems [data-pv="gad"][data-id="kosmos"]').click(); pg.wait_for_timeout(2200); pg.locator('#spStage').screenshot(path='/tmp/shop_sp_vorschau_kosmos.png')
    assert pg.is_visible('#spTry'); log('Kosmisches Bewusstsein (Luxus) in der Vorschau')
    pg.click('#spTryX'); pg.click('#spTabs [data-tab="fx"]'); pg.locator('#spItems [data-pv="fx"][data-id="kaleido"]').click(); pg.wait_for_timeout(1500); pg.locator('#spStage').screenshot(path='/tmp/shop_sp_vorschau_kaleido.png'); pg.click('#spTryX'); log('Kaleidoskop-Effekt in der Vorschau')
    pg.click('#spTabs [data-tab="gad"]'); pg.locator('#spItems [data-pv="gad"][data-id="portal"]').click(); pg.wait_for_timeout(400); pg.click('#spTryBuy'); pg.wait_for_timeout(600)
    pg.locator('#spItems [data-buy="kosmos"]').click(); pg.wait_for_timeout(700); assert pg.is_visible('#erlOv'); pg.screenshot(path='/tmp/shop_erleuchtung.png'); log('Kauf löst Vollbild-Erleuchtung aus')
    pg.wait_for_timeout(3500); pg.locator('#spStage').screenshot(path='/tmp/shop_sp_kosmos_gekauft.png')
    print('Spiritueller Shop:', pg.locator('#spItems .spi').count(), 'Gadgets')
    b.close()
print('Fehler im Browser:', errs or 'keine'); sys.exit(1 if errs else 0)
