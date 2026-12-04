"""End-to-End-Test mit zwei unabhängigen Browser-Sitzungen gegen den lokalen Dev-Server.
   Voraussetzung: tools/reset_local_db.sh und node tools/devserver.mjs laufen."""
import sys, time, uuid
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787/'
SHOTS = '/tmp/e2e_'
errs = []
def log(m): print('ok ·', m, flush=True)
def boot(b, vw, email, name, reg=True):
    ctx = b.new_context(viewport=vw); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.goto(URL); pg.wait_for_timeout(400); pg.click('#intro'); pg.wait_for_timeout(200); pg.click('#skip')
    if reg:
        pg.wait_for_selector('#authbox:not(.hide)', timeout=15000)
        pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName', name); pg.fill('#aMail', email); pg.fill('#aPw', 'geheim1234'); pg.click('#aGo')
    else:
        pg.wait_for_selector('#welcome:not(.hide)', timeout=15000); pg.click('#enter')
    pg.wait_for_selector('#sStart:not(.hide)', timeout=15000); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)'); pg.wait_for_timeout(700)
    return ctx, pg
def vote(pg, t, s):
    pg.wait_for_selector('#sPlay:not(.hide)', timeout=15000); pg.wait_for_timeout(300)
    pg.locator(f'.tier[data-t="{t}"]').click(); pg.wait_for_timeout(120); pg.locator(f'[data-s="{s}"]').click(); pg.wait_for_timeout(120)
    pg.click('#bLock')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ea, eb = f'a{uuid.uuid4().hex[:6]}@test.de', f'b{uuid.uuid4().hex[:6]}@test.de'
    ca, A = boot(b, {'width': 1280, 'height': 900}, ea, 'Max')
    cb, B = boot(b, {'width': 390, 'height': 844}, eb, 'Ben')
    assert A.inner_text('#accName') == 'Max' and B.inner_text('#accName') == 'Ben'; log('zwei Konten registriert, beide angemeldet')
    A.screenshot(path=SHOTS + 'start_a.png', full_page=True)
    # Einzelspieler: eine Akte
    A.click('#bSolo'); vote(A, 1, 2); A.wait_for_selector('#bNext2:not(.hide)', timeout=20000); log('Einzelspieler: Akte vom Server ausgewertet')
    A.screenshot(path=SHOTS + 'solo_a.png', full_page=True)
    A.click('#bQuit'); A.wait_for_selector('#sEndzeit:not(.hide)')
    # Mehrspieler
    A.click('#bHost'); A.wait_for_selector('#sLobby:not(.hide)'); code = A.inner_text('#lcode').strip(); log(f'Raum {code} erstellt')
    B.fill('#jc', code); B.click('#bJoin'); B.wait_for_selector('#sLobby:not(.hide)')
    A.wait_for_function("document.querySelectorAll('#lplayers div').length===2", timeout=8000); log('Spieler sehen sich gegenseitig in der Lobby')
    A.screenshot(path=SHOTS + 'lobby_a.png', full_page=True)
    A.click('#bStart'); A.wait_for_selector('#sPlay:not(.hide)', timeout=8000); B.wait_for_selector('#sPlay:not(.hide)', timeout=8000)
    ta, tb = A.inner_text('#ttl'), B.inner_text('#ttl'); assert ta == tb, (ta, tb); log(f'Partie gestartet, beide sehen dieselbe Akte: {ta}')
    rnd = 0; reloaded = False
    while rnd < 60:
        if A.locator('#sEnd').is_visible(): break
        def can(pg):
            try: pg.wait_for_selector('#bLock:not(.hide)', timeout=4000); return True
            except Exception: return False
        a_in = can(A); b_in = can(B)
        if a_in: vote(A, 0, 0)
        if rnd == 1 and not reloaded:
            # Verbindungsabbruch: B lädt die Seite mitten in der Partie neu
            B.reload(); B.wait_for_timeout(400); B.click('#intro'); B.wait_for_timeout(200); B.click('#skip'); B.wait_for_selector('#welcome:not(.hide)', timeout=15000); B.click('#enter')
            B.wait_for_selector('#sPlay:not(.hide)', timeout=15000); reloaded = True; log('Neu laden mitten in der Partie: zurück in derselben Partie')
            b_in = can(B)
        if b_in: vote(B, 5, 6)
        if rnd == 0:
            A.wait_for_timeout(1300); A.screenshot(path=SHOTS + 'arena_flug_a.png'); B.screenshot(path=SHOTS + 'arena_flug_b.png')
        try: A.wait_for_selector('#bNext2:not(.hide)', timeout=25000)
        except Exception:
            A.screenshot(path=SHOTS+'fail_a.png',full_page=True);B.screenshot(path=SHOTS+'fail_b.png',full_page=True);print('A wait:',A.inner_text('#wait'),'B wait:',B.inner_text('#wait'),'errs',errs);raise
        B.wait_for_selector('#expl:not(.hide)', timeout=25000); A.wait_for_timeout(600); B.wait_for_timeout(600)
        if rnd == 0:
            A.screenshot(path=SHOTS + 'reveal_a.png', full_page=True); B.screenshot(path=SHOTS + 'reveal_b.png', full_page=True)
            ha = A.eval_on_selector_all('#vs .vsb', 'els=>els.map(e=>e.innerText)'); hb = B.eval_on_selector_all('#vs .vsb', 'els=>els.map(e=>e.innerText)')
            norm = lambda xs: sorted(x.replace(' (du)', '') for x in xs); assert norm(ha) == norm(hb), (ha, hb); log('HP-Anzeige bei beiden Spielern synchron')
            assert A.is_visible('#arena') and B.is_visible('#arena'); ta2, tb2 = A.inner_text('#arT'), B.inner_text('#arT'); assert ta2 == tb2, (ta2, tb2); log(f'Angriffssequenz bei beiden gleich: {ta2}')
        for pg in (A, B):
            if pg.locator('#outOv').is_visible(): pg.screenshot(path=SHOTS + 'out.png'); pg.click('#outOk'); log('Basis zerstört: Niederlage-Anzeige erscheint')
        A.click('#bNext2'); A.wait_for_timeout(900); rnd += 1
    A.wait_for_selector('#sEnd:not(.hide)', timeout=15000); B.wait_for_selector('#sEnd:not(.hide)', timeout=15000)
    log(f'Endlos-Partie lief {rnd} Runden bis nur eine Basis übrig war')
    ha, hb = A.inner_text('#eHead'), B.inner_text('#eHead'); log(f'Partie beendet bei beiden: A={ha}, B={hb}')
    assert {ha, hb} & {'SIEG'} and ({ha, hb} & {'NIEDERLAGE', 'BASIS GEFALLEN'}), (ha, hb)
    A.screenshot(path=SHOTS + 'end_a.png', full_page=True); B.screenshot(path=SHOTS + 'end_b.png', full_page=True)
    # Bunker-Ausbau mit Server
    A.click('#eBunker'); A.wait_for_selector('#sBunker:not(.hide)'); A.wait_for_timeout(1500); A.screenshot(path=SHOTS + 'bunker_a.png', full_page=True)
    vor = A.inner_text('#bkVor'); log(f'Bunker geöffnet, Vorräte laut Server: {vor}')
    ca.close(); cb.close(); b.close()
print('Fehler im Browser:', errs if errs else 'keine'); sys.exit(1 if errs else 0)
