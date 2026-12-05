/* Endzeit · Verbindung zum Server
   Zwei Treiber mit derselben Schnittstelle:
   - "supabase": echtes Online-Spiel (Login, Datenbank-Funktionen, Echtzeit)
   - "dev":      lokaler Entwicklungsserver (tools/devserver.mjs), gleiche Datenbank-Funktionen */
window.NET = (() => {
  const C = window.ENDZEIT || { driver: 'dev' };
  const drv = C.driver === 'supabase' ? 'supabase' : 'dev';
  let sb = null, user = null, tok = null;
  const subs = [];
  const DE = [
    [/invalid login credentials/i, 'E-Mail oder Passwort ist falsch.'],
    [/already registered|already been registered/i, 'Diese E-Mail ist schon registriert. Bitte anmelden.'],
    [/password should be at least/i, 'Das Passwort ist zu kurz (mindestens 8 Zeichen).'],
    [/email not confirmed/i, 'Bitte bestätige zuerst deine E-Mail (Link im Postfach).'],
    [/rate limit|too many/i, 'Zu viele Versuche. Bitte kurz warten.'],
    [/failed to fetch|networkerror|load failed|network/i, 'Keine Verbindung zum Server. Prüfe dein Internet.'],
    [/jwt expired|not authenticated|nicht angemeldet/i, 'Deine Anmeldung ist abgelaufen. Bitte neu anmelden.']];
  const nice = m => { m = String(m || 'Unbekannter Fehler'); for (const [r, t] of DE) if (r.test(m)) return t; return m.replace(/^ERROR:\s*/, ''); };
  const fail = m => { const e = new Error(nice(m)); e.raw = m; return e; };
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(fail('Der Login-Dienst konnte nicht geladen werden.')); document.head.appendChild(s); }); }
  async function post(path, body, auth) {
    let r;
    try { r = await fetch(path, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, auth ? { authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(body || {}) }); }
    catch (e) { throw fail('network'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(j.error || r.statusText);
    return j;
  }
  async function init() {
    if (drv === 'supabase') {
      if (!C.url || !C.anonKey || /DEIN|YOUR/.test(C.url)) throw fail('Das Spiel ist noch nicht mit der Datenbank verbunden (config.js).');
      if (!window.supabase) await loadScript(C.supabaseJs || 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
      sb = window.supabase.createClient(C.url, C.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'endzeit-auth' } });
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null;
      sb.auth.onAuthStateChange((_e, s) => { user = s ? s.user : null; });
    } else {
      try { tok = localStorage.getItem('endzeit-dev-token'); } catch (e) { tok = null; }
      user = tok ? { id: tok.split('.')[0] } : null;
    }
    return user;
  }
  async function signUp(email, password) {
    if (drv === 'supabase') {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw fail(error.message);
      if (!data.session) return { confirm: true };
      user = data.user; return { ok: true };
    }
    const j = await post('/dev/signup', { email, password }); tok = j.token; user = { id: j.id };
    try { localStorage.setItem('endzeit-dev-token', tok); } catch (e) {}
    return { ok: true };
  }
  async function signIn(email, password) {
    if (drv === 'supabase') {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw fail(error.message);
      user = data.user; return { ok: true };
    }
    const j = await post('/dev/login', { email, password }); tok = j.token; user = { id: j.id };
    try { localStorage.setItem('endzeit-dev-token', tok); } catch (e) {}
    return { ok: true };
  }
  async function resetPassword(email) {
    if (drv !== 'supabase') throw fail('Im lokalen Testserver nicht verfügbar.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw fail(error.message);
  }
  async function signOut() {
    subs.splice(0).forEach(u => { try { u(); } catch (e) {} });
    if (drv === 'supabase') { await sb.auth.signOut().catch(() => {}); }
    else { tok = null; try { localStorage.removeItem('endzeit-dev-token'); } catch (e) {} }
    user = null;
  }
  async function rpc(fn, a) {
    if (!/^api_[a-z_]+$/.test(fn)) throw fail('Ungültige Aktion');
    if (drv === 'supabase') {
      let res;
      try { res = await sb.rpc(fn, { a: a || {} }); } catch (e) { throw fail('network'); }
      if (res.error) throw fail(res.error.message);
      return res.data;
    }
    return post('/dev/rpc/' + fn, a || {}, true);
  }
  /* Echtzeit: meldet jede Änderung an Raum, Spielern und Funk. Im Dev-Treiber gibt es nur Polling. */
  function subscribeRoom(rid, cb) {
    if (drv !== 'supabase' || !sb || !rid) return () => {};
    const ch = sb.channel('room-' + rid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: 'id=eq.' + rid }, cb)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: 'room_id=eq.' + rid }, cb)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_messages', filter: 'room_id=eq.' + rid }, cb)
      .subscribe();
    const un = () => { try { sb.removeChannel(ch); } catch (e) {} };
    subs.push(un); return un;
  }
  function subscribeSpirit(rid, cb) {
    if (drv !== 'supabase' || !sb || !rid) return () => {};
    const ch = sb.channel('sp-' + rid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 's_rooms', filter: 'id=eq.' + rid }, cb)
      .on('postgres_changes', { event: '*', schema: 'public', table: 's_players', filter: 'room_id=eq.' + rid }, cb)
      .subscribe();
    const un = () => { try { sb.removeChannel(ch); } catch (e) {} };
    subs.push(un); return un;
  }
  function subscribeOrden(rid, cb) {
    if (drv !== 'supabase' || !sb || !rid) return () => {};
    const ch = sb.channel('or-' + rid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'o_rooms', filter: 'id=eq.' + rid }, cb)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'o_players', filter: 'room_id=eq.' + rid }, cb)
      .subscribe();
    const un = () => { try { sb.removeChannel(ch); } catch (e) {} };
    subs.push(un); return un;
  }
  return { init, signUp, signIn, signOut, resetPassword, rpc, subscribeRoom, subscribeSpirit, subscribeOrden, get user() { return user; }, driver: drv, realtime: drv === 'supabase' };
})();
