// Zwei Spieler (PC + Handy): Raum erstellen, beitreten, mehrere Runden, Neuladen mitten in der Partie.
// Seit 1.4 spielt der Raum einen Krisenverlauf mit gemeinsamer Weltlage. Beide bleiben im Normalbetrieb,
// also sinkt bei echten Gefahren die Weltlage für beide gleich.
// Der Riss kommt 1- bis 3-mal pro Partie an passenden Stellen ab der zweiten Akte. Gespielt wird, bis
// ein Riss dran war (mindestens 3 Runden): Dann warten beide die Funkphase ab und drücken „Fertig“.
// Nach Meldung 3 (und 7) stimmen beide über die Lageentscheidung ab. Beim ersten Mal stimmen beide Ja,
// das Handy lädt dazwischen neu; danach gibt es einen Gleichstand (also Nein).
import { devices } from '@playwright/test';
import { test, expect, neuesKonto, einordnen, wiederRein, beobachte, warteAuf } from './hilfe.mjs';

const { defaultBrowserType, ...HANDY } = devices['Pixel 7'];
const MIN_RUNDEN = 3, MAX_RUNDEN = 12;
// Weltlage steht neben der Energie, im Notfunk (ohne Vorbereiten) in der Kopfzeile
const welt = pg => pg.evaluate(() => ((document.querySelector('#prep:not(.hide) #enTxt') || document.querySelector('#pips')).innerText.match(/Versorgung \d · Strom \d · Ruhe \d/) || [''])[0]);
const hp = pg => pg.locator('#vs .vsb').evaluateAll(els => els.map(e => e.innerText.replace(' (du)', '').trim()).sort());
// Weltlage nach einem Ja: „Versorgung 2 · Strom 2 · Ruhe 2“ und „Versorgung +1, Ruhe −1“ (oder „Strom bleibt 3“)
function nachJa(vorher, ja) {
  const w = Object.fromEntries([...vorher.matchAll(/(Versorgung|Strom|Ruhe) (\d)/g)].map(m => [m[1], +m[2]]));
  for (const m of ja.matchAll(/(Versorgung|Strom|Ruhe) ([+−])(\d)/g)) w[m[1]] += (m[2] === '+' ? 1 : -1) * +m[3];
  return `Versorgung ${w.Versorgung} · Strom ${w.Strom} · Ruhe ${w.Ruhe}`;
}

test('zwei Spieler: Raum, Beitritt, Runden, Neuladen', async ({ page: A, browser }, info) => {
  test.skip(info.project.name !== 'pc', 'Der Test nutzt selbst einen PC und ein Handy');
  test.setTimeout(360_000);
  const ctxB = await browser.newContext(HANDY);
  const B = await ctxB.newPage();
  const fehlerB = beobachte(B, 'Handy');

  await test.step('beide legen ein Konto an', async () => {
    await Promise.all([neuesKonto(A, 'Max'), neuesKonto(B, 'Ben')]);
  });

  let code;
  await test.step('Raum erstellen und beitreten', async () => {
    await A.locator('#mEnd').click();
    await A.locator('#bHost').click();
    await expect(A.locator('#sLobby')).toBeVisible();
    code = (await A.locator('#lcode').innerText()).trim();
    expect(code).toMatch(/^[A-Z0-9]{5}$/);
    await B.locator('#mEnd').click();
    await B.locator('#jc').fill(code);
    await B.locator('#bJoin').click();
    await expect(B.locator('#sLobby')).toBeVisible();
    await expect(A.locator('#lplayers > div')).toHaveCount(2);
    await expect(A.locator('#lrules')).toContainText('Gemeinsame Weltlage');
    await expect(A.locator('#bStart')).toBeEnabled();
    await A.locator('#bStart').click();
    await expect(A.locator('#sPlay')).toBeVisible();
    await expect(B.locator('#sPlay')).toBeVisible();
    for (const pg of [A, B]) {
      await expect(pg.locator('#enTxt')).toContainText('Versorgung 2 · Strom 2 · Ruhe 2');
      await expect(pg.locator('#pips')).toContainText('AKTE 1 / 12 · Frühwarnung');
    }
  });

  let riss = false, ende = false, weltSank = false, abstimmungen = 0;
  for (let runde = 0; runde < MAX_RUNDEN && !ende && !(riss && runde >= MIN_RUNDEN); runde++) {
    await test.step(`Runde ${runde + 1}`, async () => {
      const titel = await A.locator('#ttl').innerText();
      await expect(B.locator('#ttl')).toHaveText(titel);
      if (runde === 1) {
        // Verbindungsabbruch: das Handy lädt die Seite neu und landet wieder in derselben Partie.
        // Vor dem Einordnen von Max: Wer zu lange weg ist, zählt als offline, dann deckt der Server ohne ihn auf.
        await B.reload();
        await wiederRein(B);
        await expect(B.locator('#sPlay')).toBeVisible();
        await expect(B.locator('#ttl')).toHaveText(titel);
      }
      await einordnen(A, 0, 0);
      await einordnen(B, 5, 6);
      const was = await warteAuf(A, ['#bNext2', '#rissBox [data-riss="done"]'], 30_000);
      if (was !== '#bNext2') {
        // Riss: 30 s Funk, dann 10 s zum Entscheiden
        console.log(`Riss in Runde ${runde + 1}`);
        riss = true;
        await expect(B.locator('#rissBox')).toBeVisible();
        for (const pg of [A, B]) {
          const fertig = pg.locator('#rissBox [data-riss="done"]');
          await expect(fertig).toBeEnabled({ timeout: 45_000 });
          await fertig.click();
        }
      }
      await expect(A.locator('#bNext2')).toBeVisible({ timeout: 30_000 });
      await expect(B.locator('#expl')).toBeVisible();
      await expect(A.locator('#arena')).toBeVisible();
      await expect(B.locator('#arena')).toBeVisible();
      // gleiche Krise bei beiden (wen sie gerade trifft, zeigt die Animation nacheinander)
      const krise = (await A.locator('#arT').innerText()).split(' · ')[0];
      await expect(B.locator('#arT')).toContainText(krise);
      // gemeinsame Weltlage: bei beiden gleich, eine Änderung sehen beide
      await expect.poll(async () => { const w = await welt(A); return w !== '' && w === await welt(B); }, { message: 'Weltlage bei beiden gleich' }).toBe(true);
      if ((await A.locator('#arHit').innerText()).includes('Weltlage:')) { weltSank = true; await expect(B.locator('#arHit')).toContainText('Weltlage:', { timeout: 15_000 }); }
      for (const pg of [A, B]) if (await pg.locator('#outOv').isVisible()) await pg.locator('#outOk').click();
      await A.locator('#bNext2').click();
      let nach = await warteAuf(A, ['#sEnd', '#bLock', '#decOv'], 30_000);
      if (nach === '#decOv') {
        // Lageentscheidung: 15 Sekunden, beide sehen Frage, Uhr und Zahl der Stimmen
        console.log(`Abstimmung nach Runde ${runde + 1}`);
        const erste = abstimmungen++ === 0;
        for (const pg of [A, B]) {
          await expect(pg.locator('#decOv')).toBeVisible({ timeout: 10_000 });
          await expect(pg.locator('#decSub')).toContainText(/Abstimmung für alle Bunker · ⏱ \d+ s/);
          await expect(pg.locator('#decInfo')).toContainText('0 von 2 haben abgestimmt');
        }
        const frage = await A.locator('#decQ').innerText();
        await expect(B.locator('#decQ')).toHaveText(frage);
        const ja = (await A.locator('#decY').innerText()).replace(/^Ja · /, ''), vorher = await welt(A);
        await A.locator(erste ? '#decY' : '#decN').click();
        await expect(A.locator('#decInfo')).toContainText(`Du hast mit ${erste ? 'Ja' : 'Nein'} gestimmt. 1 von 2 haben abgestimmt`);
        await expect(A.locator('#decY')).toBeDisabled();
        if (erste) {
          // Neuladen mitten in der Abstimmung: Das Handy sieht das Fenster wieder, mit der Stimme von Max
          await B.reload();
          await wiederRein(B);
          await expect(B.locator('#decOv')).toBeVisible();
          await expect(B.locator('#decQ')).toHaveText(frage);
          await expect(B.locator('#decInfo')).toContainText('1 von 2 haben abgestimmt');
        }
        await B.locator('#decY').click();
        const msg = erste ? 'Lageentscheidung: Ja (2 von 2 Stimmen).' : 'Lageentscheidung: Gleichstand (1 zu 1), also Nein.';
        for (const pg of [A, B]) {
          await expect(pg.locator('#decOv')).toBeHidden({ timeout: 10_000 });
          await expect(pg.locator('#msgs')).toContainText(msg);
          await expect.poll(() => welt(pg), { message: 'Weltlage nach der Abstimmung' }).toBe(erste ? nachJa(vorher, ja) : vorher);
        }
        nach = await warteAuf(A, ['#sEnd', '#bLock'], 30_000);
      }
      if (nach === '#sEnd') { ende = true; return; }
      await expect(A.locator('#ttl')).not.toHaveText(titel);
      await expect(B.locator('#ttl')).toHaveText(await A.locator('#ttl').innerText());
      await expect.poll(async () => JSON.stringify(await hp(A)) === JSON.stringify(await hp(B)), { message: 'HP bei beiden gleich' }).toBe(true);
    });
  }

  // Nur wenn die Partie vorher zu Ende war, darf der Riss fehlen
  expect(riss || ende, 'Riss kam in 12 Runden nicht vor').toBe(true);
  expect(weltSank, 'beide im Normalbetrieb, trotzdem sank die Weltlage nie').toBe(true);
  expect(abstimmungen, 'keine Abstimmung nach Meldung 3').toBeGreaterThan(0);
  await test.step('beide verlassen die Partie', async () => {
    for (const pg of [A, B]) {
      if (await pg.locator('#sEnd').isVisible()) continue;
      await pg.locator('#bQuit').click();
      await expect(pg.locator('#sEndzeit')).toBeVisible();
    }
  });
  await ctxB.close();
  expect(fehlerB, 'Fehler im Browser (Handy)').toEqual([]);
});
