// Jeden Raum der Hauptansicht öffnen und wieder zurück
import { test, expect, neuesKonto } from './hilfe.mjs';

const RAEUME = [
  ['Endzeit', '#mEnd', '#sEndzeit', '#ezBack'],
  ['Werkstatt', '#mWs', '#sBunker', '#bBack'],
  ['Das Auge', '#mAu', '#sAuge', '#auBack'],
  ['Erwachen', '#mSp', '#sSpirit', '#spBack'],
  ['Orden (goldenes Dreieck)', '#mOr', '#sOrden', '#orBack'],
];

test('alle Räume öffnen und zurück', async ({ page }) => {
  await neuesKonto(page);
  for (const [name, knopf, ziel, zurueck] of RAEUME) {
    await test.step(name, async () => {
      await page.locator(knopf).click();
      await expect(page.locator(ziel)).toBeVisible();
      await page.locator(zurueck).click();
      await expect(page.locator('#sStart')).toBeVisible();
    });
  }
  await test.step('Kommandozentrale', async () => {
    await page.locator('#mKz').click();
    await expect(page.locator('#pickOv')).toBeVisible();
    await expect(page.locator('#pickList button').first()).toBeVisible();
    await page.locator('#pickX').click();
    await expect(page.locator('#pickOv')).toBeHidden();
  });
  await test.step('Shop über die Leiste unten', async () => {
    await page.locator('#nShop').click();
    await expect(page.locator('#sShop')).toBeVisible();
    await page.locator('#shBack').click();
    await expect(page.locator('#sStart')).toBeVisible();
  });
});
