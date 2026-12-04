"""Verbindungsabbruch + Server- und Datenbank-Neustart mitten in einer Partie."""
import sys, time, uuid, subprocess, os, signal
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8787/'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def log(m): print('ok ·', m, flush=True)
def dev_stop(): subprocess.run("pkill -f 'node tools/devserver.mjs'", shell=True)
def dev_start():
    subprocess.Popen(['node', 'tools/devserver.mjs'], cwd=ROOT, stdout=open('/tmp/dev.log', 'a'), stderr=subprocess.STDOUT); time.sleep(1)
def boot(b, email, name):
    pg = b.new_context(viewport={'width': 1100, 'height': 850}).new_page(); pg.goto(URL); pg.wait_for_timeout(300); pg.click('#intro'); pg.wait_for_timeout(150); pg.click('#skip')
    pg.wait_for_selector('#authbox:not(.hide)', timeout=15000); pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName', name); pg.fill('#aMail', email); pg.fill('#aPw', 'geheim1234'); pg.click('#aGo')
    pg.wait_for_selector('#sStart:not(.hide)', timeout=15000); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)'); return pg
def vote(pg, t, s):
    pg.wait_for_selector('#bLock:not(.hide)', timeout=10000); pg.locator(f'.tier[data-t="{t}"]').click(); pg.wait_for_timeout(100); pg.locator(f'[data-s="{s}"]').click(); pg.wait_for_timeout(100); pg.click('#bLock')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    A = boot(b, f'r{uuid.uuid4().hex[:6]}@t.de', 'Ria'); B = boot(b, f's{uuid.uuid4().hex[:6]}@t.de', 'Sam')
    A.click('#bHost'); A.wait_for_selector('#sLobby:not(.hide)'); code = A.inner_text('#lcode').strip()
    B.fill('#jc', code); B.click('#bJoin'); B.wait_for_selector('#sLobby:not(.hide)'); A.wait_for_function("document.querySelectorAll('#lplayers div').length===2")
    A.click('#bStart'); B.wait_for_selector('#sPlay:not(.hide)', timeout=8000)
    vote(A, 2, 3); A.wait_for_function("document.getElementById('wait').textContent.includes('1 von 2')", timeout=10000); log('Stimme von Ria ist beim Server angekommen')
    # 1) Spielserver fällt aus
    dev_stop(); A.wait_for_selector('#netBan:not(.hide)', timeout=15000); log('Server weg: Spieler sehen „Verbindung unterbrochen“')
    # 2) Datenbank startet neu
    subprocess.run("su postgres -c \"/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -o '-p 54329 -k /tmp' -w restart\" >/dev/null", shell=True, check=True); log('Datenbank neu gestartet')
    dev_start()
    A.wait_for_selector('#netBan.hide', state='attached', timeout=20000); log('Server wieder da: Verbindung erholt sich von selbst')
    vote(B, 2, 4)
    A.wait_for_selector('#bNext2:not(.hide)', timeout=20000); B.wait_for_selector('#expl:not(.hide)', timeout=20000)
    log('Partie läuft nach dem Neustart weiter: Stimme von vor dem Ausfall ist erhalten, Akte wurde aufgedeckt')
    A.click('#bNext2'); B.wait_for_function("document.getElementById('akteNr').textContent.includes('02')", timeout=15000); log('Nächste Akte kommt bei beiden an')
    b.close()
