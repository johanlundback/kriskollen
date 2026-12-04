/* Sambandsportalen – KrisKollen-prototyp.
   Vanilla JS utan byggsteg så att index.html kan öppnas direkt från disk (file://).
   All data är fiktiv övningsdata. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Lagring                                                              */
  /* ------------------------------------------------------------------ */
  const STORE_KEY = 'kriskollen.samband.v1';
  const SYNC_KEY = 'kriskollen.sync.v1';
  const SYNC_DEFAULT = { annaStatus: 'none', annaVerified: false, updatedAt: 0, by: 'samband' };
  let memSync = null;

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* lagring saknas – kör i minnet */ } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignoreras */ } }

  function defaults() {
    return {
      omar: 'suggested', sara: 'buffer', mikael: 'buffer', mikaelVerified: false,
      onsiteTimes: {}, created: [], customAreas: [], decisions: {}, aiHint: null,
      verified: {}, complement: {}, relief: {}, groups: [], groupSeed: 1,
      layers: { areas: true, missions: true, resources: true, volunteers: false },
      notif: { critical: true, match: true, changes: true, collab: false },
      missionFilter: 'alla', draft: null, spont: null, share: null, resourceRequested: false,
      surplus: { plan: null, approved: null },
      problems: null, problemSet: {}, ownSugg: {}
    };
  }
  function load() {
    const d = defaults();
    try {
      const raw = lsGet(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        const layers = Object.assign({}, d.layers, s.layers || {});
        const notif = Object.assign({}, d.notif, s.notif || {});
        return Object.assign(d, s, { layers: layers, notif: notif });
      }
    } catch (e) { /* trasig lagring – börja om */ }
    return d;
  }
  let S = load();
  function save() { lsSet(STORE_KEY, JSON.stringify(S)); }

  function readSync() {
    const raw = lsGet(SYNC_KEY);
    if (raw) { try { return Object.assign({}, SYNC_DEFAULT, JSON.parse(raw)); } catch (e) { /* ignoreras */ } }
    return Object.assign({}, SYNC_DEFAULT, memSync || {});
  }
  function writeSync(patch) {
    const next = Object.assign(readSync(), patch, { updatedAt: Date.now(), by: 'samband' });
    memSync = next;
    lsSet(SYNC_KEY, JSON.stringify(next));
  }

  /* Tillfälligt UI-läge som inte sparas */
  const UI = {
    selectedArea: 'A', draw: null, newArea: null, demoOpen: false,
    volFilter: 'alla', volQuery: '', drafts: {}, errors: {},
    hist: { date: '2026-11-25', time: '12:00', area: 'Hela kommunen' },
    group: null, surplusEdit: false, todoAll: false, addSugg: null, mapView: null,
    selectedProblem: null, problemForm: null, suggLoading: null
  };

  /* ------------------------------------------------------------------ */
  /* Hjälpfunktioner                                                      */
  /* ------------------------------------------------------------------ */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const nowHM = () => hm(new Date());
  const seeded = (n) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  const fmtKm = (n) => n.toFixed(1).replace('.', ',') + ' km';

  const IC = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 14h7M8.5 18h4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2 .8 3.5 2.8 3.5 5.7"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    group: '<circle cx="12" cy="7.5" r="3"/><circle cx="5" cy="10" r="2.3"/><circle cx="19" cy="10" r="2.3"/><path d="M6.5 20c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M1.5 19c0-2.4 1.6-4.2 3.8-4.4M22.5 19c0-2.4-1.6-4.2-3.8-4.4"/>',
    box: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
    chart: '<path d="M4 20h16"/><rect x="5" y="11" width="3" height="7" rx=".6"/><rect x="10.5" y="6" width="3" height="12" rx=".6"/><rect x="16" y="13" width="3" height="5" rx=".6"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M4 12h16"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3z"/><path d="m9 12 2 2 4-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 3.5 2.5 20h19L12 3.5z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    truck: '<path d="M3 6.5h11v9H3zM14 10h4l3 3v2.5h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z"/>',
    print: '<path d="M7 9V3.5h10V9M7 17H4.5V10.5A1.5 1.5 0 0 1 6 9h12a1.5 1.5 0 0 1 1.5 1.5V17H17"/><rect x="7" y="14" width="10" height="6.5" rx="1"/>',
    history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 4v4.5H8M12 7.5V12l3 2"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    circle: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 2.6"/><circle cx="12" cy="12" r="1.6"/>',
    bolt: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8z"/>',
    calclock: '<path d="M11 19.5H5.5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3.5"/><path d="M3.5 10h15M8 3v4M14 3v4"/><circle cx="17" cy="17" r="4.2"/><path d="M17 15.2V17l1.3 1"/>',
    nodes: '<circle cx="12" cy="5" r="2.2"/><circle cx="5.5" cy="18.5" r="2.2"/><circle cx="18.5" cy="18.5" r="2.2"/><path d="M12 7.2v4.3M12 11.5l-5 5M12 11.5l5 5"/>',
    cap: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9z"/><path d="M6.5 11v4.5c1.5 1.4 3.4 2.2 5.5 2.2s4-.8 5.5-2.2V11"/><path d="M21.5 9v5"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L3.5 9M4 13a8 8 0 0 0 14.6 4.5l1.9-2.5"/><path d="M3.5 4.5V9H8M20.5 19.5V15H16"/>'
  };
  function icon(name, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || '') + '</svg>';
  }
  function chip(tone, label) { return '<span class="chip chip--' + tone + '"><span class="chip__dot"></span>' + label + '</span>'; }
  function meter(pct, tone) { return '<span class="meter"><span class="meter__fill ' + (tone ? 'meter__fill--' + tone : '') + '" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></span></span>'; }
  function aiTag() { return '<span class="ai-tag">' + icon('spark') + 'AI-förslag</span>'; }

  /* ------------------------------------------------------------------ */
  /* Status, kandidater och bemanning                                     */
  /* ------------------------------------------------------------------ */
  const ST = {
    suggested: { label: 'Ej tilldelad', note: 'Föreslagen i matchning', tone: 'neutral' },
    requested: { label: 'Väntar på svar', note: 'Förfrågan skickad', tone: 'info' },
    accepted: { label: 'Accepterad – ej på plats', note: 'Inväntar närvaro', tone: 'warn' },
    onsite: { label: 'På plats – inskannad', note: '', tone: 'ok' },
    declined: { label: 'Tackat nej', note: 'Ersätt från buffertpool', tone: 'crit' },
    noshow: { label: 'No-show – ej på plats', note: 'Ersätt från buffertpool', tone: 'crit' },
    done: { label: 'Utcheckad', note: 'Vila till i morgon 12:00', tone: 'neutral' },
    buffer: { label: 'Reserv – ej tilldelad', note: '', tone: 'neutral' }
  };
  const stChip = (s) => chip(ST[s].tone, ST[s].label);

  const CAND = {
    anna: { name: 'Anna K.', full: 'Anna Karlsson', skill: 'Logistik', skills: 'Logistik · Samordning', avail: 'Tillgänglig idag', match: 98, req: 'Logistik och samordning', id: 'KK-1042', why: ['Logistik', 'Svenska', 'Tillgänglig 18–22', 'ca 2 km bort'] },
    omar: { name: 'Omar H.', full: 'Omar H.', skill: 'Transport', skills: 'Transport · B-körkort', avail: 'Tillgänglig nu', match: 92, req: 'Transport och B-körkort', id: 'KK-1077', why: ['Transport', 'B-körkort', 'Tillgänglig nu', 'ca 4 km bort'] },
    sara: { name: 'Sara N.', full: 'Sara N.', skill: 'Logistik', skills: 'Logistik · Lagerhantering', avail: 'Tillgänglig nu', match: 89, req: 'Logistik och samordning', id: 'KK-1103', why: ['Logistik', 'Lagerhantering', 'Tillgänglig 18–22', 'Verifierad'] }
  };
  function candStatus(who) {
    if (who === 'anna') { const a = readSync().annaStatus; return a === 'none' ? 'suggested' : a; }
    const v = S[who];
    return v === 'buffer' ? 'suggested' : v;
  }
  function setCand(who, status) {
    if (who === 'anna') { writeSync({ annaStatus: status === 'suggested' ? 'none' : status }); return; }
    S[who] = status;
    if (status === 'onsite') S.onsiteTimes[who] = nowHM();
    save();
  }
  function onsiteTime(who) {
    if (who === 'anna') { const s = readSync(); return s.updatedAt ? hm(new Date(s.updatedAt)) : '18:06'; }
    return S.onsiteTimes[who] || '18:10';
  }
  function crew() {
    const rows = [
      { id: 'erik', name: 'Erik P.', skill: 'Logistik', status: 'onsite', time: '17:55' },
      { id: 'maja', name: 'Maja L.', skill: 'Samordning', status: 'onsite', time: '17:58' },
      { id: 'anna', name: 'Anna K.', skill: 'Logistik', status: candStatus('anna') },
      { id: 'omar', name: 'Omar H.', skill: 'Transport · B-körkort', status: candStatus('omar') }
    ];
    if (S.sara !== 'buffer') rows.push({ id: 'sara', name: 'Sara N.', skill: 'Logistik · reserv', status: S.sara });
    rows.forEach((r) => { if (r.status === 'onsite' && !r.time) r.time = onsiteTime(r.id); });
    return rows;
  }
  function staffing() {
    const c = crew();
    const need = 4;
    const count = (s) => c.filter((r) => r.status === s).length;
    const onsite = Math.min(need, count('onsite'));
    return { need: need, onsite: onsite, accepted: count('accepted'), requested: count('requested'), missing: need - onsite, full: onsite >= need, crew: c };
  }

  /* ------------------------------------------------------------------ */
  /* Uppdrag                                                              */
  /* ------------------------------------------------------------------ */
  const BASE_MISSIONS = [
    { id: 'forsorjning', name: 'Försörjningsstöd', place: 'Västra centrum', skill: 'Transport', prio: 'hog', time: '14:00–20:00', onsite: 0, accepted: 0, need: 2, area: null, desc: 'Leverera mat och läkemedel till hushåll utan el.' },
    { id: 'evakuering-tannefors', name: 'Evakuering av boende', place: 'Tannefors', skill: 'Logistik · Svenska', prio: 'hog', time: '16:00–22:00', onsite: 3, accepted: 1, need: 6, area: 'B', desc: 'Stötta evakuering av boende längs Stångån.' },
    { id: 'sandsackar', name: 'Sandsäckar', place: 'Tannefors strand', skill: 'Fysiskt arbete', prio: 'hog', time: '18:00–23:00', onsite: 0, accepted: 2, need: 6, area: 'B', desc: 'Fylla och lägga ut sandsäckar längs strandkanten.' },
    { id: 'information', name: 'Informationspunkt', place: 'Stångån', skill: 'Kommunikation', prio: 'normal', time: '12:00–20:00', onsite: 1, accepted: 0, need: 3, area: null, desc: 'Ge information till allmänheten och hänvisa vidare.' },
    { id: 'samlingsplats', name: 'Samlingsplats', place: 'Lambohovsskolan', skill: 'Krisstöd', prio: 'normal', time: '16:00–24:00', onsite: 2, accepted: 1, need: 4, area: 'C', desc: 'Ta emot evakuerade och registrera ankomst.' },
    { id: 'transport-aldre', name: 'Transport av äldre', place: 'Skäggetorp', skill: 'B-körkort', prio: 'normal', time: '17:00–21:00', onsite: 0, accepted: 0, need: 2, area: null, desc: 'Skjutsa äldre till samlingsplats.' },
    { id: 'vattenutdelning', name: 'Vattenutdelning', place: 'Berga', skill: 'Logistik', prio: 'normal', time: '15:00–19:00', onsite: 0, accepted: 1, need: 3, area: null, desc: 'Dela ut dricksvatten till boende.' },
    { id: 'matutdelning', name: 'Matutdelning', place: 'Centrum', skill: 'Livsmedelshantering', prio: 'lag', time: '11:00–15:00', onsite: 4, accepted: 0, need: 4, area: null, desc: 'Dela ut färdiglagad mat på torget.' }
  ];
  function missions() {
    const st = staffing();
    const ov = { id: 'oversvamning', name: 'Översvämning', place: 'Ryd centrum', skill: 'Logistik', prio: 'hog', time: '18:00–22:00', onsite: st.onsite, accepted: st.accepted, need: 4, area: 'A', desc: 'Stödja logistiken och vägleda boende enligt platsansvarigs instruktioner.' };
    const created = S.created.map((m) => Object.assign({ onsite: 0, accepted: 0 }, m));
    return created.concat([ov], BASE_MISSIONS);
  }
  function missionState(m) {
    if (m.onsite >= m.need) return ['ok', 'Fullbemannat'];
    if (m.onsite === 0) return ['crit', 'Obemannat'];
    return ['warn', 'Delvis bemannat'];
  }
  const PRIO = { hog: ['crit', 'Hög'], normal: ['info', 'Normal'], lag: ['neutral', 'Låg'] };
  function activeCount() { return 12 + S.created.length; }
  function unmannedCount() { return 4 + S.created.length; }

  /* ------------------------------------------------------------------ */
  /* Insatsområden och karta                                              */
  /* ------------------------------------------------------------------ */
  const TYPES = {
    evakuering: { label: 'Evakuering', stroke: '#b8433b', fill: 'rgba(184,67,59,.16)', ink: '#9a2f27' },
    oversvamning: { label: 'Översvämning', stroke: '#d39a2c', fill: 'rgba(211,154,44,.18)', ink: '#87570a' },
    samlingsplats: { label: 'Samlingsplats', stroke: '#3f7d4e', fill: 'rgba(63,125,78,.16)', ink: '#2c6339' },
    annat: { label: 'Annat', stroke: '#1076a8', fill: 'rgba(16,118,168,.13)', ink: '#0c5d85' }
  };
  const COORDINATORS = ['Anna Sjöberg (Samordnare)', 'Sofia R. (Kommunal samordning)', 'Johan L. (Sambandsgruppen)', 'Lisa A. (Frivilliggruppen)', 'Erik P. (Transportgruppen)'];
  const AREAS = [
    {
      id: 'A', name: 'Insatsområde A', type: 'evakuering', district: 'Ryd', place: 'Ryd centrum – huvudentrén',
      points: [[140, 282], [255, 262], [282, 348], [228, 398], [132, 370]],
      ansvarig: 'Anna Sjöberg (Samordnare)', frivilliga: '18 på plats · 26 behövs · 32 tillgängliga i närområdet',
      uppdrag: 'Översvämning – Ryd centrum (Hög prioritet)', resurser: '2 fordon · 6 första hjälpen-kit',
      sakerhet: 'Halkrisk och stress. Säkerhetsgenomgång på plats före insats. Följ platsansvarigs instruktioner.',
      vad: { problem: 'Evakuering av boende efter översvämning i källarplan', omfattning: 'ca 120 hushåll, varav 14 med behov av assistans', bemanning: [18, 26], saknas: 8 },
      ai: [
        { title: 'Omfördela 6 frivilliga från Centrum till Ryd', why: 'Centrum har 45 tillgängliga och saknar bara 2. Sex av dem har logistikkompetens och är högst 4 km bort.' },
        { title: 'Skicka förfrågan till uppdragets buffertpool', why: '2 reserver matchar kraven för Översvämning. Sara N. är redan verifierad.' },
        { title: 'Begär Fordon 01 från Transportgruppen', why: '14 hushåll behöver assistans vid evakuering. Fordonet står tillgängligt i Västra centrum.' }
      ]
    },
    {
      id: 'B', name: 'Insatsområde B', type: 'oversvamning', district: 'Tannefors', place: 'Längs Stångån, Tannefors strand',
      points: [[478, 262], [572, 250], [612, 326], [530, 356], [470, 318]],
      ansvarig: 'Sofia R. (Kommunal samordning)', frivilliga: '6 på plats · 10 behövs',
      uppdrag: 'Evakuering av boende · Sandsäckar', resurser: '25 skyddsutrustningar · 1 pump',
      sakerhet: 'Arbeta aldrig ensam nära vattnet. Flytväst krävs inom 5 m från strandkanten.',
      vad: { problem: 'Stigande vattennivå i Stångån, översvämmade gator', omfattning: 'ca 40 fastigheter · vattennivå +0,6 m', bemanning: [6, 10], saknas: 4 },
      ai: [
        { title: 'Starta sandsäcksutläggning vid Tannefors strand', why: 'Prognosen visar fortsatt stigande nivå kommande 6 timmar. 2 frivilliga har redan accepterat.' },
        { title: 'Spärra av gång- och cykelbanan längs ån', why: 'Två rapporter om översvämmad gångbana senaste timmen.' },
        { title: 'Informera boende via informationspunkten', why: 'Informationspunkten vid Stångån har kapacitet och ligger 600 m bort.' }
      ]
    },
    {
      id: 'C', name: 'Insatsområde C', type: 'samlingsplats', district: 'Lambohov', place: 'Lambohovsskolan',
      points: [[268, 404], [356, 388], [392, 452], [302, 482], [252, 456]],
      ansvarig: 'Lisa A. (Frivilliggruppen)', frivilliga: '5 på plats · 9 behövs',
      uppdrag: 'Samlingsplats – Lambohovsskolan', resurser: '6 första hjälpen-kit · filtar · vatten',
      sakerhet: 'Registrera alla som anländer. Krisstöd ska finnas på plats under hela öppettiden.',
      vad: { problem: 'Samlingsplats för evakuerade', omfattning: 'kapacitet 150 personer · 64 registrerade', bemanning: [5, 9], saknas: 4 },
      ai: [
        { title: 'Bemanna mottagningen med krisstöd', why: 'Elin S. har krisstöd och är tillgänglig idag. Matchningsgrad 94 %.' },
        { title: 'Leverera vatten och filtar från Centrallagret', why: 'Förbrukningen motsvarar ca 3 timmar till med nuvarande antal evakuerade.' },
        { title: 'Planera kvällsbemanning från 22:00', why: 'Bemanningsprognosen visar personalbrist från 16:00 och fortsatt under kvällen.' }
      ]
    }
  ];
  const AI_TEMPLATES = {
    evakuering: [
      { title: 'Upprätta en samlingsplats i närheten', why: 'Evakuerade behöver en tydlig plats att samlas på. Närmaste skola har kapacitet.' },
      { title: 'Begär transportresurser', why: 'Transportgruppen har tillgängliga fordon i närområdet.' },
      { title: 'Skicka information till boende', why: 'Tydlig information minskar belastningen på frivilliga på plats.' }
    ],
    oversvamning: [
      { title: 'Påbörja sandsäcksutläggning', why: 'Fysiskt arbete kräver många personer – starta matchning tidigt.' },
      { title: 'Spärra av området', why: 'Minskar risken för att allmänheten tar sig in i riskzonen.' },
      { title: 'Informera boende', why: 'Boende behöver veta om de ska stanna eller lämna.' }
    ],
    samlingsplats: [
      { title: 'Bemanna mottagning med krisstöd', why: 'Frivilliga med krisstöd finns tillgängliga idag.' },
      { title: 'Leverera vatten och filtar', why: 'Centrallagret har förråd som räcker till ca 150 personer.' },
      { title: 'Registrera alla som anländer', why: 'Underlättar uppföljning och återförening.' }
    ],
    annat: [
      { title: 'Gör en lägesbedömning på plats', why: 'Området saknar strukturerad data – en första bedömning ger underlag.' },
      { title: 'Utse platsansvarig', why: 'Ett tydligt ansvar förenklar samordningen med frivilliga.' },
      { title: 'Dela lägesuppdatering med samverkande organisationer', why: 'Ger andra aktörer möjlighet att bidra med resurser.' }
    ]
  };
  function allAreas() { return AREAS.concat(S.customAreas || []); }
  function centroid(pts) {
    const n = pts.length;
    return [Math.round(pts.reduce((a, p) => a + p[0], 0) / n), Math.round(pts.reduce((a, p) => a + p[1], 0) / n)];
  }

  const BASEMAP =
    '<rect width="800" height="500" fill="#eceee6"/>' +
    '<path d="M0 380 C80 360 120 420 60 500 L0 500Z" fill="#dfe6d2"/>' +
    '<path d="M650 140 C710 120 760 150 800 140 L800 240 C740 255 690 220 660 205Z" fill="#dfe6d2"/>' +
    '<path d="M90 40 C160 20 210 60 180 100 C150 130 90 110 80 80Z" fill="#dfe6d2"/>' +
    '<path d="M700 450 C740 430 790 440 800 460 L800 500 L690 500Z" fill="#dfe6d2"/>' +
    '<path d="M540 0 H800 V112 C748 128 700 100 650 92 C606 84 570 60 540 0Z" fill="#b9d8e6"/>' +
    '<g fill="none" stroke="#fff" stroke-linecap="round">' +
    '<path d="M0 132 C190 112 360 88 520 104 S730 150 800 140" stroke-width="10"/>' +
    '<ellipse cx="415" cy="262" rx="175" ry="132" stroke-width="6"/>' +
    '<path d="M415 262 C335 270 250 305 0 330" stroke-width="6"/>' +
    '<path d="M415 262 C365 210 300 160 220 60" stroke-width="5"/>' +
    '<path d="M415 262 C470 270 540 300 600 330 S720 400 800 420" stroke-width="6"/>' +
    '<path d="M415 262 C405 340 385 420 370 500" stroke-width="6"/>' +
    '<path d="M415 262 C440 200 470 160 520 104" stroke-width="5"/>' +
    '<path d="M240 330 C260 380 300 420 330 500" stroke-width="4"/>' +
    '<path d="M100 200 C160 230 200 250 240 330" stroke-width="3.5"/>' +
    '<path d="M600 330 C640 260 700 230 800 220" stroke-width="3.5"/>' +
    '</g>' +
    '<path d="M0 214 C200 222 420 236 800 250" fill="none" stroke="#c4c7bd" stroke-width="2.5" stroke-dasharray="10 6"/>' +
    '<path d="M520 500 C508 452 470 420 486 380 C500 342 546 322 520 272 C500 232 456 216 470 170 C484 126 540 110 558 72 C566 52 584 30 600 8" fill="none" stroke="#b9d8e6" stroke-width="16" stroke-linecap="round"/>' +
    '<g class="dlabel">' +
    '<text x="255" y="146">SKÄGGETORP</text><text x="196" y="250">RYD</text><text x="322" y="206">VÄSTRA CENTRUM</text>' +
    '<text x="418" y="236">CENTRUM</text><text x="322" y="322">VALLA</text><text x="318" y="378">LAMBOHOV</text>' +
    '<text x="636" y="246">TANNEFORS</text><text x="626" y="412">BERGA</text></g>' +
    '<text x="676" y="84" class="water">Roxen</text>' +
    '<text class="water" transform="translate(546 206) rotate(-70)">Stångån</text>';

  const MAP_VB = '90 60 640 420';
  const MISSION_PINS = { oversvamning: [234, 372], forsorjning: [345, 252], information: [500, 222], 'evakuering-tannefors': [580, 329], sandsackar: [497, 347], samlingsplats: [306, 470], 'transport-aldre': [285, 182], vattenutdelning: [588, 440], matutdelning: [432, 284] };
  const RESOURCE_PINS = [
    { x: 296, y: 236, label: 'Fordon · 3 st · Västra centrum' },
    { x: 664, y: 384, label: 'Första hjälpen-kit · 12 st · Berga skola' },
    { x: 456, y: 176, label: 'Skyddsutrustning · 25 st · Centrallagret' }
  ];
  const VOL_BUBBLES = [
    { x: 392, y: 262, n: 45, label: 'Centrum' }, { x: 166, y: 300, n: 32, label: 'Ryd' },
    { x: 232, y: 192, n: 28, label: 'Skäggetorp' }, { x: 296, y: 400, n: 15, label: 'Lambohov' }
  ];

  function mapSvg(variant) {
    const L = S.layers;
    const drawing = !!(UI.draw || UI.newArea);
    let s = '<svg class="mapsvg" viewBox="' + MAP_VB + '" role="img" aria-label="Schematisk karta över Linköping med insatsområden, uppdrag och resurser">' + BASEMAP;
    if (L.areas) allAreas().forEach((a) => { s += areaShape(a); });
    if (!drawing) {
      if (L.volunteers) VOL_BUBBLES.forEach((v) => {
        s += '<a href="#/frivilliga" class="pin"><title>' + v.n + ' tillgängliga frivilliga · ' + v.label + '</title><circle cx="' + v.x + '" cy="' + v.y + '" r="14" fill="#86bc25" stroke="#fff" stroke-width="2"/><text x="' + v.x + '" y="' + (v.y + 4) + '" text-anchor="middle" class="pin__n">' + v.n + '</text></a>';
      });
      if (L.resources) RESOURCE_PINS.forEach((r) => {
        s += '<a href="#/resurser" class="pin"><title>' + r.label + '</title><rect x="' + (r.x - 10) + '" y="' + (r.y - 10) + '" width="20" height="20" rx="5" fill="#455973" stroke="#fff" stroke-width="2"/><path d="M' + (r.x - 4.5) + ' ' + (r.y - 1.5) + 'l4.5-3 4.5 3v4.5l-4.5 3-4.5-3z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></a>';
      });
      if (L.missions) missions().forEach((m) => {
        const p = MISSION_PINS[m.id];
        if (!p) return;
        const fill = m.prio === 'hog' ? '#b3261e' : '#1076a8';
        s += '<a href="#/uppdrag/' + m.id + '" class="pin"><title>' + esc(m.name) + ' · ' + esc(m.place) + ' · ' + m.onsite + '/' + m.need + ' på plats</title><circle cx="' + p[0] + '" cy="' + p[1] + '" r="10" fill="' + fill + '" stroke="#fff" stroke-width="2.5"/><path d="M' + p[0] + ' ' + (p[1] - 5) + 'v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="' + p[0] + '" cy="' + (p[1] + 4) + '" r="1.3" fill="#fff"/></a>';
      });
    }
    const pts = UI.draw ? UI.draw.points : (UI.newArea || []);
    if (pts.length) {
      const str = pts.map((p) => p.join(',')).join(' ');
      if (pts.length >= 3) s += '<polygon points="' + str + '" class="draw-fill"/>';
      s += '<polyline points="' + str + (UI.newArea ? ' ' + pts[0].join(',') : '') + '" class="draw-line"/>';
      pts.forEach((p, i) => { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === 0 && pts.length >= 3 && UI.draw ? 7 : 5) + '" class="draw-pt' + (i === 0 ? ' is-first' : '') + '"/>'; });
    }
    if (UI.draw) s += '<line id="draw-preview" class="draw-preview" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>';
    s += '</svg>';
    return s;
  }
  function areaShape(a) {
    const t = TYPES[a.type] || TYPES.annat;
    const pts = a.points.map((p) => p.join(',')).join(' ');
    const c = centroid(a.points);
    const sel = UI.selectedArea === a.id ? ' is-selected' : '';
    return '<g class="area' + sel + '" data-action="select-area" data-id="' + a.id + '" tabindex="0" role="button" aria-label="' + esc(a.name) + ', ' + t.label + '">' +
      '<polygon points="' + pts + '" fill="' + t.fill + '" stroke="' + t.stroke + '"/>' +
      '<text x="' + c[0] + '" y="' + (c[1] - 3) + '" text-anchor="middle" class="area__name" fill="' + t.ink + '">' + esc(a.name) + '</text>' +
      '<text x="' + c[0] + '" y="' + (c[1] + 14) + '" text-anchor="middle" class="area__type" fill="' + t.ink + '">' + t.label + '</text></g>';
  }
  /* --- Riktig karta (Leaflet + OpenStreetMap). Utan internet används den schematiska kartan ovan. --- */
  const LEAF = typeof window.L !== 'undefined';
  // Affin transform mellan den schematiska kartans koordinater och latitud/longitud i Linköping
  const GEO = { lat: [-5.5195303897690655e-06, -0.00013678617147462683, 58.4499280910819], lng: [0.00023012618684030043, -0.00011318573392935975, 15.549265129447377] };
  function svgToGeo(p) { return [GEO.lat[0] * p[0] + GEO.lat[1] * p[1] + GEO.lat[2], GEO.lng[0] * p[0] + GEO.lng[1] * p[1] + GEO.lng[2]]; }
  function geoToSvg(g) {
    const a1 = GEO.lat[0], b1 = GEO.lat[1], a2 = GEO.lng[0], b2 = GEO.lng[1];
    const u = g[0] - GEO.lat[2], v = g[1] - GEO.lng[2], det = a1 * b2 - b1 * a2;
    return [Math.round((u * b2 - b1 * v) / det), Math.round((a1 * v - a2 * u) / det)];
  }
  const DISTRICTS = { Centrum: [430, 262], Ryd: [205, 320], Skäggetorp: [255, 165], Lambohov: [318, 430], Tannefors: [575, 290], Berga: [600, 420], Valla: [330, 316], 'Västra centrum': [345, 210] };
  function nearestDistrict(p) {
    return Object.keys(DISTRICTS).reduce((best, k) => (Math.hypot(DISTRICTS[k][0] - p[0], DISTRICTS[k][1] - p[1]) < Math.hypot(DISTRICTS[best][0] - p[0], DISTRICTS[best][1] - p[1]) ? k : best), 'Centrum');
  }
  function circleGeo(center, radius) {
    const out = [];
    for (let i = 0; i < 32; i++) {
      const t = i / 32 * 2 * Math.PI;
      out.push([center[0] + radius / 111320 * Math.sin(t), center[1] + radius / (111320 * Math.cos(center[0] * Math.PI / 180)) * Math.cos(t)]);
    }
    return out;
  }
  function areaGeo(a) { return a.geo || a.points.map(svgToGeo); }

  const LMAPS = {};
  function destroyMaps() { Object.keys(LMAPS).forEach((k) => { try { LMAPS[k].map.remove(); } catch (e) { /* redan borta */ } delete LMAPS[k]; }); }
  // Kartbakgrund från Esri (bygger bl.a. på OpenStreetMap). OpenStreetMaps egna servrar blockerar
  // sidor som öppnas som lokal fil och CARTO kräver API-nyckel, därför används Esri (Topo, med Street som reserv).
  const BASEMAPS = [
    ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Kartdata © Esri, HERE, Garmin, © OpenStreetMap' }],
    ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Kartdata © Esri, HERE, Garmin, © OpenStreetMap' }]
  ];
  let basemapIndex = 0;
  function addBasemap(map) {
    const def = BASEMAPS[basemapIndex];
    const layer = L.tileLayer(def[0], def[1]).addTo(map);
    let errors = 0;
    layer.on('tileerror', () => {
      if (++errors !== 3 || basemapIndex >= BASEMAPS.length - 1) return;
      basemapIndex++;
      map.removeLayer(layer);
      addBasemap(map);
    });
  }
  function mountMaps() {
    destroyMaps();
    if (!LEAF) return;
    document.querySelectorAll('[data-lmap]').forEach((el) => {
      const variant = el.dataset.lmap, dash = variant === 'dash';
      const map = L.map(el, { zoomControl: !dash, scrollWheelZoom: !dash, fadeAnimation: false, doubleClickZoom: !UI.draw });
      addBasemap(map);
      const ctx = { map: map, variant: variant };
      LMAPS[variant] = ctx;
      drawContent(ctx);
      if (!dash && UI.mapView) map.setView(UI.mapView.center, UI.mapView.zoom);
      else map.fitBounds(homeBounds(), { padding: dash ? [10, 10] : [20, 20] });
      if (!dash) {
        map.on('moveend', () => { UI.mapView = { center: map.getCenter(), zoom: map.getZoom() }; });
        // Klick på tom plats = rapportera problem där (dragning räknas inte som klick)
        map.on('click', (e) => {
          if (UI.draw) return;
          const at = [e.latlng.lat, e.latlng.lng];
          if (UI.problemForm) moveProblemPin(at); else openProblemForm(at);
        });
        const Home = L.Control.extend({
          options: { position: 'topleft' },
          onAdd: () => {
            const b = L.DomUtil.create('button', 'lhome');
            b.type = 'button'; b.title = 'Visa hela kommunen'; b.setAttribute('aria-label', 'Visa hela kommunen');
            b.innerHTML = icon('home');
            L.DomEvent.on(b, 'click', (ev) => { L.DomEvent.stop(ev); UI.mapView = null; map.fitBounds(homeBounds(), { padding: [20, 20] }); });
            return b;
          }
        });
        new Home().addTo(map);
      }
      if (!dash && UI.draw) startLeafDraw(ctx);
      setTimeout(() => map.invalidateSize(), 0);
    });
  }
  function homeBounds() {
    return L.latLngBounds([].concat.apply([], allAreas().map(areaGeo)).concat(problems().map((p) => p.at)));
  }
  function drawContent(ctx) {
    const map = ctx.map, Ls = S.layers, dash = ctx.variant === 'dash';
    if (ctx.content) ctx.content.remove();
    const g = L.layerGroup().addTo(map);
    ctx.content = g;
    const pin = (cls, html, size) => L.divIcon({ className: 'lpin ' + cls, html: html, iconSize: [size, size] });
    if (Ls.areas || dash) allAreas().forEach((a) => {
      const t = TYPES[a.type] || TYPES.annat;
      const sel = !dash && UI.selectedArea === a.id && !UI.newArea;
      const style = { color: t.stroke, weight: sel ? 3.5 : 2.2, dashArray: sel ? null : '8 5', fillColor: t.stroke, fillOpacity: sel ? 0.26 : 0.14 };
      const shape = a.circle ? L.circle(a.circle.center, Object.assign({ radius: a.circle.radius }, style)) : L.polygon(areaGeo(a), style);
      shape.addTo(g).bindTooltip('<strong style="color:' + t.ink + '">' + esc(a.name) + '</strong>' + (dash ? '' : '<span style="color:' + t.ink + '">' + t.label + '</span>'), { permanent: true, direction: 'center', className: 'atip', interactive: false });
      shape.on('click', (e) => {
        if (UI.draw) return;
        L.DomEvent.stopPropagation(e);
        if (dash) { UI.selectedArea = a.id; UI.selectedProblem = null; go('#/karta'); return; }
        if (UI.problemForm) { moveProblemPin([e.latlng.lat, e.latlng.lng]); return; }
        selectArea(a.id);
      });
    });
    if (UI.draw) return;
    if (Ls.volunteers && !dash) VOL_BUBBLES.forEach((v) => {
      L.marker(svgToGeo([v.x, v.y]), { icon: pin('lpin--vol', String(v.n), 30), keyboard: false }).addTo(g).bindTooltip(v.n + ' tillgängliga frivilliga · ' + v.label, { direction: 'top', offset: [0, -14] });
    });
    if (Ls.resources && !dash) RESOURCE_PINS.forEach((r) => {
      L.marker(svgToGeo([r.x, r.y]), { icon: pin('lpin--res', icon('box'), 24), keyboard: false }).addTo(g).bindTooltip(r.label, { direction: 'top', offset: [0, -12] }).on('click', () => go('#/resurser'));
    });
    if (Ls.missions || dash) missions().filter((m) => MISSION_PINS[m.id]).forEach((m, n) => {
      L.marker(svgToGeo(MISSION_PINS[m.id]), { icon: pin('lpin--task' + (m.prio === 'hog' ? ' is-hi' : ''), 'U' + (n + 1), 26), keyboard: false }).addTo(g)
        .bindTooltip('<strong>' + esc(m.name) + '</strong> · ' + m.onsite + ' av ' + m.need + ' på plats', { direction: 'top', offset: [0, -13] })
        .on('click', () => go('#/uppdrag/' + m.id));
    });
    problems().forEach((p) => {
      const sev = SEV[p.sev] || SEV.lag;
      const sel = !dash && UI.selectedProblem === p.id && !UI.problemForm;
      L.marker(p.at, { icon: pin('lpin--prob lpin--' + sev[0] + (sel ? ' is-sel' : ''), String(problemNo(p)), sel ? 32 : 28), keyboard: false, zIndexOffset: 500 }).addTo(g)
        .bindTooltip('<strong>' + esc(p.name) + '</strong> · ' + sev[1], { direction: 'top', offset: [0, -14] })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (dash) { UI.selectedProblem = p.id; UI.selectedArea = null; go('#/karta'); return; }
          if (UI.problemForm) return;
          selectProblem(p.id);
        });
    });
    if (UI.problemForm) {
      L.marker(UI.problemForm.at, { icon: pin('lpin--prob lpin--new', '+', 32), zIndexOffset: 1000 }).addTo(g);
    }
    const na = UI.newArea;
    if (na && !Array.isArray(na)) {
      const st = { color: '#1076a8', weight: 3, dashArray: '6 4', fillColor: '#1076a8', fillOpacity: 0.16 };
      (na.kind === 'circle' ? L.circle(na.center, Object.assign({ radius: na.radius }, st)) : L.polygon(na.geo, st)).addTo(g);
    }
  }
  function selectArea(id) {
    UI.selectedArea = id; UI.newArea = null; UI.addSugg = null; UI.selectedProblem = null; UI.problemForm = null;
    if (!LMAPS.full) { render(); return; }
    refreshMapPanel(true);
    drawContent(LMAPS.full);
    document.querySelectorAll('tr[data-action="select-area"]').forEach((tr) => tr.classList.toggle('is-sel', tr.dataset.id === id));
  }
  // Uppdaterar bara sidopanelen så att kartans läge och panelens scroll behålls
  function refreshMapPanel(top) {
    const panel = document.querySelector('.mappanel');
    if (!panel || !LMAPS.full) { render(); return; }
    const y = panel.scrollTop;
    panel.innerHTML = areaPanel();
    panel.scrollTop = top ? 0 : y;
    const tb = document.getElementById('area-rows');
    if (tb) tb.innerHTML = areaTableRows();
    const pr = document.getElementById('problem-rows');
    if (pr) pr.innerHTML = problemRows();
  }

  function startLeafDraw(ctx) {
    const map = ctx.map, d = UI.draw;
    map.getContainer().classList.add('is-drawing');
    const tmp = L.layerGroup().addTo(map);
    const line = { color: '#1076a8', weight: 2.5, dashArray: '6 4' };
    const vertex = (p, first) => L.circleMarker(p, { radius: first ? 7 : 5, color: '#1076a8', weight: 2.5, fillColor: first ? '#1076a8' : '#fff', fillOpacity: 1 });
    ctx.redraw = (hover) => {
      tmp.clearLayers();
      if (d.mode === 'circle') {
        if (d.center) {
          const r = d.radius || (hover ? map.distance(d.center, hover) : 0);
          d.hoverRadius = r;
          if (r) L.circle(d.center, Object.assign({ radius: r, fillColor: '#1076a8', fillOpacity: 0.12 }, line)).addTo(tmp);
          vertex(d.center, true).addTo(tmp);
        }
      } else {
        const pts = d.geo;
        if (pts.length >= 3) L.polygon(pts, { stroke: false, fillColor: '#1076a8', fillOpacity: 0.14 }).addTo(tmp);
        if (pts.length) L.polyline(hover ? pts.concat([hover]) : pts, line).addTo(tmp);
        pts.forEach((p, i) => {
          const m = vertex(p, i === 0 && pts.length >= 3).addTo(tmp);
          if (i === 0 && pts.length >= 3) m.on('click', (e) => { L.DomEvent.stopPropagation(e); finishLeafDraw(); });
        });
      }
      updateDrawbar();
    };
    map.on('click', (e) => {
      const p = [e.latlng.lat, e.latlng.lng];
      if (d.mode === 'circle') {
        if (!d.center) d.center = p;
        else { d.radius = Math.max(60, map.distance(d.center, e.latlng)); finishLeafDraw(); return; }
      } else {
        const last = d.geo[d.geo.length - 1];
        if (!last || map.distance(last, e.latlng) > 3) d.geo.push(p);
      }
      ctx.redraw();
    });
    map.on('mousemove', (e) => {
      if ((d.mode === 'circle' && d.center) || (d.mode !== 'circle' && d.geo.length)) ctx.redraw([e.latlng.lat, e.latlng.lng]);
    });
    map.on('dblclick', () => { if (d.mode !== 'circle' && d.geo.length >= 3) finishLeafDraw(); });
    ctx.redraw();
  }
  function updateDrawbar() {
    const d = UI.draw, st = document.getElementById('drawbar-status');
    if (!d || !st) return;
    if (d.mode === 'circle') {
      st.textContent = !d.center ? 'Klicka i mitten av området' : 'Klicka igen för att sätta radien' + (d.hoverRadius ? ' · ' + Math.round(d.hoverRadius) + ' m' : '');
    } else {
      const n = d.geo.length;
      st.textContent = n < 3 ? 'Klicka på kartan för att sätta hörn · ' + n + ' av minst 3' : n + ' hörn · klicka på första punkten, dubbelklicka eller välj Klar';
      const undo = document.getElementById('ldraw-undo'), done = document.getElementById('ldraw-done');
      if (undo) undo.disabled = !n;
      if (done) done.disabled = n < 3;
    }
  }
  function finishLeafDraw() {
    const d = UI.draw;
    if (!d) return;
    let shape = null;
    if (d.mode === 'circle') { if (d.center && d.radius) shape = { kind: 'circle', center: d.center, radius: Math.round(d.radius) }; }
    else if (d.geo.length >= 3) shape = { kind: 'polygon', geo: d.geo.slice() };
    if (!shape) return;
    UI.newArea = shape; UI.draw = null; UI.drafts['new-area'] = {};
    render();
    const f = document.querySelector('[data-form="new-area"] input');
    if (f) f.focus({ preventScroll: true });
  }

  function mapLegend() {
    return '<div class="legend">' +
      Object.keys(TYPES).filter((k) => k !== 'annat').map((k) => '<span class="legend__i"><span class="sw" style="--c:' + TYPES[k].stroke + ';--f:' + TYPES[k].fill + '"></span>' + TYPES[k].label + '</span>').join('') +
      '<span class="legend__i"><span class="dot" style="background:#b3261e"></span>Uppdrag, hög prio</span>' +
      '<span class="legend__i"><span class="dot" style="background:#1076a8"></span>Uppdrag</span>' +
      '<span class="legend__i"><span class="sq"></span>Resurs</span></div>';
  }
  function mapBlock(variant) {
    if (LEAF) return leafBlock(variant);
    const L = S.layers;
    const layerChip = (k, l) => '<button type="button" class="fchip ' + (L[k] ? 'is-on' : '') + '" data-action="toggle-layer" data-layer="' + k + '" aria-pressed="' + !!L[k] + '">' + (L[k] ? icon('check') : '') + l + '</button>';
    let toolbar;
    if (UI.draw) {
      const n = UI.draw.points.length;
      toolbar = '<div class="drawbar" role="status"><div class="drawbar__txt">' + icon('pen') + '<div><strong>Rita insatsområde</strong><span>' +
        (n < 3 ? 'Klicka på kartan för att placera hörn – ' + n + ' av minst 3 punkter' : n + ' hörn · klicka på första punkten eller välj Klar') +
        '</span></div></div><div class="btnrow btnrow--tight"><button type="button" class="btn btn--ghost btn--sm" data-action="draw-undo" ' + (n ? '' : 'disabled') + '>Ångra punkt</button>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="draw-cancel">Avbryt</button>' +
        '<button type="button" class="btn btn--primary btn--sm" data-action="draw-done" ' + (n >= 3 ? '' : 'disabled') + '>Klar</button></div></div>';
    } else {
      toolbar = '<div class="maptools"><div class="maptools__layers" role="group" aria-label="Kartlager">' + layerChip('areas', 'Insatsområden') + layerChip('missions', 'Uppdrag') + layerChip('resources', 'Resurser') + layerChip('volunteers', 'Frivilliga') + '</div>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="draw-start" ' + (UI.newArea ? 'disabled' : '') + '>' + icon('pen') + 'Rita insatsområde</button></div>';
    }
    return '<div class="mapwrap mapwrap--' + variant + '"><div class="mapcol">' + toolbar +
      '<div class="map ' + (UI.draw ? 'is-drawing' : '') + '">' + mapSvg(variant) + '</div>' +
      '<div class="map__foot"><span class="muted tiny">Schematisk karta · Fiktiva exempeldata</span>' + mapLegend() + '</div></div>' +
      '<aside class="mappanel" aria-live="polite">' + areaPanel() + '</aside></div>';
  }
  function leafBlock(variant) {
    const Ls = S.layers, d = UI.draw;
    const layerChip = (k, l) => '<button type="button" class="fchip ' + (Ls[k] ? 'is-on' : '') + '" data-action="toggle-layer" data-layer="' + k + '" aria-pressed="' + !!Ls[k] + '">' + (Ls[k] ? icon('check') : '') + l + '</button>';
    let toolbar;
    if (d) {
      const circle = d.mode === 'circle';
      toolbar = '<div class="drawbar" role="status"><div class="drawbar__txt">' + icon(circle ? 'circle' : 'pen') + '<div><strong>' + (circle ? 'Ringa in område' : 'Rita område') + '</strong><span id="drawbar-status"></span></div></div>' +
        '<div class="btnrow btnrow--tight">' + (circle ? '' : '<button type="button" class="btn btn--ghost btn--sm" id="ldraw-undo" data-action="ldraw-undo" disabled>Ångra punkt</button>') +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="ldraw-cancel">Avbryt</button>' +
        (circle ? '' : '<button type="button" class="btn btn--primary btn--sm" id="ldraw-done" data-action="ldraw-done" disabled>Klar</button>') + '</div></div>';
    } else {
      toolbar = '<div class="maptools"><div class="maptools__layers" role="group" aria-label="Kartlager">' + layerChip('areas', 'Insatsområden') + layerChip('missions', 'Uppdrag') + layerChip('resources', 'Resurser') + layerChip('volunteers', 'Frivilliga') + '</div>' +
        '<div class="btnrow btnrow--tight"><button type="button" class="btn btn--primary btn--sm" data-action="problem-new">' + icon('plus') + 'Rapportera problem</button>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="ldraw-start" data-mode="polygon">' + icon('pen') + 'Rita område</button>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="ldraw-start" data-mode="circle">' + icon('circle') + 'Ringa in</button></div></div>';
    }
    return '<div class="mapwrap mapwrap--' + variant + '"><div class="mapcol">' + toolbar +
      '<div class="map map--leaflet"><div class="lmap lmap--' + variant + '" data-lmap="' + variant + '"></div></div>' +
      '<div class="map__foot"><span class="muted tiny">Klicka på kartan för att rapportera ett problem · Fiktiva exempeldata</span>' + leafLegend() + '</div></div>' +
      '<aside class="mappanel" aria-live="polite">' + areaPanel() + '</aside></div>';
  }
  /* --- Rapporterade problem (punkter på kartan) --- */
  const PCATS = { oversvamning: 'Översvämning', elavbrott: 'Elavbrott', framkomlighet: 'Framkomlighet', brand: 'Brand', vatten: 'Vatten och avlopp', annat: 'Annat' };
  const SEV = { lag: ['info', 'Låg'], mattlig: ['warn', 'Måttlig'], hog: ['crit', 'Hög'], kritisk: ['crit', 'Kritisk'] };
  const UNITS = ['hushåll', 'personer', 'fastigheter', 'vägavsnitt', 'verksamheter'];
  const SEED_PROBLEMS = [
    { id: 'p1', name: 'Högt vattenstånd vid Stångån', place: 'Stångån, Tannefors', cat: 'oversvamning', sev: 'hog', count: 24, unit: 'hushåll', at: [58.4096, 15.6338], desc: 'Vatten vid gångvägen och risk för påverkan på närliggande fastigheter.' },
    { id: 'p2', name: 'Elavbrott i Berga', place: 'Berga', cat: 'elavbrott', sev: 'mattlig', count: 80, unit: 'hushåll', at: [58.3922, 15.6392], desc: 'Strömavbrott sedan 14:20. Nätägaren räknar med flera timmar.' },
    { id: 'p3', name: 'Begränsad framkomlighet', place: 'Valla, västra Linköping', cat: 'framkomlighet', sev: 'lag', count: 2, unit: 'vägavsnitt', at: [58.4022, 15.5905], desc: 'Vatten på vägbanan vid två korsningar.' }
  ];
  function problems() { return S.problems || SEED_PROBLEMS; }
  function problemNo(p) { return problems().indexOf(p) + 1; }
  // Åtgärdsalternativ per kategori. Tre visas åt gången, ”Ta fram nya alternativ” bläddrar vidare.
  const PSUGG = {
    oversvamning: [
      { title: 'Spärra av ett utsatt stråk', first: 'Be väghållaren bedöma om gångväg eller väg behöver stängas och peka ut en omledning.', with: 'Väghållaren', when: 'Vatten påverkar framkomligheten.' },
      { title: 'Disponera skydd mot stigande vatten', first: 'Be teknisk drift bedöma var barriärer eller pumpning minskar påverkan.', with: 'Teknisk drift, räddningstjänsten', when: 'Vattennivån stiger mot byggnader.' },
      { title: 'Ordna stödplats för berörda', first: 'Kontrollera vilken lokal som kan öppnas och vilket stöd som behövs för att ta sig dit.', with: 'Socialtjänsten, lokalansvarig', when: 'Boende behöver lämna området.' },
      { title: 'Bemanna sandsäcksutläggning', first: 'Skapa ett uppdrag för fysiskt arbete och matcha 6–8 frivilliga.', with: 'Frivilliggruppen', when: 'Barriärer behöver byggas snabbt.' },
      { title: 'Informera boende i området', first: 'Skicka besked om läget och var det finns stöd.', with: 'Kommunikationsavdelningen', when: 'Många hushåll berörs.' },
      { title: 'Kontrollera sårbara personer', first: 'Stäm av hemtjänstens brukare i området.', with: 'Hemtjänsten', when: 'Äldre eller personer med assistans bor i området.' }
    ],
    elavbrott: [
      { title: 'Öppna en värmestuga med laddning', first: 'Öppna närmaste skola eller bibliotek med reservkraft.', with: 'Lokalansvarig', when: 'Avbrottet väntas pågå flera timmar.' },
      { title: 'Kontrollera elberoende hushåll', first: 'Stäm av vilka som har medicinteknisk utrustning hemma.', with: 'Hemtjänsten', when: 'Personer är beroende av el.' },
      { title: 'Bemanna en informationspunkt', first: 'Skapa ett uppdrag för två frivilliga med kommunikation.', with: 'Nätägaren, kommunikation', when: 'Många frågor från boende.' },
      { title: 'Leverera vatten och mat', first: 'Planera utdelning från Centrallagret.', with: 'Frivilliga organisationer', when: 'Kyl och spis står still länge.' },
      { title: 'Säkra reservkraft för omsorgen', first: 'Kartlägg vilka verksamheter som saknar reservkraft.', with: 'Räddningstjänsten', when: 'Vård eller omsorg påverkas.' }
    ],
    framkomlighet: [
      { title: 'Skylta omledning', first: 'Be väghållaren sätta upp skyltar och omledning.', with: 'Väghållaren', when: 'Vägen kan inte användas säkert.' },
      { title: 'Planera om transporter', first: 'Ta fram alternativa vägar för fordon och frivilliga.', with: 'Transportgruppen', when: 'Insatser ligger bortom avspärrningen.' },
      { title: 'Informera trafikanter', first: 'Publicera läget i kommunens kanaler.', with: 'Kommunikationsavdelningen', when: 'Störningen påverkar många.' },
      { title: 'Bevaka platsen', first: 'Be en frivillig med radio rapportera vattennivån varje timme.', with: 'Sambandsgruppen', when: 'Läget kan förvärras.' }
    ],
    annat: [
      { title: 'Gör en lägesbedömning på plats', first: 'Skicka en platsansvarig för att bedöma behovet.', with: 'Räddningstjänsten', when: 'Underlaget är osäkert.' },
      { title: 'Utse en platsansvarig', first: 'Välj en samordnare som håller ihop insatsen.', with: 'Kommunal samordning', when: 'Flera aktörer är inblandade.' },
      { title: 'Dela lägesbilden', first: 'Skicka en lägesuppdatering till samverkande organisationer.', with: 'Samverkan', when: 'Andra kan bidra med resurser.' },
      { title: 'Informera berörda', first: 'Skicka besked om läget och vad man ska göra.', with: 'Kommunikationsavdelningen', when: 'Allmänheten påverkas.' }
    ]
  };
  function problemSuggs(p) {
    const pool = PSUGG[p.cat] || PSUGG.annat;
    const off = (S.problemSet && S.problemSet[p.id]) || 0;
    const shown = [0, 1, 2].map((k) => (off + k) % pool.length);
    const own = (S.ownSugg && S.ownSugg[p.id]) || [];
    return shown.map((i) => ({ s: pool[i], i: String(i), key: p.id + ':' + i, own: false }))
      .concat(own.map((sg, i) => ({ s: sg, i: 'c' + i, key: p.id + ':c' + i, own: true })));
  }
  function problemPanel(p) {
    const sev = SEV[p.sev] || SEV.lag;
    const all = (PSUGG[p.cat] || PSUGG.annat).map((sg, i) => ({ s: sg, key: p.id + ':' + i }))
      .concat(((S.ownSugg && S.ownSugg[p.id]) || []).map((sg, i) => ({ s: sg, key: p.id + ':c' + i })))
      .filter((x) => S.decisions[x.key] && S.decisions[x.key].status === 'approved');
    const loading = UI.suggLoading === p.id;
    return '<div class="ap">' +
      '<div class="ap__head"><div class="ap__chips"><span class="pnum pnum--' + sev[0] + '">' + problemNo(p) + '</span>' + chip(sev[0], sev[1] + ' allvarlighet') + '</div>' +
      '<h3 class="ap__title">' + esc(p.name) + '</h3></div>' +
      '<dl class="facts facts--tight"><div><dt>Plats</dt><dd>' + esc(p.place) + '</dd></div><div><dt>Typ</dt><dd>' + (PCATS[p.cat] || 'Annat') + '</dd></div>' +
      '<div><dt>Omfattning</dt><dd>' + esc(p.count) + ' ' + esc(p.unit) + '</dd></div>' + (p.desc ? '<div><dt>Beskrivning</dt><dd>' + esc(p.desc) + '</dd></div>' : '') + '</dl>' +
      '<div class="btnrow btnrow--tight"><button type="button" class="btn btn--secondary btn--sm" data-action="problem-edit" data-id="' + p.id + '">' + icon('pen') + 'Redigera</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-action="problem-focus" data-id="' + p.id + '">' + icon('target') + 'Centrera</button></div>' +
      '<h4 class="ap__sub">Åtgärdsförslag</h4>' +
      (loading ? '<div class="sugg sugg--loading">' + icon('spark') + 'Tar fram nya alternativ …</div>' : problemSuggs(p).map((x) => suggestion(p, x.s, x.i, x.own)).join('')) +
      '<div class="btnrow btnrow--tight">' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="problem-more" data-id="' + p.id + '"' + (loading ? ' disabled' : '') + '>' + icon('refresh') + 'Ta fram nya alternativ</button>' +
      (UI.addSugg === p.id ? '' : '<button type="button" class="btn btn--ghost btn--sm" data-action="sugg-add" data-area="' + p.id + '">' + icon('plus') + 'Eget förslag</button>') + '</div>' +
      (UI.addSugg === p.id ? suggForm(p) : '') +
      (all.length ? '<h4 class="ap__sub">Valda åtgärder</h4><ul class="decisions">' + all.map((x) => '<li>' + icon('check') + '<div><strong>' + esc(x.s.title) + '</strong><span>Vald kl. ' + S.decisions[x.key].at + '</span></div></li>').join('') + '</ul>' : '') +
      '<button type="button" class="linkbtn txt-crit" data-action="problem-delete" data-id="' + p.id + '">Markera som åtgärdat</button></div>';
  }
  function problemForm() {
    const f = UI.problemForm;
    const d = Object.assign({}, f.values || {}, UI.drafts.problem || {});
    const err = UI.errors.problem || {};
    const opt = (val, label, cur) => '<option value="' + val + '"' + (cur === val ? ' selected' : '') + '>' + label + '</option>';
    return '<form class="ap ap--form" data-form="problem" novalidate>' +
      '<div class="ap__eyebrow">' + (f.id ? 'Redigera problem' : 'Rapportera problem') + '</div><h3 class="ap__title">' + (f.id ? esc(d.name || '') : 'Vad har hänt?') + '</h3>' +
      '<p class="coords">' + icon('target') + '<span>' + f.at[0].toFixed(4) + ', ' + f.at[1].toFixed(4) + '</span><em>Klicka på kartan för att flytta</em></p>' +
      field('problem', 'name', 'Rubrik', '<input name="name" placeholder="t.ex. Vatten i källare på Ryd" value="' + esc(d.name || '') + '">', err.name) +
      field('problem', 'place', 'Plats', '<input name="place" value="' + esc(d.place || '') + '">', err.place) +
      '<div class="frow">' + field('problem', 'cat', 'Kategori', '<select name="cat">' + opt('', 'Välj', d.cat || '') + Object.keys(PCATS).map((k) => opt(k, PCATS[k], d.cat)).join('') + '</select>', err.cat) +
      field('problem', 'sev', 'Allvarlighet', '<select name="sev">' + opt('', 'Välj', d.sev || '') + Object.keys(SEV).map((k) => opt(k, SEV[k][1], d.sev)).join('') + '</select>', err.sev) + '</div>' +
      '<div class="frow">' + field('problem', 'count', 'Antal berörda', '<input name="count" inputmode="numeric" placeholder="t.ex. 20" value="' + esc(d.count || '') + '">', err.count) +
      field('problem', 'unit', 'Enhet', '<select name="unit">' + UNITS.map((u) => opt(u, u, d.unit || 'hushåll')).join('') + '</select>') + '</div>' +
      field('problem', 'desc', 'Beskrivning', '<textarea name="desc" rows="3" placeholder="Vad vet ni just nu?">' + esc(d.desc || '') + '</textarea>', null, true) +
      '<div class="btnrow"><button type="submit" class="btn btn--primary">' + (f.id ? 'Spara' : 'Rapportera') + '</button><button type="button" class="btn btn--secondary" data-action="problem-cancel">Avbryt</button></div></form>';
  }
  function problemRows() {
    return problems().map((p) => {
      const sev = SEV[p.sev] || SEV.lag;
      return '<button type="button" class="prow' + (UI.selectedProblem === p.id ? ' is-sel' : '') + '" data-action="problem-select" data-id="' + p.id + '" data-scroll="1">' +
        '<span class="pnum pnum--' + sev[0] + '">' + problemNo(p) + '</span><span class="prow__main"><strong>' + esc(p.name) + '</strong><span>' + esc(p.place) + ' · ' + sev[1] + ' · ' + esc(p.count) + ' ' + esc(p.unit) + '</span></span>' + icon('chev') + '</button>';
    }).join('') || '<p class="muted small">Inga rapporterade problem. Klicka på kartan för att rapportera.</p>';
  }
  function selectProblem(id, fly) {
    UI.selectedProblem = id; UI.problemForm = null; UI.newArea = null; UI.addSugg = null; UI.selectedArea = null;
    if (!LMAPS.full) { render(); return; }
    refreshMapPanel(true);
    drawContent(LMAPS.full);
    const p = problems().find((x) => x.id === id);
    if (fly && p) LMAPS.full.map.flyTo(p.at, Math.max(LMAPS.full.map.getZoom(), 14), { duration: 0.6 });
  }
  function openProblemForm(at, existing) {
    UI.problemForm = { at: at, id: existing ? existing.id : null, values: existing ? Object.assign({}, existing) : { place: 'Nära ' + nearestDistrict(geoToSvg(at)), unit: 'hushåll' } };
    UI.drafts.problem = null; UI.errors.problem = {}; UI.addSugg = null; UI.newArea = null;
    if (!LMAPS.full) { render(); return; }
    refreshMapPanel(true);
    drawContent(LMAPS.full);
    const f = document.querySelector('[data-form="problem"] input[name="name"]');
    if (f) f.focus({ preventScroll: true });
  }
  function moveProblemPin(at) {
    UI.problemForm.at = at;
    const c = document.querySelector('.coords span');
    if (c) c.textContent = at[0].toFixed(4) + ', ' + at[1].toFixed(4);
    drawContent(LMAPS.full);
  }

  function leafLegend() {
    return '<div class="legend">' +
      '<span class="legend__i"><span class="pnum pnum--crit pnum--xs">1</span>Problem</span>' +
      '<span class="legend__i"><span class="upin">U</span>Uppdrag</span>' +
      '<span class="legend__i"><span class="sw" style="--c:#1076a8;--f:rgba(16,118,168,.13)"></span>Insatsområde</span>' +
      '<span class="legend__i"><span class="sq"></span>Resurs</span></div>';
  }
  function areaSuggs(a) {
    const own = (S.ownSugg && S.ownSugg[a.id]) || [];
    return a.ai.map((sg, i) => ({ s: sg, i: String(i), key: a.id + ':' + i, own: false }))
      .concat(own.map((sg, i) => ({ s: sg, i: 'c' + i, key: a.id + ':c' + i, own: true })));
  }
  function openSuggCount() { return allAreas().reduce((n, a) => n + areaSuggs(a).filter((x) => !S.decisions[x.key]).length, 0); }
  function suggForm(a) {
    const dr = UI.drafts.sugg || {};
    const err = UI.errors.sugg || {};
    return '<form class="suggform" data-form="sugg" novalidate>' +
      field('sugg', 'title', 'Åtgärd', '<input name="title" placeholder="t.ex. Öppna Rydskolan som värmestuga" value="' + esc(dr.title || '') + '">', err.title) +
      field('sugg', 'why', 'Motivering', '<textarea name="why" rows="2" placeholder="Varför behövs åtgärden?">' + esc(dr.why || '') + '</textarea>', null, true) +
      '<div class="btnrow btnrow--tight"><button type="submit" class="btn btn--primary btn--sm">Lägg till förslag</button><button type="button" class="btn btn--secondary btn--sm" data-action="sugg-cancel">Avbryt</button></div></form>';
  }

  function areaPanel() {
    if (UI.problemForm) return problemForm();
    if (UI.newArea) return newAreaForm();
    if (UI.selectedProblem && !UI.draw) {
      const p = problems().find((x) => x.id === UI.selectedProblem);
      if (p) return problemPanel(p);
    }
    if (UI.draw && UI.draw.mode === 'circle') {
      return '<div class="ap ap--hint">' + icon('circle', 'ic--xl') + '<h3>Ringa in ett område</h3><p>Markera fritt var på kartan – du är inte begränsad till stadsdelar.</p>' +
        '<ol class="hintlist"><li>Klicka i mitten av området</li><li>Klicka igen där kanten ska gå</li><li>Ange namn, typ och ansvarig</li></ol></div>';
    }
    if (UI.draw) {
      return '<div class="ap ap--hint">' + icon('pen', 'ic--xl') + '<h3>Rita ett eget område</h3><p>Kommunen är inte begränsad till befintliga stadsdelar. Klicka ut områdets hörn direkt på kartan.</p>' +
        '<ol class="hintlist"><li>Klicka för att placera minst tre hörn</li><li>Avsluta med <strong>Klar</strong>, dubbelklick eller klick på första punkten</li><li>Ange namn, typ, ansvarig och säkerhetsinstruktioner</li></ol></div>';
    }
    const a = allAreas().find((x) => x.id === UI.selectedArea);
    if (!a) return '<div class="ap ap--hint">' + icon('map', 'ic--xl') + '<h3>Välj ett insatsområde</h3><p>Klicka på ett område på kartan för att se var problemet finns, vad det är, hur det kan hanteras och vilka åtgärder som beslutats.</p></div>';
    const t = TYPES[a.type] || TYPES.annat;
    const v = a.vad;
    const pct = v.bemanning[1] ? Math.round(v.bemanning[0] / v.bemanning[1] * 100) : 0;
    const approved = areaSuggs(a).map((x) => ({ s: x.s, d: S.decisions[x.key] })).filter((x) => x.d && x.d.status === 'approved');
    return '<div class="ap">' +
      '<div class="ap__head"><div class="ap__chips"><span class="typechip" style="--tc:' + t.stroke + ';--tf:' + t.fill + ';--ti:' + t.ink + '">' + t.label + '</span>' + (a.custom ? chip('neutral', 'Eget område') : '') + '</div>' +
      '<h3 class="ap__title">' + esc(a.name) + '</h3></div>' +
      '<ol class="steps">' +
      '<li class="step"><span class="step__n">1</span><div class="step__b"><div class="step__k">Var <em>kartan</em></div><p class="step__main">' + esc(a.district) + ' · ' + esc(a.place) + '</p><p class="muted small">Ansvarig samordnare: ' + esc(a.ansvarig) + '</p></div></li>' +
      '<li class="step"><span class="step__n">2</span><div class="step__b"><div class="step__k">Vad <em>strukturerad data</em></div><dl class="facts">' +
      '<div><dt>Problem</dt><dd>' + esc(v.problem) + '</dd></div><div><dt>Omfattning</dt><dd>' + esc(v.omfattning) + '</dd></div>' +
      '<div><dt>Bemanning</dt><dd>' + (v.bemanning[1] ? v.bemanning[0] + '/' + v.bemanning[1] + ' ' + meter(pct) : 'Ej angivet') + '</dd></div>' +
      '<div><dt>Saknas</dt><dd class="' + (v.saknas ? 'txt-crit strong' : '') + '">' + v.saknas + ' personer</dd></div>' +
      '<div><dt>Resurser</dt><dd>' + esc(a.resurser) + '</dd></div></dl></div></li>' +
      '<li class="step"><span class="step__n">3</span><div class="step__b"><div class="step__k">Hur <em>åtgärdsförslag</em></div>' + areaSuggs(a).map((x) => suggestion(a, x.s, x.i, x.own)).join('') +
      (UI.addSugg === a.id ? suggForm(a) : '<button type="button" class="btn btn--secondary btn--sm addsugg" data-action="sugg-add" data-area="' + a.id + '">' + icon('plus') + 'Lägg till åtgärdsförslag</button>') +
      '<p class="muted tiny">AI:n och samordnare föreslår – kommunen beslutar. Inget genomförs automatiskt.</p></div></li>' +
      '<li class="step"><span class="step__n">4</span><div class="step__b"><div class="step__k">Beslut <em>kommunen</em></div>' +
      (approved.length ? '<ul class="decisions">' + approved.map((x) => '<li>' + icon('check') + '<div><strong>' + esc(x.s.title) + '</strong><span>Beslutad kl. ' + x.d.at + ' av Anna Sjöberg</span></div></li>').join('') + '</ul>'
        : '<p class="muted small">Inga åtgärder beslutade ännu. Godkänn eller avslå förslagen ovan.</p>') +
      '</div></li></ol>' +
      '<details class="ap__more"><summary>Ansvar, frivilliga och säkerhet</summary><dl class="facts facts--tight">' +
      '<div><dt>Ansvarig</dt><dd>' + esc(a.ansvarig) + '</dd></div><div><dt>Frivilliga</dt><dd>' + esc(a.frivilliga) + '</dd></div>' +
      '<div><dt>Uppdrag</dt><dd>' + esc(a.uppdrag) + '</dd></div><div><dt>Resurser</dt><dd>' + esc(a.resurser) + '</dd></div>' +
      '<div><dt>Säkerhet</dt><dd>' + esc(a.sakerhet) + '</dd></div></dl></details>' +
      (a.custom ? '<button type="button" class="linkbtn txt-crit" data-action="area-delete" data-id="' + a.id + '">Ta bort området</button>' : '') +
      '</div>';
  }
  function suggestion(a, s, i, own) {
    const d = S.decisions[a.id + ':' + i];
    const pick = !!a.cat; // problem: samordnaren väljer bland alternativ
    let state;
    if (d) {
      state = '<div class="sugg__state">' + (d.status === 'approved' ? chip('ok', (pick ? 'Vald kl. ' : 'Godkänd kl. ') + d.at) : chip('neutral', pick ? 'Avfärdad' : 'Avslagen')) +
        '<button type="button" class="linkbtn tiny" data-action="undecide" data-area="' + a.id + '" data-i="' + i + '">Ångra</button></div>';
    } else {
      state = '<div class="sugg__act"><button type="button" class="btn btn--primary btn--xs" data-action="decide" data-area="' + a.id + '" data-i="' + i + '" data-status="approved">' + (pick ? 'Välj' : 'Godkänn') + '</button>' +
        '<button type="button" class="btn btn--secondary btn--xs" data-action="decide" data-area="' + a.id + '" data-i="' + i + '" data-status="rejected">' + (pick ? 'Avfärda' : 'Avslå') + '</button></div>';
    }
    const tag = own ? '<span class="own-tag">' + icon('pen') + 'Eget förslag · ' + esc(s.by || 'Samordnare') + '</span>' : aiTag();
    const body = s.first
      ? '<dl class="sugg__dl"><div><dt>Första steg</dt><dd>' + esc(s.first) + '</dd></div><div><dt>Samordna med</dt><dd>' + esc(s.with) + '</dd></div><div><dt>Passar när</dt><dd>' + esc(s.when) + '</dd></div></dl>'
      : '<p class="sugg__why">' + esc(s.why) + '</p>';
    return '<div class="sugg ' + (d ? 'is-decided' : '') + (own ? ' sugg--own' : '') + '">' + tag + '<strong class="sugg__title">' + esc(s.title) + '</strong>' + body + state + '</div>';
  }
  function newAreaForm() {
    const d = UI.drafts['new-area'] || {};
    const err = UI.errors['new-area'] || {};
    const opt = (val, label, cur) => '<option value="' + val + '"' + (cur === val ? ' selected' : '') + '>' + label + '</option>';
    return '<form class="ap ap--form" data-form="new-area" novalidate>' +
      '<div class="ap__eyebrow">Nytt insatsområde · ' + (Array.isArray(UI.newArea) ? UI.newArea.length + ' hörn' : UI.newArea.kind === 'circle' ? 'inringat, radie ' + UI.newArea.radius + ' m' : UI.newArea.geo.length + ' hörn') + '</div><h3 class="ap__title">Beskriv området</h3>' +
      '<p class="muted small">Varje område kan ha en egen ansvarig samordnare, frivilliga, uppdrag, resurser och säkerhetsinstruktioner.</p>' +
      field('new-area', 'name', 'Namn', '<input name="name" placeholder="t.ex. Insatsområde D – Tannefors strand" value="' + esc(d.name || '') + '">', err.name) +
      field('new-area', 'type', 'Typ', '<select name="type">' + opt('', 'Välj typ', d.type || '') + Object.keys(TYPES).map((k) => opt(k, TYPES[k].label, d.type)).join('') + '</select>', err.type) +
      field('new-area', 'place', 'Plats eller beskrivning', '<input name="place" placeholder="t.ex. Kvarteren runt Tanneforsskolan" value="' + esc(d.place || '') + '">', err.place) +
      field('new-area', 'ansvarig', 'Ansvarig samordnare', '<select name="ansvarig">' + opt('', 'Välj ansvarig', d.ansvarig || '') + COORDINATORS.map((c) => opt(c, c, d.ansvarig)).join('') + '</select>', err.ansvarig) +
      field('new-area', 'sakerhet', 'Säkerhetsinstruktioner', '<textarea name="sakerhet" rows="3" placeholder="t.ex. Säkerhetsgenomgång på plats före insats">' + esc(d.sakerhet || '') + '</textarea>', err.sakerhet, true) +
      '<div class="btnrow"><button type="submit" class="btn btn--primary">Spara insatsområde</button><button type="button" class="btn btn--secondary" data-action="area-cancel">Avbryt</button></div></form>';
  }

  /* ------------------------------------------------------------------ */
  /* Formulär                                                             */
  /* ------------------------------------------------------------------ */
  function field(form, name, label, control, error, optional, hint) {
    return '<label class="field' + (error ? ' has-error' : '') + '"><span class="field__label">' + label + (optional ? ' <span class="muted">(valfritt)</span>' : ' <em aria-hidden="true">*</em>') + '</span>' +
      control + (hint ? '<span class="field__hint">' + hint + '</span>' : '') + (error ? '<span class="field__err">' + icon('alert') + error + '</span>' : '') + '</label>';
  }
  function readForm(form) {
    const o = {};
    Array.prototype.forEach.call(form.elements, (el) => {
      if (!el.name) return;
      if (el.type === 'checkbox') { o[el.name] = el.checked; return; }
      o[el.name] = String(el.value || '').trim();
    });
    return o;
  }
  function validate(formName, data, rules) {
    const errors = {};
    Object.keys(rules).forEach((k) => { if (!data[k]) errors[k] = rules[k]; });
    UI.errors[formName] = errors;
    return Object.keys(errors).length === 0;
  }
  function focusFirstError() {
    const el = document.querySelector('.has-error input, .has-error select, .has-error textarea');
    if (el) el.focus();
  }

  /* ------------------------------------------------------------------ */
  /* Diagram                                                              */
  /* ------------------------------------------------------------------ */
  function forecastChart() {
    const hours = ['12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '00:00'];
    const need = [30, 35, 40, 45, 45, 40, 30];
    const plan = [32, 35, 38, 35, 28, 25, 20];
    const Lx = 46, R = 620, T = 14, B = 222;
    const x = (i) => Lx + i * (R - Lx) / 6;
    const y = (v) => B - (v - 16) / 32 * (B - T);
    const line = (arr) => arr.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    let g = '';
    [16, 24, 32, 40, 48].forEach((v) => { g += '<line x1="' + Lx + '" x2="' + R + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/><text x="' + (Lx - 10) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="axis">' + v + '</text>'; });
    hours.forEach((h, i) => { g += '<text x="' + x(i) + '" y="' + (B + 22) + '" text-anchor="middle" class="axis">' + h + '</text>'; });
    const gap = need.slice(1).map((v, k) => [x(k + 1), y(v)]).concat(plan.slice(1).map((v, k) => [x(k + 1), y(v)]).reverse());
    const dots = (arr, cls, lab) => arr.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4.5" class="' + cls + '"><title>' + hours[i] + ' · ' + lab + ': ' + v + ' personer</title></circle>').join('');
    return '<svg class="chart" viewBox="0 0 640 250" role="img" aria-label="Bemanningsprognos kommande 12 timmar. Behovet stiger till 45 personer klockan 18 till 20 medan planerad bemanning sjunker till 20 vid midnatt.">' + g +
      '<polygon points="' + gap.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" class="gap"/>' +
      '<line x1="' + x(2) + '" x2="' + x(2) + '" y1="' + T + '" y2="' + B + '" class="marker"/>' +
      '<text x="' + (x(2) + 7) + '" y="' + (T + 12) + '" class="marker-label">Brist från 16:00</text>' +
      '<path d="' + line(need) + '" class="l-need"/><path d="' + line(plan) + '" class="l-plan"/>' +
      dots(need, 'd-need', 'Bemanningsbehov') + dots(plan, 'd-plan', 'Planerad bemanning') +
      '<text x="' + (x(4) + 8) + '" y="' + (y(36.5) + 4) + '" class="gap-label">17 saknas</text></svg>';
  }
  function donut(a, b) {
    const total = a + b, r = 52, c = 2 * Math.PI * r, fa = a / total * c;
    return '<svg viewBox="0 0 140 140" class="donut" role="img" aria-label="' + a + ' av ' + total + ' uppdrag har bemanning"><circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#f3c9c4" stroke-width="18"/>' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#5c8a1a" stroke-width="18" stroke-dasharray="' + fa.toFixed(1) + ' ' + (c - fa).toFixed(1) + '" transform="rotate(-90 70 70)"/>' +
      '<text x="70" y="70" text-anchor="middle" class="donut__n">' + a + '/' + total + '</text><text x="70" y="88" text-anchor="middle" class="donut__l">med bemanning</text></svg>';
  }
  function staffBar(st) {
    const pct = (n) => n / st.need * 100;
    return '<div class="sbar" role="img" aria-label="' + st.onsite + ' av ' + st.need + ' på plats, ' + st.accepted + ' accepterade, ' + st.requested + ' väntar på svar">' +
      '<span class="sbar__seg sbar__seg--on" style="width:' + pct(st.onsite) + '%"></span>' +
      '<span class="sbar__seg sbar__seg--acc" style="width:' + pct(Math.min(st.accepted, st.need - st.onsite)) + '%"></span>' +
      '<span class="sbar__seg sbar__seg--req" style="width:' + pct(Math.min(st.requested, Math.max(0, st.need - st.onsite - st.accepted))) + '%"></span></div>' +
      '<div class="sbar__legend"><span><i class="k k--on"></i>På plats ' + st.onsite + '</span><span><i class="k k--acc"></i>Accepterade ' + st.accepted + '</span><span><i class="k k--req"></i>Väntar på svar ' + st.requested + '</span><span><i class="k k--miss"></i>Saknas ' + st.missing + '</span></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Skal: sidomeny och topprad                                           */
  /* ------------------------------------------------------------------ */
  const QUEUE = [
    { id: 'anna', name: 'Anna Karlsson', src: 'AI-röstsamtal', skills: 'Logistik, samordning, B-körkort', check: 'ID-kontroll', action: 'verify' },
    { id: 'amira', name: 'Amira L.', src: 'AI-röstsamtal', skills: 'Undersköterska, arabiska', check: 'ID + bakgrundskontroll (vård)', action: 'verify' },
    { id: 'lars', name: 'Lars E.', src: 'Formulär (offline)', skills: 'Bygg, C-körkort', check: 'ID-kontroll · kontaktuppgift saknas', action: 'complement' },
    { id: 'org', name: 'Frivilliggruppen Ryd', src: 'Organisation', skills: '12 personer, 2 fordon', check: 'Kontaktperson bekräftas', action: 'verify' }
  ];
  function isVerified(id) { return id === 'anna' ? !!readSync().annaVerified : !!S.verified[id]; }
  function queueCount() { return QUEUE.filter((q) => !isVerified(q.id)).length; }

  // Huvudmenyn hålls kort. Undersidor nås via flikar högst upp i varje sektion.
  const NAV = [
    [['lagesbild', 'Lägesbild', 'grid'], ['karta', 'Geografisk lägesbild', 'map']],
    [['uppdrag', 'Uppdrag', 'clipboard'], ['frivilliga', 'Frivilliga', 'users'], ['paplats', 'På plats', 'scan', 'inskanning']],
    [['samverkan', 'Samverkan', 'share'], ['rapporter', 'Rapporter', 'chart']]
  ];
  const SUBNAV = {
    uppdrag: [['uppdrag', 'Alla uppdrag', 'uppdrag'], ['matchning', 'Matchning', 'matchning'], ['arbetsgrupper', 'Arbetsgrupper', 'arbetsgrupper'], ['buffertpool', 'Buffertpool', 'buffertpool']],
    frivilliga: [['frivilliga', 'Frivilligregister', 'frivilliga'], ['verifieringsko', 'Verifieringskö', 'verifieringsko'], ['overskott', 'Överskott', 'overskott']],
    paplats: [['inskanning', 'Inskanning', 'inskanning'], ['schema', 'Schemaläggning', 'schema'], ['historik', 'Passhistorik', 'schema/historik']],
    samverkan: [['samverkan', 'Organisationer', 'samverkan'], ['resurser', 'Resurser', 'resurser'], ['utbildningar', 'Utbildningar', 'utbildningar']]
  };
  function navBadge(k) {
    if (k === 'frivilliga' || k === 'verifieringsko') return queueCount();
    if (k === 'overskott') return S.surplus && S.surplus.approved ? 0 : 1;
    return 0;
  }
  function subnav(section, tab) {
    const list = SUBNAV[section];
    if (!list) return '';
    return '<nav class="subnav" aria-label="Undersidor">' + list.map((t) => {
      const on = t[0] === tab, b = navBadge(t[0]);
      return '<a class="subnav__i' + (on ? ' is-active' : '') + '" href="#/' + t[2] + '"' + (on ? ' aria-current="page"' : '') + '>' + t[1] + (b ? '<span class="subnav__badge">' + b + '</span>' : '') + '</a>';
    }).join('') + '</nav>';
  }

  function sidebar(active) {
    const item = (n) => {
      const k = n[0], on = active === k, badge = k === 'frivilliga' ? queueCount() : 0;
      return '<a class="nav__item' + (on ? ' is-active' : '') + '" href="#/' + (n[3] || k) + '"' + (on ? ' aria-current="page"' : '') + ' title="' + n[1] + '">' + icon(n[2]) + '<span class="nav__label">' + n[1] + '</span>' + (badge ? '<span class="nav__badge" aria-label="' + badge + ' väntar på verifiering">' + badge + '</span>' : '') + '</a>';
    };
    return '<aside class="sidebar"><a class="brand" href="#/lagesbild"><span class="brand__name">KrisKollen</span><span class="brand__short" aria-hidden="true">KK</span><span class="brand__sub">SAMBANDSPORTAL</span></a>' +
      '<nav class="nav" aria-label="Huvudmeny">' + NAV.map((g) => g.map(item).join('')).join('<span class="nav__sep" aria-hidden="true"></span>') + '</nav>' +
      '<div class="sidebar__foot">' + item(['installningar', 'Inställningar', 'gear']) +
      '<div class="demo"><button type="button" class="demo__btn" data-action="demo-toggle" aria-expanded="' + UI.demoOpen + '">' + icon('refresh') + '<span class="nav__label">Demo</span></button>' +
      (UI.demoOpen ? '<div class="demo__menu" role="menu"><a role="menuitem" href="../Frivilligportalen/index.html" target="_blank" rel="noopener">' + icon('external') + 'Öppna Frivilligportalen</a>' +
        '<button type="button" role="menuitem" data-action="reset">' + icon('refresh') + 'Återställ demo</button><p>Övningsscenario med fiktiva data.</p></div>' : '') +
      '</div></div></aside>';
  }
  function syncPill() {
    const s = readSync();
    if (s.by !== 'frivillig' || !s.updatedAt) return '';
    const txt = { requested: 'Anna K. har en ny förfrågan', accepted: 'Anna K. tackade ja', declined: 'Anna K. tackade nej', onsite: 'Anna K. är på plats', done: 'Anna K. har checkat ut', noshow: 'Anna K. – no-show', none: 'Frivilligportalen återställd' }[s.annaStatus] || '';
    return '<span class="syncpill" title="Senaste händelse från Frivilligportalen"><span class="syncpill__dot"></span>' + txt + ' · ' + hm(new Date(s.updatedAt)) + '</span>';
  }
  function topbar(p) {
    const crumbs = p.crumbs ? '<nav class="crumbs" aria-label="Brödsmulor">' + p.crumbs.map((c) => '<a href="' + c[1] + '">' + c[0] + '</a>').join('<span aria-hidden="true">/</span>') + '</nav>' : '';
    return '<header class="topbar"><div class="topbar__l">' + crumbs + '<h1 class="page-title">' + p.title + '</h1>' +
      '<p class="page-sub">' + (p.sub || 'Gemensam lägesbild · Övningsscenario · Fiktiva exempeldata') + '</p></div>' +
      '<div class="topbar__r">' + syncPill() + (p.actions || '') + (p.noCreate ? '' : '<a class="btn btn--primary" href="#/uppdrag/nytt">' + icon('plus') + 'Skapa uppdrag</a>') +
      '<div class="account" title="Inloggad som Anna Sjöberg, Samordnare"><div class="account__txt"><strong>Anna Sjöberg</strong><span>Samordnare</span></div><span class="avatar">AS</span></div></div></header>';
  }

  /* ------------------------------------------------------------------ */
  /* Sidor                                                                */
  /* ------------------------------------------------------------------ */
  function kpi(label, value, sub, href, ic, tone) {
    return '<a class="kpi' + (tone ? ' kpi--' + tone : '') + '" href="' + href + '"><span class="kpi__top"><span class="kpi__label">' + label + '</span><span class="kpi__ic">' + icon(ic) + '</span></span>' +
      '<span class="kpi__value">' + value + '</span><span class="kpi__sub">' + sub + '</span></a>';
  }
  function card(title, body, opts) {
    opts = opts || {};
    return '<section class="card ' + (opts.cls || '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '>' + (title ? '<header class="card__head"><div><h2 class="card__title">' + title + '</h2>' + (opts.sub ? '<p class="card__sub">' + opts.sub + '</p>' : '') + '</div>' + (opts.actions ? '<div class="card__actions">' + opts.actions + '</div>' : '') + '</header>' : '') + body + '</section>';
  }

  /* --- Överskottshantering --- */
  const SURPLUS_REG = 1000;
  const SURPLUS_NEED = 100;
  const SURPLUS_CATS = [
    { id: 'snabb', ic: 'bolt', name: 'Snabbinsatsreserv', desc: 'Redo att aktiveras vid nya akuta behov.', color: '#4f7db3', ai: 100, done: 'aktiveras som snabbinsatsreserv' },
    { id: 'pass', ic: 'calclock', name: 'Kommande arbetspass', desc: 'Reserveras för att avlösa aktiva frivilliga.', color: '#3f8f6b', ai: 150, done: 'bokas in för avlösning' },
    { id: 'alt', ic: 'nodes', name: 'Alternativa uppdrag', desc: 'Matchas mot resursbehov hos andra organisationer.', color: '#7b6cc6', ai: 50, done: 'matchas mot andra organisationer' },
    { id: 'utb', ic: 'cap', name: 'Utbildning och förberedelse', desc: 'Erbjuds relevanta digitala utbildningar.', color: '#c29a3d', ai: 100, done: 'får en utbildningsinbjudan' },
    { id: 'passiv', ic: 'home', name: 'Passiv reserv', desc: 'Stannar hemma och kontaktas endast vid behov.', color: '#8e98a6', ai: 500, done: 'får besked att stanna hemma' }
  ];
  const fmtN = (n) => n.toLocaleString('sv-SE');
  function surplusPlan() {
    const p = S.surplus && S.surplus.plan;
    return SURPLUS_CATS.reduce((o, c) => { o[c.id] = p && p[c.id] != null ? p[c.id] : c.ai; return o; }, {});
  }
  function surplusBody() {
    const excess = SURPLUS_REG - SURPLUS_NEED;
    const plan = surplusPlan();
    const used = SURPLUS_CATS.reduce((n, c) => n + plan[c.id], 0);
    const left = excess - used;
    const approved = S.surplus && S.surplus.approved;
    const edit = UI.surplusEdit && !approved;
    const custom = SURPLUS_CATS.some((c) => plan[c.id] !== c.ai);
    const rows = SURPLUS_CATS.map((c) => {
      const n = plan[c.id];
      const count = edit
        ? '<span class="sstep"><button type="button" data-action="surplus-step" data-id="' + c.id + '" data-d="-10" aria-label="Minska ' + c.name + ' med 10"' + (n <= 0 ? ' disabled' : '') + '>−</button><output aria-live="polite">' + fmtN(n) + '</output><button type="button" data-action="surplus-step" data-id="' + c.id + '" data-d="10" aria-label="Öka ' + c.name + ' med 10">+</button></span>'
        : '<span class="srow__n">' + fmtN(n) + '</span>';
      return '<li class="srow">' + icon(c.ic) + '<span class="srow__t"><strong>' + c.name + '</strong><span>' + c.desc + '</span></span>' + count +
        '<span class="srow__bar"><i style="width:' + Math.min(100, n / excess * 100) + '%;background:' + c.color + '"></i></span></li>';
    }).join('');
    const totalNote = left === 0 ? '' : left > 0
      ? '<span class="txt-warn small">' + fmtN(left) + ' kvar att fördela</span>'
      : '<span class="txt-crit small">' + fmtN(-left) + ' för många</span>';
    let footer;
    if (approved) {
      footer = '<div class="note note--ok">' + icon('check') + '<div><strong>Fördelningsplanen godkändes kl. ' + approved + '</strong><span>' +
        SURPLUS_CATS.map((c) => fmtN(plan[c.id]) + ' ' + c.done).join(', ').replace(/, ([^,]*)$/, ' och $1') + '. Utskicken är simulerade.</span></div></div>' +
        '<div class="btnrow btnrow--tight"><button type="button" class="btn btn--secondary btn--sm" data-action="surplus-reopen">' + icon('pen') + 'Ändra planen</button></div>';
    } else {
      footer = '<button type="button" class="btn btn--primary btn--block surplus__go" data-action="surplus-approve"' + (left === 0 ? '' : ' disabled') + '>' + icon('check') + 'Godkänn AI:s fördelningsplan</button>' +
        '<div class="btnrow btnrow--tight">' +
        (edit ? '<button type="button" class="btn btn--secondary btn--sm" data-action="surplus-edit">Klar med justering</button>' : '<button type="button" class="btn btn--secondary btn--sm" data-action="surplus-edit">' + icon('pen') + 'Justera fördelning</button>') +
        (custom ? '<button type="button" class="btn btn--ghost btn--sm" data-action="surplus-reset">' + icon('refresh') + 'Återställ AI-förslaget</button>' : '') + '</div>' +
        '<p class="muted tiny">AI:n föreslår – samordnaren beslutar. Inga besked skickas förrän planen är godkänd.</p>';
    }
    return '<div class="surplus">' +
      '<div class="surplus__side">' +
      '<div class="surplus__kpis"><div class="surplus__kpi"><span>Anmälda</span><strong>' + fmtN(SURPLUS_REG) + '</strong></div><div class="surplus__kpi"><span>Behov just nu</span><strong>' + fmtN(SURPLUS_NEED) + '</strong></div><div class="surplus__kpi surplus__kpi--warn"><span>Överskott</span><strong>' + fmtN(excess) + '</strong></div></div>' +
      '<div class="surplus__ai"><strong>' + icon('spark') + 'AI-genererad fördelningsplan</strong><p>Systemet har analyserat aktuella uppdrag, kommande arbetspass och tillgängliga kompetenser.</p></div>' +
      '<div class="surplus__total"><span>Hanterat överskott</span><span>' + totalNote + '<b>' + fmtN(used) + '/' + fmtN(excess) + '</b></span></div>' +
      footer + '</div>' +
      '<ol class="surplus__rows" aria-label="Fördelning av överskottet">' + rows + '</ol></div>';
  }
  function pageOverskott() {
    return { title: 'Överskottshantering', sub: 'Fördela frivilliga som anmält sig utöver behovet · Linköpings kommun · Exempeldata', body: surplusCard() };
  }
  function surplusCard() {
    const approved = S.surplus && S.surplus.approved;
    return card(icon('users', 'ic--title') + 'Överskottshantering', surplusBody(), {
      id: 'overskott', cls: 'card--surplus', sub: 'Linköpings kommun · Exempeldata',
      actions: approved ? chip('ok', 'Godkänd ' + approved) : chip('warn', 'Väntar på beslut')
    });
  }

  /* --- Lägesbild (dashboard) --- */
  const OMRADEN = [
    { name: 'Ryd', have: 18, need: 26, avail: 32, missing: 8 },
    { name: 'Skäggetorp', have: 12, need: 16, avail: 28, missing: 4 },
    { name: 'Centrum', have: 10, need: 12, avail: 45, missing: 2 },
    { name: 'Lambohov', have: 5, need: 9, avail: 15, missing: 4 }
  ];
  function omradenTable() {
    const rows = OMRADEN.map((o) => '<tr><th scope="row">' + o.name + '</th><td><div class="barcell"><span class="barcell__n">' + o.have + '/' + o.need + '</span>' + meter(o.have / o.need * 100, 'primary') + '</div></td><td class="num">' + o.avail + '</td><td class="num txt-crit strong">' + o.missing + '</td></tr>').join('');
    let hint;
    if (S.aiHint === 'approved') hint = '<div class="note note--ok">' + icon('check') + '<div><strong>Omfördelning beslutad</strong><span>6 frivilliga från Centrum tillfrågas om att stödja Ryd. Svar visas i Matchning.</span></div></div>';
    else if (S.aiHint === 'dismissed') hint = '<p class="muted small">AI-förslaget om omfördelning avslogs. <button type="button" class="linkbtn" data-action="ai-hint" data-v="">Visa igen</button></p>';
    else hint = '<div class="aihint">' + aiTag() + '<p><strong>Centrum har god tillgång</strong> (45 tillgängliga, 2 saknas). Omfördela 6 frivilliga med logistikkompetens till <strong>Ryd</strong>, där 8 saknas.</p>' +
      '<div class="btnrow btnrow--tight"><button type="button" class="btn btn--primary btn--sm" data-action="ai-hint" data-v="approved">Godkänn omfördelning</button><button type="button" class="btn btn--secondary btn--sm" data-action="ai-hint" data-v="dismissed">Avslå</button></div></div>';
    return '<div class="tablewrap"><table class="table"><thead><tr><th>Område</th><th>Bemanning</th><th class="num">Tillgängliga</th><th class="num">Saknas</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + hint;
  }
  // Åtgärder som kräver beslut, sorterade efter allvar: [ton, kort text, länk, knapp, lång text (rapport)]
  function todoItems(st) {
    const items = [];
    const anna = candStatus('anna');
    if (anna === 'declined' || anna === 'noshow') items.push(['crit', 'Anna K. ' + (anna === 'declined' ? 'tackade nej' : 'kom inte'), '#/buffertpool/oversvamning', 'Ersätt', 'Anna K. ' + (anna === 'declined' ? 'har tackat nej' : 'är no-show') + ' – ersätt från buffertpoolen']);
    if (!st.full) items.push(['crit', 'Översvämning: ' + st.missing + ' saknas', '#/matchning', 'Matcha', 'Översvämning saknar ' + st.missing + ' ' + (st.missing === 1 ? 'person' : 'personer') + ' på plats']);
    const waiting = ['anna', 'omar', 'sara'].filter((w) => candStatus(w) === 'accepted');
    if (waiting.length) items.push(['warn', waiting.map((w) => CAND[w].name).join(', ') + ' på väg', '#/inskanning', 'Skanna in', waiting.map((w) => CAND[w].name).join(', ') + ' har accepterat – skanna in vid ankomst']);
    items.push(['warn', 'Brist från kl. 16', '#/schema', 'Planera', 'Personalbrist väntas från kl. 16.00']);
    if (!(S.surplus && S.surplus.approved)) items.push(['warn', '900 i överskott', '#/overskott', 'Fördela', 'AI:s plan för 900 överskottsfrivilliga väntar på beslut']);
    const q = queueCount();
    if (q) items.push(['info', q + ' att verifiera', '#/verifieringsko', 'Verifiera', q + ' nya registreringar väntar på verifiering']);
    const open = openSuggCount();
    if (open) items.push(['info', open + ' förslag att besluta', '#/karta', 'Besluta', open + ' åtgärdsförslag på kartan väntar på beslut']);
    return items;
  }
  function todoCard(st) {
    const items = todoItems(st);
    const shown = UI.todoAll ? items : items.slice(0, 4);
    const more = items.length - shown.length;
    return '<section class="todo" aria-label="Att göra"><h2 class="todo__h">Att göra<span class="todo__n">' + items.length + '</span></h2><ol class="todo__list">' +
      shown.map((it) => '<li class="todo__i todo__i--' + it[0] + '" title="' + esc(it[4] || it[1]) + '"><span class="todo__dot"></span><span class="todo__t">' + it[1] + '</span><a class="btn btn--secondary btn--sm" href="' + it[2] + '">' + it[3] + '</a></li>').join('') + '</ol>' +
      (more > 0 ? '<button type="button" class="linkbtn todo__more" data-action="todo-all">+ ' + more + ' till</button>' : UI.todoAll && items.length > 4 ? '<button type="button" class="linkbtn todo__more" data-action="todo-all">Visa färre</button>' : '') +
      '</section>';
  }
  function pageDashboard() {
    const st = staffing();
    const ms = missions();
    const prio = { oversvamning: ['crit', 'P1'], forsorjning: ['warn', 'P2'], information: ['info', 'P3'] };
    const missionRows = ['oversvamning', 'forsorjning', 'information'].map((id) => ms.find((m) => m.id === id)).filter(Boolean).map((m) => {
      const missing = Math.max(0, m.need - m.onsite);
      return '<a class="drow" href="#/uppdrag/' + m.id + '" title="' + esc(m.name + ' · ' + m.place + ' · ' + m.time) + '"><span class="drow__prio drow__prio--' + prio[m.id][0] + '">' + prio[m.id][1] + '</span>' +
        '<strong class="drow__name">' + m.name + '</strong>' +
        '<span class="drow__staff"><b class="' + (missing ? 'txt-crit' : 'txt-ok') + '">' + m.onsite + '/' + m.need + '</b>' + meter(m.onsite / m.need * 100, missing ? 'primary' : 'ok') + '</span></a>';
    }).join('');
    const map = LEAF ? '<div class="lmap lmap--dash" data-lmap="dash"></div>' : '<a class="dmapfallback" href="#/karta" aria-label="Öppna kartan">' + mapSvg('dash') + '</a>';
    const kpiTone = (label, value, href, ic, tone, filter) => '<a class="kpi kpi--mini' + (tone ? ' kpi--' + tone : '') + '" href="' + href + '"' + (filter ? ' data-action="set-filter" data-filter="' + filter + '"' : '') + '><span class="kpi__top"><span class="kpi__label">' + label + '</span><span class="kpi__ic">' + icon(ic) + '</span></span><span class="kpi__value">' + value + '</span></a>';
    const body =
      '<div class="kpis">' +
      kpiTone('Aktiva uppdrag', activeCount(), '#/uppdrag', 'clipboard') +
      kpiTone('Obemannade', unmannedCount(), '#/uppdrag', 'alert', 'warn', 'obemannade') +
      kpiTone('Tillgängliga frivilliga', 38, '#/frivilliga', 'users') +
      kpiTone('Kritiska behov', 3, '#/uppdrag', 'alert', 'crit', 'hog') +
      '</div>' +
      '<div class="dash">' +
      '<section class="card dash__map"><header class="card__head"><h2 class="card__title">Karta</h2><a class="btn btn--secondary btn--sm" href="#/karta">Öppna' + icon('chev') + '</a></header>' + map + '</section>' +
      '<div class="dash__side">' + todoCard(st) +
      card('Uppdrag', '<div class="dlist">' + missionRows + '</div>', { actions: '<a class="linkbtn" href="#/uppdrag">Alla ' + activeCount() + '</a>' }) +
      '</div></div>';
    return { title: 'Lägesbild', sub: 'Övningsscenario · Fiktiva data', body: body, actions: '<button type="button" class="btn btn--ghost" data-action="gen-report">' + icon('spark') + 'Rapport</button>' };
  }

  /* --- Geografisk lägesbild --- */
  const HIST_BASE = { Ryd: { reg: 85, act: 18, miss: 8 }, Skäggetorp: { reg: 65, act: 12, miss: 4 }, Centrum: { reg: 72, act: 10, miss: 2 }, Lambohov: { reg: 48, act: 5, miss: 4 } };
  const HIST_POS = { Ryd: [205, 318], Skäggetorp: [258, 172], Centrum: [440, 268], Lambohov: [318, 432] };
  const HIST_DATES = ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'];
  const HIST_TIMES = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];
  function histData(date, time) {
    const p = date.split('-').map(Number);
    const dayDiff = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(2026, 10, 25)) / 864e5);
    const hour = parseInt(time, 10);
    const hf = { 6: 0.4, 9: 0.75, 12: 1, 15: 1.2, 18: 1.4, 21: 1.05 }[hour] || 1;
    const isBase = dayDiff === 0 && hour === 12;
    return Object.keys(HIST_BASE).map((name, idx) => {
      const b = HIST_BASE[name];
      const r1 = seeded(dayDiff * 31 + hour * 7 + idx * 13 + 1);
      const r2 = seeded(dayDiff * 17 + hour * 3 + idx * 29 + 5);
      const reg = Math.max(10, b.reg + dayDiff * (2 + (idx % 2)));
      const act = isBase ? b.act : Math.max(1, Math.round(b.act * hf * (0.8 + r1 * 0.4)));
      const miss = isBase ? b.miss : Math.max(0, Math.round(b.miss * (hf >= 1 ? hf : 0.6) * (0.6 + r2 * 0.8)));
      return { name: name, reg: reg, act: act, miss: miss };
    });
  }
  function histView() {
    const h = UI.hist;
    const rows = histData(h.date, h.time);
    const shown = h.area === 'Hela kommunen' ? rows : rows.filter((r) => r.name === h.area);
    const sum = (k) => shown.reduce((a, r) => a + r[k], 0);
    const opt = (v, cur, label) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + (label || v) + '</option>';
    let circles = '';
    rows.forEach((r) => {
      const pos = HIST_POS[r.name];
      const ratio = r.miss / Math.max(1, r.act + r.miss);
      const col = ratio > 0.35 ? '#b3261e' : ratio > 0.2 ? '#c27a12' : '#4f7a3a';
      const dim = h.area !== 'Hela kommunen' && h.area !== r.name;
      const halo = 18 + Math.sqrt(r.reg) * 2.2, core = 6 + Math.sqrt(r.act) * 2;
      circles += '<g class="hcircle' + (dim ? ' is-dim' : '') + (h.area === r.name ? ' is-on' : '') + '" data-action="hist-area" data-area="' + r.name + '" tabindex="0" role="button" aria-label="' + r.name + ': ' + r.act + ' aktiva, ' + r.miss + ' saknas">' +
        '<circle cx="' + pos[0] + '" cy="' + pos[1] + '" r="' + halo.toFixed(1) + '" fill="' + col + '" fill-opacity=".16"/>' +
        '<circle cx="' + pos[0] + '" cy="' + pos[1] + '" r="' + core.toFixed(1) + '" fill="' + col + '"/>' +
        '<text x="' + pos[0] + '" y="' + (pos[1] - halo - 8).toFixed(1) + '" text-anchor="middle" class="hlabel">' + r.name + '</text>' +
        '<text x="' + pos[0] + '" y="' + (pos[1] + 4) + '" text-anchor="middle" class="hnum">' + r.act + '</text></g>';
    });
    const svg = '<svg class="mapsvg mapsvg--hist" viewBox="' + MAP_VB + '" role="img" aria-label="Historisk lägesbild per område">' + BASEMAP + circles + '</svg>';
    const table = '<table class="table"><thead><tr><th>Område</th><th class="num">Registrerade</th><th class="num">Aktiva</th><th class="num">Saknas</th></tr></thead><tbody>' +
      rows.map((r) => '<tr class="' + (h.area === r.name ? 'is-sel' : '') + (h.area !== 'Hela kommunen' && h.area !== r.name ? ' is-dim' : '') + '"><th scope="row">' + r.name + '</th><td class="num">' + r.reg + '</td><td class="num">' + r.act + '</td><td class="num ' + (r.miss ? 'txt-crit strong' : '') + '">' + r.miss + '</td></tr>').join('') +
      '</tbody></table>';
    return card('Historisk lägesbild',
      '<form class="histbar" data-form="hist" onsubmit="return false">' +
      '<label class="field"><span class="field__label">Datum</span><select name="date" data-hist>' + HIST_DATES.map((d) => opt(d, h.date)).join('') + '</select></label>' +
      '<label class="field"><span class="field__label">Klockslag</span><select name="time" data-hist>' + HIST_TIMES.map((t) => opt(t, h.time)).join('') + '</select></label>' +
      '<label class="field"><span class="field__label">Geografiskt område</span><select name="area" data-hist>' + ['Hela kommunen'].concat(Object.keys(HIST_BASE)).map((a) => opt(a, h.area)).join('') + '</select></label></form>' +
      '<h3 class="subhead">Lägesbild – ' + h.date + ', kl. ' + h.time + (h.area !== 'Hela kommunen' ? ' · ' + h.area : '') + '</h3>' +
      '<div class="stats3 stats3--kpi"><div><span>Registrerade frivilliga</span><span class="big">' + sum('reg') + '</span></div><div><span>Aktiva frivilliga</span><span class="big">' + sum('act') + '</span></div><div><span>Personalbrist</span><span class="big txt-crit">' + sum('miss') + '</span></div></div>' +
      '<div class="histgrid"><div class="map">' + svg + '<div class="map__foot"><span class="muted tiny">Cirkelns storlek = registrerade, punkten = aktiva. Färg visar andel brist. Klicka på ett område för att filtrera.</span></div></div>' +
      '<div><h3 class="subhead">Områdesstatistik</h3>' + table + '<p class="muted tiny">Interaktivt designförslag med fiktiva data och schematisk karta.</p></div></div>',
      { sub: 'Se hur läget såg ut vid en viss tidpunkt – underlag för uppföljning och lärande', actions: '<a class="btn btn--secondary btn--sm" href="#/karta">Till aktuell lägesbild</a>' });
  }
  function pageKarta(tab) {
    const hist = tab === 'historik';
    const tabs = '<div class="tabs" role="tablist"><a role="tab" class="tab' + (!hist ? ' is-active' : '') + '" href="#/karta" aria-selected="' + !hist + '">Aktuell lägesbild</a><a role="tab" class="tab' + (hist ? ' is-active' : '') + '" href="#/karta/historik" aria-selected="' + hist + '">' + icon('history') + 'Historisk lägesbild</a></div>';
    if (hist) return { title: 'Geografisk lägesbild', sub: 'Historisk lägesbild · Övningsscenario · Fiktiva exempeldata', body: tabs + histView() };
    const body = tabs + card('', mapBlock('full'), { cls: 'card--flush' }) +
      card('Rapporterade problem', '<div class="plist" id="problem-rows">' + problemRows() + '</div>', { actions: LEAF ? '<button type="button" class="btn btn--secondary btn--sm" data-action="problem-new">' + icon('plus') + 'Rapportera problem</button>' : '' }) +
      card('Insatsområden', '<div class="tablewrap"><table class="table"><thead><tr><th>Namn</th><th>Typ</th><th>Område</th><th>Bemanning</th><th>Saknas</th><th>Beslutade åtgärder</th><th>Ansvarig</th></tr></thead><tbody id="area-rows">' + areaTableRows() + '</tbody></table></div>',
        { sub: 'Rita eller ringa in egna områden på kartan – varje område har egen ansvarig, frivilliga, uppdrag, resurser och säkerhetsinstruktioner.' }) +
      card('Områdesöversikt', omradenTable(), { sub: 'Jämför stadsdelar för att se var resurser behövs mest · Linköpings kommun – exempeldata' });
    return { title: 'Geografisk lägesbild', sub: 'Var finns problemen · vad är de · hur kan de hanteras · vilka åtgärder beslutas', body: body };
  }
  function areaTableRows() {
    return allAreas().map((a) => {
      const t = TYPES[a.type] || TYPES.annat;
      const all = areaSuggs(a);
      const n = all.filter((x) => { const d = S.decisions[x.key]; return d && d.status === 'approved'; }).length;
      return '<tr class="clickable' + (UI.selectedArea === a.id ? ' is-sel' : '') + '" data-action="select-area" data-id="' + a.id + '" data-scroll="1"><th scope="row"><span class="sw sw--inline" style="--c:' + t.stroke + ';--f:' + t.fill + '"></span>' + esc(a.name) + '</th><td>' + t.label + '</td><td>' + esc(a.district) + '</td><td>' + (a.vad.bemanning[1] ? a.vad.bemanning[0] + '/' + a.vad.bemanning[1] : '–') + '</td><td class="' + (a.vad.saknas ? 'txt-crit strong' : '') + '">' + a.vad.saknas + '</td><td>' + n + ' av ' + all.length + '</td><td>' + esc(a.ansvarig) + '</td></tr>';
    }).join('');
  }

  /* --- Uppdrag --- */
  function pageUppdrag() {
    const ms = missions();
    const f = S.missionFilter;
    const filt = ms.filter((m) => f === 'alla' || (f === 'hog' && m.prio === 'hog') || (f === 'obemannade' && m.onsite === 0) || (f === 'delvis' && m.onsite > 0 && m.onsite < m.need));
    const fchip = (k, l, n) => '<button type="button" class="fchip' + (f === k ? ' is-on' : '') + '" data-action="set-filter" data-filter="' + k + '" aria-pressed="' + (f === k) + '">' + l + ' <span class="fchip__n">' + n + '</span></button>';
    const rows = filt.map((m) => {
      const s = missionState(m);
      return '<tr class="clickable" data-go="#/uppdrag/' + m.id + '"><th scope="row"><a href="#/uppdrag/' + m.id + '" class="rowlink">' + esc(m.name) + '</a><span class="muted small block">' + esc(m.place) + (m.isNew ? ' · <span class="txt-primary">Nytt</span>' : '') + '</span></th><td>' + esc(m.skill) + '</td><td>' + esc(m.time) + '</td>' +
        '<td><div class="barcell"><span class="barcell__n">' + m.onsite + '/' + m.need + '</span>' + meter(m.onsite / m.need * 100, s[0] === 'ok' ? 'ok' : 'primary') + '</div>' + (m.accepted ? '<span class="muted tiny">' + m.accepted + ' accepterade, ej på plats</span>' : '') + '</td>' +
        '<td>' + chip(s[0], s[1]) + '</td><td>' + chip(PRIO[m.prio][0], PRIO[m.prio][1]) + '</td><td class="chevcell">' + icon('chev') + '</td></tr>';
    }).join('');
    const body =
      '<div class="kpis kpis--sm">' + kpi('Aktiva uppdrag', activeCount(), 'Pågående insatser', '#/uppdrag', 'clipboard') + kpi('Hög prioritet', ms.filter((m) => m.prio === 'hog').length, 'Liv och hälsa, samhällsviktigt', '#/uppdrag', 'alert') +
      kpi('Obemannade', unmannedCount(), 'Ingen på plats', '#/uppdrag', 'users') + kpi('Fullbemannade', ms.filter((m) => m.onsite >= m.need).length, 'Alla inskannade', '#/uppdrag', 'check') + '</div>' +
      card('Prioriterade uppdrag',
        '<div class="filters">' + fchip('alla', 'Alla', ms.length) + fchip('hog', 'Hög prioritet', ms.filter((m) => m.prio === 'hog').length) + fchip('obemannade', 'Obemannade', ms.filter((m) => m.onsite === 0).length) + fchip('delvis', 'Delvis bemannade', ms.filter((m) => m.onsite > 0 && m.onsite < m.need).length) + '</div>' +
        (filt.length ? '<div class="tablewrap"><table class="table table--rows"><thead><tr><th>Uppdrag och plats</th><th>Kompetens</th><th>Tid</th><th>Bemanning</th><th>Status</th><th>Prioritet</th><th><span class="sr">Öppna</span></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty">' + icon('clipboard', 'ic--xl') + '<p>Inga uppdrag matchar filtret.</p></div>') +
        '<p class="muted tiny">Visar ' + filt.length + ' av ' + activeCount() + ' aktiva uppdrag · Övningsscenario</p>',
        { sub: 'Planera, prioritera och följ pågående insatser.' });
    return { title: 'Uppdrag', body: body };
  }
  function personRow(r) {
    const m = ST[r.status];
    let action = '';
    if (r.id === 'anna' || r.id === 'omar' || r.id === 'sara') {
      if (r.status === 'suggested') action = '<a class="btn btn--secondary btn--sm" href="#/matchning/' + r.id + '/granska">Skicka förfrågan</a>';
      else if (r.status === 'requested') action = '<button type="button" class="btn btn--secondary btn--sm" data-action="sim-accept" data-who="' + r.id + '">Simulera svar</button>';
      else if (r.status === 'accepted') action = '<a class="btn btn--primary btn--sm" href="#/inskanning/' + r.id + '/verifiera">Skanna in</a>';
      else if (r.status === 'declined' || r.status === 'noshow') action = '<a class="btn btn--secondary btn--sm" href="#/buffertpool/oversvamning">Ersätt</a>';
    }
    const note = r.status === 'onsite' ? 'Inskannad ' + r.time : m.note;
    return '<div class="prow"><span class="avatar avatar--sm avatar--soft">' + r.name.split(' ').map((w) => w[0]).join('').replace('.', '') + '</span><div class="prow__who"><strong>' + r.name + '</strong><span class="muted small">' + r.skill + '</span></div>' +
      '<div class="prow__st">' + stChip(r.status) + '</div><div class="prow__note muted small">' + note + '</div><div class="prow__act">' + action + '</div></div>';
  }
  function pageOversvamning() {
    const st = staffing();
    const anna = candStatus('anna');
    let alert = '';
    const lost = st.crew.filter((r) => r.status === 'declined' || r.status === 'noshow');
    lost.forEach((r) => {
      const txt = r.status === 'declined' ? r.name + ' har tackat nej till uppdragsförfrågan.' : r.name + ' har accepterat men inte anlänt. Utebliven närvaro är kontrollerad och markerad.';
      alert += '<div class="banner banner--crit">' + icon('alert') + '<div><strong>' + (r.status === 'declined' ? 'Tackat nej' : 'No-show') + ' – ' + r.name + '</strong><span>' + txt + ' ' + st.onsite + ' av 4 på plats · 1 ' + (r.skill.indexOf('Transport') === 0 ? 'transportplats' : 'logistikplats') + ' behöver ersättas. Den tidigare tilldelningen avslutas innan en ersättare får förfrågan. Bemanningen förändras inte förrän ersättaren är inskannad.</span></div><a class="btn btn--primary btn--sm" href="#/buffertpool/oversvamning">Öppna buffertpool</a></div>';
    });
    if (st.full) alert += '<div class="banner banner--ok">' + icon('check') + '<div><strong>Fullbemannat</strong><span>Alla fyra är inskannade på rätt plats.</span></div></div>';
    const title = st.full ? 'Översvämning – Fullbemannat' : 'Översvämning – Uppdragsdetaljer';
    const body = alert +
      card('Faktisk bemanning: ' + st.onsite + '/4 på plats',
        '<p class="lead">' + st.accepted + ' accepterade, ej på plats · ' + st.requested + ' väntar på svar · ' + st.missing + ' saknas på plats</p>' + staffBar(st),
        { cls: 'card--hero', actions: chip(st.full ? 'ok' : st.onsite ? 'warn' : 'crit', st.full ? 'Fullbemannat' : st.onsite ? 'Delvis bemannat' : 'Obemannat') }) +
      card('Personal', '<div class="plist">' + st.crew.map(personRow).join('') + '</div>' +
        '<div class="btnrow"><a class="btn btn--primary" href="#/inskanning">' + icon('scan') + 'Inskanning</a><a class="btn btn--secondary" href="#/buffertpool/oversvamning">' + icon('layers') + (st.full ? 'Visa buffertpool' : 'Buffertpool · 2 reserver') + '</a><a class="btn btn--secondary" href="#/schema">' + icon('calendar') + 'Schema</a>' + (st.full ? '' : '<a class="btn btn--ghost" href="#/matchning">Hitta fler frivilliga</a>') + '</div>',
        { sub: 'Bemanning bekräftas först genom inskanning på tilldelad plats.' }) +
      '<div class="grid-2">' + card('Säkerhet och krav', '<dl class="facts"><div><dt>Platsansvarig</dt><dd>Kommunens samordnare · säkerhetsgenomgång före insats</dd></div><div><dt>Krav</dt><dd>Logistik och svenska</dd></div><div><dt>Risker</dt><dd>Halkrisk och stress. Följ ansvarigs instruktioner.</dd></div></dl><p class="muted small">Fullbemannat först vid inskanning på rätt plats.</p>') +
      card('Uppdrag', '<dl class="facts"><div><dt>Plats</dt><dd>Ryd centrum – huvudentrén</dd></div><div><dt>Tid</dt><dd>18:00–22:00</dd></div><div><dt>Uppgift</dt><dd>Stödja logistiken och vägleda boende enligt platsansvarigs instruktioner.</dd></div><div><dt>Insatsområde</dt><dd><a href="#/karta" data-action="select-area" data-id="A" data-nav="#/karta">Insatsområde A · Evakuering</a></dd></div></dl>') + '</div>';
    void anna;
    return { title: title, sub: 'Ryd centrum · Hög prioritet · 18:00–22:00 · Fiktiva exempeldata', crumbs: [['Uppdrag', '#/uppdrag']], body: body };
  }
  function pageMissionGeneric(id) {
    const m = missions().find((x) => x.id === id);
    if (!m) return pageNotFound();
    const s = missionState(m);
    const st = { need: m.need, onsite: m.onsite, accepted: m.accepted, requested: 0, missing: m.need - m.onsite };
    const body = card('Faktisk bemanning: ' + m.onsite + '/' + m.need + ' på plats', '<p class="lead">' + m.accepted + ' accepterade, ej på plats · ' + st.missing + ' saknas på plats</p>' + staffBar(st), { cls: 'card--hero', actions: chip(s[0], s[1]) }) +
      '<div class="grid-2">' + card('Uppdrag', '<dl class="facts"><div><dt>Plats</dt><dd>' + esc(m.place) + '</dd></div><div><dt>Tid</dt><dd>' + esc(m.time) + '</dd></div><div><dt>Kompetens</dt><dd>' + esc(m.skill) + '</dd></div><div><dt>Prioritet</dt><dd>' + chip(PRIO[m.prio][0], PRIO[m.prio][1]) + '</dd></div>' + (m.desc ? '<div><dt>Beskrivning</dt><dd>' + esc(m.desc) + '</dd></div>' : '') + (m.risk ? '<div><dt>Risker</dt><dd>' + esc(m.risk) + '</dd></div>' : '') + (m.ansvarig ? '<div><dt>Ansvarig</dt><dd>' + esc(m.ansvarig) + '</dd></div>' : '') + '</dl>') +
      card('Nästa steg', '<p>' + (m.onsite >= m.need ? 'Uppdraget är fullbemannat. Följ upp pass och avlösning i schemat.' : 'Identifiera och granska lämpliga frivilliga. Bemanningen bekräftas först vid inskanning.') + '</p><div class="btnrow"><a class="btn btn--primary" href="#/matchning">Hitta frivilliga</a><a class="btn btn--secondary" href="#/arbetsgrupper">Skapa arbetsgrupp med AI</a></div><p class="muted tiny">Detaljerad personalvy finns för Översvämning i prototypen.</p>') + '</div>';
    return { title: esc(m.name) + ' – Uppdragsdetaljer', sub: esc(m.place) + ' · ' + PRIO[m.prio][1] + ' prioritet · ' + esc(m.time) + ' · Fiktiva exempeldata', crumbs: [['Uppdrag', '#/uppdrag']], body: body };
  }

  /* --- Skapa uppdrag (fälten fylls i av användaren) --- */
  const MISSION_RULES = { name: 'Ange ett uppdragsnamn', prio: 'Välj prioritet', need: 'Ange hur många personer som behövs', place: 'Ange plats', from: 'Ange starttid', to: 'Ange sluttid', ansvarig: 'Ange ansvarig', skill: 'Ange kompetenskrav', desc: 'Beskriv uppgiften' };
  function pageNytt() {
    const d = UI.drafts.mission || S.draft || {};
    const e = UI.errors.mission || {};
    const opt = (v, l) => '<option value="' + v + '"' + (d.prio === v ? ' selected' : '') + '>' + l + '</option>';
    const aopt = (v, l) => '<option value="' + v + '"' + (d.area === v ? ' selected' : '') + '>' + l + '</option>';
    const errCount = Object.keys(e).length;
    const body = '<div class="stepper"><span class="stepper__i is-on">1 Uppgifter</span><span class="stepper__line"></span><span class="stepper__i">2 Granska och skapa</span></div>' +
      (errCount ? '<div class="banner banner--crit" role="alert">' + icon('alert') + '<div><strong>' + errCount + ' ' + (errCount === 1 ? 'fält behöver' : 'fält behöver') + ' fyllas i</strong><span>Kontrollera de markerade fälten nedan.</span></div></div>' : '') +
      card('Grunduppgifter', '<form class="form" data-form="mission" novalidate><div class="formgrid">' +
        field('mission', 'name', 'Uppdragsnamn', '<input name="name" placeholder="t.ex. Utdelning av dricksvatten" value="' + esc(d.name || '') + '">', e.name) +
        field('mission', 'prio', 'Prioritet', '<select name="prio">' + opt('', 'Välj prioritet') + opt('hog', 'Hög – liv och hälsa') + opt('normal', 'Normal – samhällsviktigt') + opt('lag', 'Låg – stöd och service') + '</select>', e.prio) +
        field('mission', 'need', 'Antal personer som behövs', '<input name="need" type="number" min="1" max="50" inputmode="numeric" placeholder="t.ex. 4" value="' + esc(d.need || '') + '">', e.need) +
        field('mission', 'place', 'Plats / inställelseplats', '<input name="place" placeholder="t.ex. Ryd centrum – huvudentrén" value="' + esc(d.place || '') + '">', e.place) +
        '<div class="field-pair">' + field('mission', 'from', 'Från', '<input name="from" type="time" value="' + esc(d.from || '') + '">', e.from) + field('mission', 'to', 'Till', '<input name="to" type="time" value="' + esc(d.to || '') + '">', e.to) + '</div>' +
        field('mission', 'ansvarig', 'Platsansvarig', '<input name="ansvarig" placeholder="t.ex. Kommunens platsansvarige" value="' + esc(d.ansvarig || '') + '">', e.ansvarig) +
        field('mission', 'skill', 'Kompetenskrav', '<input name="skill" placeholder="t.ex. Logistik och svenska" value="' + esc(d.skill || '') + '">', e.skill) +
        field('mission', 'area', 'Insatsområde', '<select name="area">' + aopt('', 'Inget insatsområde') + allAreas().map((a) => aopt(a.id, a.name + ' · ' + (TYPES[a.type] || TYPES.annat).label)).join('') + '</select>', e.area, true) +
        field('mission', 'desc', 'Beskrivning av uppgiften', '<textarea name="desc" rows="3" placeholder="t.ex. Dela ut vatten till boende">' + esc(d.desc || '') + '</textarea>', e.desc) +
        field('mission', 'risk', 'Risker och säkerhet', '<textarea name="risk" rows="3" placeholder="t.ex. Halkrisk. Säkerhetsgenomgång på plats.">' + esc(d.risk || '') + '</textarea>', e.risk, true) +
        '</div><p class="muted small">' + icon('alert', 'ic--inline') + 'Bemanning bekräftas först genom inskanning på tilldelad plats.</p>' +
        '<div class="btnrow"><a class="btn btn--secondary" href="#/uppdrag" data-action="mission-cancel">Avbryt</a><button type="submit" class="btn btn--primary">Granska uppdrag' + icon('chev') + '</button></div></form>',
        { sub: 'Fält markerade med * är obligatoriska.' });
    return { title: 'Skapa nytt uppdrag', sub: 'Steg 1 av 2 · Fyll i uppdragets uppgifter', crumbs: [['Uppdrag', '#/uppdrag']], noCreate: true, body: body };
  }
  function pageNyttGranska() {
    const d = S.draft;
    if (!d) return pageNytt();
    const pr = PRIO[d.prio] || PRIO.normal;
    const area = allAreas().find((a) => a.id === d.area);
    const body = '<div class="stepper"><span class="stepper__i is-done">' + icon('check') + 'Uppgifter</span><span class="stepper__line"></span><span class="stepper__i is-on">2 Granska och skapa</span></div>' +
      card(esc(d.name), '<div class="chips">' + chip(pr[0], pr[1] + ' prioritet') + chip('neutral', esc(d.need) + ' personer behövs') + '</div>' +
        '<dl class="facts facts--wide"><div><dt>Plats</dt><dd>' + esc(d.place) + ' · ' + esc(d.from) + '–' + esc(d.to) + '</dd></div><div><dt>Ansvarig</dt><dd>' + esc(d.ansvarig) + '</dd></div><div><dt>Kompetens</dt><dd>' + esc(d.skill) + '</dd></div>' +
        (area ? '<div><dt>Insatsområde</dt><dd>' + esc(area.name) + '</dd></div>' : '') + '<div><dt>Beskrivning</dt><dd>' + esc(d.desc) + '</dd></div>' + (d.risk ? '<div><dt>Risker</dt><dd>' + esc(d.risk) + '</dd></div>' : '') + '</dl>' +
        '<div class="note">' + icon('alert') + '<div><strong>Ingen bemanning är ännu bekräftad.</strong><span>Efter publicering kan du matcha frivilliga mot uppdraget.</span></div></div>' +
        '<div class="btnrow"><a class="btn btn--secondary" href="#/uppdrag/nytt">' + icon('back') + 'Ändra uppgifter</a><button type="button" class="btn btn--primary" data-action="mission-create">Skapa uppdrag</button></div>',
        { sub: 'Kontrollera uppgifterna innan uppdraget publiceras.' });
    return { title: 'Granska nytt uppdrag', sub: 'Steg 2 av 2 · Kontrollera uppgifterna innan uppdraget publiceras', crumbs: [['Uppdrag', '#/uppdrag'], ['Skapa nytt uppdrag', '#/uppdrag/nytt']], noCreate: true, body: body };
  }
  function pageNyttKlart() {
    const m = S.created[0];
    if (!m) return pageUppdrag();
    const pr = PRIO[m.prio] || PRIO.normal;
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--ok">' + icon('check') + '</div><h2 class="flow__h">' + esc(m.name) + '</h2><div class="chips">' + chip('crit', 'Obemannat') + chip(pr[0], pr[1] + ' prioritet') + '</div>' +
      '<p class="flow__big">0 av ' + m.need + ' på plats</p><p class="muted">0 accepterade · 0 väntar på svar · ' + m.need + ' platser återstår</p><p>' + esc(m.place) + ' · ' + esc(m.time) + '</p>' +
      '<div class="note">' + icon('spark') + '<div><strong>Nästa steg</strong><span>Identifiera och granska lämpliga frivilliga.</span></div></div>' +
      '<div class="btnrow"><a class="btn btn--secondary" href="#/uppdrag">Tillbaka till uppdragslistan</a><a class="btn btn--primary" href="#/matchning">Visa matchningsöversikt</a><a class="btn btn--ghost" href="#/arbetsgrupper">Skapa arbetsgrupp med AI</a></div>') + '</div>';
    return { title: 'Uppdrag skapat', sub: 'Övningsscenario · Simulerad publicering', crumbs: [['Uppdrag', '#/uppdrag']], body: body };
  }

  /* --- Frivilliga --- */
  const VOLS = [
    { id: 'anna', name: 'Anna K.', skills: 'Logistik · Samordning', avail: 'Tillgänglig idag', org: 'Frivilliggruppen', now: false, nisch: false },
    { id: 'omar', name: 'Omar H.', skills: 'Transport · B-körkort', avail: 'Tillgänglig nu', org: 'Transportgruppen', now: true, nisch: false },
    { id: 'elin', name: 'Elin S.', skills: 'Första hjälpen · Krisstöd', avail: 'Tillgänglig idag', org: 'Hjälpnätverket', now: false, nisch: true },
    { id: 'johan', name: 'Johan L.', skills: 'Kommunikation · Radio', avail: 'Från kl. 16.00', org: 'Sambandsgruppen', now: false, nisch: true },
    { id: 'sara', name: 'Sara N.', skills: 'Logistik · Lagerhantering', avail: 'Tillgänglig nu', org: 'Frivilliggruppen', now: true, nisch: false },
    { id: 'mikael', name: 'Mikael B.', skills: 'Transport · B-körkort', avail: 'Tillgänglig idag', org: 'Transportgruppen', now: false, nisch: false }
  ];
  function volStatus(id) {
    if (id === 'anna' || id === 'omar') return candStatus(id);
    if (id === 'sara') return S.sara === 'buffer' ? 'buffer' : S.sara;
    if (id === 'mikael') return S.mikael === 'buffer' ? 'buffer' : S.mikael;
    return null;
  }
  function pageFrivilliga() {
    const qc = queueCount();
    const rows = VOLS.map((v) => {
      const s = volStatus(v.id);
      const statusCell = s && s !== 'buffer' && s !== 'suggested' ? stChip(s) : s === 'buffer' ? chip('neutral', 'Reserv') : '<span class="muted small">–</span>';
      return '<tr data-vol data-now="' + v.now + '" data-nisch="' + v.nisch + '" data-q="' + esc((v.name + ' ' + v.skills + ' ' + v.org).toLowerCase()) + '"' + (v.id === 'anna' ? ' class="clickable" data-go="#/frivilliga/anna"' : '') + '>' +
        '<th scope="row">' + (v.id === 'anna' ? '<a class="rowlink" href="#/frivilliga/anna">' + v.name + '</a>' : v.name) + '</th><td>' + v.skills + '</td><td>' + (v.nisch ? chip('info', 'Nisch') : chip('neutral', 'Allmän')) + '</td><td><span class="' + (v.now ? 'txt-ok strong' : '') + '">' + v.avail + '</span></td><td>' + v.org + '</td><td>' + statusCell + '</td></tr>';
    }).join('');
    const fchip = (k, l) => '<button type="button" class="fchip' + (UI.volFilter === k ? ' is-on' : '') + '" data-action="vol-filter" data-filter="' + k + '" aria-pressed="' + (UI.volFilter === k) + '">' + l + '</button>';
    const body = '<div class="kpis kpis--sm">' + kpi('Tillgängliga frivilliga', 38, 'Redo att hjälpa', '#/frivilliga', 'users') + kpi('Tillgängliga nu', 14, 'Kan inställa sig direkt', '#/frivilliga', 'clock') +
      kpi('Väntar på verifiering', qc, 'Självrapporterade uppgifter', '#/verifieringsko', 'shield', qc ? 'warn' : '') + kpi('Organisationer', 5, 'Anslutna i samverkan', '#/samverkan', 'share') + '</div>' +
      card('Frivilligöversikt', '<div class="filters"><label class="search">' + icon('search') + '<input type="search" placeholder="Sök namn, kompetens eller organisation" data-vol-search value="' + esc(UI.volQuery) + '" aria-label="Sök frivilliga"></label>' + fchip('alla', 'Alla') + fchip('nu', 'Tillgänglig nu') + fchip('nisch', 'Nischkompetens') + fchip('allman', 'Allmän kompetens') + '</div>' +
        '<p class="muted small">' + icon('spark', 'ic--inline') + 'AI delar in frivilliga i kompetenskategorier: <strong>nisch</strong> (t.ex. första hjälpen, tolk, radio) sparas till uppdrag som kräver dem, <strong>allmän</strong> (t.ex. logistik, transport) kan matchas brett.</p>' +
        '<div class="tablewrap"><table class="table table--rows"><thead><tr><th>Namn</th><th>Kompetenser</th><th>Kategori <span class="muted tiny">(AI)</span></th><th>Tillgänglighet</th><th>Organisation</th><th>Aktuellt uppdrag</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="empty" data-vol-empty hidden>' + icon('search', 'ic--xl') + '<p>Ingen frivillig matchar sökningen.</p></div>' +
        '<p class="muted tiny">Visar <span data-vol-count>6</span> av 38 tillgängliga frivilliga · Fiktiva exempeldata</p>',
        { sub: 'Hitta rätt kompetens och se aktuell tillgänglighet.' });
    return {
      title: 'Frivilliga', body: body,
      actions: '<a class="btn btn--secondary" href="#/frivilliga/registrera">' + icon('plus') + 'Registrera frivillig</a>',
      after: applyVolFilter
    };
  }
  function applyVolFilter() {
    const q = UI.volQuery.toLowerCase();
    let n = 0;
    document.querySelectorAll('[data-vol]').forEach((tr) => {
      const f = UI.volFilter;
      const ok = (!q || tr.dataset.q.indexOf(q) >= 0) && (f !== 'nu' || tr.dataset.now === 'true') && (f !== 'nisch' || tr.dataset.nisch === 'true') && (f !== 'allman' || tr.dataset.nisch === 'false');
      tr.hidden = !ok;
      if (ok) n++;
    });
    const c = document.querySelector('[data-vol-count]');
    if (c) c.textContent = n;
    const e = document.querySelector('[data-vol-empty]');
    if (e) e.hidden = n > 0;
  }
  function pageAnna() {
    const ver = !!readSync().annaVerified;
    const s = candStatus('anna');
    const body = '<div class="grid-3-2">' + card('', '<div class="profile"><span class="avatar avatar--lg">AK</span><div><h2 class="profile__name">Anna K.</h2><p class="muted">Anna Karlsson · Registrerings-ID KK-1042 · Frivilliggruppen</p><div class="chips">' +
      (ver ? chip('ok', 'Kompetenser verifierade') : chip('warn', 'Självrapporterade – väntar på kontroll')) + chip('neutral', 'Registrerad via AI-röstsamtal') + '</div></div></div>' +
      '<dl class="facts facts--wide"><div><dt>Kompetenser</dt><dd>Logistik · Samordning</dd></div><div><dt>Språk</dt><dd>Svenska, engelska</dd></div><div><dt>Körkort</dt><dd>B</dd></div><div><dt>Fysisk förmåga</dt><dd>Kan bära 20 kg · gå 5 km</dd></div><div><dt>Tillgänglighet</dt><dd>Idag 18:00–22:00</dd></div><div><dt>Aktuellt uppdrag</dt><dd>' + (s === 'suggested' ? '<span class="muted">Inget tilldelat – föreslagen för Översvämning</span>' : 'Översvämning · ' + stChip(s)) + '</dd></div></dl>' +
      '<div class="btnrow"><a class="btn btn--primary" href="#/uppdrag/oversvamning">Se uppdrag</a>' + (ver ? '' : '<a class="btn btn--secondary" href="#/verifieringsko">Verifiera i verifieringskön</a>') + '<a class="btn btn--ghost" href="#/frivilliga">Tillbaka till frivilliga</a></div>') +
      card('Passhistorik', '<div class="stats3"><div><span class="big">3</span><span>pass</span></div><div><span class="big">11 h</span><span>i insats</span></div><div><span class="big">0</span><span>no-show</span></div></div><ul class="simplelist"><li><strong>Översvämning</strong><span>Ryd centrum · 30 nov · 3,9 h</span></li><li><strong>Informationspunkt</strong><span>Stångån · 28 nov · 2,5 h</span></li><li><strong>Försörjningsstöd</strong><span>Västra centrum · 25 nov · 4,6 h</span></li></ul>') + '</div>';
    return { title: 'Frivilligprofil – Anna K.', sub: 'Registrerings-ID KK-1042 · Fiktiva exempeldata', crumbs: [['Frivilliga', '#/frivilliga']], body: body };
  }
  const SPONT_RULES = { name: 'Ange namn', contact: 'Ange telefon eller e-post', skills: 'Ange kompetenser', avail: 'Ange tillgänglighet', gdpr: 'Bekräfta att informationen visats' };
  function pageSpont() {
    const d = UI.drafts.spont || S.spont || {};
    const e = UI.errors.spont || {};
    const body = card('Kontakt och kompetens', '<form class="form" data-form="spont" novalidate><div class="formgrid">' +
      field('spont', 'name', 'Namn', '<input name="name" autocomplete="off" placeholder="För- och efternamn" value="' + esc(d.name || '') + '">', e.name) +
      field('spont', 'contact', 'Kontakt', '<input name="contact" autocomplete="off" placeholder="Telefon eller e-post" value="' + esc(d.contact || '') + '">', e.contact) +
      field('spont', 'skills', 'Kompetenser', '<input name="skills" placeholder="t.ex. logistik, B-körkort, svenska" value="' + esc(d.skills || '') + '">', e.skills) +
      field('spont', 'avail', 'Tillgänglighet', '<input name="avail" placeholder="t.ex. idag 18:00–22:00" value="' + esc(d.avail || '') + '">', e.avail) +
      field('spont', 'exp', 'Erfarenhet', '<textarea name="exp" rows="2" placeholder="t.ex. föreningsarbete">' + esc(d.exp || '') + '</textarea>', e.exp, true) +
      '</div><label class="check' + (e.gdpr ? ' has-error' : '') + '"><input type="checkbox" name="gdpr"' + (d.gdpr ? ' checked' : '') + '><span>Information om behandling av personuppgifter har visats för personen</span></label>' + (e.gdpr ? '<p class="field__err">' + icon('alert') + e.gdpr + '</p>' : '') +
      '<div class="note">' + icon('alert') + '<div><strong>Kompetens och lämplighet måste bedömas före riskfyllda uppdrag.</strong></div></div>' +
      '<div class="btnrow"><button type="submit" class="btn btn--primary">Granska registrering</button><a class="btn btn--secondary" href="#/frivilliga">Avbryt</a></div></form>',
      { sub: 'Samordnaren registrerar person och kompetenser på plats.' });
    return { title: 'Registrera spontanfrivillig', sub: 'Samordnaren registrerar person och kompetenser · Fiktiva exempeldata', crumbs: [['Frivilliga', '#/frivilliga']], body: body };
  }
  function pageSpontKlar() {
    const d = S.spont || {};
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--info">' + icon('shield') + '</div>' + chip('warn', 'Registrerad – inväntar kompetenskontroll') +
      '<h2 class="flow__h">' + esc(d.name || 'Ny frivillig') + '</h2><dl class="facts facts--wide"><div><dt>Kontakt</dt><dd>' + esc(d.contact || '–') + '</dd></div><div><dt>Kompetenser</dt><dd>' + esc(d.skills || '–') + '</dd></div><div><dt>Tillgänglighet</dt><dd>' + esc(d.avail || '–') + '</dd></div>' + (d.exp ? '<div><dt>Erfarenhet</dt><dd>' + esc(d.exp) + '</dd></div>' : '') + '</dl>' +
      '<p>Personen läggs i en frivilligpool och kan matchas när kraven är kontrollerade.</p><p class="muted small">Tillgänglighet och riskinformation ska följas upp.</p>' +
      '<div class="btnrow"><a class="btn btn--secondary" href="#/frivilliga">Tillbaka till frivilligregistret</a><a class="btn btn--primary" href="#/matchning">Visa matchning</a></div>') + '</div>';
    return { title: 'Registrering granskad', sub: 'Ny frivillig · Fiktiva exempeldata', crumbs: [['Frivilliga', '#/frivilliga']], body: body };
  }
  function pageKo() {
    const rows = QUEUE.map((q) => {
      const v = isVerified(q.id);
      let act;
      if (v) act = chip('ok', 'Verifierad');
      else if (q.action === 'complement') act = S.complement[q.id] ? chip('info', 'Komplettering begärd') : '<button type="button" class="btn btn--secondary btn--sm" data-action="complement" data-id="' + q.id + '">Begär komplettering</button>';
      else act = '<button type="button" class="btn btn--primary btn--sm" data-action="verify" data-id="' + q.id + '">Verifiera</button>';
      return '<tr><th scope="row">' + q.name + '</th><td>' + q.src + '</td><td>' + q.skills + '</td><td>' + chip(q.check.indexOf('bakgrund') >= 0 ? 'crit' : q.check.indexOf('saknas') >= 0 ? 'warn' : 'neutral', q.check) + '</td><td>' + act + '</td></tr>';
    }).join('');
    const body = '<div class="kpis kpis--sm">' + kpi('Väntar på kontroll', queueCount(), 'Äldsta: 25 min', '#/verifieringsko', 'clock') + kpi('Via AI-röstsamtal', 2, 'Profil sammanställd av AI', '#/verifieringsko', 'spark') + kpi('Via formulär', 1, 'Offline, skickat vid nät', '#/verifieringsko', 'clipboard') + kpi('Organisationer', 1, '12 personer, 2 fordon', '#/verifieringsko', 'share') + '</div>' +
      card('Att granska', '<div class="tablewrap"><table class="table"><thead><tr><th>Namn</th><th>Källa</th><th>Kompetenser (självrapporterade)</th><th>Kontroll som krävs</th><th>Åtgärd</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="note">' + icon('spark') + '<div><strong>AI sammanställer profilen men samordnaren godkänner.</strong><span>Kompetenser räknas som självrapporterade tills de verifierats.</span></div></div>' +
        '<div class="btnrow"><a class="btn btn--secondary" href="#/frivilliga">Tillbaka till frivilliga</a></div>');
    return { title: 'Verifieringskö – nya registreringar', sub: 'Självrapporterade uppgifter som väntar på kontroll · Fiktiva exempeldata', crumbs: [['Frivilliga', '#/frivilliga']], body: body };
  }

  /* --- Matchning och tilldelningsflöde --- */
  function candCard(who) {
    const c = CAND[who], s = candStatus(who);
    let act;
    if (s === 'suggested') act = '<a class="btn btn--primary" href="#/matchning/' + who + '/granska">Tilldela</a>';
    else if (s === 'requested') act = '<a class="btn btn--secondary" href="#/matchning/' + who + '/skickad">Visa förfrågan</a>';
    else if (s === 'accepted') act = '<a class="btn btn--secondary" href="#/matchning/' + who + '/accepterad">Inväntar närvaro</a>';
    else act = '';
    const r = 22, circ = 2 * Math.PI * r;
    return '<div class="ccard"><div class="ring" aria-label="Matchningsgrad ' + c.match + ' %"><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="' + r + '" class="ring__bg"/><circle cx="28" cy="28" r="' + r + '" class="ring__fg" stroke-dasharray="' + (circ * c.match / 100).toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 28 28)"/></svg><span>' + c.match + '%</span></div>' +
      '<div class="ccard__main"><strong>' + c.name + ' · ' + c.skills + '</strong><span class="txt-ok small">' + c.avail + ' · Uppfyller kraven</span><div class="whylist">' + c.why.map((w) => '<span>' + icon('check') + w + '</span>').join('') + '</div></div>' +
      '<div class="ccard__act">' + (s !== 'suggested' ? stChip(s) : '') + act + '</div></div>';
  }
  function pageMatchning() {
    const st = staffing();
    const body = card('', '<div class="selmission"><div><span class="eyebrow">Valt uppdrag</span><h2 class="card__title">Översvämning · Ryd centrum</h2><p class="muted">Logistik · ' + st.missing + ' ' + (st.missing === 1 ? 'plats' : 'platser') + ' kvar · Krav: logistik, samarbete och tillgänglighet idag</p></div><div class="chips">' + chip('crit', 'Hög prioritet') + chip(st.full ? 'ok' : 'warn', st.onsite + ' av 4 bemannade') + '</div></div>' + staffBar(st), { cls: 'card--hero' }) +
      card('Föreslagna frivilliga', candCard('anna') + candCard('omar') + candCard('sara') +
        '<p class="muted small">' + icon('spark', 'ic--inline') + 'Granska förslagen före tilldelning. Frivilliga bekräftar sitt deltagande.</p>',
        { sub: 'Sorterade efter kompetens, tillgänglighet och uppdragets behov.', actions: '<a class="btn btn--ghost btn--sm" href="#/arbetsgrupper">' + icon('group') + 'Skapa arbetsgrupp</a>' }) +
      card('Kompetenser som saknas på plats', '<p>Transport / B-körkort: 1 person saknas · Logistik: ' + (st.accepted ? st.accepted + ' accepterad, ej inskannad' : 'täcks av förslagen ovan') + '</p><a class="linkbtn" href="#/buffertpool/oversvamning">Öppna detta uppdrags buffertpool → 2 potentiella reserver</a>');
    return { title: 'Matchning', sub: 'Matcha uppdragets behov med frivilligas kompetenser · Fiktiva exempeldata', body: body };
  }
  function pageFlow(who, step) {
    const c = CAND[who];
    if (!c) return pageNotFound();
    const st = staffing();
    const s = candStatus(who);
    const crumbs = [['Matchning', '#/matchning'], [c.name, '#/matchning/' + who + '/granska']];
    let title, sub, inner;
    if (step === 'granska') {
      title = 'Granska tilldelning'; sub = 'Övningsscenario · Fiktiva exempeldata';
      const already = s !== 'suggested';
      const annaWarn = who === 'anna' && !readSync().annaVerified ? '<div class="note note--warn">' + icon('shield') + '<div><strong>ID-kontroll ej genomförd</strong><span>Annas kompetenser är självrapporterade. <a href="#/verifieringsko">Verifiera i verifieringskön</a> eller kontrollera ID vid inskanning.</span></div></div>' : '';
      inner = '<h2 class="flow__h">Översvämning – Ryd centrum</h2><dl class="facts facts--wide"><div><dt>Vald kandidat</dt><dd><strong>' + c.name + ' · ' + c.skills + '</strong></dd></div><div><dt>Kompetenskrav</dt><dd>' + c.req + '</dd></div><div><dt>Tillgänglighet</dt><dd>Idag</dd></div><div><dt>Bemanning</dt><dd>' + st.onsite + ' av 4 på plats' + (who === 'sara' ? ' · reserv ännu ej tilldelad' : '') + '</dd></div></dl>' +
        '<div class="whylist whylist--box"><span class="eyebrow">Varför ' + c.name + '?</span>' + c.why.map((w) => '<span>' + icon('check') + w + '</span>').join('') + '</div>' + annaWarn +
        '<p class="muted small">' + (who === 'sara' ? 'Kontrollera att reservens kompetens och aktuella tillgänglighet matchar den lediga platsen innan utskick.' : 'Samordnaren granskar kompetens, tillgänglighet och riskinformation före utskick.') + '</p>' +
        (already ? '<div class="note">' + icon('alert') + '<div><strong>Förfrågan redan skickad</strong><span>Aktuell status: ' + ST[s].label + '.</span></div></div><div class="btnrow"><a class="btn btn--primary" href="#/matchning/' + who + '/' + (s === 'accepted' ? 'accepterad' : s === 'onsite' ? 'inskannad' : 'skickad') + '">Visa status</a><a class="btn btn--secondary" href="#/matchning">Tillbaka till matchning</a></div>'
          : '<div class="btnrow"><a class="btn btn--secondary" href="#/matchning">Avbryt</a><button type="button" class="btn btn--primary" data-action="send-request" data-who="' + who + '">' + icon('send') + 'Godkänn och skicka förfrågan</button></div>');
    } else if (step === 'skickad') {
      title = 'Förfrågan skickad'; sub = 'Övningsscenario · Simulerat utskick';
      const live = s === 'accepted' ? '<div class="banner banner--ok">' + icon('check') + '<div><strong>' + c.name + ' har tackat ja</strong><span>Svaret kom från Frivilligportalen.</span></div><a class="btn btn--primary btn--sm" href="#/matchning/' + who + '/accepterad">Gå vidare</a></div>'
        : s === 'declined' ? '<div class="banner banner--crit">' + icon('alert') + '<div><strong>' + c.name + ' har tackat nej</strong><span>Välj en ersättare i buffertpoolen.</span></div><a class="btn btn--primary btn--sm" href="#/buffertpool/oversvamning">Öppna buffertpool</a></div>' : '';
      inner = live + stChip(s === 'requested' ? 'requested' : s) + '<h2 class="flow__h">' + c.name + ' har fått en förfrågan om översvämning.</h2><p class="flow__big">' + st.onsite + ' av 4 på plats · ' + st.requested + ' väntar på svar</p>' +
        '<p class="muted">Bemanningen ändras först när den frivilliga är på plats och inskannad.</p>' +
        (who === 'anna' ? '<p class="muted small">' + icon('external', 'ic--inline') + 'Öppna <a href="../Frivilligportalen/index.html" target="_blank" rel="noopener">Frivilligportalen</a> för att svara som Anna – statusen uppdateras här direkt.</p>' : '') +
        '<div class="btnrow"><a class="btn btn--secondary" href="#/uppdrag/oversvamning">Tillbaka till uppdrag</a><a class="btn btn--secondary" href="#/matchning">Tillbaka till matchning</a>' +
        (s === 'requested' ? '<button type="button" class="btn btn--primary" data-action="sim-accept" data-who="' + who + '" data-next="1">Simulera accepterat uppdrag</button>' : '') + '</div>' +
        (s === 'requested' ? '<button type="button" class="linkbtn small" data-action="sim-decline" data-who="' + who + '">Simulera att ' + c.name + ' tackar nej</button>' : '');
    } else if (step === 'accepterad') {
      title = 'Uppdrag accepterat'; sub = 'Övningsscenario · Simulerat svar';
      inner = stChip(s === 'accepted' ? 'accepted' : s) + '<h2 class="flow__h">' + c.name + ' har tackat ja till översvämning.</h2><dl class="facts facts--wide"><div><dt>Inställelseplats</dt><dd>Ryd centrum – huvudentrén</dd></div><div><dt>Bemanning</dt><dd>' + st.onsite + ' av 4 på plats · ' + st.accepted + ' accepterad, ej inskannad</dd></div></dl>' +
        '<p class="muted">Uppdraget är fortfarande delvis bemannat. Närvaro måste verifieras på tilldelad plats.</p>' +
        '<div class="btnrow">' + (s === 'accepted' ? '<a class="btn btn--primary" href="#/inskanning/' + who + '/verifiera">' + icon('scan') + 'Simulera inskanning på plats</a>' : '<a class="btn btn--primary" href="#/uppdrag/oversvamning">Visa uppdrag</a>') + '<a class="btn btn--secondary" href="#/uppdrag/oversvamning">Tillbaka till uppdrag</a></div>' +
        (s === 'accepted' ? '<button type="button" class="linkbtn small" data-action="noshow" data-who="' + who + '">Markera no-show (demo)</button>' : '');
    } else if (step === 'inskannad') {
      title = 'Närvaro registrerad'; sub = 'Övningsscenario · Simulerad inskanning';
      inner = stChip('onsite') + '<h2 class="flow__h">' + c.name + ' · Ryd centrum</h2><p class="flow__big">' + st.onsite + ' av 4 på plats · ' + (st.full ? 'Fullbemannat' : st.missing + ' ' + (st.missing === 1 ? 'plats återstår' : 'platser återstår')) + '</p>' +
        '<p class="muted">' + (st.full ? 'Fullbemannat: alla fyra är inskannade på rätt plats.' : 'Delvis bemannat. Uppdraget räknas som fullbemannat först när alla fyra är inskannade på rätt plats.') + '</p>' +
        '<div class="btnrow"><a class="btn btn--primary" href="#/uppdrag/oversvamning">Tillbaka till uppdrag</a>' + (st.full ? '' : '<a class="btn btn--secondary" href="#/matchning">Hitta fler frivilliga</a>') + '</div>';
    } else return pageNotFound();
    const icons = { granska: ['info', 'target'], skickad: ['info', 'send'], accepterad: ['warn', 'check'], inskannad: ['ok', 'check'] };
    return { title: title, sub: sub, crumbs: crumbs, body: '<div class="flow">' + card('', '<div class="flow__icon flow__icon--' + icons[step][0] + '">' + icon(icons[step][1]) + '</div>' + inner) + flowSteps(step) + '</div>' };
  }
  function flowSteps(step) {
    const steps = [['granska', 'Granska'], ['skickad', 'Förfrågan skickad'], ['accepterad', 'Accepterad'], ['inskannad', 'På plats']];
    const idx = steps.findIndex((s) => s[0] === step);
    return '<ol class="vsteps" aria-label="Tilldelningsflöde">' + steps.map((s, i) => '<li class="' + (i < idx ? 'is-done' : i === idx ? 'is-on' : '') + '"><span>' + (i < idx ? icon('check') : i + 1) + '</span>' + s[1] + '</li>').join('') + '</ol>';
  }

  /* --- Arbetsgrupper med AI --- */
  const POOL = [
    { name: 'Karin M.', skills: ['Samordning', 'Krisstöd'], exp: true, leader: true, x: 190, y: 300, home: 'Ryd' },
    { name: 'Elin S.', skills: ['Första hjälpen', 'Krisstöd'], exp: true, leader: true, x: 330, y: 420, home: 'Lambohov' },
    { name: 'Maja L.', skills: ['Samordning', 'Logistik'], exp: true, leader: true, x: 430, y: 250, home: 'Centrum' },
    { name: 'Ahmed R.', skills: ['Logistik', 'Fysiskt arbete'], exp: true, leader: false, x: 250, y: 175, home: 'Skäggetorp' },
    { name: 'Sara N.', skills: ['Logistik', 'Lagerhantering'], exp: true, leader: false, x: 215, y: 330, home: 'Ryd' },
    { name: 'Jonas B.', skills: ['Kommunikation', 'Information'], exp: true, leader: false, x: 470, y: 230, home: 'Centrum' },
    { name: 'Lina S.', skills: ['Försörjning', 'Krisstöd'], exp: true, leader: false, x: 320, y: 320, home: 'Valla' },
    { name: 'Omar H.', skills: ['Transport', 'B-körkort'], exp: true, leader: false, x: 300, y: 240, home: 'Västra centrum' },
    { name: 'Ida P.', skills: ['Svenska', 'Engelska'], exp: false, leader: false, x: 175, y: 345, home: 'Ryd' },
    { name: 'Noor A.', skills: ['Arabiska', 'Krisstöd'], exp: false, leader: false, x: 230, y: 300, home: 'Ryd' },
    { name: 'Fatima K.', skills: ['Barnomsorg', 'Svenska'], exp: false, leader: false, x: 160, y: 315, home: 'Ryd' },
    { name: 'Oskar L.', skills: ['B-körkort', 'Fysiskt arbete'], exp: false, leader: false, x: 300, y: 440, home: 'Lambohov' },
    { name: 'Peter H.', skills: ['Fysiskt arbete', 'Logistik'], exp: false, leader: false, x: 265, y: 160, home: 'Skäggetorp' },
    { name: 'Wilma T.', skills: ['Information', 'Engelska'], exp: false, leader: false, x: 560, y: 290, home: 'Tannefors' },
    { name: 'Hassan Y.', skills: ['Första hjälpen', 'Arabiska'], exp: false, leader: false, x: 600, y: 410, home: 'Berga' },
    { name: 'Erik P.', skills: ['Transport', 'Logistik'], exp: true, leader: true, x: 580, y: 300, home: 'Tannefors' }
  ];
  const GROUP_TYPES = { Samlingsplats: ['Krisstöd', 'Första hjälpen', 'Samordning'], Evakuering: ['Logistik', 'B-körkort', 'Transport'], 'Översvämning': ['Fysiskt arbete', 'Logistik'], 'Försörjningsstöd': ['Logistik', 'Transport', 'Försörjning'], Informationspunkt: ['Kommunikation', 'Information', 'Engelska', 'Arabiska'] };
  const GROUP_AREAS = { Ryd: [205, 320], Skäggetorp: [255, 165], Centrum: [430, 262], Lambohov: [318, 430], Tannefors: [575, 290], Berga: [600, 420] };
  function generateGroup(o, seed) {
    const center = GROUP_AREAS[o.area];
    const wanted = GROUP_TYPES[o.type] || [];
    const scored = POOL.map((p, i) => {
      const km = Math.hypot(p.x - center[0], p.y - center[1]) / 45 + 0.3;
      const skillHits = p.skills.filter((s) => wanted.indexOf(s) >= 0);
      const score = skillHits.length * 3 + (o.near ? Math.max(0, 6 - km) * 1.2 : 0) + seeded(seed * 7 + i) * 2.2;
      return Object.assign({}, p, { km: km, hits: skillHits, score: score });
    }).sort((a, b) => b.score - a.score);
    const n = parseInt(o.size, 10);
    const pick = [];
    if (o.leader) { const l = scored.find((p) => p.leader); if (l) pick.push(Object.assign({}, l, { role: 'Gruppledare' })); }
    const rest = scored.filter((p) => pick.indexOf(p) < 0 && !pick.some((q) => q.name === p.name));
    while (pick.length < n && rest.length) {
      let next;
      if (o.mix) {
        const expCount = pick.filter((p) => p.exp).length, newCount = pick.length - expCount;
        const wantExp = expCount <= newCount;
        next = rest.find((p) => p.exp === wantExp) || rest[0];
      } else next = rest[0];
      rest.splice(rest.indexOf(next), 1);
      pick.push(Object.assign({}, next, { role: next.exp ? 'Erfaren' : 'Ny frivillig' }));
    }
    pick.forEach((p) => {
      const why = [];
      if (p.role === 'Gruppledare') why.push('Erfaren gruppledare');
      if (p.hits.length) why.push(p.hits.join(' och ') + ' matchar uppdraget');
      why.push(fmtKm(p.km) + ' bort');
      if (!p.exp) why.push('får stöd av erfarna i gruppen');
      p.why = why.join(' · ');
    });
    const exp = pick.filter((p) => p.exp).length;
    const avg = pick.reduce((a, p) => a + p.km, 0) / Math.max(1, pick.length);
    return { opts: o, members: pick, summary: 'Gruppen har ' + (o.leader ? '1 erfaren gruppledare, ' : '') + exp + ' erfarna och ' + (pick.length - exp) + ' nya frivilliga. Snittavstånd ' + fmtKm(avg) + '.' };
  }
  const GROUP_RULES = { type: 'Välj typ av uppdrag', area: 'Välj insatsområde', size: 'Välj antal personer' };
  function pageGrupper() {
    const d = UI.drafts.group || {};
    const e = UI.errors.group || {};
    const opt = (v, cur, l) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + (l || v) + '</option>';
    const chk = (name, label, def) => '<label class="check"><input type="checkbox" name="' + name + '"' + ((d[name] === undefined ? def : d[name]) ? ' checked' : '') + '><span>' + label + '</span></label>';
    const form = '<form class="form" data-form="group" novalidate>' +
      field('group', 'type', 'Typ av uppdrag', '<select name="type">' + opt('', d.type || '', 'Välj typ av uppdrag') + Object.keys(GROUP_TYPES).map((t) => opt(t, d.type)).join('') + '</select>', e.type) +
      '<div class="field-pair">' + field('group', 'area', 'Insatsområde', '<select name="area">' + opt('', d.area || '', 'Välj område') + Object.keys(GROUP_AREAS).map((a) => opt(a, d.area)).join('') + '</select>', e.area) +
      field('group', 'size', 'Antal personer', '<select name="size">' + opt('', d.size || '', 'Välj antal') + [3, 4, 5, 6, 7, 8].map((n) => opt(String(n), d.size, n + ' personer')).join('') + '</select>', e.size) + '</div>' +
      '<fieldset class="fieldset"><legend>Prioriteringar</legend>' + chk('leader', 'Minst en erfaren gruppledare', true) + chk('mix', 'Kombinera erfarna och nya frivilliga', true) + chk('near', 'Prioritera geografisk närhet', true) + '</fieldset>' +
      '<button type="submit" class="btn btn--primary btn--block">' + icon('spark') + 'Generera exempelgrupp</button></form>';
    let result;
    const g = UI.group;
    if (!g) {
      result = '<div class="empty">' + icon('group', 'ic--xl') + '<p><strong>Inget förslag ännu</strong><br>Välj typ av uppdrag, område och antal personer. AI:n föreslår en sammansättning – du beslutar.</p></div>';
    } else {
      result = '<div class="groupres"><div class="groupres__head"><div><span class="eyebrow">' + aiTag() + '</span><h3 class="card__title">Arbetsgrupp ' + esc(g.opts.type) + ' – ' + esc(g.opts.area) + '</h3><p class="muted small">' + g.members.length + ' personer · ' + esc(g.summary) + '</p></div></div>' +
        '<ul class="members">' + g.members.map((m) => '<li><span class="avatar avatar--sm ' + (m.role === 'Gruppledare' ? '' : 'avatar--soft') + '">' + m.name.split(' ').map((w) => w[0]).join('').replace('.', '') + '</span><div><strong>' + m.name + '</strong><span class="muted small">' + m.skills.join(' · ') + ' · ' + m.home + '</span><span class="tiny">' + esc(m.why) + '</span></div>' +
          chip(m.role === 'Gruppledare' ? 'ok' : m.role === 'Erfaren' ? 'info' : 'neutral', m.role) + '</li>').join('') + '</ul>' +
        '<p class="muted tiny">AI-förslag – samordnaren beslutar. Frivilliga bekräftar själva sitt deltagande.</p>' +
        '<div class="btnrow"><button type="button" class="btn btn--primary" data-action="group-approve">' + icon('send') + 'Godkänn och skicka förfrågningar</button><button type="button" class="btn btn--secondary" data-action="group-reroll">' + icon('refresh') + 'Generera nytt förslag</button></div></div>';
    }
    const saved = S.groups.length ? card('Skapade arbetsgrupper', '<ul class="simplelist">' + S.groups.map((x) => '<li><strong>' + esc(x.name) + '</strong><span>' + x.size + ' personer · förfrågningar skickade kl. ' + x.at + ' · ' + chip('info', 'Väntar på svar') + '</span></li>').join('') + '</ul>') : '';
    const body = '<div class="grid-2-3">' + card('Skapa ny arbetsgrupp', form, { sub: 'Välj uppdrag och prioriteringar.' }) + card('Förslag', result) + '</div>' + saved;
    return { title: 'Arbetsgrupper', sub: 'Gruppsamordning · Skapa arbetsgrupper med AI · Fiktiva exempeldata', body: body };
  }

  /* --- Resurser --- */
  function pageResurser() {
    const body = '<div class="kpis kpis--sm">' + kpi('Fordon', 3, '2 tillgängliga just nu', '#/resurser/fordon', 'truck') + kpi('Första hjälpen-kit', 12, 'Berga skola', '#/resurser', 'box') + kpi('Skyddsutrustning', 25, 'Centrallagret', '#/resurser', 'shield') + kpi('Delade resurser', 8, 'Från anslutna organisationer', '#/samverkan', 'share') + '</div>' +
      card('Tillgängliga resurser', '<div class="tablewrap"><table class="table table--rows"><thead><tr><th>Resurs</th><th>Tillgängligt</th><th>Placering</th><th>Ansvarig</th><th>Status</th><th></th></tr></thead><tbody>' +
        '<tr class="clickable" data-go="#/resurser/fordon"><th scope="row"><a class="rowlink" href="#/resurser/fordon">Fordon</a></th><td>3 st</td><td>Västra centrum</td><td>Transportgruppen</td><td>' + chip('ok', 'Tillgänglig') + '</td><td class="chevcell">' + icon('chev') + '</td></tr>' +
        '<tr><th scope="row">Första hjälpen-kit</th><td>12 st</td><td>Berga skola</td><td>Hjälpnätverket</td><td>' + chip('ok', 'Tillgänglig') + '</td><td></td></tr>' +
        '<tr><th scope="row">Skyddsutrustning</th><td>25 st</td><td>Centrallagret</td><td>Frivilliggruppen</td><td>' + chip('ok', 'Tillgänglig') + '</td><td></td></tr>' +
        '<tr><th scope="row">Vattentank 1 m³<span class="muted tiny block">' + icon('spark', 'ic--inline') + 'Registrerad via AI-intervju</span></th><td>1 st</td><td>Ryd</td><td>Frivilliggruppen Ryd</td><td>' + chip('warn', 'Väntar på verifiering') + '</td><td></td></tr>' +
        '<tr><th scope="row">Lastbil med bakgavellyft<span class="muted tiny block">' + icon('spark', 'ic--inline') + 'Registrerad via AI-intervju</span></th><td>1 st</td><td>Skäggetorp</td><td>Transportgruppen</td><td>' + chip('ok', 'Tillgänglig') + '</td><td></td></tr></tbody></table></div><p class="muted tiny">Antalen visar tillgängliga resurser i övningsscenariot. Material från organisationer samlas in i AI-intervjun vid anmälan och verifieras av samordnaren.</p>') +
      card('Dela resurser mellan organisationer', '<p>8 resurser delas av anslutna organisationer. Samordna hämtning och användning med ansvarig kontaktperson.</p><a class="linkbtn" href="#/samverkan">Se organisationer och kontaktpersoner under Samverkan →</a>');
    return { title: 'Resurser', sub: 'Samlad överblick över resurser som kan användas i insatser · Fiktiva exempeldata', body: body, actions: '<a class="btn btn--secondary" href="#/resurser/fordon">Resursdetaljer</a>' };
  }
  function pageFordon() {
    const req = S.resourceRequested;
    const row = (n, t, place, owner, st, act) => '<div class="prow"><span class="avatar avatar--sm avatar--slate">' + icon('truck') + '</span><div class="prow__who"><strong>' + n + '</strong><span class="muted small">' + t + '</span></div><div class="prow__st">' + st + '</div><div class="prow__note muted small">' + place + ' · ' + owner + '</div><div class="prow__act">' + act + '</div></div>';
    const body = card('Fordonsöversikt', '<div class="plist">' +
      row('Fordon 01', 'Personbil · 5 platser', 'Västra centrum', 'Transportgruppen', req ? chip('info', 'Förfrågan skickad') : chip('ok', 'Tillgänglig'), req ? '' : '<button type="button" class="btn btn--primary btn--sm" data-action="request-resource">Begär resurs</button>') +
      row('Fordon 02', 'Minibuss · 8 platser', 'Ryd centrum', 'Transportgruppen', chip('warn', 'Upptagen till 20:00'), '') +
      row('Fordon 03', 'Pickup · lastflak', 'Tannefors', 'Frivilliggruppen', chip('ok', 'Tillgänglig'), '<button type="button" class="btn btn--secondary btn--sm" data-action="request-resource">Begär resurs</button>') +
      '</div><div class="btnrow"><a class="btn btn--secondary" href="#/resurser">' + icon('back') + 'Tillbaka</a></div>', { sub: 'Resursägare och tillgänglighet' });
    return { title: 'Resursdetaljer – Fordon', sub: 'Resursägare och tillgänglighet · Fiktiva exempeldata', crumbs: [['Resurser', '#/resurser']], body: body };
  }
  function pageFordonSkickad() {
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--info">' + icon('send') + '</div>' + chip('info', 'Väntar på godkännande från resursägare') + '<h2 class="flow__h">Fordon 01 · Översvämning · Ryd centrum</h2><p class="muted">Transportgruppen har fått förfrågan. Kontaktperson: Erik P., erik@transport.example</p><div class="btnrow"><a class="btn btn--primary" href="#/resurser">Tillbaka till resurser</a></div>') + '</div>';
    return { title: 'Resursförfrågan skickad', sub: 'Simulerad samverkan · Fiktiva exempeldata', crumbs: [['Resurser', '#/resurser'], ['Fordon', '#/resurser/fordon']], body: body };
  }

  /* --- Samverkan --- */
  function pageSamverkan() {
    const orgs = [['Frivilliggruppen', 'Lisa A.', 'lisa@frivillig.example', '3 resurser', true], ['Transportgruppen', 'Erik P.', 'erik@transport.example', '2 resurser'], ['Hjälpnätverket', 'Maria E.', 'maria@hjalp.example', '1 resurs'], ['Sambandsgruppen', 'Johan L.', 'johan@samband.example', '1 resurs'], ['Kommunal samordning', 'Sofia R.', 'sofia@kommun.example', '1 resurs']];
    const body = '<div class="kpis kpis--sm">' + kpi('Anslutna organisationer', 5, 'Aktiva i övningen', '#/samverkan', 'share') + kpi('Delade resurser', 8, 'Fordon, kit och utrustning', '#/resurser', 'box') + kpi('Kontaktpersoner', 5, 'En per organisation', '#/samverkan', 'users') + kpi('Senaste lägesuppdatering', S.shareAt || '17:40', 'Delad med behöriga', '#/samverkan/dela', 'send') + '</div>' +
      card('Organisationer och kontaktpersoner', '<div class="tablewrap"><table class="table table--rows"><thead><tr><th>Organisation</th><th>Kontaktperson</th><th>Kontakt</th><th>Delade resurser</th><th></th></tr></thead><tbody>' +
        orgs.map((o) => '<tr' + (o[4] ? ' class="clickable" data-go="#/samverkan/frivilliggruppen"' : '') + '><th scope="row">' + (o[4] ? '<a class="rowlink" href="#/samverkan/frivilliggruppen">' + o[0] + '</a>' : o[0]) + '</th><td>' + o[1] + '</td><td><a href="mailto:' + o[2] + '">' + o[2] + '</a></td><td>' + o[3] + '</td><td class="chevcell">' + (o[4] ? icon('chev') : '') + '</td></tr>').join('') +
        '</tbody></table></div><p class="muted tiny">5 anslutna organisationer · Kontaktuppgifterna är fiktiva</p>');
    return { title: 'Samverkan', sub: 'Gemensam lägesbild, tydliga kontaktvägar och delade resurser · Fiktiva exempeldata', body: body, actions: '<a class="btn btn--secondary" href="#/samverkan/dela">' + icon('send') + 'Dela lägesbild</a>' };
  }
  function pageOrg() {
    const body = card('Frivilliggruppen', '<dl class="facts facts--wide"><div><dt>Kontaktperson</dt><dd>Lisa A. · lisa@frivillig.example · 070-000 00 01</dd></div><div><dt>Kompetenser</dt><dd>Logistik · Lagerhantering · Samordning</dd></div><div><dt>Frivilliga</dt><dd>14 registrerade · 6 aktiva idag</dd></div><div><dt>Delade resurser</dt><dd>25 skyddsutrustningar · 1 pickup · 1 tält</dd></div><div><dt>Samverkansavtal</dt><dd>' + chip('ok', 'Gäller t.o.m. 2027-06-30') + '</dd></div></dl>' +
      '<div class="btnrow"><a class="btn btn--primary" href="#/samverkan/dela">' + icon('send') + 'Dela lägesuppdatering</a><a class="btn btn--secondary" href="#/samverkan">Tillbaka till samverkan</a></div>', { sub: 'Kontakt, kompetens och samverkan' });
    return { title: 'Organisation – Frivilliggruppen', sub: 'Kontakt, kompetens och samverkan · Fiktiva exempeldata', crumbs: [['Samverkan', '#/samverkan']], body: body };
  }
  const SHARE_ORGS = ['Frivilliggruppen', 'Transportgruppen', 'Hjälpnätverket', 'Sambandsgruppen', 'Kommunal samordning'];
  function pageDela() {
    const d = UI.drafts.share || {};
    const e = UI.errors.share || {};
    const st = staffing();
    const body = card('Meddelande', '<form class="form" data-form="share" novalidate>' +
      field('share', 'msg', 'Lägesuppdatering', '<textarea name="msg" rows="4" placeholder="Skriv en kort lägesuppdatering, t.ex. vad som behövs och var">' + esc(d.msg || '') + '</textarea>', e.msg, false, 'Aktuellt läge: Översvämning ' + st.onsite + ' av 4 på plats. <button type="button" class="linkbtn tiny" data-action="share-insert">Infoga aktuellt läge</button>') +
      '<fieldset class="fieldset' + (e.to ? ' has-error' : '') + '"><legend>Mottagare <em>*</em></legend><div class="checkgrid">' + SHARE_ORGS.map((o) => '<label class="check"><input type="checkbox" name="to_' + o + '"' + (d['to_' + o] ? ' checked' : '') + '><span>' + o + '</span></label>').join('') + '</div>' + (e.to ? '<p class="field__err">' + icon('alert') + e.to + '</p>' : '') + '</fieldset>' +
      '<div class="note">' + icon('shield') + '<div><strong>Inga personuppgifter i denna delade lägesbild.</strong><span>Endast behöriga mottagare tar del av uppdateringen.</span></div></div>' +
      '<div class="btnrow"><button type="submit" class="btn btn--primary">' + icon('send') + 'Simulera utskick</button><a class="btn btn--secondary" href="#/samverkan">Avbryt</a></div></form>');
    return { title: 'Dela lägesuppdatering', sub: 'Endast behöriga mottagare · Fiktiva exempeldata', crumbs: [['Samverkan', '#/samverkan']], body: body };
  }
  function pageDelad() {
    const sh = S.share || {};
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--ok">' + icon('check') + '</div><h2 class="flow__h">Uppdateringen har delats i övningsscenariot.</h2>' +
      (sh.msg ? '<blockquote class="quote">' + esc(sh.msg) + '</blockquote><p class="muted small">Mottagare: ' + esc((sh.to || []).join(' · ')) + ' · kl. ' + esc(sh.at || '') + '</p>' : '') +
      '<div class="btnrow"><a class="btn btn--primary" href="#/samverkan">Tillbaka till samverkan</a></div>') + '</div>';
    return { title: 'Lägesuppdatering delad', sub: 'Simulerat utskick · Fiktiva exempeldata', crumbs: [['Samverkan', '#/samverkan']], body: body };
  }
  function pageUtb() {
    const rows = [['Scoutkår (exempel)', 'Grundläggande krisstöd', 'Krisstöd, logistik', '5 dec · 18:00', '20', '12 frivilliga'], ['Medicinska fakulteten (exempel)', 'HLR och första hjälpen', 'Första hjälpen', '7 dec · 10:00', '16', (S.invited ? '16' : '15') + ' frivilliga'], ['F1 (exempel)', 'Ledning i höjd beredskap', 'Platsledning', '12 dec · 09:00', '12', '4 frivilliga'], ['Kommunen', 'Säkerhetsgenomgång för spontanfrivilliga', 'Grundbehörighet', 'Löpande · 30 min digitalt', '–', '41 genomförda']];
    const body = card('Kompetenser som saknas just nu', '<p class="muted small">Utbildningsförslagen nedan matchas mot de luckor som syns i lägesbilden.</p><div class="chips">' + chip('crit', 'C-körkort · 2 uppdrag') + chip('warn', 'Första hjälpen · 1 uppdrag') + chip('warn', 'Tolk arabiska · 1 uppdrag') + '</div>') +
      card('Kommande utbildningar', '<div class="tablewrap"><table class="table"><thead><tr><th>Arrangör</th><th>Utbildning</th><th>Ger kompetens</th><th>Datum</th><th class="num">Platser</th><th>Anmälda</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + r[0] + '</td><th scope="row">' + r[1] + '</th><td>' + r[2] + '</td><td>' + r[3] + '</td><td class="num">' + r[4] + '</td><td>' + r[5] + '</td></tr>').join('') + '</tbody></table></div>' +
        '<p class="muted small">Genomförd utbildning blir verifierad kompetens först när arrangören har bekräftat deltagandet.</p>' +
        '<div class="btnrow">' + (S.invited ? chip('ok', 'Inbjudan skickad') : '<button type="button" class="btn btn--primary" data-action="invite">' + icon('send') + 'Bjud in matchande frivilliga</button>') + '<a class="btn btn--secondary" href="#/samverkan">Tillbaka till samverkan</a></div>');
    return { title: 'Utbildningar och kompetensutveckling', sub: 'Utbildningar från samverkande organisationer · Fiktiva exempeldata', crumbs: [['Samverkan', '#/samverkan']], body: body };
  }
  function pageUtbSkickad() {
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--ok">' + icon('send') + '</div><h2 class="flow__h">Inbjudan skickad</h2><p>12 frivilliga som saknar första hjälpen har bjudits in till HLR och första hjälpen (7 dec). Anmälningar syns i frivilligportalen.</p><div class="btnrow"><a class="btn btn--primary" href="#/utbildningar">Tillbaka till utbildningar</a></div>') + '</div>';
    return { title: 'Inbjudan skickad', sub: 'Simulerat utskick · Fiktiva exempeldata', crumbs: [['Samverkan', '#/samverkan'], ['Utbildningar', '#/utbildningar']], body: body };
  }

  /* --- Rapporter --- */
  function pageRapporter() {
    const body = '<div class="kpis kpis--sm">' + kpi('Aktiva uppdrag', activeCount(), 'Pågående insatser', '#/uppdrag', 'clipboard') + kpi('Med bemanning', 8, 'Minst en på plats', '#/uppdrag', 'check') + kpi('Obemannade', unmannedCount(), 'Behöver åtgärdas', '#/uppdrag', 'alert', 'warn') + kpi('Tillgängliga frivilliga', 38, 'Att matcha', '#/frivilliga', 'users') + '</div>' +
      '<div class="grid-2">' + card('Bemanning av uppdrag', '<div class="donutrow">' + donut(8, 4) + '<div><p class="lead">12 aktiva uppdrag</p><ul class="legendlist"><li><i class="k" style="background:#5c8a1a"></i>Med bemanning · 8 uppdrag</li><li><i class="k" style="background:#f3c9c4"></i>Obemannade · 4 uppdrag</li></ul><p class="muted small">Uppdrag med bemanning kan fortfarande ha lediga platser.</p></div></div>') +
      card('Resurser och samverkan', '<ul class="simplelist"><li><strong>3</strong><span>tillgängliga fordon</span></li><li><strong>12</strong><span>första hjälpen-kit</span></li><li><strong>25</strong><span>skyddsutrustningar</span></li><li><strong>5</strong><span>anslutna organisationer</span></li><li><strong>8</strong><span>delade resurser</span></li></ul>') + '</div>' +
      card('Fokus för samordningen', '<p class="lead">Prioritera de 3 kritiska behoven och bemanna de 4 obemannade uppdragen. Det finns 38 tillgängliga frivilliga att matcha mot insatsernas krav.</p><p class="muted tiny">Underlag: aktuell lägesbild · Övningsscenario · Fiktiva exempeldata</p>');
    return { title: 'Rapporter', sub: 'Sammanfattning av lägesbilden i det aktuella övningsscenariot', body: body, actions: '<button type="button" class="btn btn--secondary" data-action="gen-report">' + icon('spark') + 'Skapa sammanfattande rapport</button><a class="btn btn--secondary" href="#/rapporter/bemanning">Visa bemanningsrapport</a>' };
  }
  function pageRappBem() {
    const st = staffing();
    const rows = [['Översvämning', 'Ryd centrum', st.onsite, st.accepted, st.requested, 4], ['Försörjningsstöd', 'Västra centrum', 0, 0, 0, 2], ['Informationspunkt', 'Stångån', 1, 0, 0, 3]];
    const tot = rows.reduce((a, r) => a + r[2], 0), need = rows.reduce((a, r) => a + r[5], 0);
    const body = card('Bemanning per uppdrag', '<div class="tablewrap"><table class="table"><thead><tr><th>Uppdrag</th><th>Plats</th><th>På plats</th><th class="num">Accepterade</th><th class="num">Väntar</th><th class="num">Behov</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td><div class="barcell"><span class="barcell__n">' + r[2] + '/' + r[5] + '</span>' + meter(r[2] / r[5] * 100, r[2] >= r[5] ? 'ok' : 'primary') + '</div></td><td class="num">' + r[3] + '</td><td class="num">' + r[4] + '</td><td class="num">' + r[5] + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="lead">Faktisk bemanning: ' + tot + ' av ' + need + ' på plats i dessa exempeluppdrag.</p><p class="muted small">Accepterade personer redovisas separat från verifierad närvaro.</p>' +
      '<div class="btnrow"><button type="button" class="btn btn--secondary" data-action="print">' + icon('print') + 'Skriv ut</button><a class="btn btn--secondary" href="#/rapporter">Tillbaka till rapporter</a></div>');
    return { title: 'Lägesrapport – bemanning', sub: 'Rapport baserad på exempeldata · Rapporten skapad kl. ' + nowHM(), crumbs: [['Rapporter', '#/rapporter']], body: body };
  }

  /* --- Inställningar --- */
  function toggle(key, label, sub) {
    const on = S.notif[key];
    return '<div class="togglerow"><div><strong>' + label + '</strong><span class="muted small">' + (on ? sub : 'Av · Ingen avisering') + '</span></div><button type="button" class="switch' + (on ? ' is-on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + label + '" data-action="toggle-notif" data-key="' + key + '"><span></span></button></div>';
  }
  function pageInst() {
    const body = '<div class="grid-2">' + card('Användare', '<dl class="facts"><div><dt>Inloggad användare</dt><dd>Anna Sjöberg · Samordnare · Övningskonto<span class="muted tiny block">Fiktivt konto för aktuellt övningsscenario.</span></dd></div><div><dt>Språk</dt><dd>Svenska<span class="muted tiny block">Språket gäller hela Sambandsportalen.</span></dd></div><div><dt>Roll</dt><dd>Samordnare<span class="muted tiny block">Kan skapa uppdrag, matcha frivilliga och samordna resurser.</span></dd></div></dl>') +
      card('Notifieringar', toggle('critical', 'Kritiska behov', 'På · Direkt i portalen') + toggle('match', 'Nya matchningsförslag', 'På · Direkt i portalen') + toggle('changes', 'Ändringar i uppdrag', 'På · E-post och portal') + toggle('collab', 'Samverkansuppdateringar', 'På · Direkt i portalen')) + '</div>' +
      card('Roller och behörigheter', '<div class="tablewrap"><table class="table"><thead><tr><th>Roll</th><th>Behörighet</th><th>Åtkomst</th></tr></thead><tbody><tr><th scope="row">Administratör</th><td>Hantera användare, roller och portalinställningar</td><td>' + chip('crit', 'Fullständig') + '</td></tr><tr><th scope="row">Samordnare</th><td>Hantera uppdrag, frivilliga och resurser</td><td>' + chip('info', 'Operativ') + '</td></tr><tr><th scope="row">Läsbehörig</th><td>Ta del av lägesbild och rapporter</td><td>' + chip('neutral', 'Endast läsning') + '</td></tr></tbody></table></div><p class="muted tiny">Behörigheter styrs av tilldelad roll.</p>');
    return { title: 'Inställningar', sub: 'Hantera användare, behörigheter och portalens grundinställningar', body: body, actions: '<a class="btn btn--secondary" href="#/installningar/behorigheter">Hantera behörigheter</a>' };
  }
  function pageBehorigheter() {
    const roles = [['Administratör', 'Användare, roller, inställningar', 'Alla vyer', chip('crit', 'Fullständig')], ['Samordnare', 'Uppdrag, matchning, resurser, insatsområden', 'Alla operativa vyer', chip('info', 'Operativ')], ['Platsansvarig', 'Inskanning och närvaro på tilldelad plats', 'Inskanning, Uppdrag (läs)', chip('warn', 'Begränsad')], ['Läsbehörig', 'Lägesbild och rapporter', 'Lägesbild, Rapporter', chip('neutral', 'Endast läsning')]];
    const body = card('Roller', '<div class="tablewrap"><table class="table"><thead><tr><th>Roll</th><th>Får hantera</th><th>Vyer</th><th>Åtkomst</th></tr></thead><tbody>' + roles.map((r) => '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="note">' + icon('alert') + '<div><strong>Roller är illustrativa; åtkomstkontroll kräver backend.</strong></div></div><div class="btnrow"><a class="btn btn--secondary" href="#/installningar">Tillbaka till inställningar</a></div>') +
      card('Notifieringar', toggle('critical', 'Kritiska behov', 'På · Direkt i portalen') + toggle('match', 'Nya matchningsförslag', 'På · Direkt i portalen') + toggle('changes', 'Ändringar i uppdrag', 'På · E-post och portal') + toggle('collab', 'Samverkansuppdateringar', 'På · Direkt i portalen'));
    return { title: 'Behörigheter och notifieringar', sub: 'Administrativ översikt · Fiktiva exempeldata', crumbs: [['Inställningar', '#/installningar']], body: body };
  }

  /* --- Inskanning --- */
  function pageInskanning() {
    const waiting = ['anna', 'omar', 'sara'].filter((w) => candStatus(w) === 'accepted' || (w === 'sara' && S.sara === 'accepted'));
    const onsite = ['anna', 'omar', 'sara'].filter((w) => candStatus(w) === 'onsite');
    const e = UI.errors.manual || {};
    const body = '<div class="grid-2">' + card('Ryd centrum – huvudentrén', '<p class="muted">Uppdrag: Översvämning · Skanna frivilligs QR-kod eller kontrollera registrerings-ID manuellt.</p>' +
      '<div class="scanner" aria-hidden="true"><span class="scanner__c scanner__c--tl"></span><span class="scanner__c scanner__c--tr"></span><span class="scanner__c scanner__c--bl"></span><span class="scanner__c scanner__c--br"></span><span class="scanner__line"></span><span class="scanner__txt">Simulerad QR-läsare</span></div>' +
      '<form class="form form--inline" data-form="manual" novalidate>' + field('manual', 'id', 'Registrerings-ID', '<input name="id" placeholder="t.ex. KK-1042" autocomplete="off" value="' + esc((UI.drafts.manual || {}).id || '') + '">', e.id, false) + '<button type="submit" class="btn btn--secondary">Kontrollera ID</button></form>' +
      '<button type="button" class="linkbtn small" data-action="scan-wrong">Simulera fel plats / kod</button>', { sub: 'Kontrollpunkt' }) +
      card('Väntas på plats', (waiting.length ? waiting.map((w) => '<div class="crow"><span class="avatar avatar--sm avatar--soft">' + CAND[w].name.split(' ').map((x) => x[0]).join('').replace('.', '') + '</span><div class="crow__main"><strong>' + CAND[w].name + ' · ' + CAND[w].id + '</strong><span class="muted small">' + CAND[w].skills + ' · accepterat uppdrag</span></div><a class="btn btn--primary btn--sm" href="#/inskanning/' + w + '/verifiera">' + icon('scan') + 'Skanna ' + CAND[w].name + '</a></div>').join('')
        : '<div class="empty empty--sm">' + icon('users', 'ic--xl') + '<p>Ingen accepterad frivillig väntar på inskanning.<br><a href="#/matchning">Skicka förfrågan via Matchning</a></p></div>') +
        (onsite.length ? '<h3 class="subhead">Redan inskannade</h3>' + onsite.map((w) => '<div class="crow"><span class="avatar avatar--sm">' + CAND[w].name.split(' ').map((x) => x[0]).join('').replace('.', '') + '</span><div class="crow__main"><strong>' + CAND[w].name + '</strong><span class="muted small">Inskannad ' + onsiteTime(w) + '</span></div>' + stChip('onsite') + '</div>').join('') : ''),
        { sub: 'Accepterade frivilliga för Översvämning' }) + '</div>';
    return { title: 'Inskanning på plats', sub: 'Verifiera identitet och tilldelad inställelseplats · Fiktiva exempeldata', body: body };
  }
  function pageVerifiera(who) {
    const c = CAND[who];
    if (!c) return pageNotFound();
    const s = candStatus(who);
    const ok = s === 'accepted';
    const st = staffing();
    const last = ok && st.onsite === 3;
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--' + (ok ? 'info' : 'warn') + '">' + icon('shield') + '</div>' + (last ? chip('warn', 'Sista platsen') : '') +
      '<h2 class="flow__h">' + c.name + ' · Registrerings-ID ' + c.id + '</h2><p>Tilldelat uppdrag: Översvämning</p>' +
      '<ul class="checklist"><li class="' + (ok ? 'is-ok' : 'is-bad') + '">' + icon(ok ? 'check' : 'x') + (ok ? 'Accepterat uppdrag' : 'Inget accepterat uppdrag – status: ' + ST[s].label) + '</li><li class="is-ok">' + icon('check') + 'Rätt inställelseplats · Ryd centrum</li><li class="is-ok">' + icon('check') + 'ID kontrollerad av platsansvarig</li></ul>' +
      (last ? '<p class="muted">' + st.onsite + ' av 4 på plats före kontroll.</p>' : '') +
      '<p class="muted small">Platsansvarig bekräftar fysisk närvaro efter kontroll.</p>' +
      '<div class="btnrow">' + (ok ? '<button type="button" class="btn btn--primary" data-action="confirm-scan" data-who="' + who + '">' + icon('check') + (last ? 'Bekräfta fysisk närvaro' : 'Bekräfta inskanning') + '</button>' : '<a class="btn btn--primary" href="#/inskanning/nekad">Neka inskanning</a>') + '<a class="btn btn--secondary" href="#/inskanning">Avbryt</a></div>') + '</div>';
    return { title: last ? 'Inskanning – sista platsen' : 'Verifiera närvaro', sub: 'Inskanning vid Ryd centrum · Fiktiva exempeldata', crumbs: [['Inskanning', '#/inskanning']], body: body };
  }
  function pageNekad() {
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--crit">' + icon('x') + '</div>' + chip('crit', 'Ingen bemanningsändring') + '<h2 class="flow__h">Fel inställelseplats eller ogiltig kod</h2><p>Kontrollera uppdrag, identitet och plats. Personen räknas inte som på plats.</p><div class="btnrow"><a class="btn btn--primary" href="#/inskanning">Försök igen</a></div>') + '</div>';
    return { title: 'Inskanning nekad', sub: 'Ingen bemanningsändring · Fiktiva exempeldata', crumbs: [['Inskanning', '#/inskanning']], body: body };
  }

  /* --- Schemaläggning --- */
  function timeline(rows) {
    const start = 12, end = 26;
    const pos = (h) => (h - start) / (end - start) * 100;
    const d = new Date();
    let now = d.getHours() + d.getMinutes() / 60;
    if (now < start) now += 24;
    if (now > end) now = 19.2;
    const ticks = [];
    for (let h = start; h <= end; h += 2) ticks.push('<span style="left:' + pos(h) + '%">' + pad(h % 24) + ':00</span>');
    return '<div class="tl"><div class="tl__axis"><div></div><div class="tl__ticks">' + ticks.join('') + '</div><div></div></div>' + rows.map((r) =>
      '<div class="tl__row"><div class="tl__who"><strong>' + r.name + '</strong><span class="muted small">' + r.mission + '</span></div><div class="tl__track"><span class="tl__now" style="left:' + pos(now) + '%"></span>' +
      '<span class="tl__bar tl__bar--' + r.tone + '" style="left:' + pos(r.a) + '%;width:' + (pos(r.b) - pos(r.a)) + '%">' + r.label + '</span></div><div class="tl__st">' + r.status + '</div></div>').join('') + '</div>';
  }
  function pageSchema() {
    const anna = candStatus('anna');
    const rows = [
      { name: 'Erik P.', mission: 'Översvämning', a: 17.9, b: 22, tone: 'ok', label: '17:55–22:00', status: chip('ok', 'På plats') },
      { name: 'Maja L.', mission: 'Översvämning', a: 17.95, b: 22, tone: 'ok', label: '17:58–22:00', status: chip('ok', 'På plats') },
      { name: 'Anna K.', mission: 'Översvämning', a: 18, b: 22, tone: anna === 'onsite' ? 'ok' : anna === 'accepted' ? 'warn' : 'plan', label: '18:00–22:00', status: stChip(anna) },
      { name: 'Lina S.', mission: 'Försörjningsstöd', a: 14, b: 18.15, tone: 'warn', label: '14:00–18:10', status: chip('warn', '3:e passet i rad · föreslå vila') },
      { name: 'Jonas B.', mission: 'Informationspunkt', a: 15, b: 17.5, tone: 'done', label: '15:00–17:30', status: chip('neutral', 'Utcheckad') },
      { name: 'Avlösning', mission: 'Översvämning', a: 22, b: 26, tone: 'gap', label: '2 platser obemannade', status: chip('crit', 'Saknar bemanning') }
    ];
    const body = card('Bemanningsprognos – kommande 12 timmar',
        forecastChart() + '<div class="chart-legend"><span><i class="k" style="background:#c2416b"></i>Bemanningsbehov</span><span><i class="k" style="background:#1076a8"></i>Planerad bemanning</span><span><i class="k k--gap"></i>Förväntad brist</span></div>' +
        '<div class="warnrow">' + icon('alert') + '<div><strong>Förväntad personalbrist från kl. 16.00.</strong><span>Hypotetisk prognos baserad på planerade arbetspass och bemanningsbehov. Agera innan bristen uppstår.</span></div><a class="btn btn--primary btn--sm" href="#/schema/avlosning">Planera avlösning</a></div>',
        { sub: 'Hur bemanningen förväntas förändras', cls: 'card--forecast' }) +
      card('Dagens pass', timeline(rows) + '<div class="btnrow"><a class="btn btn--primary" href="#/schema/avlosning">Planera avlösning</a><a class="btn btn--secondary" href="#/uppdrag/oversvamning">Se uppdrag</a><a class="btn btn--secondary" href="#/schema/historik">Passhistorik och feedback</a></div>', { sub: 'Linjen visar aktuell tid' }) +
      '<div class="banner banner--warn">' + icon('alert') + '<div><strong>En frivillig behöver avlösning efter sitt pass.</strong><span>Samordnaren bedömer belastning, pauser och uppdragets risknivå. Prognosen visar personalbrist från 16:00.</span></div></div>';
    return { title: 'Schemaläggning och uthållighet', sub: 'Planera pass, vila och avlösning · Fiktiva exempeldata', body: body };
  }
  function pageAvlosning() {
    const row = (key, from, to, desc) => '<div class="prow"><span class="avatar avatar--sm avatar--soft">' + to.split(' ').map((w) => w[0]).join('').replace('.', '') + '</span><div class="prow__who"><strong>' + from + ' → ' + to + '</strong><span class="muted small">' + desc + '</span></div><div class="prow__st">' + aiTag() + '</div><div class="prow__note muted small">Passbyte 22:00</div><div class="prow__act">' +
      (S.relief[key] ? chip('info', 'Förfrågan skickad') : '<button type="button" class="btn btn--primary btn--sm" data-action="relief" data-key="' + key + '">Skicka förfrågan</button>') + '</div></div>';
    const body = card('Avlösningsförslag', '<div class="plist">' + row('sara', 'Erik P.', 'Sara N.', 'Logistik · tillgänglig 22:00–02:00 · verifierad') + row('johan', 'Maja L.', 'Johan L.', 'Samordning · tillgänglig från 22:00') + '</div>' +
      '<p class="muted small">Skicka förfrågningar före passbyte. Bekräfta bemanning först när ersättarna är inskannade.</p><div class="btnrow"><a class="btn btn--secondary" href="#/matchning">Hitta frivilliga</a><a class="btn btn--secondary" href="#/schema">Tillbaka till schema</a></div>');
    return { title: 'Planera avlösning', sub: 'Översvämning · kommande pass · Fiktiva exempeldata', crumbs: [['Schemaläggning', '#/schema']], body: body };
  }
  function pageHistorik() {
    const rows = [['Erik P.', 'Översvämning', '17:55', '22:05', '4,2 h', chip('neutral', 'Utcheckad · vila till i morgon 12:00')], ['Maja L.', 'Översvämning', '17:58', '22:00', '4,0 h', chip('neutral', 'Utcheckad')], ['Lina S.', 'Försörjningsstöd', '14:00', '18:10', '4,2 h', chip('warn', '3:e passet i rad · föreslå vila')], ['Jonas B.', 'Informationspunkt', '15:00', '17:30', '2,5 h', chip('neutral', 'Utcheckad')]];
    const body = '<div class="kpis kpis--sm">' + kpi('Avslutade pass idag', 9, '4 uppdrag', '#/schema/historik', 'check') + kpi('Timmar i insats', '31 h', 'Snitt 3,4 h per pass', '#/schema/historik', 'clock') + kpi('Behöver vila', 2, 'Planera inte nya pass i dag', '#/schema', 'alert', 'warn') + kpi('Tydliga instruktioner', '8 av 9', 'Enligt frivilligas feedback', '#/schema/historik', 'chart') + '</div>' +
      card('Avslutade pass', '<div class="tablewrap"><table class="table"><thead><tr><th>Frivillig</th><th>Uppdrag</th><th>Incheckad</th><th>Utcheckad</th><th>Timmar</th><th>Status</th></tr></thead><tbody>' + rows.map((r) => '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td>' + r[4] + '</td><td>' + r[5] + '</td></tr>').join('') + '</tbody></table></div><p class="muted tiny">Utcheckade personer räknas inte som aktiv närvaro. Ersättare planeras i Schemaläggning.</p>') +
      card('Feedback från frivilliga', '<p class="muted small">Samlas in i frivilligportalen när passet avslutas.</p><blockquote class="quote">”Svårt att hitta huvudentrén på Ryd centrum.” <span>– Översvämning</span></blockquote><blockquote class="quote">”Behövde fler arbetshandskar.” <span>– Försörjningsstöd</span></blockquote>' +
        '<div class="btnrow"><button type="button" class="btn btn--primary" data-action="share-feedback">Dela med platsansvarig</button><a class="btn btn--secondary" href="#/schema">Tillbaka till schemaläggning</a></div>');
    return { title: 'Passhistorik och feedback', sub: 'Utcheckade pass, belastning och återkoppling efter insats · Fiktiva exempeldata', crumbs: [['Schemaläggning', '#/schema']], body: body };
  }

  /* --- Buffertpool --- */
  function pageBuffert() {
    const body = '<div class="grid-2">' + card('Översvämning · Ryd centrum', '<p>2 potentiella reserver · logistik och transport</p><div class="btnrow"><a class="btn btn--primary" href="#/buffertpool/oversvamning">Öppna uppdragets buffertpool</a></div>', { sub: 'Hög prioritet · 18:00–22:00' }) +
      card('Övriga uppdrag', '<p>Varje uppdrag har en separat kandidatlista baserad på sina krav och tider.</p><a class="linkbtn" href="#/uppdrag">Välj ett uppdrag i uppdragslistan →</a>') + '</div>';
    return { title: 'Buffertpooler per uppdrag', sub: 'Välj uppdrag för att se dess potentiella ersättare · Fiktiva exempeldata', body: body };
  }
  function pageBuffertOv() {
    const verified = 1 + (S.mikaelVerified ? 1 : 0);
    const saraSt = S.sara;
    const sara = saraSt === 'buffer' ? '<a class="btn btn--primary btn--sm" href="#/matchning/sara/granska">Granska förfrågan</a>' : stChip(saraSt);
    const mik = !S.mikaelVerified ? '<a class="btn btn--secondary btn--sm" href="#/buffertpool/mikael">Verifiera uppgifter</a>' : S.mikael === 'requested' ? stChip('requested') : '<button type="button" class="btn btn--primary btn--sm" data-action="mikael-request">Skicka förfrågan</button>';
    const body = card('', '<p class="lead">2 potentiella reserver · ' + verified + ' verifierad' + (verified > 1 ? 'e' : '') + ' · ' + (2 - verified) + ' kräver kontroll</p><p class="muted">Reserver matchas mot uppdragets krav och tillgänglighet. De är inte tilldelade.</p>', { cls: 'card--hero' }) +
      card('Reserver', '<div class="plist">' +
        '<div class="prow"><span class="avatar avatar--sm avatar--soft">SN</span><div class="prow__who"><strong>Sara N.</strong><span class="muted small">Logistik · Lagerhantering</span></div><div class="prow__st">' + chip('ok', 'Kompetenser verifierade') + '</div><div class="prow__note muted small">Tillgänglig 18–22 · ersätter logistikkompetens</div><div class="prow__act">' + sara + '</div></div>' +
        '<div class="prow"><span class="avatar avatar--sm avatar--soft">MB</span><div class="prow__who"><strong>Mikael B.</strong><span class="muted small">Transport · B-körkort</span></div><div class="prow__st">' + (S.mikaelVerified ? chip('ok', 'Körkort verifierat') : chip('warn', 'Körkort behöver verifieras')) + '</div><div class="prow__note muted small">Tillgänglig idag · potentiell transportreserv</div><div class="prow__act">' + mik + '</div></div></div>') +
      card('Så fungerar bufferten', '<p>Vid avböjande eller no-show: avsluta tidigare tilldelning, välj lämplig reserv, kontrollera aktuell tillgänglighet och skicka ny förfrågan.</p><p class="muted small">Tumregel: poolen rymmer dubbelt så många reserver som tilldelade platser – t.ex. 3 tilldelade ger en pool med 6.</p><a class="linkbtn" href="#/matchning">Tillbaka till matchning →</a>');
    return { title: 'Buffertpool – Översvämning', sub: 'Ryd centrum · 18–22 · Uppdragsspecifika reserver · Fiktiva exempeldata', crumbs: [['Buffertpool', '#/buffertpool']], body: body };
  }
  function pageMikael() {
    const body = '<div class="flow">' + card('', '<div class="flow__icon flow__icon--warn">' + icon('shield') + '</div><h2 class="flow__h">Mikael B. · Transport · B-körkort</h2><p>Körkortsuppgift är självrapporterad. Samordnaren måste kontrollera behörigheten innan en transportförfrågan skickas.</p>' +
      '<p class="muted">Status: ' + (S.mikaelVerified ? 'Verifierad' : 'Ej verifierad') + ' · ej tilldelad · ej på plats</p>' +
      '<div class="btnrow">' + (S.mikaelVerified ? chip('ok', 'Körkort verifierat') : '<button type="button" class="btn btn--primary" data-action="mikael-verify">' + icon('check') + 'Markera körkort som kontrollerat</button>') + '<a class="btn btn--secondary" href="#/buffertpool/oversvamning">Tillbaka till buffertpool</a></div>') + '</div>';
    return { title: 'Verifiera reserv', sub: 'Mikael B. · Övningsscenario', crumbs: [['Buffertpool', '#/buffertpool'], ['Översvämning', '#/buffertpool/oversvamning']], body: body };
  }

  /* --- Sammanfattande rapport (genereras automatiskt från aktuellt läge) --- */
  function buildReport() {
    const st = staffing();
    const ms = missions();
    const at = new Date();
    const areas = allAreas();
    const decided = [];
    let openSugg = 0;
    areas.forEach((a) => areaSuggs(a).forEach((x) => {
      const d = S.decisions[x.key];
      if (d) decided.push({ area: a.name, title: x.s.title, status: d.status, at: d.at }); else openSugg++;
    }));
    if (S.aiHint === 'approved') decided.push({ area: 'Områdesöversikt', title: 'Omfördela 6 frivilliga från Centrum till Ryd', status: 'approved', at: '–' });
    const worst = OMRADEN.slice().sort((a, b) => b.missing - a.missing)[0];
    const best = OMRADEN.slice().sort((a, b) => (b.avail - b.missing) - (a.avail - a.missing))[0];
    const areaMissing = OMRADEN.reduce((n, o) => n + o.missing, 0);
    const q = queueCount();
    const anna = candStatus('anna');
    const high = ms.filter((m) => m.prio === 'hog');
    const highMissing = high.reduce((n, m) => n + Math.max(0, m.need - m.onsite), 0);
    const steps = todoItems(st);
    const summary = 'Kl. ' + hm(at) + ' pågår ' + activeCount() + ' uppdrag, varav ' + unmannedCount() + ' saknar bemanning och 3 är kritiska behov. ' +
      'Störst personalbrist finns i ' + worst.name + ' (' + worst.missing + ' saknas), medan ' + best.name + ' har god tillgång (' + best.avail + ' tillgängliga). ' +
      'Översvämning i Ryd centrum har ' + st.onsite + ' av 4 på plats' + (st.full ? ' och är fullbemannat. ' : ' – ' + st.missing + ' saknas. ') +
      'Prognosen visar personalbrist från kl. 16.00 med som mest 17 saknade personer kl. 20.00. ' +
      (q ? q + ' nya registreringar väntar på verifiering. ' : 'Verifieringskön är tom. ') +
      (decided.length ? decided.filter((d) => d.status === 'approved').length + ' åtgärder har beslutats och ' : '') + openSugg + ' AI-förslag väntar på beslut.';
    return { at: at, st: st, ms: ms, areas: areas, decided: decided, openSugg: openSugg, worst: worst, best: best, areaMissing: areaMissing, q: q, anna: anna, high: high, highMissing: highMissing, steps: steps, summary: summary };
  }
  function pageSammanfattning() {
    if (!UI.report) UI.report = buildReport();
    const r = UI.report;
    const crumbs = [['Rapporter', '#/rapporter']];
    if (r.loading) {
      return { title: 'Sammanfattande rapport', sub: 'Genererar rapport…', crumbs: crumbs, noCreate: true, body: '<div class="report report--loading" aria-busy="true">' + '<div class="gen">' + icon('spark', 'ic--xl') + '<strong>KrisKollen sammanställer lägesbilden…</strong><span>Uppdrag · bemanning · insatsområden · prognos · beslut · resurser</span></div>' + '<div class="skel"></div><div class="skel skel--s"></div><div class="skel"></div><div class="skel skel--m"></div></div>' };
    }
    const st = r.st;
    const sec = (n, title, html) => '<section class="report__sec"><h2><span>' + n + '</span>' + title + '</h2>' + html + '</section>';
    const stat = (v, l, tone) => '<div class="rstat' + (tone ? ' rstat--' + tone : '') + '"><span>' + v + '</span><small>' + l + '</small></div>';
    const missionRows = r.ms.filter((m) => m.prio === 'hog' || m.onsite === 0).map((m) => { const s = missionState(m); return '<tr><th scope="row">' + esc(m.name) + '</th><td>' + esc(m.place) + '</td><td class="num">' + m.onsite + '/' + m.need + '</td><td class="num">' + m.accepted + '</td><td>' + chip(s[0], s[1]) + '</td><td>' + chip(PRIO[m.prio][0], PRIO[m.prio][1]) + '</td></tr>'; }).join('');
    const areaRows = r.areas.map((a) => {
      const t = TYPES[a.type] || TYPES.annat;
      const appr = areaSuggs(a).filter((x) => { const d = S.decisions[x.key]; return d && d.status === 'approved'; }).length;
      const open = areaSuggs(a).filter((x) => !S.decisions[x.key]).length;
      return '<tr><th scope="row">' + esc(a.name) + '</th><td>' + t.label + '</td><td>' + esc(a.district) + '</td><td>' + esc(a.vad.problem) + '</td><td class="num ' + (a.vad.saknas ? 'txt-crit strong' : '') + '">' + a.vad.saknas + '</td><td class="num">' + appr + '</td><td class="num">' + open + '</td></tr>';
    }).join('');
    const omr = OMRADEN.map((o) => '<tr><th scope="row">' + o.name + '</th><td class="num">' + o.have + '/' + o.need + '</td><td class="num">' + o.avail + '</td><td class="num txt-crit strong">' + o.missing + '</td></tr>').join('');
    const decisions = r.decided.length ? '<ul class="rlist">' + r.decided.map((d) => '<li>' + (d.status === 'approved' ? chip('ok', 'Godkänd') : chip('neutral', 'Avslagen')) + '<span><strong>' + esc(d.title) + '</strong> · ' + esc(d.area) + (d.at !== '–' ? ' · kl. ' + d.at : '') + '</span></li>').join('') + '</ul>'
      : '<p class="muted">Inga beslut har fattats ännu. ' + r.openSugg + ' AI-förslag väntar på samordnarens beslut.</p>';
    const body = '<article class="report">' +
      '<header class="report__head"><div><span class="eyebrow">KrisKollen · Sambandsportalen</span><h2 class="report__title">Sammanfattande lägesrapport</h2><p class="muted">Linköpings kommun · Övningsscenario · Genererad ' + r.at.toLocaleDateString('sv-SE') + ' kl. ' + hm(r.at) + ' · Upprättad för Anna Sjöberg, Samordnare</p></div>' +
      '<div class="report__badge">' + chip(r.st.full ? 'ok' : 'warn', r.st.full ? 'Läge: under kontroll' : 'Läge: förhöjt') + '</div></header>' +
      sec(1, 'Läget i korthet', '<div class="aisum"><span class="ai-tag">' + icon('spark') + 'AI-sammanfattning</span><p>' + esc(r.summary) + '</p></div>') +
      sec(2, 'Nyckeltal', '<div class="rstats">' + stat(activeCount(), 'aktiva uppdrag') + stat(unmannedCount(), 'obemannade uppdrag', 'warn') + stat(3, 'kritiska behov', 'crit') + stat(38, 'tillgängliga frivilliga') + stat(r.areaMissing, 'saknas i områdena', 'crit') + stat(r.q, 'väntar på verifiering', r.q ? 'warn' : '') + '</div>') +
      sec(3, 'Kritiska behov och obemannade uppdrag', '<table class="table"><thead><tr><th>Uppdrag</th><th>Plats</th><th class="num">På plats</th><th class="num">Accepterade</th><th>Status</th><th>Prioritet</th></tr></thead><tbody>' + missionRows + '</tbody></table><p class="muted small">Uppdrag med hög prioritet saknar totalt ' + r.highMissing + ' personer på plats. Bemanning räknas först vid inskanning på rätt plats.</p>') +
      sec(4, 'Geografisk lägesbild', '<table class="table"><thead><tr><th>Insatsområde</th><th>Typ</th><th>Område</th><th>Problem</th><th class="num">Saknas</th><th class="num">Beslutade</th><th class="num">Öppna förslag</th></tr></thead><tbody>' + areaRows + '</tbody></table>' +
        '<h3 class="subhead">Jämförelse mellan områden</h3><table class="table"><thead><tr><th>Område</th><th class="num">Bemanning</th><th class="num">Tillgängliga</th><th class="num">Saknas</th></tr></thead><tbody>' + omr + '</tbody></table>' +
        '<p class="muted small">' + esc(r.best.name) + ' har god tillgång och kan stödja ' + esc(r.worst.name) + ', där behovet är störst.</p>') +
      sec(5, 'Prognos kommande 12 timmar', '<div class="report__chart">' + forecastChart() + '</div><ul class="rbullets"><li>Personalbrist väntas från <strong>kl. 16.00</strong>.</li><li>Störst gap kl. 20.00: behov 45, planerat 28 – <strong>17 personer saknas</strong>.</li><li>Planerad bemanning sjunker till 20 vid midnatt – avlösning behöver planeras före kl. 22.00.</li></ul>') +
      sec(6, 'Beslut som fattats', decisions) +
      sec(7, 'Frivilliga, uthållighet och verifiering', '<ul class="rbullets"><li>Anna K. (Översvämning): <strong>' + ST[r.anna].label + '</strong>' + (readSync().annaVerified ? ' · kompetenser verifierade' : ' · kompetenser självrapporterade') + '.</li>' +
        '<li>Omar H.: ' + ST[candStatus('omar')].label + ' · Sara N. (reserv): ' + (S.sara === 'buffer' ? 'i buffertpoolen' : ST[S.sara].label) + '.</li>' +
        '<li>' + r.q + ' nya registreringar väntar på verifiering' + (S.complement.lars ? ', komplettering begärd från Lars E.' : '') + '.</li>' +
        '<li>2 frivilliga behöver vila – Lina S. har gjort tredje passet i rad.</li>' +
        '<li>Avlösningsförfrågningar skickade: ' + Object.keys(S.relief).length + ' av 2.' + (S.groups.length ? ' Arbetsgrupper skapade: ' + S.groups.length + '.' : '') + '</li></ul>') +
      sec(8, 'Resurser och samverkan', '<ul class="rbullets"><li>3 fordon, 12 första hjälpen-kit och 25 skyddsutrustningar tillgängliga' + (S.resourceRequested ? ' · förfrågan om Fordon 01 väntar på godkännande' : '') + '.</li><li>Vattentank (1 m³) och lastbil registrerade via AI-intervju – vattentanken väntar på verifiering.</li><li>5 anslutna organisationer delar 8 resurser. Senaste lägesuppdatering kl. ' + (S.shareAt || '17:40') + '.</li></ul>') +
      sec(9, 'Rekommenderade nästa steg', '<ol class="rsteps">' + r.steps.map((it) => '<li><span>' + (it[4] || it[1]) + '</span><a class="linkbtn noprint" href="' + it[2] + '">' + it[3] + ' →</a></li>').join('') + '</ol>') +
      '<footer class="report__foot">Rapporten genererades automatiskt av KrisKollen utifrån aktuell lägesbild. AI-sammanfattningen är ett beslutsstöd – samordnaren ansvarar för bedömning och beslut. Fiktiva exempeldata.</footer>' +
      '</article>';
    return {
      title: 'Sammanfattande rapport', sub: 'Genererad kl. ' + hm(r.at) + ' från aktuell lägesbild', crumbs: crumbs, noCreate: true, body: body,
      actions: '<button type="button" class="btn btn--secondary" data-action="gen-report">' + icon('refresh') + 'Generera på nytt</button><button type="button" class="btn btn--secondary" data-action="copy-report">Kopiera text</button><button type="button" class="btn btn--primary" data-action="print">' + icon('print') + 'Skriv ut / spara PDF</button>'
    };
  }

  function pageNotFound() {
    return { title: 'Sidan finns inte', body: card('', '<div class="empty">' + icon('map', 'ic--xl') + '<p>Sidan kunde inte hittas.</p><a class="btn btn--primary" href="#/lagesbild">Till lägesbilden</a></div>') };
  }

  /* ------------------------------------------------------------------ */
  /* Router                                                               */
  /* ------------------------------------------------------------------ */
  const ROUTES = [
    [/^lagesbild$/, pageDashboard, 'lagesbild'],
    [/^karta(?:\/(historik))?$/, pageKarta, 'karta'],
    [/^uppdrag$/, pageUppdrag, 'uppdrag', 'uppdrag'],
    [/^uppdrag\/nytt$/, pageNytt, 'uppdrag', 'uppdrag'],
    [/^uppdrag\/nytt\/granska$/, pageNyttGranska, 'uppdrag', 'uppdrag'],
    [/^uppdrag\/nytt\/klart$/, pageNyttKlart, 'uppdrag', 'uppdrag'],
    [/^uppdrag\/oversvamning$/, pageOversvamning, 'uppdrag', 'uppdrag'],
    [/^uppdrag\/([\w-]+)$/, pageMissionGeneric, 'uppdrag', 'uppdrag'],
    [/^matchning$/, pageMatchning, 'uppdrag', 'matchning'],
    [/^matchning\/(anna|omar|sara)\/(granska|skickad|accepterad|inskannad)$/, pageFlow, 'uppdrag', 'matchning'],
    [/^arbetsgrupper$/, pageGrupper, 'uppdrag', 'arbetsgrupper'],
    [/^buffertpool$/, pageBuffert, 'uppdrag', 'buffertpool'],
    [/^buffertpool\/oversvamning$/, pageBuffertOv, 'uppdrag', 'buffertpool'],
    [/^buffertpool\/mikael$/, pageMikael, 'uppdrag', 'buffertpool'],
    [/^frivilliga$/, pageFrivilliga, 'frivilliga', 'frivilliga'],
    [/^frivilliga\/anna$/, pageAnna, 'frivilliga', 'frivilliga'],
    [/^frivilliga\/registrera$/, pageSpont, 'frivilliga', 'frivilliga'],
    [/^frivilliga\/registrera\/granskad$/, pageSpontKlar, 'frivilliga', 'frivilliga'],
    [/^verifieringsko$/, pageKo, 'frivilliga', 'verifieringsko'],
    [/^overskott$/, pageOverskott, 'frivilliga', 'overskott'],
    [/^inskanning$/, pageInskanning, 'paplats', 'inskanning'],
    [/^inskanning\/nekad$/, pageNekad, 'paplats', 'inskanning'],
    [/^inskanning\/(anna|omar|sara)\/verifiera$/, pageVerifiera, 'paplats', 'inskanning'],
    [/^schema$/, pageSchema, 'paplats', 'schema'],
    [/^schema\/avlosning$/, pageAvlosning, 'paplats', 'schema'],
    [/^schema\/historik$/, pageHistorik, 'paplats', 'historik'],
    [/^samverkan$/, pageSamverkan, 'samverkan', 'samverkan'],
    [/^samverkan\/frivilliggruppen$/, pageOrg, 'samverkan', 'samverkan'],
    [/^samverkan\/dela$/, pageDela, 'samverkan', 'samverkan'],
    [/^samverkan\/delad$/, pageDelad, 'samverkan', 'samverkan'],
    [/^resurser$/, pageResurser, 'samverkan', 'resurser'],
    [/^resurser\/fordon$/, pageFordon, 'samverkan', 'resurser'],
    [/^resurser\/fordon\/skickad$/, pageFordonSkickad, 'samverkan', 'resurser'],
    [/^utbildningar$/, pageUtb, 'samverkan', 'utbildningar'],
    [/^utbildningar\/skickad$/, pageUtbSkickad, 'samverkan', 'utbildningar'],
    [/^rapporter$/, pageRapporter, 'rapporter'],
    [/^rapporter\/bemanning$/, pageRappBem, 'rapporter'],
    [/^rapporter\/sammanfattning$/, pageSammanfattning, 'rapporter'],
    [/^installningar$/, pageInst, 'installningar'],
    [/^installningar\/behorigheter$/, pageBehorigheter, 'installningar']
  ];
  const app = document.getElementById('app');
  function currentPath() { return (location.hash || '').replace(/^#\/?/, '') || 'lagesbild'; }
  function render() {
    const path = currentPath();
    let found = null;
    for (let i = 0; i < ROUTES.length; i++) {
      const m = path.match(ROUTES[i][0]);
      if (m) { found = { fn: ROUTES[i][1], nav: ROUTES[i][2], tab: ROUTES[i][3], params: m.slice(1) }; break; }
    }
    const page = found ? found.fn.apply(null, found.params) : pageNotFound();
    const nav = found ? found.nav : '';
    app.innerHTML = '<div class="shell">' + sidebar(nav) + '<main class="main" id="main">' + subnav(nav, found && found.tab) + topbar(page) + '<div class="content">' + page.body + '</div></main></div>';
    document.title = page.title.replace(/<[^>]+>/g, '') + ' · Sambandsportalen';
    if (page.after) page.after();
    mountMaps();
  }
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ------------------------------------------------------------------ */
  /* Toast                                                                */
  /* ------------------------------------------------------------------ */
  function toast(msg, tone) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast toast--' + (tone || 'ok');
    el.innerHTML = icon(tone === 'crit' ? 'alert' : tone === 'info' ? 'spark' : 'check') + '<span>' + msg + '</span>';
    host.appendChild(el);
    setTimeout(() => { el.classList.add('is-out'); }, 3600);
    setTimeout(() => { el.remove(); }, 4100);
  }

  /* ------------------------------------------------------------------ */
  /* Händelser                                                            */
  /* ------------------------------------------------------------------ */
  const ACTIONS = {
    'demo-toggle': () => { UI.demoOpen = !UI.demoOpen; render(); },
    reset: () => {
      lsDel(STORE_KEY);
      S = defaults();
      writeSync({ annaStatus: 'none', annaVerified: false });
      UI.demoOpen = false; UI.draw = null; UI.newArea = null; UI.group = null; UI.drafts = {}; UI.errors = {}; UI.selectedArea = 'A';
      toast('Demon är återställd');
      go('#/lagesbild');
    },
    'toggle-layer': (el) => { S.layers[el.dataset.layer] = !S.layers[el.dataset.layer]; save(); render(); },
    'select-area': (el) => {
      if (UI.draw) return;
      if (el.dataset.nav || currentPath().indexOf('karta') !== 0) { UI.selectedArea = el.dataset.id; UI.newArea = null; go(el.dataset.nav || '#/karta'); return; }
      selectArea(el.dataset.id);
      if (el.dataset.scroll) { const m = document.querySelector('.mapwrap'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    },
    'ldraw-start': (el) => {
      UI.draw = { mode: el.dataset.mode === 'circle' ? 'circle' : 'polygon', geo: [], points: [], center: null, radius: 0 };
      UI.newArea = null; UI.addSugg = null; UI.errors['new-area'] = {}; UI.selectedProblem = null; UI.problemForm = null;
      if (!document.querySelector('[data-lmap="full"]')) { go('#/karta'); return; }
      render();
      const m = document.querySelector('.mapwrap'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'ldraw-undo': () => { if (UI.draw && LMAPS.full) { UI.draw.geo.pop(); LMAPS.full.redraw(); } },
    'ldraw-cancel': () => { UI.draw = null; render(); },
    'ldraw-done': () => finishLeafDraw(),
    'problem-new': () => {
      if (!LMAPS.full) { UI.problemForm = null; go('#/karta'); return; }
      const c = LMAPS.full.map.getCenter();
      openProblemForm([c.lat, c.lng]);
      const m = document.querySelector('.mapwrap'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'problem-select': (el) => {
      if (!LMAPS.full) { UI.selectedProblem = el.dataset.id; UI.selectedArea = null; go('#/karta'); return; }
      selectProblem(el.dataset.id, true);
      const m = document.querySelector('.mapwrap'); if (m && el.dataset.scroll) m.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'problem-focus': (el) => { const p = problems().find((x) => x.id === el.dataset.id); if (p && LMAPS.full) LMAPS.full.map.flyTo(p.at, 15, { duration: 0.6 }); },
    'problem-edit': (el) => { const p = problems().find((x) => x.id === el.dataset.id); if (p) openProblemForm(p.at.slice(), p); },
    'problem-cancel': () => { UI.problemForm = null; UI.errors.problem = {}; refreshMapPanel(true); if (LMAPS.full) drawContent(LMAPS.full); },
    'problem-more': (el) => {
      const id = el.dataset.id;
      UI.suggLoading = id; refreshMapPanel();
      setTimeout(() => {
        const p = problems().find((x) => x.id === id);
        const pool = PSUGG[p.cat] || PSUGG.annat;
        S.problemSet = Object.assign({}, S.problemSet, { [id]: (((S.problemSet || {})[id] || 0) + 3) % pool.length });
        UI.suggLoading = null; save(); refreshMapPanel();
      }, 700);
    },
    'problem-delete': (el) => {
      S.problems = problems().filter((x) => x.id !== el.dataset.id);
      UI.selectedProblem = null; save();
      toast('Problemet är markerat som åtgärdat', 'info');
      refreshMapPanel(true); if (LMAPS.full) drawContent(LMAPS.full);
    },
    'sugg-add': (el) => { UI.addSugg = el.dataset.area; UI.errors.sugg = {}; UI.drafts.sugg = null; refreshMapPanel(); const f = document.querySelector('[data-form="sugg"] input'); if (f) f.focus(); },
    'sugg-cancel': () => { UI.addSugg = null; UI.errors.sugg = {}; refreshMapPanel(); },
    'draw-start': (el) => {
      if (LEAF) { ACTIONS['ldraw-start']({ dataset: { mode: (el && el.dataset && el.dataset.mode) || 'polygon' } }); return; }
      UI.draw = { points: [] }; UI.newArea = null; UI.errors['new-area'] = {};
      if (!document.querySelector('.mapwrap')) { go('#/karta'); return; }
      render();
      const m = document.querySelector('.mapwrap'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    'draw-undo': () => { if (UI.draw) { UI.draw.points.pop(); render(); } },
    'draw-cancel': () => { UI.draw = null; render(); },
    'draw-done': () => { if (UI.draw && UI.draw.points.length >= 3) { UI.newArea = UI.draw.points; UI.draw = null; UI.drafts['new-area'] = {}; render(); const f = document.querySelector('[data-form="new-area"] input'); if (f) f.focus(); } },
    'area-cancel': () => { UI.newArea = null; UI.errors['new-area'] = {}; render(); },
    'area-delete': (el) => { S.customAreas = S.customAreas.filter((a) => a.id !== el.dataset.id); UI.selectedArea = 'A'; save(); toast('Området togs bort', 'info'); render(); },
    decide: (el) => { S.decisions[el.dataset.area + ':' + el.dataset.i] = { status: el.dataset.status, at: nowHM() }; save(); if (LMAPS.full) { const pick = problems().some((x) => x.id === el.dataset.area); refreshMapPanel(); toast(el.dataset.status === 'approved' ? (pick ? 'Åtgärden är vald' : 'Åtgärden är beslutad') : (pick ? 'Alternativet avfärdades' : 'Förslaget avslogs'), el.dataset.status === 'approved' ? 'ok' : 'info'); return; } toast(el.dataset.status === 'approved' ? 'Åtgärden är beslutad' : 'Förslaget avslogs', el.dataset.status === 'approved' ? 'ok' : 'info'); render(); },
    undecide: (el) => { delete S.decisions[el.dataset.area + ':' + el.dataset.i]; save(); if (LMAPS.full) refreshMapPanel(); else render(); },
    'todo-all': () => { UI.todoAll = !UI.todoAll; render(); },
    'surplus-step': (el) => {
      const plan = surplusPlan();
      plan[el.dataset.id] = Math.max(0, plan[el.dataset.id] + Number(el.dataset.d));
      S.surplus = Object.assign({}, S.surplus, { plan: plan });
      save(); render();
    },
    'surplus-edit': () => { UI.surplusEdit = !UI.surplusEdit; render(); },
    'surplus-reset': () => { S.surplus = Object.assign({}, S.surplus, { plan: null }); save(); render(); },
    'surplus-approve': () => {
      const plan = surplusPlan();
      const used = SURPLUS_CATS.reduce((n, c) => n + plan[c.id], 0);
      if (used !== SURPLUS_REG - SURPLUS_NEED) return;
      S.surplus = Object.assign({}, S.surplus, { approved: nowHM() });
      UI.surplusEdit = false;
      save(); render();
      toast('Fördelningsplanen är godkänd – ' + fmtN(used) + ' frivilliga får besked');
    },
    'surplus-reopen': () => { S.surplus = Object.assign({}, S.surplus, { approved: null }); save(); render(); },
    'scroll-to': (el) => {
      const t = document.getElementById(el.dataset.target);
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'ai-hint': (el) => { S.aiHint = el.dataset.v || null; save(); if (S.aiHint === 'approved') toast('Omfördelning beslutad – förfrågningar skickas'); render(); },
    'set-filter': (el, e) => { e.preventDefault(); S.missionFilter = el.dataset.filter; save(); go('#/uppdrag'); },
    'vol-filter': (el) => { UI.volFilter = el.dataset.filter; document.querySelectorAll('[data-action="vol-filter"]').forEach((b) => { const on = b.dataset.filter === UI.volFilter; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); applyVolFilter(); },
    'send-request': (el) => { const w = el.dataset.who; setCand(w, 'requested'); toast('Förfrågan skickad till ' + CAND[w].name); go('#/matchning/' + w + '/skickad'); },
    'sim-accept': (el) => { const w = el.dataset.who; setCand(w, 'accepted'); toast(CAND[w].name + ' har tackat ja'); if (el.dataset.next) go('#/matchning/' + w + '/accepterad'); else render(); },
    'sim-decline': (el) => { const w = el.dataset.who; setCand(w, 'declined'); toast(CAND[w].name + ' har tackat nej', 'crit'); go('#/uppdrag/oversvamning'); },
    noshow: (el) => { const w = el.dataset.who; setCand(w, 'noshow'); toast(CAND[w].name + ' markerad som no-show', 'crit'); go('#/uppdrag/oversvamning'); },
    'confirm-scan': (el) => { const w = el.dataset.who; setCand(w, 'onsite'); const st = staffing(); toast(CAND[w].name + ' inskannad – ' + st.onsite + '/4 på plats' + (st.full ? ' · Fullbemannat' : '')); go('#/matchning/' + w + '/inskannad'); },
    'scan-wrong': () => go('#/inskanning/nekad'),
    verify: (el) => { const id = el.dataset.id; if (id === 'anna') writeSync({ annaVerified: true }); else { S.verified[id] = true; save(); } toast(QUEUE.find((q) => q.id === id).name + ' är verifierad'); render(); },
    complement: (el) => { S.complement[el.dataset.id] = true; save(); toast('Komplettering begärd från Lars E.', 'info'); render(); },
    'mission-create': () => {
      const d = S.draft; if (!d) return;
      const m = { id: 'nytt-' + Date.now().toString(36), name: d.name, place: d.place, skill: d.skill, prio: d.prio || 'normal', time: d.from + '–' + d.to, need: Math.max(1, parseInt(d.need, 10) || 1), area: d.area || null, desc: d.desc, risk: d.risk, ansvarig: d.ansvarig, isNew: true };
      S.created.unshift(m); S.draft = null; UI.drafts.mission = null; save();
      toast('Uppdraget ”' + esc(m.name) + '” är skapat');
      go('#/uppdrag/nytt/klart');
    },
    'mission-cancel': () => { UI.drafts.mission = null; UI.errors.mission = {}; S.draft = null; save(); },
    'group-reroll': () => { if (!UI.group) return; S.groupSeed++; save(); UI.group = generateGroup(UI.group.opts, S.groupSeed); render(); },
    'group-approve': () => { if (!UI.group) return; S.groups.unshift({ name: 'Arbetsgrupp ' + UI.group.opts.type + ' – ' + UI.group.opts.area, size: UI.group.members.length, at: nowHM() }); save(); toast('Förfrågningar skickade till ' + UI.group.members.length + ' frivilliga'); UI.group = null; render(); },
    'request-resource': () => { S.resourceRequested = true; save(); go('#/resurser/fordon/skickad'); },
    invite: () => { S.invited = true; save(); go('#/utbildningar/skickad'); },
    'share-insert': () => { const ta = document.querySelector('[data-form="share"] textarea'); if (!ta) return; const st = staffing(); ta.value = (ta.value ? ta.value + '\n' : '') + 'Översvämning: ' + st.onsite + ' av 4 på plats. Ytterligare kompetens behövs.'; ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); },
    'share-feedback': () => toast('Feedback delad med platsansvarig'),
    relief: (el) => { S.relief[el.dataset.key] = true; save(); toast('Avlösningsförfrågan skickad'); render(); },
    'mikael-verify': () => { S.mikaelVerified = true; save(); toast('Mikael B:s körkort är kontrollerat'); go('#/buffertpool/oversvamning'); },
    'mikael-request': () => { S.mikael = 'requested'; save(); toast('Förfrågan skickad till Mikael B.'); render(); },
    'toggle-notif': (el) => { const k = el.dataset.key; S.notif[k] = !S.notif[k]; save(); render(); },
    print: () => window.print(),
    'gen-report': () => { UI.report = { loading: true }; go('#/rapporter/sammanfattning'); setTimeout(() => { UI.report = buildReport(); if (currentPath() === 'rapporter/sammanfattning') render(); }, 1200); },
    'copy-report': () => {
      const el = document.querySelector('.report');
      if (!el) return;
      const text = el.innerText;
      const done = () => toast('Rapporten är kopierad som text');
      const fallback = () => { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (err) { toast('Kunde inte kopiera', 'crit'); } ta.remove(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    }
  };

  function runAction(el, e) {
    const fn = ACTIONS[el.dataset.action];
    if (fn) fn(el, e);
  }

  document.addEventListener('click', (e) => {
    // Ritläge: klick på kartan placerar hörn
    if (UI.draw) {
      const svg = e.target.closest && e.target.closest('svg.mapsvg');
      if (svg) {
        e.preventDefault();
        const p = svgPoint(svg, e);
        const pts = UI.draw.points;
        if (pts.length >= 3 && Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < 12) { ACTIONS['draw-done'](); return; }
        pts.push(p);
        render();
        return;
      }
    }
    const a = e.target.closest('[data-action]');
    if (a) {
      if (a.tagName === 'A' && a.dataset.action !== 'set-filter' && a.dataset.action !== 'select-area' && a.dataset.action !== 'mission-cancel') e.preventDefault();
      if (a.dataset.action === 'select-area' && a.tagName === 'A') e.preventDefault();
      runAction(a, e);
      return;
    }
    const g = e.target.closest('[data-go]');
    if (g && !e.target.closest('a, button')) go(g.dataset.go);
    if (UI.demoOpen && !e.target.closest('.demo')) { UI.demoOpen = false; render(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (UI.draw) { UI.draw = null; render(); return; }
      if (UI.demoOpen) { UI.demoOpen = false; render(); return; }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('g[data-action], tr[data-go], tr[data-action]')) {
      e.preventDefault();
      if (e.target.dataset.action) runAction(e.target, e); else go(e.target.dataset.go);
    }
  });
  document.addEventListener('mousemove', (e) => {
    if (!UI.draw || !UI.draw.points.length) return;
    const svg = e.target.closest && e.target.closest('svg.mapsvg');
    const line = document.getElementById('draw-preview');
    if (!line) return;
    if (!svg) { line.setAttribute('visibility', 'hidden'); return; }
    const p = svgPoint(svg, e), last = UI.draw.points[UI.draw.points.length - 1];
    line.setAttribute('x1', last[0]); line.setAttribute('y1', last[1]); line.setAttribute('x2', p[0]); line.setAttribute('y2', p[1]);
    line.setAttribute('visibility', 'visible');
  });
  function svgPoint(svg, evt) {
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.round(Math.max(90, Math.min(730, p.x))), Math.round(Math.max(60, Math.min(480, p.y)))];
  }

  // Formulärutkast sparas vid inmatning så att inget försvinner vid omritning
  document.addEventListener('input', (e) => {
    const f = e.target.closest('form[data-form]');
    if (f && f.dataset.form !== 'hist') {
      UI.drafts[f.dataset.form] = readForm(f);
      const fieldEl = e.target.closest('.field, .check');
      if (fieldEl && fieldEl.classList.contains('has-error') && String(e.target.value || '').trim()) {
        fieldEl.classList.remove('has-error');
        const err = fieldEl.querySelector('.field__err'); if (err) err.remove();
      }
    }
    if (e.target.matches('[data-vol-search]')) { UI.volQuery = e.target.value; applyVolFilter(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-hist]')) { UI.hist[e.target.name] = e.target.value; render(); return; }
    const f = e.target.closest('form[data-form]');
    if (f && f.dataset.form !== 'hist') UI.drafts[f.dataset.form] = readForm(f);
  });
  ACTIONS['hist-area'] = (el) => { UI.hist.area = UI.hist.area === el.dataset.area ? 'Hela kommunen' : el.dataset.area; render(); };

  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const name = f.dataset.form;
    const d = readForm(f);
    UI.drafts[name] = d;
    if (name === 'mission') {
      if (d.need && !(parseInt(d.need, 10) > 0)) d.need = '';
      if (!validate('mission', d, MISSION_RULES)) { render(); focusFirstError(); return; }
      S.draft = d; save(); go('#/uppdrag/nytt/granska');
    } else if (name === 'new-area') {
      if (!validate('new-area', d, { name: 'Ange ett namn', type: 'Välj typ', place: 'Ange plats', ansvarig: 'Välj ansvarig samordnare' })) { render(); focusFirstError(); return; }
      const id = 'X' + Date.now().toString(36);
      const na = UI.newArea;
      const geo = Array.isArray(na) ? null : na.kind === 'circle' ? circleGeo(na.center, na.radius) : na.geo;
      const points = geo ? geo.map(geoToSvg) : na;
      S.customAreas.push({
        id: id, custom: true, name: d.name, type: d.type, district: geo ? 'Nära ' + nearestDistrict(centroid(points)) : 'Eget område', place: d.place, points: points,
        geo: geo || undefined, circle: na.kind === 'circle' ? { center: na.center, radius: na.radius } : undefined,
        ansvarig: d.ansvarig, frivilliga: 'Inga tilldelade ännu', uppdrag: 'Inga kopplade uppdrag ännu', resurser: 'Inga resurser kopplade ännu',
        sakerhet: d.sakerhet || 'Inga säkerhetsinstruktioner angivna ännu.',
        vad: { problem: 'Ingen lägesdata ännu – komplettera efter bedömning på plats', omfattning: '–', bemanning: [0, 0], saknas: 0 },
        ai: AI_TEMPLATES[d.type] || AI_TEMPLATES.annat
      });
      save(); UI.newArea = null; UI.selectedArea = id; UI.selectedProblem = null; UI.drafts['new-area'] = {};
      toast('Insatsområdet ”' + esc(d.name) + '” är skapat');
      render();
    } else if (name === 'problem') {
      if (d.count && !(parseInt(d.count, 10) > 0)) d.count = '';
      if (!validate('problem', d, { name: 'Skriv en rubrik', place: 'Ange plats', cat: 'Välj kategori', sev: 'Välj allvarlighet', count: 'Ange antal berörda' })) { refreshMapPanel(); focusFirstError(); return; }
      const f0 = UI.problemForm;
      const rec = { name: d.name, place: d.place, cat: d.cat, sev: d.sev, count: parseInt(d.count, 10), unit: d.unit, desc: d.desc, at: f0.at };
      const list = problems().slice();
      let id = f0.id;
      if (id) list[list.findIndex((x) => x.id === id)] = Object.assign({ id: id }, rec);
      else { id = 'p' + Date.now().toString(36); list.push(Object.assign({ id: id }, rec)); }
      S.problems = list; save();
      UI.problemForm = null; UI.drafts.problem = null;
      toast(f0.id ? 'Problemet är uppdaterat' : 'Problemet är rapporterat – välj bland åtgärdsförslagen');
      selectProblem(id);
    } else if (name === 'sugg') {
      if (!validate('sugg', d, { title: 'Beskriv åtgärden' })) { refreshMapPanel(); focusFirstError(); return; }
      const aid = UI.addSugg;
      S.ownSugg = S.ownSugg || {};
      (S.ownSugg[aid] = S.ownSugg[aid] || []).push({ title: d.title, why: d.why || 'Förslag från samordnaren.', by: 'Anna Sjöberg', at: nowHM() });
      save(); UI.addSugg = null; UI.drafts.sugg = null;
      refreshMapPanel();
      toast('Åtgärdsförslaget är tillagt – besluta om det i panelen');
    } else if (name === 'spont') {
      if (!validate('spont', d, SPONT_RULES)) { render(); focusFirstError(); return; }
      S.spont = d; save(); UI.drafts.spont = null; go('#/frivilliga/registrera/granskad');
    } else if (name === 'share') {
      const to = SHARE_ORGS.filter((o) => d['to_' + o]);
      const errs = {};
      if (!d.msg) errs.msg = 'Skriv en lägesuppdatering';
      if (!to.length) errs.to = 'Välj minst en mottagare';
      UI.errors.share = errs;
      if (Object.keys(errs).length) { render(); focusFirstError(); return; }
      S.share = { msg: d.msg, to: to, at: nowHM() }; S.shareAt = S.share.at; save(); UI.drafts.share = null;
      go('#/samverkan/delad');
    } else if (name === 'group') {
      if (!validate('group', d, GROUP_RULES)) { render(); focusFirstError(); return; }
      S.groupSeed++; save();
      UI.group = generateGroup(d, S.groupSeed);
      render();
    } else if (name === 'manual') {
      const id = (d.id || '').toUpperCase().replace(/\s/g, '');
      if (!id) { UI.errors.manual = { id: 'Ange ett registrerings-ID' }; render(); focusFirstError(); return; }
      UI.errors.manual = {}; UI.drafts.manual = null;
      const who = Object.keys(CAND).find((k) => CAND[k].id === id);
      if (who && candStatus(who) === 'accepted') go('#/inskanning/' + who + '/verifiera');
      else go('#/inskanning/nekad');
    }
  });

  window.addEventListener('hashchange', () => {
    UI.demoOpen = false;
    const path = currentPath();
    if (path !== 'uppdrag/nytt') UI.errors.mission = {};
    if (path.indexOf('karta') !== 0 && path !== 'lagesbild') { UI.draw = null; UI.newArea = null; }
    if (path.indexOf('karta') !== 0) UI.problemForm = null;
    render();
    window.scrollTo(0, 0);
  });

  // Live-synk med Frivilligportalen (fungerar när båda öppnas i samma webbläsare)
  window.addEventListener('storage', (e) => {
    if (e.key === SYNC_KEY) {
      const s = readSync();
      if (s.by === 'frivillig') {
        const msg = { requested: 'Anna K. har fått en ny förfrågan (Frivilligportalen)', accepted: 'Anna K. har tackat ja i Frivilligportalen', declined: 'Anna K. har tackat nej i Frivilligportalen', onsite: 'Anna K. är på plats', done: 'Anna K. har checkat ut', noshow: 'Anna K. – no-show', none: 'Frivilligportalen har återställts' }[s.annaStatus];
        if (msg) toast(msg, s.annaStatus === 'declined' ? 'crit' : 'info');
      }
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('form')) return;
      render();
    } else if (e.key === STORE_KEY) {
      S = load();
      render();
    }
  });

  render();
})();
