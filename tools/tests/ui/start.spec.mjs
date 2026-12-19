// Anmelden, abmelden, neu laden
import { test, expect, neuesKonto, wiederRein, PW } from './hilfe.mjs';

test('Konto anlegen, abmelden und wieder anmelden', async ({ page }) => {
  const mail = await neuesKonto(page, 'Anna');
  await expect(page.locator('#accName')).toHaveText('Anna');
  await page.locator('#bLogout').click();
  await expect(page.locator('#authbox')).toBeVisible();
  await page.locator('#aMail').fill(mail);
  await page.locator('#aPw').fill(PW);
  await page.locator('#aGo').click();
  await expect(page.locator('#sStart')).toBeVisible();
  await expect(page.locator('#accName')).toHaveText('Anna');
});

test('falsches Passwort wird abgelehnt', async ({ page }) => {
  const mail = await neuesKonto(page, 'Bert');
  await page.locator('#bLogout').click();
  await page.locator('#aMail').fill(mail);
  await page.locator('#aPw').fill('falsch12345');
  await page.locator('#aGo').click();
  await expect(page.locator('#aMsg')).not.toBeEmpty();
  // die Anmeldung liegt über der Startseite und bleibt offen
  await expect(page.locator('#authbox')).toBeVisible();
  await expect(page.locator('#intro')).toBeVisible();
});

test('nach dem Neuladen bleibt man angemeldet', async ({ page }) => {
  await neuesKonto(page, 'Carla');
  await page.reload();
  await wiederRein(page);
  await expect(page.locator('#sStart')).toBeVisible();
  await expect(page.locator('#accName')).toHaveText('Carla');
});

test('Name ändern', async ({ page }) => {
  await neuesKonto(page, 'Dora');
  await page.locator('#bName').click();
  await page.locator('#nmNew').fill('Doris');
  await page.locator('#nameF button').click();
  await expect(page.locator('#accName')).toHaveText('Doris');
});
