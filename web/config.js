/* Wird beim Veröffentlichen automatisch überschrieben (siehe .github/workflows/deploy.yml).
   Für lokale Tests liefert tools/devserver.mjs eine eigene config.js aus. */
window.ENDZEIT = {
  driver: 'supabase',
  env: 'live',
  url: 'https://DEIN-PROJEKT.supabase.co',
  anonKey: 'DEIN-ANON-KEY'
};
