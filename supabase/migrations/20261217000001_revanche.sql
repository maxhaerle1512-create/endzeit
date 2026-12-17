-- =====================================================================
-- Migration 12: Version 0.8 „Revanche“ – Frust raus, Fairness rein
--   · Preise für Räume und Geräte auf etwa 13 %. Die Lager-Grenzen bleiben vorerst gleich,
--     damit teure Shop-Artikel (bis 25.000) weiter kaufbar sind.
--   · Reparaturen kosten etwa 15 % und dauern nur noch wenige Sekunden.
--   · Milder Zusammenbruch: keine Raumstufe weg, gesparte Vorräte bleiben. Stattdessen entfallen
--     der Überlebensbonus und die Hälfte der Rundenbelohnung; höchstens 2 Geräte werden beschädigt.
--   · Grundschaden: B 30, C 24 (vorher B 24, C 33).
--   · Lösungen nur auf dem Server: Stufe, Zeitpunkt, Kategorie und Auflösung einer Akte sind für den
--     Browser nicht mehr lesbar und kommen erst mit der Auswertung.
--   · Ehrliche Abrechnung im Einzelspieler (verdient / Lager voll / Verluste / tatsächliche Veränderung).
--   · Einzelspieler: Akten aus den letzten 2 Partien kommen möglichst nicht wieder.
--   · Mehrspieler: feste 12 Akten, Notfunk statt Ausscheiden, Sieg nach Punkten (+200 fürs Überleben),
--     standardmäßig keine Dauerschäden und keine −250. Wählbare Hardcore-Regel: echte Schäden am
--     eigenen Bunker, aber ohne Stufenverlust.
-- Spielstände und Käufe bleiben erhalten. Alte Migrationen bleiben unverändert.
-- =====================================================================

-- ---------- 1. Preise ----------
-- Neuer Preis = 13 % des alten, gerundet (unter 100 auf volle Zehner).
create or replace function public.g_rooms() returns jsonb language sql immutable as $$
  select '{"gen":[80,195,455,1040],"cmd":[104,260,585,1300],"lager":[70,156,390,910],"werk":[90,234,520,1170]}'::jsonb $$;
create or replace function public.g_gads() returns jsonb language sql immutable as $$ select '{
 "sensor":{"pr":[195,455,910],"use":3,"ty":["ki","cyber"]},
 "funk":{"pr":[156,390,780],"use":2,"ty":["mythos","sozial"]},
 "abc":{"pr":[234,520,1040],"use":3,"ty":["bio","atom"]},
 "wasser":{"pr":[195,455,910],"use":3,"ty":["klima","bio"]},
 "blei":{"pr":[286,624,1170],"use":1,"ty":["atom","kosmos"]},
 "faraday":{"pr":[260,585,1105],"use":2,"ty":["cyber","kosmos"]},
 "akku":{"pr":[130,325,650],"use":0},
 "notstrom":{"pr":[156,390,780],"use":0},
 "repbot":{"pr":[325,780,1560],"use":4,"need":["werk",2]},
 "schild":{"pr":[520,1170,2340],"use":6,"need":["cmd",2]},
 "tesla":{"pr":[455,1040,2080],"use":5,"need":["werk",3]}}'::jsonb $$;

-- Reparaturdauer: 3 bis 12 Sekunden (Werkstatt macht schneller, eine ausgefallene Werkstatt langsamer)
create or replace function public.rep_secs(bk jsonb, miss numeric) returns int language sql immutable as $$
  select least(12, greatest(3, round((3 + miss * .04) * (1 - .12 * (public.bk_lv(bk,'werk') - 1))
         * (case when public.bk_rfr(bk,'werk') > 0 then 1 else 1.5 end))))::int $$;

-- Reparaturkosten etwa 15 %: Bunker 0,9 statt 6 je HP, Räume 0,75 statt 5 je Raum-HP
create or replace function public.api_repair(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); t text := a->>'target'; miss numeric; c int; s int;
begin
  if p.bk ? 'rep' then raise exception 'Es läuft schon eine Reparatur'; end if;
  if t = 'bunker' then miss := bk_maxhp(p.bk) - bk_hp(p.bk); c := ceil(miss * 9 / 10);
  elsif t in ('gen','cmd','lager','werk') then miss := bk_rmax(p.bk, t) - bk_rhp(p.bk, t); c := ceil(miss * 3 / 4);
  else raise exception 'Unbekanntes Ziel'; end if;
  if miss <= 0 then raise exception 'Nichts zu reparieren'; end if;
  if p.vor < c then raise exception 'Nicht genug Vorräte'; end if;
  s := rep_secs(p.bk, miss);
  p.vor := p.vor - c;
  p.bk := jsonb_set(p.bk, '{rep}', jsonb_build_object('id', t, 'end', now_ms() + s * 1000, 'dur', s, 'amt', miss));
  update players set vor = p.vor, bk = p.bk, updated_at = now() where id = p.id;
  insert into history (user_id, kind, data) values (p.id, 'reparatur_start', jsonb_build_object('ziel', t, 'kosten', c, 'sekunden', s));
  return state_of(p);
end $$;

-- Geräte: 15 % des bisherigen Satzes je fehlendem Zustandspunkt
create or replace function public.item_rep_quote(bk jsonb, ids text[]) returns jsonb language sql stable as $$
  select jsonb_build_object('cost', coalesce(sum(ceil((100 - public.bk_ihp(bk, i)) * (public.g_items()->i->>'rep')::numeric * 3 / 20)), 0)::int,
    'miss', coalesce(sum(100 - public.bk_ihp(bk, i)), 0), 'ids', coalesce(jsonb_agg(i), '[]'))
  from unnest(ids) i where public.g_items() ? i and public.bk_ihp(bk, i) < 100 $$;

-- ---------- 2. Grundschaden: B und C getauscht ----------
create or replace function public.g_base() returns int[] language sql immutable as $$ select array[60,42,30,24,12,0] $$;

-- ---------- 3. Milder Zusammenbruch ----------
-- Keine Stufe geht verloren, Räume bleiben, wie sie sind. Höchstens 2 zufällige gekaufte Geräte werden
-- beschädigt (Zustand 50 %, im Bunker günstig reparierbar). Der Bunker startet danach mit 40 % HP neu.
create or replace function public.bk_collapse(bk jsonb) returns jsonb language plpgsql volatile as $$
declare g text; hurt jsonb := '[]'; h numeric;
begin
  if jsonb_typeof(bk->'ihp') is distinct from 'object' then bk := jsonb_set(bk, '{ihp}', '{}'); end if;
  for g in select k from jsonb_object_keys(public.g_gads()) k where public.bk_gl(bk, k) > 0 and public.bk_ihp(bk, k) > 50 order by random() limit 2 loop
    h := public.bk_ihp(bk, g);
    bk := jsonb_set(bk, array['ihp', g], '50');
    hurt := hurt || jsonb_build_object('id', g, 'was', h, 'hp', 50, 'st', public.item_stage(50));
  end loop;
  bk := jsonb_set(bk, '{hp}', to_jsonb(round(public.bk_maxhp(bk) * .4)));
  bk := jsonb_set(bk, '{fell}', 'true');
  return jsonb_build_object('bk', bk, 'down', '[]'::jsonb, 'gone', '[]'::jsonb, 'hurt', hurt, 'mild', true);
end $$;

-- Abrechnung: ehrliche Zahlen.
--   earn     = Rundenbelohnung (35 % der Punkte, +10 % mit Strategiezentrale)
--   bonus    = Überlebensbonus (+25 %), entfällt beim Zusammenbruch
--   penalty  = beim Zusammenbruch entfällt die Hälfte der Rundenbelohnung
--   lostCap  = was nicht mehr ins Lager passte
--   gain     = tatsächliche Veränderung der Vorräte = earn + bonus − penalty − lostCap
create or replace function public.api_solo_finish(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; tot int; earn int; bonus int := 0; pen int := 0; surv boolean; va int[]; col jsonb; before jsonb; vor0 int; m numeric; summ jsonb;
  nmyth int; nmythf int; nodmg boolean;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  if run.status = 'done' then return run.summary || jsonb_build_object('state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if run.idx < array_length(run.deck, 1) and not run.fell then raise exception 'Runde noch nicht fertig'; end if;
  before := p.badges; vor0 := p.vor;
  select coalesce(sum((x->>'p')::int), 0) into tot from jsonb_array_elements(run.results) x;
  surv := not run.fell;
  earn := round(tot * .35 * (case when bk_lv(p.bk,'cmd') >= 5 then 1.1 else 1 end));
  if surv then bonus := round(earn * .25); else pen := floor(earn * .5)::int; end if;
  p.pts := p.pts + tot; va := add_vor(p.vor, p.bk, earn + bonus - pen); p.vor := va[1]; p.games := p.games + 1;
  if not surv then
    col := bk_collapse(p.bk); p.bk := col->'bk'; col := col - 'bk'; p.falls := p.falls + 1;
  end if;
  select count(*), count(*) filter (where (x->>'t')::int = 5) into nmyth, nmythf from jsonb_array_elements(run.results) x join cards c on c.id = x->>'id' where c.ty = 'mythos';
  if nmyth > 0 and nmyth = nmythf then p.badges := add_badge(p.badges, 'myth'); end if;
  if run.zhits >= 5 then p.badges := add_badge(p.badges, 'zeit'); end if;
  if surv and bk_hp(p.bk) / bk_maxhp(p.bk) >= .5 then p.badges := add_badge(p.badges, 'surv'); end if;
  select bool_and(coalesce((x->>'dmg')::int, 0) = 0) into nodmg from jsonb_array_elements(run.results) x;
  if surv and nodmg then p.badges := add_badge(p.badges, 'iron'); end if;
  select avg((array[5,4,2,3,1,0])[(x->>'t')::int + 1] - (array[5,4,2,3,1,0])[(x->>'et')::int + 1]) into m from jsonb_array_elements(run.results) x;
  if m > .8 then p.badges := add_badge(p.badges, 'kass'); end if;
  if tot > 1000 then p.badges := add_badge(p.badges, 'orakel'); end if;
  summ := jsonb_build_object('tot', tot, 'earn', earn, 'bonus', bonus, 'penalty', pen, 'lostCap', va[2], 'gain', p.vor - vor0,
    'vorBefore', vor0, 'vorAfter', p.vor, 'surv', surv, 'col', col,
    'newBadges', (select coalesce(jsonb_agg(b), '[]') from jsonb_array_elements_text(p.badges) b where not before ? b), 'results', run.results);
  update players set pts = p.pts, vor = p.vor, games = p.games, falls = p.falls, bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  update solo_runs set status = 'done', finished_at = now(), summary = summ - 'results' where id = run.id;
  insert into history (user_id, kind, data) values (p.id, 'solo_runde', summ - 'results');
  return summ || jsonb_build_object('state', state_of(p));
end $$;

-- ---------- 4. Lösungen nur auf dem Server ----------
alter table public.cards add column if not exists why text;
alter table public.cards add column if not exists help text;
alter table public.cards add column if not exists src text;
update public.cards c set why = v.why, help = v.help, src = v.src from (values
($t$atom$t$, $t$Fachleute halten einen Atomwaffeneinsatz in diesem Jahrhundert für ernsthaft möglich. Die Doomsday Clock stand 2026 auf 85 Sekunden vor Mitternacht, so nah wie nie. Ein großer Krieg würde die Zivilisation treffen, das Aussterben der Menschheit schätzt Toby Ord aber nur auf etwa 1 zu 1.000.$t$, $t$Rüstungskontrolle, direkte Krisen-Hotlines zwischen Atommächten, weniger Waffen in Alarmbereitschaft.$t$, $t$Bulletin of the Atomic Scientists 2026; Ord, The Precipice (2020); FAS$t$),
($t$klima$t$, $t$Schwere Folgen laufen bereits und werden zunehmen. Hunderte Millionen Menschen sind betroffen. Das Aussterben der Menschheit gilt aber als sehr unwahrscheinlich, Ord schätzt etwa 1 zu 1.000.$t$, $t$Emissionen senken, Anpassung (Deiche, hitzefeste Städte), Wälder und Moore schützen.$t$, $t$IPCC AR6; Ord (2020)$t$),
($t$ki$t$, $t$Unter Fachleuten stark umstritten. Ord schätzt das existenzielle Risiko durch KI auf etwa 1 zu 10 in diesem Jahrhundert, viele Forscher deutlich niedriger. Unbestritten ist: Die Fähigkeiten wachsen schneller als die Kontrollmethoden.$t$, $t$Sicherheitsforschung, unabhängige Tests vor Veröffentlichung, internationale Regeln.$t$, $t$Ord (2020); Anthropic- und Palisade-Studien 2025; AISI 2026$t$),
($t$jobs$t$, $t$Große Umbrüche am Arbeitsmarkt gelten als wahrscheinlich und haben teilweise schon begonnen. Kein Weltuntergang, aber eine ernste soziale und politische Krise.$t$, $t$Weiterbildung, soziale Absicherung, Regeln für KI im Betrieb.$t$, $t$OECD-Arbeitsmarktberichte; YouGov 2026$t$),
($t$pandemie$t$, $t$Eine weitere schwere Pandemie in diesem Jahrhundert gilt als wahrscheinlich. Natürliche Erreger löschen die Menschheit nach Ords Schätzung aber nur mit etwa 1 zu 10.000 aus.$t$, $t$Frühwarnsysteme, schnellere Impfstoffe, Vorräte an Schutzausrüstung.$t$, $t$WHO; Ord (2020)$t$),
($t$bio$t$, $t$Für viele Experten eines der größten Risiken überhaupt. Ord schätzt das existenzielle Risiko durch künstlich erzeugte Pandemien auf etwa 1 zu 30. KI-Firmen bauen deshalb gezielt Schutzfilter ein.$t$, $t$Kontrolle von DNA-Synthese, Schutzfilter in KI-Modellen, Biosicherheits-Forschung.$t$, $t$Ord (2020); Bulletin of the Atomic Scientists 2026$t$),
($t$crash$t$, $t$Schwere Finanzkrisen kommen alle paar Jahrzehnte vor. Sie treffen Wohlstand und Jobs hart, bedrohen aber nicht das Überleben der Menschheit.$t$, $t$Bankenregulierung, Rücklagen, breit gestreute Ersparnisse.$t$, $t$IWF; r/collapse-Debatten 2026$t$),
($t$wasser$t$, $t$Regional schon heute Realität und eine wachsende Gefahr für Landwirtschaft und Frieden. Ein weltweites Austrocknen ist nicht zu erwarten.$t$, $t$Sparsame Bewässerung, Abwasser wiederverwenden, Grundwasser schützen.$t$, $t$UN-Weltwasserbericht$t$),
($t$food$t$, $t$Regionale Hungerkrisen sind wahrscheinlich und treffen Millionen, vor allem nach Missernten oder in Kriegen. Ein weltweiter Zusammenbruch gilt als unwahrscheinlich, solange der Handel funktioniert.$t$, $t$Bodenschutz, vielfältige Landwirtschaft, weniger Lebensmittelverschwendung.$t$, $t$FAO; IPBES$t$),
($t$demo$t$, $t$Rückschritte bei Demokratien sind messbar. Ein Bürgerkrieg in stabilen Demokratien bleibt aber unwahrscheinlich, und ein Ende der Menschheit wäre er nicht.$t$, $t$Unabhängige Justiz und Medien, Wahlbeteiligung, Dialog über Lagergrenzen.$t$, $t$V-Dem Democracy Report$t$),
($t$cyber$t$, $t$Schwere Angriffe mit tagelangen Ausfällen sind realistisch. Ein dauerhafter Zusammenbruch der Zivilisation gilt als sehr unwahrscheinlich, weil Netze getrennt und wiederherstellbar sind.$t$, $t$Schnell patchen, Systeme trennen, Notstrom und Notfallpläne.$t$, $t$BSI-Lagebericht 2026$t$),
($t$sonne$t$, $t$Ein Sturm dieser Stärke in diesem Jahrhundert ist durchaus möglich. Gefährlich wären wochenlange Stromausfälle, für Menschen direkt ist er harmlos.$t$, $t$Ersatz-Transformatoren, Weltraumwetter-Warnungen, Netze rechtzeitig abschalten.$t$, $t$NOAA Space Weather$t$),
($t$spiegel$t$, $t$Bisher reine Theorie, solche Organismen gibt es noch nicht. Wissenschaftler warnen trotzdem eindringlich, das Bulletin nannte es 2026 als neue Bedrohung.$t$, $t$Freiwilliger Forschungsverzicht und Abkommen, bevor es möglich wird.$t$, $t$Science (2024); Bulletin of the Atomic Scientists 2026$t$),
($t$resist$t$, $t$Eine sehr reale, wachsende Gesundheitskrise. Kein Aussterbe-Szenario, aber Routine-Operationen könnten wieder lebensgefährlich werden.$t$, $t$Weniger Antibiotika in der Tiermast, neue Wirkstoffe, Hygiene.$t$, $t$WHO; The Lancet (2022)$t$),
($t$geburt$t$, $t$Der Rückgang ist real und belastet Renten und Arbeitsmarkt. Ein Aussterben folgt daraus nicht, die Weltbevölkerung wächst noch Jahrzehnte.$t$, $t$Familienfreundliche Politik, Zuwanderung, längeres Arbeiten in gesunden Jahren.$t$, $t$UN World Population Prospects$t$),
($t$plastik$t$, $t$Dass Mikroplastik überall ist, ist belegt. Wie stark es der Gesundheit schadet, ist noch nicht geklärt. Ein Weltuntergang ist es nach heutigem Wissen nicht.$t$, $t$Weniger Einwegplastik, bessere Filter, mehr Forschung.$t$, $t$WHO; Nature Medicine (2025)$t$),
($t$dead$t$, $t$Übertrieben, aber mit wachsendem wahren Kern: KI-Inhalte nehmen rasant zu. Die Gefahr ist Vertrauensverlust und Desinformation, nicht das Ende der Welt.$t$, $t$Herkunftsnachweise für Bilder, Quellen prüfen, Medienkompetenz.$t$, $t$Imperva Bad Bot Report$t$),
($t$brain$t$, $t$Es gibt Hinweise auf Folgen für Aufmerksamkeit und Schlaf, die Forschung ist aber uneinheitlich. Kein Untergangsszenario.$t$, $t$Handyfreie Zeiten, genug Schlaf, bewusster Medienkonsum.$t$, $t$OECD PISA; APA$t$),
($t$eye$t$, $t$In autoritären Staaten teils schon Realität. Forscher sehen dauerhaft stabile Diktaturen durch KI als ernstes, oft unterschätztes Risiko.$t$, $t$Datenschutzgesetze, Verbot biometrischer Massenüberwachung, starke Grundrechte.$t$, $t$EU AI Act; Ord (2020)$t$),
($t$hitze$t$, $t$Für einige Regionen sehr realistisch, etwa am Persischen Golf und in Südasien. Große Teile der Erde bleiben bewohnbar.$t$, $t$Klimaschutz, Kühlräume, Hitzeschutzpläne, geordnete Migration.$t$, $t$IPCC AR6$t$),
($t$asteroid$t$, $t$Wäre katastrophal, ist aber extrem selten. Die großen erdnahen Asteroiden sind fast alle bekannt, keiner ist auf Kollisionskurs. Ord schätzt das Risiko auf etwa 1 zu 1.000.000.$t$, $t$Himmelsüberwachung und Ablenkungsmissionen wie NASAs DART.$t$, $t$NASA; Ord (2020)$t$),
($t$vulkan$t$, $t$Sehr selten: So ein Ausbruch passiert etwa alle zehntausende Jahre. Er wäre verheerend, Ord schätzt das Risiko eines Menschheitsendes aber auf etwa 1 zu 10.000.$t$, $t$Vulkan-Überwachung, Lebensmittelvorräte für Krisenjahre.$t$, $t$USGS; Ord (2020)$t$),
($t$pol$t$, $t$Polumkehrungen gibt es, sie dauern aber Jahrhunderte bis Jahrtausende. Für Massensterben dabei gibt es keine Belege.$t$, $t$Nichts Dringendes: Satelliten und Netze lassen sich auf ein schwächeres Feld einstellen.$t$, $t$NASA; USGS$t$),
($t$gamma$t$, $t$Kein Stern in gefährlicher Nähe steht kurz vor so einer Explosion. Ord schätzt das Risiko auf etwa 1 zu 1.000.000.000.$t$, $t$Nichts zu tun, Astronomen behalten den Himmel im Blick.$t$, $t$Ord (2020)$t$),
($t$rapture$t$, $t$Sie ist nicht passiert, wie jede Vorhersage davor. Die echte Gefahr solcher Trends: Menschen kündigen Jobs, verschenken Besitz oder geraten in Panik.$t$, $t$Bei Untergangsdaten nach Quelle und früheren Vorhersagen fragen.$t$, $t$Axios; Euronews (2025)$t$),
($t$y2026$t$, $t$Die Formel war ein Gedankenexperiment über Bevölkerungswachstum, keine Vorhersage eines Weltuntergangs. Es gibt keinerlei wissenschaftliche Grundlage.$t$, $t$Originalquelle prüfen: Was hat der Forscher wirklich gesagt?$t$, $t$Geo News (2025)$t$),
($t$nibiru$t$, $t$Ein Planet auf Kollisionskurs wäre seit Jahren mit bloßem Auge zu sehen. Die NASA hat die Behauptung mehrfach widerlegt.$t$, $t$Fragen, warum keine Sternwarte der Welt ihn sieht.$t$, $t$NASA$t$),
($t$zeit$t$, $t$Inszenierte Videos, teils mit Hashtags, die auf Fiktion hinweisen. Wissenschaftliche Grundlage: keine.$t$, $t$Wer die Zukunft kennt, könnte Lottozahlen nennen. Warum tut es keiner?$t$, $t$IBTimes (2026)$t$),
($t$ufo$t$, $t$Eine Verschwörungstheorie aus den 1990ern ohne jeden Beleg. Die Technik dafür gibt es nicht einmal.$t$, $t$Prüfen, ob eine Theorie überhaupt widerlegbar wäre, sonst ist sie keine Erklärung.$t$, $t$Faktenchecks (AFP, Correctiv)$t$),
($t$sim$t$, $t$Die Simulationsidee ist ein philosophisches Gedankenspiel, nicht überprüfbar. Es gibt keine Hinweise auf einen „Ausschalter".$t$, $t$Spannend zum Nachdenken, aber kein Grund zur Sorge.$t$, $t$Bostrom (2003)$t$),
($t$amoc$t$, $t$Ein Kollaps in diesem Jahrhundert gilt laut neueren Studien als ernsthaft möglich, der Zeitpunkt ist sehr unsicher. Die Folgen wären schwer, aber überlebbar.$t$, $t$Emissionen senken, Strömung überwachen, Landwirtschaft anpassen.$t$, $t$IPCC AR6; Nature (2023)$t$),
($t$meer$t$, $t$Steigt sicher weiter und bedroht hunderte Millionen Menschen an Küsten, aber langsam über Jahrzehnte. Zeit genug, um Deiche zu bauen oder umzusiedeln.$t$, $t$Deiche, Sturmflutschutz, geplanter Rückzug aus Gefahrenzonen.$t$, $t$IPCC AR6$t$),
($t$methan$t$, $t$Der Permafrost taut wirklich und setzt Gase frei, das verstärkt die Erwärmung. Ein plötzlicher, katastrophaler Ausbruch gilt in der Forschung aber als sehr unwahrscheinlich.$t$, $t$Erwärmung begrenzen, Methan-Lecks bei Gas und Öl stopfen.$t$, $t$IPCC AR6$t$),
($t$brand$t$, $t$Passiert bereits und nimmt mit dem Klimawandel zu. Verheerend für Regionen, aber keine Bedrohung für die Menschheit als Ganzes.$t$, $t$Waldumbau, Feuerwehr-Ausstattung, Brandschutzpläne.$t$, $t$IPCC; Copernicus$t$),
($t$insekten$t$, $t$Der Rückgang ist gut belegt und gefährlich für Ökosysteme und Landwirtschaft. Grundnahrungsmittel wie Weizen, Reis und Mais werden aber vom Wind bestäubt.$t$, $t$Weniger Pestizide, Blühflächen, vielfältige Landschaften.$t$, $t$Hallmann et al., PLOS ONE (2017)$t$),
($t$emp$t$, $t$Technisch möglich, aber kein Staat hat das je getan, und es wäre ein Atomwaffeneinsatz mit allen Folgen. Die Auswirkungen auf moderne Elektronik sind umstritten.$t$, $t$Netze härten, Ersatzteile lagern, Rüstungskontrolle.$t$, $t$US EMP Commission$t$),
($t$drohnen$t$, $t$Bewaffnete Drohnen sind Alltag im Krieg, autonome Systeme werden entwickelt. Eine ernste Gefahr für Kriegsführung und Terror, aber kein Ende der Menschheit.$t$, $t$Internationale Regeln für autonome Waffen, menschliche Kontrolle über Angriffe.$t$, $t$UN; SIPRI$t$),
($t$ww3$t$, $t$Spannungen zwischen Großmächten sind so hoch wie lange nicht. Ein großer Krieg wäre verheerend. Ob er atomar eskaliert, entscheidet, ob er zur Katastrophe für die Zivilisation wird.$t$, $t$Diplomatie, Abschreckung, Kommunikationskanäle zwischen Gegnern.$t$, $t$Bulletin of the Atomic Scientists 2026$t$),
($t$deepfake$t$, $t$Deepfakes richten schon heute Schaden an, etwa bei Betrug. Dass einer allein einen Krieg auslöst, gilt als unwahrscheinlich, weil Regierungen über eigene Kanäle prüfen.$t$, $t$Herkunftsnachweise für Videos, offizielle Kanäle prüfen, Medienkompetenz.$t$, $t$Europol; MIT Technology Review$t$),
($t$lieferkette$t$, $t$Engpässe gab es zuletzt mehrfach, etwa 2021 durch die Ever Given im Suezkanal. Ärgerlich und teuer, aber beherrschbar.$t$, $t$Mehr Lagerhaltung, mehrere Lieferanten, Produktion näher am Markt.$t$, $t$WTO; Kiel Institut$t$),
($t$kabel$t$, $t$Einzelne Kabel werden immer wieder beschädigt, auch durch Sabotage. Ein weltweiter Totalausfall wäre verheerend, ist aber sehr unwahrscheinlich, weil es hunderte Kabel und Umwege gibt.$t$, $t$Mehr Kabelverbindungen, Überwachung am Meeresgrund, Satelliten als Ersatz.$t$, $t$TeleGeography; NATO$t$),
($t$qday$t$, $t$Wann das passiert, ist unsicher, Schätzungen liegen bei 10 bis 20 Jahren. Die Umstellung auf quantensichere Verschlüsselung läuft bereits.$t$, $t$Rechtzeitig auf quantensichere Verfahren umsteigen.$t$, $t$NIST Post-Quantum-Standards (2024)$t$),
($t$y2038$t$, $t$Real, aber gut bekannt und weitgehend lösbar, ähnlich wie beim Jahr-2000-Problem. Moderne Systeme sind meist schon umgestellt.$t$, $t$Alte Systeme rechtzeitig aktualisieren.$t$, $t$Linux-Kernel-Dokumentation$t$),
($t$zvirus$t$, $t$Die wiederbelebten Viren befielen nur Amöben. Eine Gefahr für Menschen ist denkbar, aber sehr unwahrscheinlich.$t$, $t$Forschung und Überwachung in tauenden Regionen.$t$, $t$Alempic et al., Viruses (2023)$t$),
($t$tsunami$t$, $t$Neuere Studien zeigen: Der Hang ist stabil, und ein Abrutschen würde eher in Etappen passieren. Die Welle wäre viel kleiner als oft behauptet.$t$, $t$Überwachung, Tsunami-Warnsysteme.$t$, $t$Geophysical Research Letters$t$),
($t$goo$t$, $t$Science-Fiction: Solche Nanoroboter gibt es nicht, und Physiker halten das Szenario für unrealistisch. Selbst der Erfinder der Idee hat sich davon distanziert.$t$, $t$Spannend für Filme, kein reales Risiko.$t$, $t$Drexler; Royal Society (2004)$t$),
($t$alien$t$, $t$Es gibt keinen Hinweis auf außerirdisches Leben, schon gar nicht auf eines, das zu uns reisen könnte.$t$, $t$Kein Handlungsbedarf, die Suche nach Leben im All läuft trotzdem weiter.$t$, $t$NASA$t$),
($t$zombie$t$, $t$Cordyceps befällt Insekten wie Ameisen, nicht Menschen. Unsere Körpertemperatur ist zu hoch für ihn.$t$, $t$Faszinierend in der Natur, kein Risiko für Menschen.$t$, $t$Smithsonian$t$),
($t$chemtrail$t$, $t$Die Streifen sind Kondensstreifen aus gefrorenem Wasserdampf. Eine Befragung von 77 Atmosphärenforschern fand keine Belege für ein geheimes Programm.$t$, $t$Physik verstehen, Faktenchecks lesen.$t$, $t$Shearer et al., Environ. Res. Letters (2016)$t$),
($t$g5$t$, $t$Die Strahlung von 5G liegt weit unter den Grenzwerten und kann keine Viren übertragen. Zahlreiche Studien fanden keine Gesundheitsgefahr.$t$, $t$Bei Gesundheits-Behauptungen offizielle Stellen prüfen.$t$, $t$WHO; Bundesamt für Strahlenschutz$t$),
($t$ozon$t$, $t$Eine Erfolgsgeschichte: Dank des Montreal-Protokolls von 1987 erholt sich die Ozonschicht und soll bis etwa 2066 geheilt sein.$t$, $t$Weiter an das Verbot der Schadstoffe halten.$t$, $t$UNEP/WMO Ozone Assessment (2023)$t$),
($t$stillstand$t$, $t$Physikalisch unmöglich. Die Erddrehung wird nur extrem langsam gebremst, etwa um 2 Millisekunden pro Jahrhundert.$t$, $t$Kein Grund zur Sorge.$t$, $t$NASA$t$),
($t$schwarzloch$t$, $t$Theoretisch möglich, aber extrem unwahrscheinlich. Es gibt keinen Hinweis auf ein Schwarzes Loch in unserer Nähe.$t$, $t$Nichts zu tun.$t$, $t$NASA; Ord (2020)$t$)
) as v(id, why, help, src) where c.id = v.id;

-- Der Browser darf von den Akten nur noch Kennung und Titel lesen.
revoke select on public.cards from anon, authenticated;
grant select (id, title) on public.cards to anon, authenticated;

-- Auflösung einer Akte (Kategorie und Erklärung). Nur intern, kommt mit der Auswertung zum Spieler.
create or replace function public.card_info(p_card text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('ty', ty, 'why', coalesce(why, ''), 'help', coalesce(help, ''), 'src', coalesce(src, '')) from cards where id = p_card), '{}'::jsonb) $$;

-- Einzelspieler-Antwort: wie bisher, das Ergebnis enthält jetzt die Auflösung
create or replace function public.api_solo_answer(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; i int := (a->>'idx')::int; t int := (a->>'t')::int; s int := (a->>'s')::int;
  card text; tg jsonb; et int; es int; ex boolean; nr boolean; tp int; ds int; zp int; mult numeric; pts int; base numeric; ty text; panic boolean := false;
  threat boolean; hit jsonb; heal int := 0; h int; res jsonb; prev jsonb; hz text;
begin
  select * into run from solo_runs where id = (a->>'run')::bigint and user_id = p.id for update;
  if not found then raise exception 'Runde nicht gefunden'; end if;
  prev := (select r from jsonb_array_elements(run.results) r where (r->>'idx')::int = i limit 1);
  if prev is not null then return jsonb_build_object('result', prev, 'state', state_of(p), 'dup', true); end if;
  if run.status <> 'active' then raise exception 'Runde ist beendet'; end if;
  if i is null or i <> run.idx or i >= coalesce(array_length(run.deck, 1), 0) then raise exception 'Falsche Akte'; end if;
  if run.fell then raise exception 'Bunker ist zerstört'; end if;
  if t is null or s is null or t not between 0 and 5 or s not between 0 and 6 then raise exception 'Ungültige Einordnung'; end if;
  card := run.deck[i + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  ex := t = et; nr := not ex and is_near(t, et); tp := case when ex then 100 when nr then 40 else 0 end;
  ds := abs(s - es); zp := case when ds = 0 then 30 when ds = 1 then 15 else 0 end;
  run.streak := case when ex then run.streak + 1 else 0 end; if ds = 0 then run.zhits := run.zhits + 1; end if;
  mult := case when run.streak >= 3 then 1.5 else 1 end; pts := round((tp + zp) * mult);
  if run.streak >= 5 then p.badges := add_badge(p.badges, 'prophet'); end if;
  base := (g_base())[et + 1] * (case when pts >= 100 then 0 when pts >= 40 then .5 else 1 end);
  if et >= 4 and t <= 1 then base := 25; ty := 'mythos'; hz := 'mythos'; panic := true; end if;
  threat := (g_base())[et + 1] > 0 or panic;
  hit := jsonb_build_object('dmg', 0, 'rooms', '[]'::jsonb, 'items', '[]'::jsonb, 'blocked', false, 'prot', 0);
  if threat then
    hit := bk_hit2(p.bk, round(base)::int, ty, hz, deko_of(p.eq)); p.bk := hit->'bk';
    h := round(bk_ge(p.bk,'repbot') * 6 * bk_eff(p.bk));
    if h > 0 and bk_hp(p.bk) > 0 and bk_hp(p.bk) < bk_maxhp(p.bk) then heal := least(bk_maxhp(p.bk), bk_hp(p.bk) + h) - bk_hp(p.bk); p.bk := jsonb_set(p.bk, '{hp}', to_jsonb(bk_hp(p.bk) + heal)); end if;
  end if;
  insert into votes (card_id, user_id, t, s) values (card, p.id, t, s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
  res := jsonb_build_object('idx', i, 'id', card, 'p', pts, 't', t, 's', s, 'et', et, 'es', es, 'flip', tg->'flip', 'tier', tg->'tier',
    'cls', case when ex then 'ok' when nr then 'near' else 'off' end, 'scls', case when ds = 0 then 'ok' when ds = 1 then 'near' else 'off' end,
    'tp', tp, 'zp', zp, 'mult', mult, 'threat', threat, 'base', round(base), 'panic', panic, 'dmg', hit->'dmg', 'rooms', hit->'rooms', 'items', coalesce(hit->'items', '[]'), 'hz', hz, 'blocked', hit->'blocked',
    'prot', hit->'prot', 'heal', heal, 'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'fell', bk_hp(p.bk) <= 0) || card_info(card);
  run.results := run.results || res; run.idx := run.idx + 1; run.fell := bk_hp(p.bk) <= 0;
  update solo_runs set results = run.results, idx = run.idx, streak = run.streak, zhits = run.zhits, fell = run.fell where id = run.id;
  update players set bk = p.bk, badges = p.badges, updated_at = now() where id = p.id;
  return jsonb_build_object('result', res, 'state', state_of(p));
end $$;

-- ---------- 5. Einzelspieler: keine schnellen Wiederholungen ----------
-- Akten, die in den letzten 2 Partien schon gezeigt wurden, kommen nur, wenn sonst zu wenige übrig sind.
create or replace function public.api_solo_start(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); run solo_runs; prev_run solo_runs; late jsonb; recent text[]; res jsonb; done boolean := false;
begin
  -- Offene Runden, die schon entschieden sind (zusammengebrochen oder alle Akten beantwortet), werden
  -- vor dem Neustart abgerechnet, damit weder eine Strafe noch eine verdiente Belohnung verloren geht.
  for prev_run in select * from solo_runs where user_id = p.id and status = 'active'
      and (fell or idx >= coalesce(array_length(deck, 1), 0)) order by id for update loop
    res := api_solo_finish(jsonb_build_object('run', prev_run.id)) - 'state' - 'results'; done := true;
    if prev_run.fell then late := res; end if;
  end loop;
  if done then select * into p from players where id = p.id; end if;
  update solo_runs set status = 'abandoned', finished_at = now() where user_id = p.id and status = 'active';
  select coalesce(array_agg(x), '{}') into recent from (
    select unnest(q.deck[1:least(q.idx + 1, array_length(q.deck, 1))]) x
    from (select deck, idx from solo_runs where user_id = p.id order by id desc limit 2) q) z;
  insert into solo_runs (user_id, deck) values (p.id, (select array_agg(id) from (select id from cards order by (id = any(recent)), random() limit 10) x)) returning * into run;
  return jsonb_build_object('run', run.id, 'deck', to_jsonb(run.deck), 'idx', 0, 'state', state_of(p))
    || case when late is null then '{}'::jsonb else jsonb_build_object('nachgeholt', late) end;
end $$;

-- ---------- 6. Mehrspieler: feste Länge, Notfunk, Sieg nach Punkten, Hardcore-Regel ----------
alter table public.rooms add column if not exists hardcore boolean not null default false;

create or replace function public.g_mp() returns jsonb language sql immutable as $$ select '{
  "len": 12, "survBonus": 200, "winVor": 250,
  "pressureFrom": 9, "pressureStep": 2, "pressureMax": 25,
  "bonusCut": 0.25, "bonusMaxLead": 40,
  "protMax": 0.4, "noRepeat": 20, "maxRounds": 200
}'::jsonb $$;

-- Match-Bunker merkt sich jetzt auch die Raum-HP zum Start (für die Hardcore-Regel)
create or replace function public.mbk_of(p public.players) returns jsonb language sql stable as $$
  select (public.bk_norm(p.bk) - 'rep' - 'irep' - 'fell') || jsonb_build_object(
    'ihp0', coalesce(public.bk_norm(p.bk)->'ihp', '{}'::jsonb), 'rhp0', coalesce(public.bk_norm(p.bk)->'rhp', '{}'::jsonb), 'deko', public.deko_of(p.eq),
    'tog', jsonb_build_object('hund', coalesce((p.eq->'tog'->>'hund')::int,0), 'crew', coalesce((p.eq->'tog'->>'crew')::int,0),
                              'satellit', coalesce((p.eq->'tog'->>'satellit')::int,0), 'statue', coalesce((p.eq->'tog'->>'statue')::int,0)),
    'world', coalesce(p.eq->>'sky', 'wald')) $$;

create or replace function public.room_state(r public.rooms, uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rid', r.id, 'code', r.code, 'status', r.status, 'phase', r.phase, 'idx', r.idx,
    'deck', case when r.status = 'lobby' then '[]'::jsonb else to_jsonb(r.deck[1:r.idx + 1]) end,
    'host', r.host = uid, 'canLead', public.room_can_lead(r, uid), 'reveal', r.reveal, 'final', r.final, 'me', uid, 'now', public.now_ms(),
    'endless', false, 'hardcore', r.hardcore,
    'len', case when r.status = 'lobby' then (public.g_mp()->>'len')::int else coalesce(array_length(r.deck, 1), 0) end,
    'pressure', case when r.idx >= (public.g_mp()->>'pressureFrom')::int then least((public.g_mp()->>'pressureMax')::int, (public.g_mp()->>'pressureStep')::int * (r.idx - (public.g_mp()->>'pressureFrom')::int + 1)) else 0 end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', rp.user_id, 'name', rp.name, 'hp', rp.hp, 'out', false, 'notfunk', r.status <> 'lobby' and rp.hp <= 0, 'score', rp.score,
        'online', public.room_online(rp.last_seen), 'voted', rp.vote_idx = r.idx, 'host', rp.user_id = r.host, 'me', rp.user_id = uid,
        'bonus', rp.bonus_idx = r.idx, 'wins', rp.wins, 'bk', public.mbk_view(rp.mbk)) order by rp.joined_at), '[]')
      from room_players rp where rp.room_id = r.id),
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', m.name, 'm', m.msg, 'me', m.user_id = uid, 't', (extract(epoch from m.created_at) * 1000)::bigint) order by m.id), '[]')
      from (select * from room_messages where room_id = r.id order by id desc limit 30) m))
$$;

-- Raum erstellen; die Hardcore-Regel wird hier gewählt und gilt für die ganze Partie
create or replace function public.api_room_create(a jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p players := me_row(); c text; r rooms; tries int := 0; hc boolean := coalesce(a->>'hardcore', 'false') in ('true', '1');
begin
  if (select count(*) from rooms where host = p.id and status = 'lobby' and created_at > now() - interval '1 minute') >= 3 then raise exception 'Bitte kurz warten'; end if;
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 5));
    exit when not exists (select 1 from rooms where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'Kein freier Code'; end if;
  end loop;
  insert into rooms (code, host, hardcore) values (c, p.id, hc) returning * into r;
  insert into room_players (room_id, user_id, name) values (r.id, p.id, p.name);
  insert into history (user_id, kind, data) values (p.id, 'raum_erstellt', jsonb_build_object('code', c, 'hardcore', hc));
  return room_state(r, p.id);
end $$;

-- Start: genau 12 Akten
create or replace function public.api_room_start(a jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r rooms := room_lock(a->>'code'); p players := me_row();
begin
  if r.host <> p.id then raise exception 'Nur der Spielleiter kann starten'; end if;
  if r.status <> 'lobby' then return room_state(r, p.id) || '{"dup":true}'; end if;
  update room_players set last_seen = now() where room_id = r.id and user_id = p.id;
  -- Wer die Lobby verlassen hat (länger als 40 s nicht erreichbar), spielt nicht mit und verliert dadurch auch nichts.
  delete from room_players where room_id = r.id and user_id <> p.id and not room_online(last_seen);
  if (select count(*) from room_players where room_id = r.id) < 2 then raise exception 'Mindestens 2 Spieler nötig, die gerade online sind'; end if;
  delete from room_votes where room_id = r.id;
  update room_players rp set hp = 100, out = false, score = 0, vote_idx = -1, vote_t = null, vote_s = null, bonus_idx = -1, wins = 0,
    mbk = (select mbk_of(pl) from players pl where pl.id = rp.user_id) where room_id = r.id;
  update rooms set status = 'playing', phase = 'vote', idx = 0, reveal = null, final = null, updated_at = now(),
    deck = (mp_batch('{}'))[1:(g_mp()->>'len')::int] where id = r.id returning * into r;
  insert into history (user_id, kind, data) select user_id, 'partie_start', jsonb_build_object('code', r.code, 'hardcore', r.hardcore) from room_players where room_id = r.id;
  return room_state(r, p.id);
end $$;

-- Aufdecken: Punkte und Match-Schaden wie bisher. Niemand scheidet aus: Wer 0 HP hat, ist im Notfunk,
-- ordnet weiter ein, sammelt Punkte und nimmt keinen weiteren Schaden. Ende nach der letzten Akte.
create or replace function public.room_do_reveal(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; card text; tg jsonb; et int; es int; ty text; hz text; best int; nbest int; rp record; mine int; raw numeric; dmg int; mb jsonb; blocked boolean;
  res jsonb := '[]'; decided boolean; mp jsonb := g_mp(); pres int; prot numeric; bon numeric; hit jsonb; allbest boolean; nact int;
  att uuid; winner uuid; newhp int; lead int; bonus_ok boolean; eid text; tmp jsonb := '[]'; x jsonb;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' or r.phase <> 'vote' then return; end if;
  eid := r.id || ':' || r.idx;
  card := r.deck[r.idx + 1]; tg := card_target(card); et := (tg->>'t')::int; es := (tg->>'s')::int; ty := tg->>'ty'; hz := card_hz(card, ty);
  pres := case when r.idx >= (mp->>'pressureFrom')::int then least((mp->>'pressureMax')::int, (mp->>'pressureStep')::int * (r.idx - (mp->>'pressureFrom')::int + 1)) else 0 end;
  select coalesce(max(raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es)), 0), count(*) into best, nact from room_players where room_id = r.id;
  select count(*) into nbest from room_players where room_id = r.id and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
  allbest := nbest = nact;
  -- Angreifer für die Darstellung: der erste Spieler mit dem besten Ergebnis
  select user_id into att from room_players where room_id = r.id and best > 0
    and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best order by joined_at limit 1;
  -- 1. Durchgang: Schaden berechnen
  for rp in select * from room_players where room_id = r.id order by joined_at for update loop
    mine := raw_score(case when rp.vote_idx = r.idx then rp.vote_t end, rp.vote_s, et, es);
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    raw := greatest(0, best - mine) * .32 + case when mine = 0 then 10 else 0 end + case when mine < best or allbest then pres else 0 end;
    prot := least((mp->>'protMax')::numeric, bk_prot(mb, ty));
    bon := case when rp.bonus_idx = r.idx then (mp->>'bonusCut')::numeric else 0 end;
    dmg := round(raw * (1 - prot) * (1 - bk_shield(mb)) * (1 - bon));
    blocked := dmg > 0 and bk_ge(mb,'tesla') > 0 and random() < bk_ge(mb,'tesla') * .08 * bk_eff(mb);
    if blocked then dmg := 0; end if;
    if rp.hp <= 0 then dmg := 0; blocked := false; end if;
    tmp := tmp || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'voted', rp.vote_idx = r.idx, 't', case when rp.vote_idx = r.idx then rp.vote_t end,
      's', case when rp.vote_idx = r.idx then rp.vote_s end, 'p', mine, 'dmg', dmg, 'blocked', blocked, 'was', rp.hp, 'out', false, 'best', mine = best and best > 0,
      'bonusUsed', bon > 0, 'prot', round(prot, 2), 'by', case when mine < best and att is not null and att <> rp.user_id then to_jsonb(att) else to_jsonb('krise'::text) end);
  end loop;
  -- 2. Durchgang: anwenden (Match-HP, Match-Räume, Match-Gegenstände)
  for x in select e from jsonb_array_elements(tmp) e loop
    select * into rp from room_players where room_id = r.id and user_id = (x->>'id')::uuid;
    mb := coalesce(rp.mbk, (select mbk_of(pl) from players pl where pl.id = rp.user_id));
    dmg := (x->>'dmg')::int; hit := jsonb_build_object('rooms', '[]'::jsonb, 'items', '[]'::jsonb);
    if dmg > 0 then hit := mp_hit(mb, dmg, hz); mb := hit->'bk'; end if;
    newhp := greatest(0, rp.hp - dmg);
    update room_players set hp = newhp, out = false, score = score + (x->>'p')::int, mbk = mb where room_id = r.id and user_id = rp.user_id;
    if (x->>'voted')::boolean then
      insert into votes (card_id, user_id, t, s) values (card, rp.user_id, rp.vote_t, rp.vote_s) on conflict (card_id, user_id) do update set t = excluded.t, s = excluded.s, ts = now();
    end if;
    res := res || (x || jsonb_build_object('hp', newhp, 'notfunk', newhp <= 0, 'fell', newhp <= 0 and rp.hp > 0, 'rooms', hit->'rooms', 'items', hit->'items'));
  end loop;
  -- Rundensieger: genau ein bester Spieler mit Punkten. Bonus nur für die nächste Runde, nicht stapelbar,
  -- und nicht, wenn der Sieger schon deutlich vorne liegt.
  winner := null; bonus_ok := false;
  if nbest = 1 and best > 0 then
    select user_id into winner from room_players where room_id = r.id and raw_score(case when vote_idx = r.idx then vote_t end, vote_s, et, es) = best;
    if winner is not null then
      select max((e->>'was')::int) filter (where (e->>'id')::uuid = winner) - max((e->>'was')::int) filter (where (e->>'id')::uuid <> winner)
        into lead from jsonb_array_elements(tmp) e;
      bonus_ok := coalesce(lead, 0) <= (mp->>'bonusMaxLead')::int;
      update room_players set wins = wins + 1, bonus_idx = case when bonus_ok then r.idx + 1 else bonus_idx end where room_id = r.id and user_id = winner;
    end if;
  end if;
  decided := r.idx >= coalesce(array_length(r.deck, 1), 1) - 1;
  insert into room_events (room_id, idx, eid, data) values (r.id, r.idx, eid,
    jsonb_build_object('card', card, 'hz', hz, 'results', res, 'winner', winner, 'bonus', bonus_ok, 'pressure', pres));
  update rooms set phase = 'reveal', updated_at = now(),
    reveal = jsonb_build_object('eid', eid, 'idx', r.idx, 'card', card, 't', et, 's', es, 'ty', ty, 'hz', hz, 'flip', tg->'flip', 'tier', tg->'tier',
      'cm', jsonb_build_object('n', tg->'n', 'cnt', tg->'cnt'), 'results', res, 'decided', decided, 'attacker', att, 'winner', winner, 'bonus', bonus_ok,
      'pressure', pres, 'allHit', allbest and pres > 0, 'len', array_length(r.deck, 1)) || card_info(card)
  where id = r.id;
end $$;

-- Partie-Ende: Sieger ist, wer die meisten Punkte hat (+200 fürs Überleben). Belohnung: 35 % der Punkte
-- als Vorräte, Sieger zusätzlich +250. Standard: keine Strafe, keine Schäden am echten Bunker.
-- Hardcore: Match-Schäden an Geräten, Räumen und Kern gehen in den echten Bunker, aber keine Stufe geht verloren.
create or replace function public.room_end(p_room bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare r rooms; rp record; n int; mx int; win boolean; pl players; earn int; va int[]; standings jsonb := '[]'; rnk int := 0; pos int := 0; prevtot int; wbonus int; mp jsonb := g_mp();
  sb int := (g_mp()->>'survBonus')::int; vor0 int; lost int; i text; rr text; dlt numeric; broke jsonb; rdmg jsonb; hpl int; runden int;
begin
  select * into r from rooms where id = p_room for update;
  if r.status <> 'playing' then return; end if;
  select count(*), max(q.score + case when q.hp > 0 then sb else 0 end) into n, mx from room_players q where q.room_id = r.id;
  for rp in select q.*, q.score + case when q.hp > 0 then sb else 0 end as total from room_players q where q.room_id = r.id
            order by total desc, q.hp desc, q.wins desc, q.joined_at loop
    pos := pos + 1; if rp.total is distinct from prevtot then rnk := pos; prevtot := rp.total; end if;  -- Gleichstand = gleicher Platz
    select * into pl from players where id = rp.user_id for no key update;
    pl.bk := bk_norm(pl.bk); vor0 := pl.vor;
    win := n > 1 and rp.total = mx;
    earn := round(rp.total * .35 * (case when bk_lv(pl.bk,'cmd') >= 5 then 1.1 else 1 end));
    va := add_vor(pl.vor, pl.bk, earn); pl.vor := va[1]; lost := va[2]; wbonus := 0;
    -- Siegerbonus brutto ausweisen; was nicht ins Lager passt, steht in lostCap (verdient + bonus − lostCap = gain)
    if win then wbonus := (mp->>'winVor')::int; va := add_vor(pl.vor, pl.bk, wbonus); lost := lost + va[2]; pl.vor := va[1]; end if;
    broke := '[]'; rdmg := '[]'; hpl := 0;
    if r.hardcore and rp.mbk is not null then
      for i in select jsonb_object_keys(g_items()) loop
        dlt := coalesce((rp.mbk->'ihp0'->>i)::numeric, 100) - bk_ihp(rp.mbk, i);
        dlt := least(round(dlt), bk_ihp(pl.bk, i));  -- nur melden, was wirklich abgezogen wird
        if dlt > 0 then
          pl.bk := jsonb_set(pl.bk, array['ihp', i], to_jsonb(bk_ihp(pl.bk, i) - dlt));
          broke := broke || jsonb_build_object('id', i, 'd', dlt, 'st', item_stage(bk_ihp(pl.bk, i)));
        end if;
      end loop;
      if jsonb_typeof(rp.mbk->'rhp0') = 'object' then
        foreach rr in array array['gen','cmd','lager','werk'] loop
          dlt := coalesce((rp.mbk->'rhp0'->>rr)::numeric, bk_rmax(rp.mbk, rr)) - bk_rhp(rp.mbk, rr);
          dlt := least(round(dlt), bk_rhp(pl.bk, rr) - 1);  -- Raum bleibt bei mindestens 1
          if dlt > 0 then
            pl.bk := jsonb_set(pl.bk, array['rhp', rr], to_jsonb(bk_rhp(pl.bk, rr) - dlt));
            rdmg := rdmg || jsonb_build_object('id', rr, 'd', dlt);
          end if;
        end loop;
      end if;
      hpl := greatest(0, least(round(bk_maxhp(pl.bk) * (100 - greatest(0, least(100, rp.hp))) / 100.0), bk_hp(pl.bk) - 1));  -- Kern bleibt bei mindestens 1
      if hpl > 0 then pl.bk := jsonb_set(pl.bk, '{hp}', to_jsonb(bk_hp(pl.bk) - hpl)); end if;
    end if;
    -- überlebte Runden (für die Säule der Endzeit im Orden)
    select count(*) into runden from room_events e, jsonb_array_elements(e.data->'results') x
      where e.room_id = r.id and x->>'id' = rp.user_id::text and coalesce((x->>'hp')::int, 0) > 0;
    update players set vor = pl.vor, pts = pts + rp.total, games = games + 1, bk = pl.bk, updated_at = now() where id = pl.id;
    standings := standings || jsonb_build_object('id', rp.user_id, 'name', rp.name, 'rank', rnk, 'hp', rp.hp, 'out', false, 'notfunk', rp.hp <= 0,
      'score', rp.score, 'survBonus', case when rp.hp > 0 then sb else 0 end, 'total', rp.total, 'wins', rp.wins,
      'win', win, 'lose', false, 'earn', earn, 'bonus', wbonus, 'lostCap', lost, 'gain', pl.vor - vor0, 'loss', 0,
      'defects', '[]'::jsonb, 'rooms', rdmg, 'items', broke, 'hpLoss', hpl);
    insert into history (user_id, kind, data) values (rp.user_id, 'partie_ende', jsonb_build_object('code', r.code, 'rang', rnk, 'sieg', win, 'niederlage', false,
      'punkte', rp.total, 'gewinn', pl.vor - vor0, 'verlust', 0, 'runden', runden, 'hardcore', r.hardcore));
  end loop;
  update rooms set status = 'ended', ended_at = now(), updated_at = now(),
    final = jsonb_build_object('standings', standings, 'rounds', r.idx + 1, 'hardcore', r.hardcore) where id = r.id;
end $$;

-- Laufende Partien beim Einspielen: auf höchstens 12 Akten kürzen (mindestens bis zur aktuellen),
-- Ausgeschiedene kommen in den Notfunk zurück.
update public.rooms set deck = deck[1:greatest((public.g_mp()->>'len')::int, idx + 1)] where status = 'playing';
update public.rooms set reveal = jsonb_set(reveal, '{decided}', 'true')
  where status = 'playing' and phase = 'reveal' and reveal is not null and idx >= array_length(deck, 1) - 1;
update public.room_players rp set out = false from public.rooms r where r.id = rp.room_id and r.status = 'playing' and rp.out;

select public.admin_secure();
