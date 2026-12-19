// Eine ganze Einzelpartie Endzeit, Akte für Akte, bis zum Ergebnis
import { test, expect, neuesKonto, einordnen, ziehen, warteAuf } from './hilfe.mjs';

test('Einzelpartie bis zum Ergebnis', async ({ page }, info) => {
  test.setTimeout(180_000);
  await neuesKonto(page);
  await page.locator('#mEnd').click();
  await expect(page.locator('#sEndzeit')).toBeVisible();
  await page.locator('#bSolo').click();
  await expect(page.locator('#sPlay')).toBeVisible();
  await expect(page.locator('#ttl')).not.toBeEmpty();

  let akten = 0;
  for (let runde = 0; runde < 40; runde++) {
    const titel = await page.locator('#ttl').innerText();
    if (runde === 0 && info.project.name === 'pc') {
      await test.step('erste Akte per Ziehen einordnen', async () => {
        await ziehen(page, page.locator('#akte'), page.locator('#tiers [data-t="2"]'));
        await expect(page.locator('#tiers [data-t="2"]')).toHaveClass(/sel/);
        await ziehen(page, page.locator('#hgTray [data-hg]'), page.locator('#stops [data-s="3"]'));
        await expect(page.locator('#stops [data-s="3"]')).toHaveClass(/sel/);
        await page.locator('#bLock').click();
      });
    } else {
      await einordnen(page, runde % 6, runde % 7);
    }
    await expect(page.locator('#bNext2')).toBeVisible({ timeout: 25_000 });
    await expect(page.locator('#expl')).toBeVisible();
    akten++;
    await page.locator('#bNext2').click();
    // Danach kommt: die nächste Akte, eine Entscheidung (Krisenjahr) oder das Ergebnis
    let was = await warteAuf(page, ['#sEnd', '#decOv', '#bLock']);
    while (was === '#decOv') {
      await page.locator('#decN').click();
      await expect(page.locator('#decN')).toBeEnabled();
      was = await warteAuf(page, ['#sEnd', '#decOv', '#bLock']);
    }
    if (was === '#sEnd') break;
    await expect(page.locator('#ttl')).not.toHaveText(titel);
  }
  await expect(page.locator('#sEnd')).toBeVisible();
  await expect(page.locator('#eHead')).not.toBeEmpty();
  expect(akten).toBeGreaterThan(2);
  info.annotations.push({ type: 'Akten', description: String(akten) });

  await test.step('zurück und die nächste Partie starten', async () => {
    await page.locator('#eHome').click();
    await expect(page.locator('#sEndzeit')).toBeVisible();
    await page.locator('#bSolo').click();
    await expect(page.locator('#sPlay')).toBeVisible();
    await expect(page.locator('#bLock')).toBeVisible();
    await page.locator('#bQuit').click();
    await expect(page.locator('#sEndzeit')).toBeVisible();
  });
});
