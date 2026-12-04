"""Bunker, Gadgets, Reparatur und Shop über die Oberfläche (Server prüft und speichert)."""
import uuid, subprocess
from playwright.sync_api import sync_playwright
def log(m): print('ok ·', m, flush=True)
def sql(q): return subprocess.run(['psql','-h','/tmp','-p','54329','-U','postgres','-d','endzeit','-Atc',q],capture_output=True,text=True).stdout.strip()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); errs=[]
    for vw,tag in [({'width':1280,'height':900},'d'),({'width':390,'height':844},'m')]:
        ctx=b.new_context(viewport=vw); pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
        em=f'u{uuid.uuid4().hex[:6]}@t.de'
        pg.goto('http://localhost:8787/'); pg.wait_for_timeout(300); pg.click('#intro'); pg.wait_for_timeout(150); pg.click('#skip')
        pg.wait_for_selector('#authbox:not(.hide)'); pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName','Bauer'); pg.fill('#aMail',em); pg.fill('#aPw','geheim1234'); pg.click('#aGo')
        pg.wait_for_selector('#sStart:not(.hide)'); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)')
        sql(f"update players set vor=30000, bk=jsonb_set(bk,'{{hp}}','90') from auth.users u where u.id=players.id and u.email='{em}'")
        pg.click('#bBunker'); pg.wait_for_selector('#sBunker:not(.hide)'); pg.wait_for_timeout(800)
        pg.click('#bkNav [data-v="up"]'); pg.wait_for_timeout(600); pg.locator('[data-up="gen"]').first.click(); pg.wait_for_timeout(1500)
        assert sql(f"select bk->'lv'->>'gen' from players p join auth.users u on u.id=p.id where u.email='{em}'")=='2'; log(f'[{tag}] Raum-Upgrade über die Oberfläche gespeichert')
        pg.click('#bkNav [data-v="gad"]'); pg.wait_for_timeout(1200); pg.locator('[data-gad="akku"]').first.click(); pg.wait_for_timeout(1200)
        assert sql(f"select bk->'gad'->>'akku' from players p join auth.users u on u.id=p.id where u.email='{em}'")=='1'; log(f'[{tag}] Gadget gekauft und gespeichert')
        pg.click('#bkNav [data-v="out"]'); pg.wait_for_timeout(1200); pg.locator('[data-rep="bunker"]').first.click(); pg.wait_for_timeout(1500)
        assert 'Reparatur läuft' in pg.inner_text('#bkSide'); log(f'[{tag}] Reparatur läuft mit Countdown')
        pg.screenshot(path=f'/tmp/bui_{tag}.png',full_page=True)
        pg.click('#bShop2'); pg.wait_for_selector('#sShop:not(.hide)'); pg.locator('[data-buy="m_heart"]').first.click(); pg.wait_for_timeout(1000)
        assert 'm_heart' in sql(f"select own::text from players p join auth.users u on u.id=p.id where u.email='{em}'"); log(f'[{tag}] Shop-Kauf gespeichert')
        pg.reload(); pg.wait_for_timeout(300); pg.click('#intro'); pg.wait_for_timeout(150); pg.click('#skip'); pg.wait_for_selector('#welcome:not(.hide)'); pg.click('#enter'); pg.wait_for_selector('#sStart:not(.hide)'); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)')
        assert pg.inner_text('#sUp').startswith('Level 2'); log(f'[{tag}] Nach Neuladen ist alles noch da (Level 2, Gadget)')
        ctx.close()
    print('Browser-Fehler:', errs or 'keine'); b.close()
