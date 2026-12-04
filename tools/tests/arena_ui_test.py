"""Sichttest der Angriffssequenz: zwei Spieler mit Gadgets, Screenshots während Flug, Einschlag und danach.
   Voraussetzung: lokale DB + node tools/devserver.mjs. Bilder landen in /tmp/arena_*.png"""
import sys, uuid, subprocess, os
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787/'
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-Atq', '-c']
errs = []
def sql(q): return subprocess.run(PG + [q], capture_output=True, text=True).stdout.strip()
def boot(b, email, name):
    ctx = b.new_context(viewport={'width': 1100, 'height': 900}); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.goto(URL); pg.wait_for_timeout(400); pg.click('#intro'); pg.wait_for_timeout(200); pg.click('#skip')
    pg.wait_for_selector('#authbox:not(.hide)'); pg.click('#authTabs [data-m="reg"]'); pg.fill('#aName', name); pg.fill('#aMail', email); pg.fill('#aPw', 'geheim1234'); pg.click('#aGo')
    pg.wait_for_selector('#sStart:not(.hide)', timeout=15000); pg.click('#mEnd'); pg.wait_for_selector('#sEndzeit:not(.hide)'); return ctx, pg
def vote(pg, t, s):
    pg.wait_for_selector('#bLock:not(.hide)', timeout=15000); pg.locator(f'.tier[data-t="{t}"]').click(); pg.wait_for_timeout(100); pg.locator(f'[data-s="{s}"]').click(); pg.wait_for_timeout(100); pg.click('#bLock')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ca, A = boot(b, f'x{uuid.uuid4().hex[:6]}@t.de', 'Alma'); cb, B = boot(b, f'y{uuid.uuid4().hex[:6]}@t.de', 'Bodo')
    # beide bekommen sichtbare Ausstattung, Bodo hat einen bereits beschädigten Akku
    sql("""update players set bk = jsonb_set(jsonb_set(bk,'{lv}','{"gen":3,"cmd":3,"lager":2,"werk":3}'),'{gad}','{"akku":2,"abc":1,"tesla":1,"funk":1,"sensor":1,"wasser":1}'),
           eq='{"tog":{"flagge":1,"lichter":1}}', own='["d_flagge","d_lichter"]' where name in ('Alma','Bodo')""")
    sql("update players set bk = jsonb_set(bk,'{ihp}','{\"akku\":30,\"funk\":60}') where name='Bodo'")
    A.click('#bHost'); A.wait_for_selector('#sLobby:not(.hide)'); code = A.inner_text('#lcode').strip()
    B.fill('#jc', code); B.click('#bJoin'); B.wait_for_selector('#sLobby:not(.hide)'); A.wait_for_function("document.querySelectorAll('#lplayers div').length===2")
    A.click('#bStart'); A.wait_for_selector('#sPlay:not(.hide)'); B.wait_for_selector('#sPlay:not(.hide)')
    A.wait_for_timeout(800); A.locator('#arena').screenshot(path='/tmp/arena_0_vorher.png')
    for rnd in range(3):
        # Alma trifft die Experten-Wertung exakt (Ziel vom Server), Bodo liegt völlig daneben
        card = sql(f"select deck[idx+1] from rooms where code='{code}'"); t, z = sql(f"select tier||','||public.zstop(z) from cards where id='{card}'").split(',')
        vote(A, int(t), int(z)); vote(B, 5 if int(t) < 3 else 0, 6 if int(z) < 3 else 0)
        hz = sql(f"select public.card_hz(id,ty) from cards where id='{card}'")
        for k in range(24):
            A.wait_for_timeout(280); A.locator('#arena').screenshot(path=f'/tmp/arena_{rnd}_f{k:02d}_{hz}.png')
        A.wait_for_selector('#bNext2:not(.hide)', timeout=20000); A.wait_for_timeout(500)
        A.locator('#arena').screenshot(path=f'/tmp/arena_{rnd}_e_ende_{hz}.png')
        print('ok · Runde', rnd + 1, hz, '|', A.inner_text('#arT'), '|', A.inner_text('#arHit')[:120].replace('\n', ' '), flush=True)
        if A.locator('#sEnd').is_visible() or B.locator('#outOv').is_visible(): break
        A.click('#bNext2'); A.wait_for_timeout(900)
    B.locator('#arena').screenshot(path='/tmp/arena_bodo_sicht.png')
    ca.close(); cb.close(); b.close()
print('Fehler im Browser:', errs or 'keine'); sys.exit(1 if errs else 0)
