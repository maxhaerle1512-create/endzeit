// Gemeinsame Helfer für die Klick-Tests.
import { test as base, expect } from '@playwright/test';
export { expect };

// Sammelt alles, was im Browser schiefgeht: Skriptfehler, Fehler in der Konsole, fehlende Dateien.
// Antworten 400 vom Spielserver sind gewollte Ablehnungen (etwa „zu wenig Vorräte“) und zählen nicht.
// „Failed to load resource“ meldet die Konsole doppelt (auch für favicon.ico, das es nie gab): Fehlende
// Dateien zählt deshalb nur die Antwort-Prüfung darunter.
export function beobachte(page, wer = '') {
  const f = [];
  const vor = wer ? wer + ': ' : '';
  page.on('pageerror', e => f.push(`${vor}Skriptfehler: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) f.push(`${vor}Konsole: ${m.text()} (${m.location().url})`); });
  page.on('response', r => { if (r.status() === 404 || r.status() >= 500) f.push(`${vor}${r.status()} bei ${r.url()}`); });
  return f;
}

// Jeder Test bekommt automatisch eine Fehlerliste für seine Seite; am Ende muss sie leer sein.
export const test = base.extend({
  fehler: [async ({ page }, use) => {
    const f = beobachte(page);
    await use(f);
    expect(f, 'Fehler im Browser').toEqual([]);
  }, { auto: true }],
});

let nr = 0;
export const neueMail = () => `t${Date.now().toString(36)}${(nr++).toString(36)}${Math.random().toString(36).slice(2, 6)}@test.de`;
export const PW = 'geheim1234';

// Seite öffnen und das Intro überspringen
export async function intro(page) {
  await page.goto('/');
  await page.locator('#intro').click();
  await page.locator('#skip').click();
}

// Neues Konto anlegen und ins Spiel gehen. Gibt die E-Mail zurück.
export async function neuesKonto(page, name = 'Tester') {
  const mail = neueMail();
  await intro(page);
  await expect(page.locator('#authbox')).toBeVisible();
  await page.locator('#authTabs [data-m="reg"]').click();
  await page.locator('#aName').fill(name);
  await page.locator('#aMail').fill(mail);
  await page.locator('#aPw').fill(PW);
  await page.locator('#aGo').click();
  await expect(page.locator('#sStart')).toBeVisible();
  return mail;
}

// Nach dem Neuladen: Intro überspringen, „Weiter“ beim Willkommen drücken
export async function wiederRein(page) {
  await page.locator('#intro').click();
  await page.locator('#skip').click();
  await expect(page.locator('#welcome')).toBeVisible();
  await page.locator('#enter').click();
}

// Eine Akte per Klick einordnen: Stufe t (0 = S … 5 = F), Zeitpunkt s (0 = Jetzt … 6 = Nie)
export async function einordnen(page, t, s) {
  await expect(page.locator('#bLock')).toBeVisible();
  await page.locator(`#tiers [data-t="${t}"]`).click();
  await page.locator(`#stops [data-s="${s}"]`).click();
  await expect(page.locator('#bLock')).toBeEnabled();
  await page.locator('#bLock').click();
}

// Mit der Maus von einem Element zu einem anderen ziehen (wie ein Mensch, in kleinen Schritten).
// Die Akte schwebt leicht (Animation), deshalb ohne Warten auf Stillstand.
export async function ziehen(page, von, nach) {
  await von.evaluate(e => e.scrollIntoView({ block: 'center' }));
  const a = await von.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 3 });
  const b = await nach.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

// Wartet, bis einer der Bildschirme/Knöpfe sichtbar ist, und gibt dessen Namen zurück
export async function warteAuf(page, sel, timeout = 25_000) {
  const h = await page.waitForFunction(list => list.find(s => { const e = document.querySelector(s); return e && e.checkVisibility(); }), sel, { timeout });
  return h.jsonValue();
}
