/* KrisKollen – Frivilligportalen (klickbar prototyp)
   Öppnas direkt via index.html. All data är fiktiv och sparas bara lokalt i webbläsaren.
   Uppdragsstatus delas med Sambandsportalen via localStorage-nyckeln "kriskollen.sync.v1". */
(function () {
  'use strict';

  // ------------------------------------------------------------------ Hjälpfunktioner

  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12.5h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M5 12.5 10 17l9-10"/>',
    alert: '<path d="M12 3.5 2.5 20h19L12 3.5z"/><path d="M12 10v4.5"/><path d="M12 17.3v.2"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 8.2 7.5 9 4.3-.8 7.5-4.6 7.5-9V6L12 3z"/><path d="m9 12 2 2 4-4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h3v3h-3zM20.5 14v.1M14 20.5h.1M17 20.5h3.5V17"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
    history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4h4"/><path d="M12 8v4l3 2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    sparkle: '<path d="M12 3.5l1.7 4.6 4.6 1.7-4.6 1.7L12 16.1l-1.7-4.6-4.6-1.7 4.6-1.7z"/><path d="M18.5 15l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/>',
    chat: '<path d="M4 5h16v11H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    form: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
    logout: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>',
    phone: '<path d="M5 4h3.5l2 5-2.3 1.4a11 11 0 0 0 5.4 5.4L15 13.5l5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    send: '<path d="M4 12 20 4l-6 16-2.5-6.5z"/><path d="m11.5 13.5 3-3"/>',
    rest: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'
  };
  function icon(name, cls) {
    return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  // ------------------------------------------------------------------ Datum

  const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  const MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const WD = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];

  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const TODAY = startOfDay(new Date());
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseIso = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dayDiff = (d) => Math.round((startOfDay(d) - TODAY) / 864e5);
  const shortDate = (d) => WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()];
  function fmtDay(d) {
    const diff = dayDiff(d);
    if (diff === 0) return 'Idag';
    if (diff === 1) return 'I morgon';
    return shortDate(d);
  }

  // ------------------------------------------------------------------ Fiktiv data

  const ANNA = {
    name: 'Anna Karlsson', phone: '072-902 64 86', email: 'anna@example.com', city: 'Linköping',
    skills: ['Logistik', 'Samordning'], license: 'B', languages: 'Svenska, engelska',
    physical: 'Kan bära 20 kg · gå 5 km', experience: 'Har samordnat volontärer i en förening', id: 'KK-1042'
  };

  const EMPTY_USER = {
    name: '', phone: '', email: '', city: '', skills: [], license: '', languages: '',
    physical: '', experience: '', id: ANNA.id
  };

  const MISSION = {
    title: 'Översvämning', task: 'Hjälp till vid evakuering', place: 'Ryd centrum', spot: 'Ryd centrum – huvudentrén',
    entrance: 'Huvudentrén', time: '18:00–22:00', start: '18:00', checkin: '18:06', relief: '22:00',
    duty: 'Stödja logistiken och vägleda boende enligt platsansvarigs instruktioner.',
    req: 'Logistik och svenska.',
    risks: 'Halkrisk och stress. Säkerhetsgenomgång på plats. Följ ansvarigs instruktioner.',
    why: ['Logistik', 'Svenska', 'Tillgänglig 18–22'], distance: 'ca 2 km bort', lead: 'Kommunens samordnare', hours: 3.9
  };

  const SKILLS = ['Logistik', 'Samordning', 'Transport', 'Första hjälpen', 'Krisstöd', 'Kommunikation', 'Radio', 'Lagerhantering', 'Matlagning', 'Tolkning', 'Vård', 'Barnomsorg'];
  const LICENSES = ['Inget', 'B', 'BE', 'C', 'CE'];

  const TRAININGS = [
    { id: 'hlr', title: 'HLR och första hjälpen', org: 'Medicinska fakulteten (exempel)', when: '7 dec · 10:00', gives: 'Första hjälpen' },
    { id: 'krisstod', title: 'Grundläggande krisstöd', org: 'Scoutkår (exempel)', when: '5 dec · 18:00', gives: 'Krisstöd, logistik' },
    { id: 'sakerhet', title: 'Säkerhetsgenomgång', org: 'Kommunen', when: '30 min digitalt', gives: 'Grundbehörighet', required: true, digital: true }
  ];

  // Innehåll i den digitala säkerhetsgenomgången: tre avsnitt och en kontrollfråga
  const COURSE = [
    { title: 'Innan du åker', points: ['Åk bara till en insatsplats när du har fått ett uppdrag och instruktioner.', 'Ta med registrerings-ID, vatten och kläder efter väder.', 'Meddela samordnaren direkt om du blir sjuk eller förhindrad.'] },
    { title: 'På plats', points: ['Anmäl dig till platsansvarig och låt dig skannas in – först då räknas du som på plats.', 'Följ säkerhetsgenomgången och ansvarigs instruktioner.', 'Arbeta aldrig ensam nära vatten. Flytväst krävs inom 5 meter från strandkanten.', 'Ta pauser, drick vatten och säg till om något känns fel.'] },
    { title: 'Efter insatsen', points: ['Checka ut via platsansvarig innan du lämnar platsen.', 'Vila minst 12 timmar innan nästa pass.', 'Prata med någon om det du varit med om – krisstöd finns att få.'] }
  ];
  const QUIZ = {
    q: 'Vad gör du först när du kommer till insatsplatsen?',
    options: ['Börjar hjälpa till direkt där det behövs', 'Anmäler mig till platsansvarig och blir inskannad', 'Väntar i bilen tills någon hör av sig'],
    correct: 1
  };
  const isDone = (id) => (state.completed || []).includes(id);

  // Obligatoriska utbildningar visas alltid först
  const sortedTrainings = () => TRAININGS.slice().sort((a, b) => (b.required ? 1 : 0) - (a.required ? 1 : 0));

  const STATUS_LABEL = {
    none: 'Ingen förfrågan', requested: 'Ny förfrågan väntar på svar', accepted: 'Accepterad – ej på plats',
    declined: 'Tackat nej', onsite: 'På plats – inskannad', done: 'Insats avslutad', noshow: 'Markerad som ej närvarande'
  };

  // Samtalsmanus för AI-registreringen. Saknas något ställer AI:n följdfrågor i samma samtal.
  const CHECKLIST = [['namn', 'Namn'], ['kompetenser', 'Kompetenser'], ['korkort', 'Körkort'], ['tillganglighet', 'Tillgänglighet'], ['ort', 'Ort'], ['kontakt', 'Kontakt'], ['sprak', 'Språk'], ['fysisk', 'Fysisk förmåga']];
  const SCRIPT = [
    {
      id: 'intro',
      ai: 'Hej! Jag hjälper dig att registrera dig som frivillig. Vad heter du, och vad kan du hjälpa till med?',
      chat: 'Hej! Jag hjälper dig att registrera dig som frivillig. Vad heter du, och vilka kompetenser har du?',
      you: 'Jag heter Anna Karlsson. Jag har B-körkort och erfarenhet av logistik. Jag kan hjälpa till mellan 18 och 22 idag.',
      fills: ['namn', 'kompetenser', 'korkort', 'tillganglighet']
    },
    {
      id: 'kontakt',
      ai: 'Tack, Anna! Jag saknar fortfarande ort och kontaktuppgifter. Vilken ort är du i, och hur når vi dig?',
      you: 'Linköping. Mitt nummer är 072-902 64 86 och mejlen är anna@example.com.',
      fills: ['ort', 'kontakt']
    },
    {
      id: 'sprak',
      ai: 'Bra. Vilka språk talar du, och har du samordnat människor tidigare?',
      you: 'Svenska och engelska. Jag har samordnat volontärer i en förening.',
      fills: ['sprak']
    },
    {
      id: 'fysisk',
      ai: 'En sista sak innan vi lägger på: finns det något fysiskt vi behöver ta hänsyn till? Kan du till exempel bära tyngre saker?',
      you: 'Jag kan bära runt 20 kilo och gå några kilometer utan problem.',
      fills: ['fysisk']
    },
    {
      id: 'slut', end: true,
      ai: 'Tack, nu har jag allt jag behöver! Jag avslutar samtalet och visar en sammanställning som du får granska innan något skickas.',
      chat: 'Tack, nu har jag allt jag behöver! Granska sammanställningen innan något skickas.'
    }
  ];

  // ------------------------------------------------------------------ Tillstånd

  const STORE_KEY = 'kriskollen.frivillig.v1';
  const SYNC_KEY = 'kriskollen.sync.v1';

  const DEFAULT_STATE = {
    registered: false,
    source: null,
    idVerified: false,
    user: clone(EMPTY_USER),
    reg2Done: false,
    availability: { days: [iso(TODAY)], allDay: false, from: '18:00', to: '22:00' },
    pause: null,
    trainings: [],
    completed: [],
    lastTraining: null,
    history: [],
    ai: { filled: [], chat: [], done: false }
  };
  const DEFAULT_SYNC = { annaStatus: 'none', annaVerified: false, updatedAt: 0, by: 'frivillig' };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? Object.assign(clone(fallback), JSON.parse(raw)) : clone(fallback);
    } catch (e) {
      return clone(fallback);
    }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* utan lagring fungerar prototypen ändå */ }
  }

  let state = readJson(STORE_KEY, DEFAULT_STATE);
  let sync = readJson(SYNC_KEY, DEFAULT_SYNC);
  const ui = { editKey: null, aiTyping: false, course: { step: 0, answer: null } };

  const save = () => writeJson(STORE_KEY, state);
  function setSync(patch) {
    sync = Object.assign({}, sync, patch, { updatedAt: Date.now(), by: 'frivillig' });
    writeJson(SYNC_KEY, sync);
  }

  // Rensa en paus som redan har passerat.
  if (state.pause && parseIso(state.pause.end) < TODAY) { state.pause = null; save(); }

  // ------------------------------------------------------------------ Härledda värden

  const firstName = () => (state.user.name || 'du').split(' ')[0];
  const initials = () => (state.user.name || '').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || 'AK';
  const status = () => sync.annaStatus || 'none';

  function activePause() {
    const p = state.pause;
    if (!p) return null;
    const start = parseIso(p.start);
    const end = parseIso(p.end);
    if (end < TODAY) return null;
    return { start, end, now: start <= TODAY, reason: p.reason };
  }

  function upcomingDays() {
    return state.availability.days.map(parseIso).filter((d) => d >= TODAY).sort((a, b) => a - b);
  }
  const timeLabel = () => (state.availability.allDay ? 'Hela dagen' : state.availability.from + '–' + state.availability.to);

  function availabilityLines(max) {
    const days = upcomingDays();
    if (!days.length) return '<p class="muted">Ingen tid sparad. Lägg till när du kan hjälpa till.</p>';
    const shown = days.slice(0, max || 3).map((d) => `<div class="card-row"><span class="muted">${fmtDay(d)}</span><strong>${timeLabel()}</strong></div>`).join('');
    const extra = days.length - (max || 3);
    const rest = extra > 0 ? `<p class="small muted">+ ${extra} ${extra === 1 ? 'dag' : 'dagar'} till</p>` : '';
    return shown + rest;
  }

  function aiCategory() {
    const s = state.user.skills || [];
    if (s.includes('Vård') || s.includes('Barnomsorg')) return 'Vård/barn – bakgrundskontroll krävs';
    return (s[0] || 'Allmänt') + ' · ej vård – ingen bakgrundskontroll krävs';
  }

  function badgeList() {
    const out = [];
    const s = state.user.skills || [];
    if (s.includes('Logistik')) out.push(['badge-logistik.svg', 'Logistik']);
    if (s.includes('Samordning')) out.push(['badge-samordning.svg', 'Samordning']);
    if (state.user.license && state.user.license !== 'Inget') out.push(['badge-bkorkort.svg', state.user.license + '-körkort']);
    return out.slice(0, 3);
  }

  const filledSet = () => new Set(state.ai.filled);
  const progressPct = () => Math.round((state.ai.filled.length / CHECKLIST.length) * 100);
  const remainingSteps = () => {
    const f = filledSet();
    return SCRIPT.filter((s) => s.end || s.fills.some((x) => !f.has(x)));
  };

  // ------------------------------------------------------------------ Gemensamma byggblock

  function stepper(n, label) {
    return `<div class="stepper"><span class="stepper-label">Steg ${n} av 3 · ${label}</span>
      <div class="stepper-bar">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'is-on' : ''}"></span>`).join('')}</div></div>`;
  }

  function field(name, label, value, type, ac, placeholder) {
    const id = 'f-' + name;
    return `<div class="field" data-field="${name}"><label for="${id}">${label}</label>
      <input class="input" id="${id}" name="${name}" type="${type || 'text'}" value="${esc(value)}"${ac ? ` autocomplete="${ac}"` : ''}${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}></div>`;
  }

  // Visar fel under respektive fält. Returnerar true när formuläret är giltigt.
  function showErrors(form, errors) {
    form.querySelectorAll('.field-error').forEach((n) => n.remove());
    form.querySelectorAll('.has-error').forEach((n) => n.classList.remove('has-error'));
    form.querySelectorAll('[aria-invalid]').forEach((n) => { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); });
    let first = null;
    Object.keys(errors).forEach((name) => {
      const wrap = form.querySelector(`[data-field="${name}"]`);
      if (!wrap) return;
      wrap.classList.add('has-error');
      const ctrl = wrap.querySelector('input, select, textarea') || wrap.querySelector('button');
      if (ctrl && ctrl.matches('input, select, textarea')) {
        ctrl.setAttribute('aria-invalid', 'true');
        ctrl.setAttribute('aria-describedby', 'err-' + name);
      }
      wrap.insertAdjacentHTML('beforeend', `<span class="field-error" id="err-${name}">${icon('alert')}${errors[name]}</span>`);
      if (!first) first = ctrl;
    });
    if (first) first.focus();
    return !first;
  }

  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const validPhone = (v) => v.replace(/\D/g, '').length >= 7;

  function timeOptions(selected, placeholder) {
    let out = placeholder ? `<option value=""${selected ? '' : ' selected'} disabled>${placeholder}</option>` : '';
    for (let m = 6 * 60; m <= 24 * 60; m += 30) {
      const t = pad(Math.floor(m / 60)) + ':' + pad(m % 60);
      out += `<option${t === selected ? ' selected' : ''}>${t}</option>`;
    }
    return out;
  }

  function back(href, label) {
    return `<a class="back" href="#${href}">${icon('chevL')}${label || 'Tillbaka'}</a>`;
  }

  function option(href, ic, title, sub, featured, action) {
    return `<a class="option${featured ? ' option--featured' : ''}" href="#${href}"${action ? ` data-action="${action}"` : ''}>
      <span class="option-icon">${icon(ic)}</span>
      <span class="option-body"><span class="option-title">${title}</span><span class="option-sub">${sub}</span></span>
      ${icon('chev')}</a>`;
  }

  function qrSvg(text) {
    const n = 25;
    let seed = 7;
    for (const c of text) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const inFinder = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    let cells = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!inFinder(x, y) && rnd() < 0.47) cells += `M${x} ${y}h1v1h-1z`;
      }
    }
    const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#111"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#111"/>`;
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Simulerad QR-kod för ${esc(text)}">
      <rect width="${n}" height="${n}" fill="#fff"/><path d="${cells}" fill="#111"/>${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}</svg>`;
  }

  // Kortet som visar aktuellt uppdrag på startsidan och under Mina uppdrag.
  function missionCard(detailed) {
    const M = MISSION;
    const paused = activePause();
    const demoLink = paused && paused.now ? '' : '<button class="btn btn--demo" data-action="demo-request">Simulera ny förfrågan – demo</button>';
    switch (status()) {
      case 'requested':
        return `<div class="card card--accent">
          <div class="card-row"><span class="chip chip--info chip--live">Ny uppdragsförfrågan</span><span class="chip chip--crit chip--plain">Hög prioritet</span></div>
          <h2 class="card-title">${M.title}</h2>
          <p class="card-sub">${M.place} · Idag ${M.time}${detailed ? ' · Logistik' : ''}</p>
          ${detailed ? '<p class="small muted">Samordnaren väntar på ditt svar.</p>' : ''}
          <a class="btn btn--primary" href="#/uppdrag/forfragan">Visa uppdrag och svara</a></div>`;
      case 'accepted':
        return `<div class="card card--warn">
          <span class="chip chip--warn">Accepterad – ej på plats</span>
          <h2 class="card-title">${M.title}</h2>
          <p class="card-sub">${M.place} · inställelse ${M.start}</p>
          <p class="small muted">Visa ditt registrerings-ID vid ankomst.</p>
          <a class="btn btn--primary" href="#/id">${icon('qr')}Visa registrerings-ID</a>
          <a class="link-btn" href="#/uppdrag/accepterat">Instruktioner för inställelse</a></div>`;
      case 'onsite':
        return `<div class="card card--ok">
          <span class="chip chip--ok chip--live">På plats – inskannad</span>
          <h2 class="card-title">${M.title}</h2>
          <p class="card-sub">${M.place} · start ${M.checkin} · pass till ${M.relief}</p>
          <a class="btn btn--primary" href="#/uppdrag/pa-plats">Mitt arbetspass</a></div>`;
      case 'done':
        return `<div class="card card--ok">
          <span class="chip chip--ok">Insats avslutad</span>
          <h2 class="card-title">Tack för i dag!</h2>
          <p class="card-sub">${M.title} · ${String(M.hours).replace('.', ',')} timmar</p>
          <a class="link-btn" href="#/profil/insatser">Se mina insatser</a></div>`;
      case 'declined':
        return `<div class="card">
          <span class="chip">Inga nya förfrågningar</span>
          <h2 class="card-title">Du tackade nej</h2>
          <p class="card-sub">${M.title} · du är fortfarande tillgänglig.</p>
          ${demoLink}</div>`;
      case 'noshow':
        return `<div class="card card--crit">
          <span class="chip chip--crit">Ej registrerad på plats</span>
          <h2 class="card-title">${M.title}</h2>
          <p class="card-sub">Samordnaren har markerat att du inte kom till ${M.place}. Hör av dig till samordnaren om det inte stämmer.</p>
          ${demoLink}</div>`;
      default:
        return `<div class="card">
          <span class="chip">Inga förfrågningar än</span>
          <h2 class="card-title">Du får en notis</h2>
          <p class="card-sub">${paused && paused.now ? 'Du får inga förfrågningar medan du är pausad.' : 'När samordnaren behöver någon med dina kompetenser.'}</p>
          ${demoLink}</div>`;
    }
  }

  function availabilityCard() {
    const p = activePause();
    const s = status();
    let chip = '<span class="chip chip--ok">Tillgänglig</span>';
    let title = 'Redo att hjälpa';
    if (p && p.now) { chip = '<span class="chip chip--crit">Otillgänglig</span>'; title = 'Pausad t.o.m. ' + shortDate(p.end); }
    else if (s === 'onsite') { chip = '<span class="chip chip--ok chip--live">På plats</span>'; title = 'Pågående pass'; }
    else if (s === 'done') { chip = '<span class="chip">Vila</span>'; title = 'Vila till i morgon 12:00'; }
    else if (!sync.annaVerified) { chip = '<span class="chip chip--info">Registrerad – inväntar kontroll</span>'; }
    const planned = p && !p.now
      ? `<div class="callout callout--plain">${icon('pause')}<p><b>Planerad paus:</b> ${shortDate(p.start)} – ${shortDate(p.end)}</p></div>` : '';
    return `<a class="card" href="#/tillganglighet" aria-label="Min tillgänglighet">
      <div class="card-row">${chip}${icon('chev').replace('<svg', '<svg style="width:20px;height:20px;color:#9a9a9a"')}</div>
      <h2 class="card-title">${title}</h2>
      ${p && p.now ? '' : `<div style="display:flex;flex-direction:column;gap:6px">${availabilityLines(2)}</div>`}
      ${planned}</a>`;
  }

  function pauseBanner() {
    const p = activePause();
    if (!p || !p.now) return '';
    return `<div class="banner">
      <span class="banner-title">${icon('pause')}Pausad t.o.m. ${shortDate(p.end)}</span>
      <p>Du får inga nya uppdragsförfrågningar under perioden.</p>
      <button class="link-btn" data-action="cancel-pause">Avbryt pausen – bli tillgänglig</button></div>`;
  }

  // ------------------------------------------------------------------ Router

  const routes = {};
  function route(path, fn, auth) { fn.auth = !!auth; routes[path] = fn; }
  const homePath = () => (state.registered ? '/hem' : '/valkommen');
  const currentPath = () => location.hash.replace(/^#/, '') || homePath();

  function go(path) {
    if (currentPath() === path && location.hash) render();
    else location.hash = '#' + path;
  }

  const el = {
    appbar: $('#appbar'), screen: $('#screen'), tabbar: $('#tabbar'),
    toast: $('#toast'), demo: $('#demo'), device: $('#device'), fab: $('#demo-fab')
  };
  let lastPath = null;
  let cleanup = null;

  function render() {
    if (cleanup) { cleanup(); cleanup = null; }
    closeSheet();
    const path = currentPath();
    const r = routes[path];
    if (!r) { location.replace('#' + homePath()); return; }
    if (r.auth && !state.registered) { location.replace('#/valkommen'); return; }

    const v = r();
    const keepScroll = path === lastPath;
    const scroll = el.screen.scrollTop;

    el.appbar.innerHTML = appbarHtml(v.label || 'FRIVILLIGPORTALEN');
    el.screen.innerHTML = v.html;
    const showNav = state.registered && v.tab !== undefined;
    el.tabbar.hidden = !showNav;
    el.tabbar.innerHTML = showNav ? tabbarHtml(v.tab) : '';
    el.toast.classList.toggle('no-nav', !showNav);
    el.screen.scrollTop = keepScroll ? scroll : 0;
    if (!keepScroll) el.screen.focus({ preventScroll: true });
    lastPath = path;
    document.title = (v.title ? v.title + ' – ' : '') + 'KrisKollen Frivilligportalen';
    if (v.mount) v.mount();
    renderDemo();
  }

  function appbarHtml(label) {
    const right = state.registered && label === 'FRIVILLIGPORTALEN'
      ? `<div class="appbar-right">
          <a class="badges" href="#/profil" aria-label="Mina kompetenser">${badgeList().map((b) => `<span class="badge" title="${b[1]}"><img src="assets/${b[0]}" alt="${b[1]}"></span>`).join('')}</a>
          <a class="avatar" href="#/profil" aria-label="Min profil">${esc(initials())}</a></div>`
      : '';
    return `<div class="brand"><a class="brand-name" href="#${homePath()}">KrisKollen</a><span class="brand-label">${label}</span></div>${right}`;
  }

  function tabbarHtml(active) {
    const dot = status() === 'requested' ? '<span class="dot" aria-label="Ny förfrågan"></span>' : '';
    const tab = (id, href, ic, label, extra) => `<a class="tab${active === id ? ' is-active' : ''}" href="#${href}"${active === id ? ' aria-current="page"' : ''}>${icon(ic)}${label}${extra || ''}</a>`;
    return tab('hem', '/hem', 'home', 'Hem') + tab('uppdrag', '/uppdrag', 'briefcase', 'Uppdrag', dot) + tab('profil', '/profil', 'user', 'Profil');
  }

  // ------------------------------------------------------------------ Vyer: start och registrering

  route('/valkommen', () => ({
    title: 'Välkommen',
    html: `
      <h1 class="title">Vill du hjälpa till?</h1>
      <p class="lead">Din insats kan göra skillnad när en kris inträffar.</p>
      <div class="card">
        <h2 class="card-title">Hjälp där du behövs</h2>
        <p class="muted">Registrera dina kompetenser och när du kan hjälpa till. Du får uppdragsförfrågningar från en samordnare.</p>
        <div class="callout callout--warn">${icon('alert')}<p>Åk inte till en insatsplats innan du fått ett uppdrag och instruktioner.</p></div>
      </div>
      <h2 class="section-title">Hur vill du anmäla dig?</h2>
      ${option('/ai', 'sparkle', 'Registrera dig med AI-assistenten <span class="tag">Rekommenderas</span>', 'Prata eller skriv – AI:n ställer följdfrågor tills allt finns med · ca 5 min', true, 'ai-new')}
      ${option('/registrera/1', 'form', 'Fyll i formuläret själv', 'Tre korta steg: kontakt, kompetenser och verifiering', false, 'form-new')}
      ${option('/organisation', 'users', 'Anmäl en organisation', 'För föreningar och grupper som vill bidra med folk eller resurser')}
      <p class="center small muted">Har du redan registrerat dig? <a href="#" data-action="demo-login">Logga in (demo)</a></p>`
  }));

  route('/registrera/1', () => {
    const u = state.user;
    return {
      title: 'Registrera dig',
      html: `
        ${back('/valkommen')}
        <h1 class="title">Registrera dig</h1>
        ${stepper(1, 'Kontaktuppgifter')}
        <form class="form" data-form="reg1" novalidate>
          <div class="card">
            ${field('name', 'Namn', u.name, 'text', 'name', 'T.ex. Anna Karlsson')}
            ${field('phone', 'Telefon', u.phone, 'tel', 'tel', 'T.ex. 070-123 45 67')}
            ${field('email', 'E-post', u.email, 'email', 'email', 'T.ex. namn@exempel.se')}
            ${field('city', 'Ort', u.city, 'text', 'address-level2', 'T.ex. Linköping')}
            <p class="small muted">Uppgifterna sparas bara lokalt i prototypen. <a href="#" data-action="privacy">Läs om hur personuppgifter behandlas.</a></p>
          </div>
          <div class="actions"><button class="btn btn--primary" type="submit">Fortsätt</button></div>
        </form>`
    };
  });

  route('/registrera/2', () => {
    const u = state.user;
    const a = state.reg2Done ? state.availability : { from: '', to: '' };
    const firstDay = state.reg2Done ? iso(upcomingDays()[0] || TODAY) : '';
    const dayOpts = `<option value=""${firstDay ? '' : ' selected'} disabled>Välj dag</option>` + Array.from({ length: 7 }, (_, i) => addDays(TODAY, i))
      .map((d) => `<option value="${iso(d)}"${iso(d) === firstDay ? ' selected' : ''}>${fmtDay(d)}${dayDiff(d) > 1 ? '' : ' – ' + shortDate(d)}</option>`).join('');
    return {
      title: 'Dina kompetenser',
      html: `
        ${back('/registrera/1')}
        <h1 class="title">Dina kompetenser</h1>
        ${stepper(2, 'Kompetenser och tillgänglighet')}
        <form class="form" data-form="reg2" novalidate>
          <div class="card">
            <div class="field" data-field="skills"><span class="field-label">Vad kan du hjälpa till med?</span>
              <div class="toggles" role="group" aria-label="Kompetenser">${SKILLS.map((s) => `<button type="button" class="toggle" data-action="toggle" data-skill="${s}" aria-pressed="${u.skills.includes(s)}">${s}</button>`).join('')}</div>
              <span class="field-hint">Välj allt som stämmer. Du kan ändra senare.</span></div>
            <div class="row-2">
              <div class="field" data-field="license"><label for="f-license">Körkort</label><select class="select" id="f-license" name="license"><option value=""${u.license ? '' : ' selected'} disabled>Välj</option>${LICENSES.map((l) => `<option${l === u.license ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
              ${field('languages', 'Språk', u.languages, 'text', '', 'T.ex. svenska, engelska')}
            </div>
          </div>
          <div class="card">
            <h2 class="card-title" style="font-size:17px">När kan du hjälpa till?</h2>
            <div class="field" data-field="day"><label for="f-day">Dag</label><select class="select" id="f-day" name="day">${dayOpts}</select></div>
            <div class="row-2">
              <div class="field" data-field="from"><label for="f-from">Från</label><select class="select" id="f-from" name="from">${timeOptions(a.from, 'Välj tid')}</select></div>
              <div class="field" data-field="to"><label for="f-to">Till</label><select class="select" id="f-to" name="to">${timeOptions(a.to, 'Välj tid')}</select></div>
            </div>
            <span class="field-hint">Fler dagar lägger du till under Min tillgänglighet.</span>
          </div>
          <div class="callout callout--plain">${icon('info')}<p>Ange endast kompetenser du faktiskt har. Vissa uppdrag kräver kontroll eller utbildning.</p></div>
          <div class="actions"><button class="btn btn--primary" type="submit">Fortsätt</button></div>
        </form>`
    };
  });

  route('/registrera/3', () => ({
    title: 'Verifiera identitet',
    html: `
      ${back(state.source === 'ai' ? '/ai/granska' : '/registrera/2')}
      <h1 class="title">Verifiera din identitet</h1>
      ${stepper(3, 'Verifiering (simulerad)')}
      <div class="card">
        <span class="hero-icon hero-icon--info">${icon('shield')}</span>
        <h2 class="card-title">Varför verifiering?</h2>
        <p class="muted">Kommunen behöver veta vem du är innan du får uppdrag. Vissa uppdrag, t.ex. inom vård eller med barn, kräver även bakgrundskontroll.</p>
      </div>
      <div class="card">
        <span class="kv-key">Dina uppgifter</span>
        <strong style="font-size:17px">${esc(state.user.name)} · ${esc(state.user.city)}</strong>
        <span class="chip chip--info">Kompetenser: självrapporterade</span>
      </div>
      <div class="actions">
        <button class="btn btn--primary" data-action="bankid">${icon('lock')}Verifiera med BankID (simulerat)</button>
        <button class="btn btn--secondary" data-action="id-onsite">Visa ID-handling på plats i stället</button>
        <p class="small muted center">Ingen riktig BankID-koppling finns i prototypen.</p>
      </div>`
  }));

  route('/registrerad', () => ({
    title: 'Tack för din anmälan',
    tab: 'hem',
    html: `
      <span class="hero-icon">${icon('check')}</span>
      <h1 class="title">Tack för din anmälan!</h1>
      <p class="lead">Din profil har registrerats i övningsscenariot.</p>
      <div class="card">
        <span class="chip chip--info">Registrerad – inväntar kontroll</span>
        <h2 class="card-title">Vi hör av oss</h2>
        <p class="muted">Samordnaren bedömer dina kompetenser och skickar lämpliga uppdrag. Du behöver inte åka någonstans ännu.</p>
        <div class="divider"></div>
        <ol class="steps">
          <li class="is-done">Du har registrerat dig${state.idVerified ? ' och verifierat din identitet' : ''}</li>
          <li>Samordnaren kontrollerar dina uppgifter</li>
          <li>Du får en notis när någon med dina kompetenser behövs</li>
          <li>Du svarar ja eller nej direkt i appen</li>
        </ol>
      </div>
      <div class="actions"><a class="btn btn--primary" href="#/hem">Till startsidan</a></div>`
  }), true);

  // ------------------------------------------------------------------ Vyer: AI-assistent

  route('/ai', () => ({
    title: 'Berätta om dig själv',
    label: 'AI-ASSISTENT · REGISTRERING',
    html: `
      ${back('/valkommen')}
      <h1 class="title">Berätta om dig själv</h1>
      <p class="lead">Välj om du vill prata eller skriva. AI:n ställer följdfrågor tills allt som behövs finns med.</p>
      <div class="card">
        <div class="ai-head"><span class="ai-badge">AI</span><div><strong>KrisKollen AI</strong><p class="small muted">Din registreringsassistent</p></div></div>
        <div class="bubble bubble--ai" style="max-width:100%">Hej! Berätta vad du heter, hur vi når dig och vad du kan hjälpa till med. Saknas något frågar jag innan vi avslutar.</div>
        <p class="small muted">Du granskar allt innan det skickas. Lämna inte känsliga uppgifter som inte behövs.</p>
      </div>
      <h2 class="section-title">Hur vill du prata med AI:n?</h2>
      ${option('/ai/samtal', 'mic', 'Prata med AI-assistenten <span class="tag">Rekommenderas</span>', 'Digitalt röstsamtal · ca 5 min', true)}
      ${option('/ai/chatt', 'chat', 'Skriv med AI-assistenten', 'Chatta i text · samma följdfrågor')}
      <p class="center small muted">Hellre ett vanligt formulär? <a href="#/registrera/1">Fyll i själv</a></p>`
  }));

  // --- Röstsamtal (simulerat)

  const call = { phase: 'idle', timers: [], clock: null, started: 0, muted: false, captions: false, speak: false, log: [], step: null, utter: null };
  const WAVE = [10, 18, 28, 16, 34, 22, 40, 26, 14, 30, 20, 36, 18, 12, 24, 8];

  route('/ai/samtal', () => {
    const pct = progressPct();
    const complete = pct === 100;
    return {
      title: 'Prata med AI',
      label: 'AI-ASSISTENT · REGISTRERING',
      html: `
        ${back('/ai')}
        <div class="call" id="call">
          <div class="call-top">
            <strong>Röstsamtal</strong>
            <span style="display:flex;gap:8px;align-items:center">
              <span class="chip chip--ok chip--live" id="call-clock" hidden>00:00</span>
              <button class="icon-btn" data-action="call-voice" aria-pressed="${call.speak}" title="Läs upp AI:ns frågor" aria-label="Läs upp AI:ns frågor">${icon('volume')}</button>
            </span>
          </div>
          <div class="orb-wrap">
            <span class="orb-ring"></span><span class="orb-ring"></span><span class="orb-ring"></span>
            <button class="orb" data-action="call-start" aria-label="Starta samtal"><img src="assets/mic.svg" alt=""></button>
          </div>
          <div class="call-who"><strong>KrisKollen-assistenten</strong><span class="call-state" id="call-state">${complete ? 'Profilen är klar' : 'Redo när du är'}</span></div>
          <div class="wave" aria-hidden="true">${WAVE.map((h, i) => `<span style="--h:${h}px;animation-delay:${(i % 5) * 0.12}s"></span>`).join('')}</div>
          <div class="qbox"><span class="qbox-label">AI:N FRÅGAR</span><span class="qbox-text" id="q-text">${complete ? 'Jag har allt jag behöver. Granska sammanställningen.' : 'Tryck på start när du är redo. Berätta fritt om dig själv – jag frågar om något saknas.'}</span></div>
          <div class="said"><span class="said-label">DU SA</span><span class="said-text" id="said-text">Exempel: ”Jag heter Anna, har B-körkort och kan hjälpa till med logistik ikväll.”</span></div>
          <div class="progress">
            <span class="progress-label" id="prog-label">PROFIL ${pct} % KLAR</span>
            <div class="progress-track"><div class="progress-fill${complete ? ' is-done' : ''}" id="prog-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="need" id="need">${needHtml()}</div>
          <div class="controls" id="controls">${complete ? '<a class="btn btn--primary" href="#/ai/granska">Granska mina uppgifter</a>' : controlsHtml()}</div>
          <div class="captions" id="captions" hidden></div>
          <a class="link-btn" href="#/ai/chatt" style="align-self:center">Byt till att skriva i stället</a>
          <p class="small muted center">Mikrofonen kräver ditt tillstånd. Simulerat samtal – ingen riktig röstigenkänning i prototypen.</p>
        </div>`,
      mount() {
        cleanup = () => {
          stopCall();
          Object.assign(call, { phase: 'idle', log: [], started: 0, muted: false, captions: false });
        };
      }
    };
  });

  function needHtml() {
    const f = filledSet();
    return CHECKLIST.map(([k, label]) => `<span class="${f.has(k) ? 'is-done' : ''}">${label}</span>`).join('');
  }

  function controlsHtml() {
    if (call.phase === 'idle') {
      return `<button class="ctrl ctrl--start" data-action="call-start">${icon('phone')}${state.ai.filled.length ? 'Fortsätt samtalet' : 'Starta samtal'}</button>`;
    }
    return `
      <button class="ctrl" data-action="call-mute" aria-pressed="${call.muted}" aria-label="Stäng av mikrofon" title="Stäng av mikrofon"><img src="assets/mic-off.svg" alt=""></button>
      <button class="ctrl ctrl--end" data-action="call-end" aria-label="Avsluta samtal" title="Avsluta samtal"><img src="assets/hangup.svg" alt=""></button>
      <button class="ctrl" data-action="call-captions" aria-pressed="${call.captions}" aria-label="Visa hela samtalet" title="Undertexter"><img src="assets/captions.svg" alt=""></button>`;
  }

  function later(fn, ms) { call.timers.push(setTimeout(fn, ms)); }

  function stopCall() {
    call.timers.forEach(clearTimeout);
    call.timers = [];
    clearInterval(call.clock);
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignoreras */ }
  }

  function setPhase(p) {
    call.phase = p;
    const root = $('#call');
    if (!root) return;
    root.classList.toggle('is-speaking', p === 'speaking');
    root.classList.toggle('is-listening', p === 'listening' && !call.muted);
    root.classList.toggle('is-muted', call.muted && p !== 'idle');
    const label = {
      speaking: 'Pratar …', listening: call.muted ? 'Mikrofonen är avstängd' : 'Lyssnar …',
      ending: 'Avslutar samtalet …', paused: 'Samtalet är pausat', idle: 'Redo när du är'
    }[p];
    const st = $('#call-state');
    if (st) st.textContent = label || '';
  }

  function updateProgress() {
    const pct = progressPct();
    const fill = $('#prog-fill');
    if (fill) { fill.style.width = pct + '%'; fill.classList.toggle('is-done', pct === 100); }
    const lab = $('#prog-label');
    if (lab) lab.textContent = 'PROFIL ' + pct + ' % KLAR';
    const need = $('#need');
    if (need) need.innerHTML = needHtml();
  }

  function updateCaptions() {
    const box = $('#captions');
    if (!box) return;
    box.hidden = !call.captions;
    box.innerHTML = call.log.map((m) => `<div class="bubble bubble--${m.from}"><span class="bubble-who">${m.from === 'ai' ? 'KrisKollen AI' : 'Du'}</span>${esc(m.text)}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }

  function typeInto(sel, text, perTick, unit, done) {
    const node = $(sel);
    const parts = unit === 'word' ? text.split(' ') : text.split('');
    let i = 0;
    const tick = () => {
      if (!$(sel)) return;
      if (call.muted && call.phase === 'listening') { later(tick, 250); return; }
      i++;
      node.textContent = parts.slice(0, i).join(unit === 'word' ? ' ' : '');
      if (i < parts.length) later(tick, perTick);
      else done();
    };
    node.textContent = '';
    later(tick, perTick);
  }

  function speak(text, done) {
    if (!call.speak || !('speechSynthesis' in window)) { done(); return; }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'sv-SE';
      const voice = window.speechSynthesis.getVoices().find((v) => /^sv/i.test(v.lang));
      if (voice) u.voice = voice;
      let finished = false;
      const finish = () => { if (!finished) { finished = true; done(); } };
      u.onend = finish;
      u.onerror = finish;
      later(finish, 15000);
      window.speechSynthesis.speak(u);
    } catch (e) { done(); }
  }

  function startCall() {
    if (call.phase !== 'idle' && call.phase !== 'paused') return;
    call.started = call.started || Date.now();
    clearInterval(call.clock);
    call.clock = setInterval(updateClock, 1000);
    updateClock();
    const clock = $('#call-clock');
    if (clock) clock.hidden = false;
    call.phase = 'starting';
    const c = $('#controls');
    if (c) c.innerHTML = controlsHtml();
    askNext();
  }

  function updateClock() {
    const s = Math.floor((Date.now() - call.started) / 1000);
    const node = $('#call-clock');
    if (node) node.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }

  function askNext() {
    const step = remainingSteps()[0];
    call.step = step;
    const resumed = call.log.length === 0 && state.ai.filled.length > 0 && !step.end;
    const text = (resumed ? 'Välkommen tillbaka! ' : '') + step.ai;
    setPhase('speaking');
    let typed = false;
    let spoken = false;
    const both = () => {
      if (!typed || !spoken) return;
      call.log.push({ from: 'ai', text });
      updateCaptions();
      if (step.end) { setPhase('ending'); later(finishCall, 2400); return; }
      later(listen, 500);
    };
    typeInto('#q-text', text, 22, 'char', () => { typed = true; both(); });
    speak(text, () => { spoken = true; both(); });
  }

  function listen() {
    const step = call.step;
    setPhase('listening');
    later(() => {
      typeInto('#said-text', '”' + step.you + '”', 120, 'word', () => {
        call.log.push({ from: 'you', text: step.you });
        state.ai.filled = Array.from(new Set(state.ai.filled.concat(step.fills)));
        save();
        updateProgress();
        updateCaptions();
        later(askNext, 900);
      });
    }, 700);
  }

  function finishCall() {
    stopCall();
    state.ai.done = true;
    state.source = 'ai';
    save();
    go('/ai/granska');
  }

  // --- Chatt (text)

  route('/ai/chatt', () => {
    if (!state.ai.chat.length) seedChat();
    const current = remainingSteps()[0];
    const finished = state.ai.done;
    const msgs = state.ai.chat.map((m) => `<div class="bubble bubble--${m.from}"><span class="bubble-who">${m.from === 'ai' ? 'KrisKollen AI' : 'Du'}</span>${esc(m.text)}</div>`).join('');
    const typing = ui.aiTyping ? '<div class="bubble bubble--ai bubble--typing" aria-label="AI:n skriver"><span></span><span></span><span></span></div>' : '';
    const composer = finished
      ? `<div class="actions"><a class="btn btn--primary" href="#/ai/granska">Granska mina uppgifter</a></div>`
      : `<form class="composer" data-form="chat">
          ${current && !current.end && !ui.aiTyping ? `<button type="button" class="suggest" data-action="chat-suggest">Exempelsvar: ”${esc(current.you)}”</button>` : ''}
          <div class="composer-row">
            <label class="sr-only" for="chat-input">Ditt svar</label>
            <input class="input" id="chat-input" name="msg" autocomplete="off" placeholder="Skriv ditt svar …"${ui.aiTyping ? ' disabled' : ''}>
            <button class="send-btn" type="submit" aria-label="Skicka"${ui.aiTyping ? ' disabled' : ''}>${icon('send')}</button>
          </div>
        </form>`;
    return {
      title: 'Chatta med AI',
      label: 'AI-ASSISTENT · REGISTRERING',
      html: `
        ${back('/ai')}
        <h1 class="title">Chatta med AI</h1>
        <p class="lead">Samma registrering, utan mikrofon. Simulerad AI – exempeluppgifter fylls i och du kan ändra allt i nästa steg.</p>
        <div class="progress"><span class="progress-label">PROFIL ${progressPct()} % KLAR</span><div class="progress-track"><div class="progress-fill${progressPct() === 100 ? ' is-done' : ''}" style="width:${progressPct()}%"></div></div></div>
        <div class="chat" id="chat">${msgs}${typing}</div>
        ${composer}`,
      mount() {
        el.screen.scrollTop = el.screen.scrollHeight;
        const input = $('#chat-input');
        if (input && !ui.aiTyping && state.ai.chat.length > 1) input.focus({ preventScroll: true });
      }
    };
  });

  function seedChat() {
    const step = remainingSteps()[0];
    const resumed = state.ai.filled.length > 0 && !step.end;
    const text = resumed ? 'Vi fortsätter här där samtalet slutade. ' + step.ai : (step.chat || step.ai);
    state.ai.chat.push({ from: 'ai', text, end: !!step.end });
    if (step.end) state.ai.done = true;
    save();
  }

  function sendChat(text) {
    const step = remainingSteps()[0];
    if (!text.trim() || !step || step.end) return;
    state.ai.chat.push({ from: 'you', text: text.trim() });
    state.ai.filled = Array.from(new Set(state.ai.filled.concat(step.fills)));
    save();
    ui.aiTyping = true;
    render();
    setTimeout(() => {
      ui.aiTyping = false;
      const next = remainingSteps()[0];
      state.ai.chat.push({ from: 'ai', text: next.chat || next.ai, end: !!next.end });
      if (next.end) { state.ai.done = true; state.source = 'ai'; }
      save();
      if (currentPath() === '/ai/chatt') render();
    }, 1100);
  }

  // --- Granska

  route('/ai/granska', () => {
    const u = state.user;
    const rows = [
      ['name', 'Namn', u.name], ['phone', 'Telefon', u.phone], ['email', 'E-post', u.email], ['city', 'Ort', u.city],
      ['skills', 'Kompetenser', (u.skills || []).join(', ')], ['license', 'Körkort', u.license], ['languages', 'Språk', u.languages],
      [null, 'Tillgänglighet', fmtDay(upcomingDays()[0] || TODAY) + ' ' + timeLabel()], ['physical', 'Fysisk förmåga', u.physical],
      [null, 'Kategori (AI-förslag)', aiCategory()]
    ];
    return {
      title: 'Granska dina uppgifter',
      label: 'AI-ASSISTENT · REGISTRERING',
      html: `
        ${back(state.ai.chat.length ? '/ai/chatt' : '/ai/samtal')}
        <h1 class="title">Granska dina uppgifter</h1>
        <p class="lead">AI-förslag – du ansvarar för att uppgifterna stämmer. Tryck på Ändra om något är fel.</p>
        <div class="card kv">
          ${rows.map(([key, label, val]) => `<div class="kv-row">
            <div style="flex:1;min-width:0"><div class="kv-key">${label}</div>
              ${ui.editKey === key && key ? `<input class="input" id="edit-input" value="${esc(val)}" aria-label="${label}">` : `<div class="kv-val">${esc(val)}</div>`}</div>
            ${key ? (ui.editKey === key
              ? `<button class="link-btn" data-action="save-field" data-key="${key}">Spara</button>`
              : `<button class="link-btn" data-action="edit-field" data-key="${key}">Ändra</button>`) : ''}
          </div>`).join('')}
        </div>
        <div class="callout callout--plain">${icon('info')}<p>Kompetenser är självrapporterade tills samordnaren har verifierat dem.</p></div>
        <div class="actions">
          <a class="btn btn--primary" href="#/registrera/3">Stämmer – fortsätt</a>
          <a class="btn btn--secondary" href="#/registrera/1">Fyll i formuläret själv i stället</a>
        </div>`,
      mount() { const i = $('#edit-input'); if (i) { i.focus(); i.select(); } }
    };
  });

  // ------------------------------------------------------------------ Vyer: organisation

  route('/organisation', () => ({
    title: 'Anmäl en organisation',
    label: 'FRIVILLIGPORTALEN · ORGANISATION',
    html: `
      ${back('/valkommen')}
      <h1 class="title">Anmäl en organisation</h1>
      <p class="lead">För föreningar och grupper som vill bidra med folk eller resurser.</p>
      <form class="form" data-form="org" novalidate>
        <div class="card">
          ${field('org', 'Organisation', '', 'text', 'organization', 'T.ex. Frivilliggruppen')}
          ${field('contact', 'Kontaktperson', '', 'text', 'name', 'T.ex. Alex Andersson')}
          ${field('email', 'E-post', '', 'email', 'email', 'T.ex. kontakt@exempel.se')}
          ${field('resources', 'Resurser och kompetenser', '', 'text', '', 'T.ex. 6 frivilliga · logistik · transport')}
          ${field('when', 'Tillgänglighet (valfritt)', '', 'text', '', 'T.ex. idag 18–22')}
        </div>
        <div class="callout">${icon('info')}<p>Kommunen granskar anmälan innan organisationen får uppdrag.</p></div>
        <div class="actions"><button class="btn btn--primary" type="submit">Skicka anmälan</button><a class="btn btn--secondary" href="#/valkommen">Avbryt</a></div>
      </form>`
  }));

  route('/organisation/skickad', () => ({
    title: 'Anmälan mottagen',
    label: 'FRIVILLIGPORTALEN · ORGANISATION',
    html: `
      <span class="hero-icon">${icon('check')}</span>
      <h1 class="title">Anmälan mottagen</h1>
      <p class="lead">Tack för att ni vill bidra!</p>
      <div class="card">
        <span class="chip chip--info">Inväntar granskning</span>
        <h2 class="card-title">${esc(state.lastOrg || 'Frivilliggruppen')}</h2>
        <p class="muted">Samordnaren kontaktar er för att verifiera resurser och kontaktuppgifter. Ingen bemanning registreras i detta steg.</p>
      </div>
      <div class="actions"><a class="btn btn--primary" href="#/valkommen">Till startsidan</a></div>`
  }));

  // ------------------------------------------------------------------ Vyer: startsida och uppdrag

  route('/hem', () => {
    const s = status();
    const urgent = ['requested', 'accepted', 'onsite', 'noshow'].includes(s);
    const required = TRAININGS.filter((t) => t.required && !isDone(t.id)).map((t) => {
      const on = state.trainings.includes(t.id);
      return `<div class="card card--warn">
        <div class="card-row"><span class="chip chip--warn">Obligatorisk utbildning</span>${on ? '<span class="chip chip--ok">Anmäld</span>' : ''}</div>
        <h2 class="card-title" style="font-size:18px">${t.title}</h2>
        <p class="card-sub">Krävs före ditt första uppdrag · ${t.when}</p>
        ${trainingButtons(t, true)}
      </div>`;
    }).join('');
    const trainings = TRAININGS.filter((t) => !t.required && state.trainings.includes(t.id)).map((t) => `
      <div class="card"><span class="chip chip--info">Anmäld utbildning</span><h2 class="card-title" style="font-size:18px">${t.title}</h2><p class="card-sub">${t.when}</p></div>`).join('');
    return {
      title: 'Start',
      tab: 'hem',
      html: `
        <h1 class="title">Hej, ${esc(firstName())}!</h1>
        <p class="lead">Här ser du vad som händer just nu.</p>
        ${pauseBanner()}
        ${urgent ? missionCard() + required + availabilityCard() : required + availabilityCard() + missionCard()}
        ${trainings}
        <a class="btn btn--secondary" href="#/tillganglighet">${icon('calendar')}Ändra tillgänglighet</a>`
    };
  }, true);

  route('/uppdrag', () => {
    const s = status();
    const items = [];
    if (s === 'declined') items.push({ title: MISSION.title + ' – avböjt', sub: MISSION.place + ' · idag', chip: '<span class="chip chip--plain">Avböjt</span>' });
    if (s === 'noshow') items.push({ title: MISSION.title + ' – ej närvaro', sub: MISSION.place + ' · idag', chip: '<span class="chip chip--crit chip--plain">Ej på plats</span>' });
    state.history.slice().reverse().forEach((h) => items.push({ title: h.title + ' – genomfört', sub: h.place + ' · ' + String(h.hours).replace('.', ',') + ' timmar', chip: '<span class="chip chip--ok chip--plain">Utcheckad</span>' }));
    return {
      title: 'Mina uppdrag',
      tab: 'uppdrag',
      html: `
        <h1 class="title">Mina uppdrag</h1>
        <p class="lead">Förfrågningar och tidigare insatser</p>
        <h2 class="section-title">Aktuellt</h2>
        ${missionCard(true)}
        <h2 class="section-title">Historik</h2>
        ${items.length ? `<div class="card">${items.map((i) => `<div class="history-item"><div class="history-top"><strong>${i.title}</strong>${i.chip}</div><span class="small muted">${i.sub}</span></div>`).join('')}</div>`
          : `<div class="card empty"><span class="empty-icon">${icon('history')}</span><strong>Inga tidigare uppdrag</strong><p class="small muted">Genomförda insatser visas här.</p></div>`}`
    };
  }, true);

  route('/uppdrag/forfragan', () => {
    const M = MISSION;
    const s = status();
    const actions = s === 'requested'
      ? `<div class="actions">
          <button class="btn btn--primary" data-action="accept">${icon('check')}Acceptera uppdraget</button>
          <button class="btn btn--secondary" data-action="decline">Tacka nej</button></div>`
      : `<div class="callout callout--plain">${icon('info')}<p>Status: <b>${STATUS_LABEL[s]}</b></p></div>`;
    return {
      title: M.title,
      tab: 'uppdrag',
      html: `
        ${back('/uppdrag', 'Mina uppdrag')}
        <h1 class="title">${M.title}</h1>
        <p class="lead">Uppdragsförfrågan från samordnaren</p>
        <div class="card">
          <span class="chip chip--crit">Hög prioritet</span>
          <h2 class="card-title">${M.task}</h2>
          <ul class="facts">
            <li>${icon('pin')}<span><strong>INSTÄLLELSEPLATS</strong>${M.spot}<br><span class="small muted">${M.distance}</span></span></li>
            <li>${icon('clock')}<span><strong>TID</strong>Idag ${M.time}</span></li>
            <li>${icon('briefcase')}<span><strong>UPPGIFT</strong>${M.duty}</span></li>
            <li>${icon('check')}<span><strong>KRAV</strong>${M.req}</span></li>
          </ul>
        </div>
        <div class="callout callout--warn">${icon('alert')}<p><b>Risker och säkerhet</b><br>${M.risks}</p></div>
        <div class="card">
          <h2 class="card-title" style="font-size:17px">Varför du fick förfrågan</h2>
          <div class="checks">${M.why.map((w) => `<span class="check">${icon('check')}${w}</span>`).join('')}<span class="check" style="background:#ececec;color:#555">${icon('pin')}${M.distance}</span></div>
        </div>
        ${actions}`
    };
  }, true);

  route('/uppdrag/accepterat', () => {
    const M = MISSION;
    return {
      title: 'Uppdrag accepterat',
      tab: 'uppdrag',
      html: `
        ${back('/uppdrag', 'Mina uppdrag')}
        <span class="hero-icon">${icon('check')}</span>
        <h1 class="title">Uppdrag accepterat</h1>
        <p class="lead">Du är planerad men ännu inte registrerad på plats.</p>
        <div class="card card--warn">
          <span class="chip chip--warn">Accepterad – ej på plats</span>
          <h2 class="card-title">${M.place}</h2>
          <p class="card-sub">${M.entrance} · inställelse ${M.start}</p>
          <div class="divider"></div>
          <ol class="steps">
            <li class="is-done">Du har tackat ja</li>
            <li>Åk till ${M.spot} till kl. ${M.start}</li>
            <li>Möt platsansvarig och visa ditt registrerings-ID</li>
            <li>Bemanningen bekräftas först när du skannas in på rätt plats</li>
          </ol>
        </div>
        <div class="actions">
          <a class="btn btn--primary" href="#/id">${icon('qr')}Visa mitt registrerings-ID</a>
          <a class="btn btn--secondary" href="#/uppdrag/kan-inte">Kan du inte komma?</a>
        </div>`
    };
  }, true);

  route('/uppdrag/kan-inte', () => ({
    title: 'Kan du inte komma?',
    tab: 'uppdrag',
    html: `
      ${back('/uppdrag/accepterat')}
      <h1 class="title">Kan du inte komma?</h1>
      <p class="lead">Meddela samordnaren så tidigt som möjligt.</p>
      <form class="form" data-form="cancel" novalidate>
        <div class="card">
          <p>Din plats behöver tillsättas av en annan frivillig.</p>
          <div class="field"><span class="field-label">Anledning (valfritt)</span>
            <div class="toggles" role="group" aria-label="Anledning">${['Sjuk', 'Förhindrad', 'Hinner inte fram', 'Annat'].map((r) => `<button type="button" class="toggle" data-action="toggle" data-single="reason" data-value="${r}" aria-pressed="false">${r}</button>`).join('')}</div></div>
          <div class="field"><label for="f-note">Meddelande till samordnaren (valfritt)</label><textarea class="textarea" id="f-note" name="note" placeholder="T.ex. när du kan i stället"></textarea></div>
          <p class="small muted">Du räknas inte som på plats eftersom du inte har blivit inskannad.</p>
        </div>
        <div class="actions">
          <button class="btn btn--danger" type="submit">Meddela samordnaren</button>
          <a class="btn btn--secondary" href="#/uppdrag/accepterat">Jag kommer ändå</a>
        </div>
      </form>`
  }), true);

  route('/uppdrag/nej', () => ({
    title: 'Du har tackat nej',
    tab: 'uppdrag',
    html: `
      <span class="hero-icon hero-icon--neutral">${icon('x')}</span>
      <h1 class="title">Du har tackat nej</h1>
      <p class="lead">Samordnaren kan nu söka en annan frivillig.</p>
      <div class="card">
        <span class="chip">Ingen insats tilldelad</span>
        <p class="muted">Du är fortfarande registrerad som frivillig. Ändra din tillgänglighet om du inte kan hjälpa till just nu.</p>
      </div>
      <div class="actions">
        <a class="btn btn--primary" href="#/hem">Till startsidan</a>
        <a class="btn btn--secondary" href="#/tillganglighet">Ändra tillgänglighet</a>
      </div>`
  }), true);

  route('/id', () => {
    const s = status();
    const fromMission = s === 'accepted';
    return {
      title: 'Mitt registrerings-ID',
      tab: fromMission ? 'uppdrag' : 'profil',
      html: `
        ${fromMission ? back('/uppdrag/accepterat') : back('/profil', 'Min profil')}
        <h1 class="title">Mitt registrerings-ID</h1>
        <p class="lead">${fromMission ? 'Visa för behörig platsansvarig på inställelseplatsen.' : 'Visa koden för platsansvarig när du kommer till ett uppdrag.'}</p>
        <div class="card idcard">
          <span class="id-name">${esc(state.user.name)}</span>
          <span class="id-code">${esc(state.user.id)}</span>
          <div class="qr">${qrSvg(state.user.id)}</div>
          <p class="small muted">Koden identifierar din registrering. Den bekräftar inte närvaro på egen hand.</p>
        </div>
        <div class="callout callout--plain">${icon('info')}<p>Höj skärmens ljusstyrka så går skanningen snabbare.</p></div>
        ${fromMission ? '<div class="actions"><button class="btn btn--demo" data-action="demo-scan">Simulera inskanning på plats – demo</button></div>' : ''}`
    };
  }, true);

  route('/uppdrag/pa-plats', () => {
    const M = MISSION;
    if (status() !== 'onsite') {
      return {
        title: 'Mitt arbetspass', tab: 'uppdrag',
        html: `${back('/uppdrag', 'Mina uppdrag')}<h1 class="title">Mitt arbetspass</h1>
          <div class="card empty"><span class="empty-icon">${icon('clock')}</span><strong>Inget pågående pass</strong><p class="small muted">Status: ${STATUS_LABEL[status()]}</p></div>`
      };
    }
    return {
      title: 'Du är på plats',
      tab: 'uppdrag',
      html: `
        ${back('/uppdrag', 'Mina uppdrag')}
        <h1 class="title">Du är på plats</h1>
        <p class="lead">Närvaron har verifierats av platsansvarig i övningsscenariot.</p>
        <div class="card card--ok">
          <span class="chip chip--ok chip--live">På plats – inskannad</span>
          <h2 class="card-title">${M.title}</h2>
          <p class="card-sub">${M.place} · start ${M.checkin}</p>
          <div class="shift">
            <div class="shift-track"><div class="shift-fill" style="width:38%"></div></div>
            <div class="shift-times"><span>${M.start}</span><span>Avlösning ${M.relief}</span></div>
          </div>
        </div>
        <div class="card">
          <h2 class="card-title" style="font-size:17px">Mitt arbetspass</h2>
          <ul class="facts">
            <li>${icon('clock')}<span><strong>PASS</strong>${M.time} · avlösning planerad kl. ${M.relief}</span></li>
            <li>${icon('user')}<span><strong>PLATSANSVARIG</strong>${M.lead}</span></li>
          </ul>
          <p class="small muted">Kontakta platsansvarig om du behöver avlösning tidigare.</p>
        </div>
        <div class="callout callout--ok">${icon('heart')}<p>Följ säkerhetsgenomgången och instruktionerna från platsansvarig. Ta pauser vid behov.</p></div>
        <div class="actions">
          <button class="btn btn--secondary" data-action="call-lead">${icon('phone')}Kontakta platsansvarig</button>
          <a class="btn btn--primary" href="#/uppdrag/avsluta">Avsluta insatsen</a>
        </div>`
    };
  }, true);

  route('/uppdrag/avsluta', () => ({
    title: 'Avsluta insatsen',
    tab: 'uppdrag',
    html: `
      ${back('/uppdrag/pa-plats')}
      <h1 class="title">Avsluta insatsen</h1>
      <p class="lead">Utcheckning sker genom platsansvarig.</p>
      <div class="card">
        <h2 class="card-title">${MISSION.title}</h2>
        <p class="muted">När du checkas ut är du inte längre en del av den faktiska bemanningen.</p>
        <div class="callout callout--warn">${icon('alert')}<p>Meddela ansvarig innan du lämnar platsen.</p></div>
      </div>
      <div class="actions">
        <button class="btn btn--primary" data-action="checkout">Jag har meddelat ansvarig – checka ut</button>
        <a class="btn btn--secondary" href="#/uppdrag/pa-plats">Tillbaka till passet</a>
      </div>`
  }), true);

  route('/uppdrag/tack', () => ({
    title: 'Tack för din insats',
    tab: 'uppdrag',
    html: `
      <span class="hero-icon">${icon('heart')}</span>
      <h1 class="title">Tack för din insats!</h1>
      <p class="lead">Din närvaro har avslutats i övningsscenariot.</p>
      <div class="stat-row">
        <div class="stat"><b>${String(MISSION.hours).replace('.', ',')} h</b><span>i insats</span></div>
        <div class="stat"><b>${MISSION.checkin}</b><span>incheckad</span></div>
        <div class="stat"><b>22:00</b><span>utcheckad</span></div>
      </div>
      <form class="form" data-form="feedback" novalidate>
        <div class="card">
          <h2 class="card-title" style="font-size:17px">Hur gick det?</h2>
          <div class="field"><span class="field-label">Hur kändes passet?</span>
            <div class="toggles">${['Bra', 'Okej', 'Tungt'].map((r) => `<button type="button" class="toggle" data-action="toggle" data-single="feel" data-value="${r}" aria-pressed="false">${r}</button>`).join('')}</div></div>
          <div class="field"><span class="field-label">Var instruktionerna tydliga?</span>
            <div class="toggles">${['Ja', 'Delvis', 'Nej'].map((r) => `<button type="button" class="toggle" data-action="toggle" data-single="clear" data-value="${r}" aria-pressed="false">${r}</button>`).join('')}</div></div>
          <div class="field"><label for="f-fb">Något samordnaren bör veta?</label><textarea class="textarea" id="f-fb" name="comment" placeholder="T.ex. svårt att hitta huvudentrén"></textarea></div>
          <p class="small muted">Din återkoppling hjälper samordnaren att förbättra framtida insatser.</p>
        </div>
        <div class="callout">${icon('rest')}<p>Vila till i morgon kl. 12:00 – nästa pass tidigast då.</p></div>
        <div class="actions">
          <button class="btn btn--primary" type="submit">Skicka återkoppling</button>
          <a class="btn btn--secondary" href="#/hem">Hoppa över</a>
        </div>
      </form>`
  }), true);

  // ------------------------------------------------------------------ Vyer: profil

  route('/profil', () => {
    const u = state.user;
    return {
      title: 'Min profil',
      tab: 'profil',
      html: `
        <h1 class="title">Min profil</h1>
        <p class="lead">Registrerings-ID ${esc(u.id)}</p>
        <div class="card">
          <div class="ai-head"><span class="avatar avatar--lg">${esc(initials())}</span>
            <div><h2 class="card-title">${esc(u.name)}</h2><p class="small muted">${esc(u.city)} · ${esc(u.phone)}</p></div></div>
          <div class="checks">${(u.skills || []).map((s) => `<span class="check" style="background:var(--primary-soft);color:var(--primary)">${s}</span>`).join('')}${u.license !== 'Inget' ? `<span class="check" style="background:var(--primary-soft);color:var(--primary)">${esc(u.license)}-körkort</span>` : ''}${TRAININGS.filter((t) => isDone(t.id)).map((t) => `<span class="check">${icon('check')}${t.title}</span>`).join('')}</div>
          <p class="small muted">Språk: ${esc(u.languages)}</p>
          ${sync.annaVerified ? '<span class="chip chip--ok">Kompetenser verifierade</span>' : '<span class="chip chip--info">Självrapporterade – inväntar kontroll</span>'}
        </div>
        <nav class="menu" aria-label="Profilmeny">
          <a href="#/id">${icon('qr', 'menu-icon')}<span class="menu-label">Mitt registrerings-ID</span>${icon('chev', 'chev')}</a>
          <a href="#/tillganglighet">${icon('calendar', 'menu-icon')}<span class="menu-label">Min tillgänglighet</span><span class="menu-meta">${activePause() && activePause().now ? 'Pausad' : timeLabel()}</span>${icon('chev', 'chev')}</a>
          <a href="#/profil/kompetenser">${icon('edit', 'menu-icon')}<span class="menu-label">Ändra kompetenser</span>${icon('chev', 'chev')}</a>
          <a href="#/profil/insatser">${icon('history', 'menu-icon')}<span class="menu-label">Mina insatser</span><span class="menu-meta">${state.history.length} pass</span>${icon('chev', 'chev')}</a>
          <a href="#/profil/utbildningar">${icon('book', 'menu-icon')}<span class="menu-label">Utbildningar</span>${TRAININGS.some((t) => t.required && !isDone(t.id)) ? '<span class="menu-meta menu-meta--warn">Obligatorisk kvar</span>' : state.trainings.length ? `<span class="menu-meta">${state.trainings.length} anmäld${state.trainings.length > 1 ? 'a' : ''}</span>` : ''}${icon('chev', 'chev')}</a>
        </nav>
        <nav class="menu" aria-label="Konto">
          <button data-action="privacy">${icon('lock', 'menu-icon')}<span class="menu-label">Personuppgifter</span>${icon('chev', 'chev')}</button>
          <button data-action="logout">${icon('logout', 'menu-icon')}<span class="menu-label">Logga ut</span></button>
        </nav>`
    };
  }, true);

  route('/profil/kompetenser', () => {
    const u = state.user;
    return {
      title: 'Ändra kompetenser',
      tab: 'profil',
      html: `
        ${back('/profil', 'Min profil')}
        <h1 class="title">Ändra kompetenser</h1>
        <p class="lead">Ändringar granskas av samordnaren innan de räknas som verifierade.</p>
        <form class="form" data-form="skills" novalidate>
          <div class="card">
            <div class="field"><span class="field-label">Kompetenser</span>
              <div class="toggles" role="group" aria-label="Kompetenser">${SKILLS.map((s) => `<button type="button" class="toggle" data-action="toggle" data-skill="${s}" aria-pressed="${u.skills.includes(s)}">${s}</button>`).join('')}</div></div>
            <div class="row-2">
              <div class="field"><label for="f-license">Körkort</label><select class="select" id="f-license" name="license">${LICENSES.map((l) => `<option${l === u.license ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
              ${field('languages', 'Språk', u.languages)}
            </div>
            <p class="small muted">Ange endast kompetenser du faktiskt har. Vissa uppdrag kräver kontroll eller utbildning.</p>
          </div>
          <div class="callout callout--plain">${icon('calendar')}<p>Dagar och tider ändrar du under <a href="#/tillganglighet">Min tillgänglighet</a>.</p></div>
          <div class="actions"><button class="btn btn--primary" type="submit">Spara ändringar</button><a class="btn btn--secondary" href="#/profil">Avbryt</a></div>
        </form>`
    };
  }, true);

  route('/profil/insatser', () => {
    const h = state.history;
    const total = h.reduce((sum, x) => sum + x.hours, 0);
    return {
      title: 'Mina insatser',
      tab: 'profil',
      html: `
        ${back('/profil', 'Min profil')}
        <h1 class="title">Mina insatser</h1>
        <p class="lead">Passhistorik</p>
        ${h.length ? `
          <div class="card card--ok">
            <span class="kv-key">Du bidrog till …</span>
            <h2 class="card-title">${h.length} pass · ${String(Math.round(total * 10) / 10).replace('.', ',')} timmar</h2>
            <p class="muted">Bland annat ${h[h.length - 1].title.toLowerCase()} vid ${h[h.length - 1].place}.</p>
          </div>
          <div class="card">${h.slice().reverse().map((x) => `<div class="history-item"><div class="history-top"><strong>${x.title}</strong><span class="chip chip--ok chip--plain">Utcheckad · ${String(x.hours).replace('.', ',')} h</span></div><span class="small muted">${x.place} · ${shortDate(parseIso(x.date))} ${x.time}</span></div>`).join('')}</div>
          <div class="callout">${icon('rest')}<p>Nästa pass tidigast i morgon kl. 12:00. Vi föreslår ett annat slags uppdrag nästa gång för variation.</p></div>`
        : `<div class="card empty"><span class="empty-icon">${icon('history')}</span><strong>Inga insatser än</strong><p class="small muted">När du har genomfört ett uppdrag visas det här, med timmar och vad du bidrog till.</p></div>`}`
    };
  }, true);

  route('/profil/utbildningar', () => ({
    title: 'Utbildningar',
    tab: 'profil',
    html: `
      ${back('/profil', 'Min profil')}
      <h1 class="title">Utbildningar</h1>
      <p class="lead">Bli redo inför nästa kris · Fiktiva exempeldata</p>
      ${sortedTrainings().map((t, i, all) => {
        const on = state.trainings.includes(t.id);
        const heading = i === 0 && t.required ? '<h2 class="section-title">Obligatorisk</h2>'
          : t.required || !all[i - 1] || !all[i - 1].required ? '' : '<h2 class="section-title">Fler utbildningar</h2>';
        const done = isDone(t.id);
        return heading + `<div class="card${t.required && !done ? ' card--warn' : done ? ' card--ok' : ''}">
          <div class="card-row"><span class="chip ${t.required ? 'chip--warn' : 'chip--info'} chip--plain">${t.required ? 'Obligatorisk' : t.gives}</span>${done ? '<span class="chip chip--ok">Genomförd</span>' : on ? '<span class="chip chip--ok">Anmäld</span>' : ''}</div>
          <h2 class="card-title" style="font-size:18px">${t.title}</h2>
          <p class="card-sub">${t.org} · ${t.when}${t.required ? ' · krävs före första uppdraget' : ''}</p>
          ${trainingButtons(t, false)}
        </div>`;
      }).join('')}
      <div class="callout callout--plain">${icon('info')}<p>Genomförd utbildning registreras som verifierad kompetens när arrangören bekräftat deltagandet.</p></div>`
  }), true);

  function trainingButtons(t, compact) {
    if (isDone(t.id)) {
      return t.digital ? `<a class="btn btn--ghost" href="#/utbildning/${t.id}" data-action="course-start" data-id="${t.id}">Gör om utbildningen</a>` : '';
    }
    const on = state.trainings.includes(t.id);
    const go = t.digital ? `<a class="btn btn--primary" href="#/utbildning/${t.id}" data-action="course-start" data-id="${t.id}">${icon('book')}Genomför digitalt nu</a>` : '';
    const signup = on
      ? (compact ? '' : `<button class="btn btn--secondary" data-action="training-off" data-id="${t.id}">Avanmäl mig</button>`)
      : `<button class="btn btn--${t.digital ? 'secondary' : 'primary'}" data-action="training-on" data-id="${t.id}">${t.digital ? 'Anmäl mig och gör den senare' : 'Anmäl mig'}</button>`;
    return go + signup;
  }

  route('/utbildning/sakerhet', () => {
    const t = TRAININGS.find((x) => x.id === 'sakerhet');
    const c = ui.course;
    const total = COURSE.length + 1;
    const n = c.step + 1;
    const bar = `<div class="stepper"><span class="stepper-label">Del ${n} av ${total}</span>
      <div class="stepper-bar" style="grid-template-columns:repeat(${total},1fr)">${Array.from({ length: total }, (_, i) => `<span class="${i <= c.step ? 'is-on' : ''}"></span>`).join('')}</div></div>`;
    let body;
    if (c.step < COURSE.length) {
      const m = COURSE[c.step];
      body = `<div class="card">
          <span class="hero-icon hero-icon--info">${icon(c.step === 0 ? 'briefcase' : c.step === 1 ? 'shield' : 'rest')}</span>
          <h2 class="card-title">${m.title}</h2>
          <ul class="facts">${m.points.map((p) => `<li>${icon('check')}<span>${p}</span></li>`).join('')}</ul>
        </div>
        <div class="actions">
          <button class="btn btn--primary" data-action="course-next">${c.step === COURSE.length - 1 ? 'Till kontrollfrågan' : 'Nästa'}</button>
          ${c.step ? '<button class="btn btn--ghost" data-action="course-back">Föregående</button>' : '<a class="btn btn--ghost" href="#/profil/utbildningar">Avbryt</a>'}
        </div>`;
    } else {
      const answered = c.answer !== null;
      const right = c.answer === QUIZ.correct;
      body = `<div class="card">
          <span class="field-label">Kontrollfråga</span>
          <h2 class="card-title" style="font-size:18px">${QUIZ.q}</h2>
          <div class="quiz" role="radiogroup" aria-label="Svarsalternativ">${QUIZ.options.map((o, i) => `<button type="button" class="quiz-opt${answered && i === c.answer ? (right ? ' is-right' : ' is-wrong') : ''}" role="radio" aria-checked="${c.answer === i}" data-action="course-answer" data-i="${i}">${o}</button>`).join('')}</div>
          ${answered ? (right
            ? `<div class="callout callout--ok">${icon('check')}<p>Rätt! Bemanningen räknas först när platsansvarig har skannat in dig.</p></div>`
            : `<div class="callout callout--crit">${icon('alert')}<p>Inte riktigt. Anmäl dig alltid till platsansvarig först – försök igen.</p></div>`) : ''}
        </div>
        <div class="actions">
          <button class="btn btn--primary" data-action="course-finish"${right ? '' : ' disabled'}>Bekräfta att jag har genomfört utbildningen</button>
          <button class="btn btn--ghost" data-action="course-back">Föregående</button>
        </div>`;
    }
    return {
      title: t.title,
      label: 'FRIVILLIGPORTALEN · UTBILDNING',
      tab: 'profil',
      html: `
        ${back('/profil/utbildningar', 'Utbildningar')}
        <h1 class="title">${t.title}</h1>
        <p class="lead">${t.org} · ${t.when} · obligatorisk före första uppdraget</p>
        ${bar}
        ${body}`
    };
  }, true);

  route('/utbildning/klar', () => ({
    title: 'Utbildningen är genomförd',
    tab: 'profil',
    html: `
      <span class="hero-icon">${icon('check')}</span>
      <h1 class="title">Utbildningen är genomförd!</h1>
      <p class="lead">Säkerhetsgenomgången är registrerad i din profil.</p>
      <div class="card card--ok">
        <span class="chip chip--ok">Genomförd idag</span>
        <h2 class="card-title">Säkerhetsgenomgång</h2>
        <p class="card-sub">Grundbehörighet för frivilliga i kommunen</p>
        <p class="small muted">Du uppfyller nu kravet för att ta emot ditt första uppdrag.</p>
      </div>
      <div class="actions"><a class="btn btn--primary" href="#/hem">Till startsidan</a><a class="btn btn--secondary" href="#/profil/utbildningar">Mina utbildningar</a></div>`
  }), true);

  route('/profil/utbildningar/anmald', () => {
    const t = TRAININGS.find((x) => x.id === state.lastTraining) || TRAININGS[0];
    return {
      title: 'Du är anmäld',
      tab: 'profil',
      html: `
        <span class="hero-icon">${icon('check')}</span>
        <h1 class="title">Du är anmäld!</h1>
        <p class="lead">Utbildningen visas nu på din startsida.</p>
        <div class="card">
          <span class="chip chip--ok">Anmäld</span>
          <h2 class="card-title">${t.title}</h2>
          <p class="card-sub">${t.when}</p>
          <p class="small muted">Du får en påminnelse dagen innan. Genomförd utbildning blir verifierad kompetens när arrangören bekräftat deltagandet.</p>
        </div>
        <div class="actions"><a class="btn btn--primary" href="#/hem">Till startsidan</a><a class="btn btn--secondary" href="#/profil/utbildningar">Fler utbildningar</a></div>`
    };
  }, true);

  // ------------------------------------------------------------------ Vyer: tillgänglighet

  route('/tillganglighet', () => {
    const p = activePause();
    return {
      title: 'Min tillgänglighet',
      tab: 'profil',
      html: `
        ${back('/hem', 'Hem')}
        <h1 class="title">Min tillgänglighet</h1>
        <p class="lead">Se och ändra när du kan hjälpa till.</p>
        ${pauseBanner()}
        <div class="card">
          ${p && p.now ? '<span class="chip chip--crit">Otillgänglig</span>' : '<span class="chip chip--ok">Tillgänglig</span>'}
          <h2 class="card-title" style="font-size:17px">Sparad tillgänglighet</h2>
          <div style="display:flex;flex-direction:column;gap:8px">${availabilityLines(5)}</div>
          ${p && !p.now ? `<div class="divider"></div>
            <div class="card-row"><span><span class="kv-key">Planerad paus</span><div class="kv-val">${shortDate(p.start)} – ${shortDate(p.end)}</div></span>
            <button class="link-btn" data-action="cancel-pause">Avbryt</button></div>` : ''}
          <p class="small muted">Var realistisk med hur länge du orkar hjälpa till. Du kan ändra detta när situationen förändras.</p>
        </div>
        <div class="actions">
          <a class="btn btn--primary" href="#/tillganglighet/kalender" data-action="cal-open" data-mode="avail">${icon('calendar')}Ändra dagar och tider</a>
          ${p && p.now ? '' : `<a class="btn btn--secondary" href="#/tillganglighet/pausa" data-action="cal-open" data-mode="pause">${icon('pause')}Jag kan inte – pausa</a>`}
        </div>`
    };
  }, true);

  // Kalenderflöde som används både för tillgänglighet och för paus.
  const cal = { mode: 'avail', len: 1, start: null, month: new Date(TODAY.getFullYear(), TODAY.getMonth(), 1), reason: null, allDay: false, from: '18:00', to: '22:00' };

  function openCal(mode) {
    Object.assign(cal, {
      mode, len: mode === 'pause' ? 3 : 1, start: null, reason: null,
      month: new Date(TODAY.getFullYear(), TODAY.getMonth(), 1),
      allDay: state.availability.allDay, from: state.availability.from, to: state.availability.to
    });
  }

  function calRange() {
    if (!cal.start) return [];
    const s = parseIso(cal.start);
    return Array.from({ length: cal.len }, (_, i) => iso(addDays(s, i)));
  }

  function calendarHtml() {
    const y = cal.month.getFullYear();
    const m = cal.month.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const sel = new Set(calRange());
    const avail = new Set(state.availability.days);
    const p = state.pause;
    const pauseSet = new Set();
    if (p) { for (let d = parseIso(p.start); d <= parseIso(p.end); d = addDays(d, 1)) pauseSet.add(iso(d)); }
    const atFirst = y === TODAY.getFullYear() && m === TODAY.getMonth();
    let cells = '';
    for (let i = 0; i < offset; i++) cells += '<span class="cal-empty"></span>';
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d);
      const k = iso(date);
      const past = date < TODAY;
      const cls = ['cal-day'];
      if (dayDiff(date) === 0) cls.push('is-today');
      if (sel.has(k)) cls.push(cal.mode === 'pause' ? 'is-sel--crit' : 'is-sel');
      else if (!past && cal.mode === 'avail' && avail.has(k)) cls.push('is-avail');
      else if (!past && pauseSet.has(k)) cls.push('is-paused');
      cells += `<button type="button" class="${cls.join(' ')}" data-action="cal-day" data-date="${k}"${past ? ' disabled' : ''} aria-pressed="${sel.has(k)}" aria-label="${d} ${MONTHS[m]}">${d}${sel.has(k) ? `<span class="mark">${cal.mode === 'pause' ? '⊘' : '✓'}</span>` : ''}</button>`;
    }
    return `<div class="cal">
      <div class="cal-head">
        <button type="button" class="icon-btn" data-action="cal-month" data-dir="-1" aria-label="Föregående månad"${atFirst ? ' disabled' : ''}>${icon('chevL')}</button>
        <span class="cal-month">${MONTHS[m]} ${y}</span>
        <button type="button" class="icon-btn" data-action="cal-month" data-dir="1" aria-label="Nästa månad">${icon('chev')}</button>
      </div>
      <div class="cal-grid">${['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'].map((w) => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div>
    </div>`;
  }

  function calSummary() {
    const r = calRange();
    if (!r.length) return `<div class="cal-summary cal-summary--empty">${icon('calendar')}Välj startdatum i kalendern</div>`;
    const a = parseIso(r[0]);
    const b = parseIso(r[r.length - 1]);
    const txt = r.length === 1 ? fmtDay(a) + (dayDiff(a) > 1 ? '' : ' (' + shortDate(a) + ')') : shortDate(a) + ' – ' + shortDate(b) + ' · ' + r.length + ' dagar';
    return `<div class="cal-summary${cal.mode === 'pause' ? ' cal-summary--crit' : ''}">${icon(cal.mode === 'pause' ? 'pause' : 'check')}${cal.mode === 'pause' ? 'Otillgänglig: ' : 'Tillgänglig: '}${txt}</div>`;
  }

  function calView(mode) {
    if (cal.mode !== mode) openCal(mode);
    const pause = mode === 'pause';
    return {
      title: pause ? 'Pausa tillgänglighet' : 'Ändra dagar och tider',
      tab: 'profil',
      html: `
        ${back('/tillganglighet', 'Min tillgänglighet')}
        <h1 class="title">${pause ? 'Pausa tillgänglighet' : 'Ändra dagar och tider'}</h1>
        <p class="lead">${pause ? 'Välj hur länge du inte kan ta emot uppdrag.' : 'Välj vilka dagar du kan hjälpa till.'}</p>
        <div class="card">
          <span class="field-label">1. Hur många dagar?</span>
          <div class="toggles" role="group" aria-label="Antal dagar">${[1, 2, 3, 5, 7, 14].map((n) => `<button type="button" class="toggle${pause ? ' toggle--crit' : ''}" data-action="cal-len" data-len="${n}" aria-pressed="${cal.len === n}">${n} ${n === 1 ? 'dag' : 'dagar'}</button>`).join('')}</div>
        </div>
        <div class="card">
          <span class="field-label">2. Tryck på startdagen</span>
          ${calendarHtml()}
          ${calSummary()}
        </div>
        ${pause ? `<div class="card"><span class="field-label">Anledning (valfritt)</span>
          <div class="toggles">${['Sjuk', 'Resa', 'Behöver vila', 'Annat'].map((r) => `<button type="button" class="toggle" data-action="cal-reason" data-value="${r}" aria-pressed="${cal.reason === r}">${r}</button>`).join('')}</div>
          <p class="small muted">Du får inga nya uppdragsförfrågningar under perioden. Uppdrag du redan har tackat ja till behöver avbokas separat.</p></div>` : ''}
        <div class="actions">
          ${pause
            ? `<button class="btn btn--danger" data-action="save-pause"${cal.start ? '' : ' disabled'}>Spara otillgänglighet</button>`
            : `<a class="btn btn--primary${cal.start ? '' : ' is-disabled'}" href="#/tillganglighet/tid"${cal.start ? '' : ' aria-disabled="true" data-action="noop"'}>Fortsätt – välj tid</a>`}
          <a class="btn btn--ghost" href="#/tillganglighet">Avbryt</a>
        </div>`
    };
  }

  route('/tillganglighet/kalender', () => calView('avail'), true);
  route('/tillganglighet/pausa', () => calView('pause'), true);

  route('/tillganglighet/tid', () => {
    if (cal.mode !== 'avail' || !cal.start) { location.replace('#/tillganglighet/kalender'); return { html: '' }; }
    const bad = !cal.allDay && cal.to <= cal.from;
    return {
      title: 'När kan du hjälpa till?',
      tab: 'profil',
      html: `
        ${back('/tillganglighet/kalender', 'Kalender')}
        <h1 class="title">När kan du hjälpa till?</h1>
        <p class="lead">Samma tider gäller alla valda dagar.</p>
        ${calSummary()}
        <div class="card">
          <div class="segmented" role="group" aria-label="Tid">
            <button type="button" data-action="time-mode" data-allday="1" aria-pressed="${cal.allDay}">Hela dagen</button>
            <button type="button" data-action="time-mode" data-allday="0" aria-pressed="${!cal.allDay}">Välj klockslag</button>
          </div>
          ${cal.allDay ? '<p class="muted">Du kan kontaktas när som helst under de valda dagarna.</p>' : `
            <span class="field-label">Från och till</span>
            <div class="row-2">
              <div class="field"><label for="t-from">Från</label><select class="select" id="t-from" data-change="time-from">${timeOptions(cal.from)}</select></div>
              <div class="field"><label for="t-to">Till</label><select class="select" id="t-to" data-change="time-to">${timeOptions(cal.to)}</select></div>
            </div>
            ${bad ? `<div class="callout callout--crit">${icon('alert')}<p>Sluttiden måste vara efter starttiden.</p></div>` : ''}`}
        </div>
        <div class="actions">
          <button class="btn btn--primary" data-action="save-avail"${bad ? ' disabled' : ''}>Spara tillgänglighet</button>
          <a class="btn btn--ghost" href="#/tillganglighet/kalender">Tillbaka till kalender</a>
        </div>`
    };
  }, true);

  route('/tillganglighet/sparad', () => ({
    title: 'Tillgänglighet sparad',
    tab: 'profil',
    html: `
      <span class="hero-icon">${icon('check')}</span>
      <h1 class="title">Tillgänglighet sparad</h1>
      <div class="card card--ok">
        <span class="chip chip--ok">Tillgänglig</span>
        <div style="display:flex;flex-direction:column;gap:8px">${availabilityLines(7)}</div>
        <p class="small muted">Samma tid gäller varje vald dag.</p>
      </div>
      <div class="actions"><a class="btn btn--primary" href="#/hem">Till startsidan</a><a class="btn btn--secondary" href="#/tillganglighet">Ändra tillgänglighet</a></div>`
  }), true);

  route('/tillganglighet/pausad', () => {
    const p = activePause();
    if (!p) { location.replace('#/tillganglighet'); return { html: '' }; }
    return {
      title: p.now ? 'Inte tillgänglig' : 'Otillgänglighet sparad',
      tab: 'profil',
      html: `
        <span class="hero-icon hero-icon--crit">${icon('pause')}</span>
        <h1 class="title">${p.now ? 'Inte tillgänglig' : 'Otillgänglighet sparad'}</h1>
        <p class="lead">${p.now ? 'Du har pausat din tillgänglighet.' : 'Din framtida otillgänglighet är registrerad.'}</p>
        <div class="card card--crit">
          <span class="chip chip--crit">${p.now ? 'Otillgänglig' : 'Planerad period'}</span>
          <h2 class="card-title">${p.now ? 't.o.m. ' + shortDate(p.end) : shortDate(p.start) + ' – ' + shortDate(p.end)}</h2>
          ${p.reason ? `<p class="small muted">Anledning: ${esc(p.reason)}</p>` : ''}
          <p class="muted">Du ska inte få nya uppdragsförfrågningar under tiden. Befintliga uppdrag måste hanteras separat.</p>
        </div>
        <div class="actions">
          <a class="btn btn--primary" href="#/hem">Till startsidan</a>
          <button class="btn btn--secondary" data-action="cancel-pause">${p.now ? 'Avbryt pausen – bli tillgänglig' : 'Avbryt planerad paus'}</button>
        </div>`
    };
  }, true);

  // ------------------------------------------------------------------ Bottenark och toast

  function openSheet(html) {
    closeSheet();
    const back = document.createElement('div');
    back.className = 'sheet-backdrop';
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><span class="sheet-grip"></span>${html}</div>`;
    back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
    el.device.appendChild(back);
    const first = back.querySelector('button, a, textarea, input');
    if (first) first.focus();
  }
  function closeSheet() { const s = $('.sheet-backdrop'); if (s) s.remove(); }

  let toastTimer = null;
  function toast(msg) {
    el.toast.innerHTML = icon('check') + '<span>' + esc(msg) + '</span>';
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), 2800);
  }

  // ------------------------------------------------------------------ Demopanel

  function renderDemo() {
    const s = status();
    el.demo.innerHTML = `
      <h2>Demo</h2>
      <div class="state">Uppdragsstatus<b>${STATUS_LABEL[s]}</b></div>
      <button data-action="demo-request"${state.registered && s !== 'requested' ? '' : ' disabled'}>Simulera ny uppdragsförfrågan</button>
      <button data-action="demo-scan"${s === 'accepted' ? '' : ' disabled'}>Simulera inskanning på plats</button>
      <button data-action="demo-verify"${state.registered && !sync.annaVerified ? '' : ' disabled'}>Simulera att samordnaren verifierar dig</button>
      <button data-action="demo-login"${state.registered ? ' disabled' : ''}>Logga in som Anna (hoppa över registrering)</button>
      <button class="demo-reset" data-action="demo-reset">Återställ demo</button>
      <p class="note">Öppna <b>Sambandsportalen</b> i samma webbläsare – uppdragsstatus synkas mellan apparna.</p>`;
  }

  // ------------------------------------------------------------------ Händelser

  function resetAll() {
    stopCall();
    state = clone(DEFAULT_STATE);
    sync = clone(DEFAULT_SYNC);
    save();
    setSync({});
    go('/valkommen');
  }

  function registerDone() {
    state.registered = true;
    save();
    go('/registrerad');
  }

  const actions = {
    noop() {},
    'ai-new'() {
      state.ai = { filled: [], chat: [], done: false };
      state.user = Object.assign(clone(ANNA), { id: state.user.id });
      state.source = 'ai';
      save();
      go('/ai');
    },
    'form-new'() {
      state.user = clone(EMPTY_USER);
      state.reg2Done = false;
      save();
      go('/registrera/1');
    },
    'demo-login'() {
      state.user = clone(ANNA);
      state.registered = true;
      state.source = state.source || 'form';
      save();
      toast('Inloggad som ' + state.user.name);
      go('/hem');
    },
    'demo-reset'() { resetAll(); toast('Demon är återställd'); },
    'demo-request'() {
      setSync({ annaStatus: 'requested', annaVerified: true });
      toast('Ny uppdragsförfrågan: ' + MISSION.title);
      if (!state.registered) return;
      render();
    },
    'demo-scan'() {
      setSync({ annaStatus: 'onsite' });
      toast('Platsansvarig har skannat in dig');
      go('/uppdrag/pa-plats');
    },
    'demo-verify'() {
      setSync({ annaVerified: true });
      toast('Samordnaren har verifierat dina kompetenser');
      render();
    },
    privacy() {
      openSheet(`<h2>Personuppgifter</h2>
        <p class="muted">Uppgifterna används bara för att matcha dig mot uppdrag under kriser och övningar. Kommunen är personuppgiftsansvarig. Du kan när som helst be om att få dina uppgifter raderade.</p>
        <p class="small muted">I prototypen är alla uppgifter fiktiva och sparas bara i din webbläsare.</p>
        <button class="btn btn--primary" data-action="close-sheet">Jag förstår</button>`);
    },
    'close-sheet'() { closeSheet(); },
    logout() {
      openSheet(`<h2>Logga ut?</h2><p class="muted">I prototypen återställs demon och du kommer tillbaka till startsidan.</p>
        <button class="btn btn--danger" data-action="demo-reset">Logga ut och återställ</button>
        <button class="btn btn--secondary" data-action="close-sheet">Avbryt</button>`);
    },
    toggle(btn) {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      if (btn.dataset.single) {
        btn.parentElement.querySelectorAll('[data-single]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      }
      btn.setAttribute('aria-pressed', String(on));
    },
    bankid(btn) {
      btn.classList.add('is-loading');
      btn.innerHTML = 'Väntar på BankID';
      setTimeout(() => {
        state.idVerified = true;
        toast('Identiteten är verifierad');
        registerDone();
      }, 1400);
    },
    'id-onsite'() { state.idVerified = false; registerDone(); },
    'edit-field'(btn) { ui.editKey = btn.dataset.key; render(); },
    'save-field'(btn) {
      const key = btn.dataset.key;
      const val = ($('#edit-input') || {}).value || '';
      state.user[key] = key === 'skills' ? val.split(',').map((s) => s.trim()).filter(Boolean) : val.trim();
      ui.editKey = null;
      save();
      render();
    },
    'chat-suggest'() {
      const step = remainingSteps()[0];
      const input = $('#chat-input');
      if (input && step && step.you) { input.value = step.you; input.focus(); }
    },
    'call-start'() { startCall(); },
    'call-voice'(btn) {
      call.speak = !call.speak;
      btn.setAttribute('aria-pressed', String(call.speak));
      toast(call.speak ? 'AI:ns frågor läses upp' : 'Uppläsning avstängd');
    },
    'call-mute'(btn) {
      call.muted = !call.muted;
      btn.setAttribute('aria-pressed', String(call.muted));
      setPhase(call.phase);
    },
    'call-captions'(btn) {
      call.captions = !call.captions;
      btn.setAttribute('aria-pressed', String(call.captions));
      updateCaptions();
    },
    'call-end'() {
      if (progressPct() === 100) { finishCall(); return; }
      const wasPhase = call.phase;
      stopCall();
      setPhase('paused');
      const missing = CHECKLIST.filter(([k]) => !filledSet().has(k)).map(([, l]) => l);
      openSheet(`<h2>Profilen är inte klar</h2>
        <p class="muted">AI:n behöver fortfarande: <b>${missing.join(', ')}</b>. Om du lägger på nu fortsätter vi i chatten med bara de frågor som återstår.</p>
        <button class="btn btn--primary" data-action="call-resume">Fortsätt samtalet</button>
        <button class="btn btn--secondary" data-action="call-to-chat">Lägg på och fortsätt skriftligt</button>`);
      call.resumeFrom = wasPhase;
    },
    'call-resume'() {
      closeSheet();
      call.clock = setInterval(updateClock, 1000);
      askNext();
    },
    'call-to-chat'() { closeSheet(); state.ai.chat = []; save(); go('/ai/chatt'); },
    accept() {
      setSync({ annaStatus: 'accepted' });
      toast('Du har tackat ja – samordnaren har fått besked');
      go('/uppdrag/accepterat');
    },
    decline() {
      openSheet(`<h2>Tacka nej till uppdraget?</h2>
        <p class="muted">Samordnaren får besked direkt och kan fråga någon annan. Du är fortfarande tillgänglig för andra uppdrag.</p>
        <button class="btn btn--danger" data-action="decline-confirm">Tacka nej</button>
        <button class="btn btn--secondary" data-action="close-sheet">Avbryt</button>`);
    },
    'decline-confirm'() { setSync({ annaStatus: 'declined' }); go('/uppdrag/nej'); },
    'call-lead'() { toast('Simulerat samtal till platsansvarig'); },
    checkout() {
      setSync({ annaStatus: 'done' });
      if (!state.history.some((h) => h.date === iso(TODAY) && h.title === MISSION.title)) {
        state.history.push({ title: MISSION.title, place: MISSION.place, date: iso(TODAY), time: MISSION.checkin + '–22:00', hours: MISSION.hours });
      }
      save();
      go('/uppdrag/tack');
    },
    'course-start'(a) { ui.course = { step: 0, answer: null }; go('/utbildning/' + a.dataset.id); },
    'course-next'() { ui.course.step++; render(); el.screen.scrollTop = 0; },
    'course-back'() { ui.course.step = Math.max(0, ui.course.step - 1); ui.course.answer = null; render(); el.screen.scrollTop = 0; },
    'course-answer'(btn) { ui.course.answer = Number(btn.dataset.i); render(); },
    'course-finish'() {
      if (!state.completed) state.completed = [];
      if (!state.completed.includes('sakerhet')) state.completed.push('sakerhet');
      if (!state.trainings.includes('sakerhet')) state.trainings.push('sakerhet');
      save();
      ui.course = { step: 0, answer: null };
      go('/utbildning/klar');
    },
    'training-on'(btn) {
      if (!state.trainings.includes(btn.dataset.id)) state.trainings.push(btn.dataset.id);
      state.lastTraining = btn.dataset.id;
      save();
      go('/profil/utbildningar/anmald');
    },
    'training-off'(btn) {
      state.trainings = state.trainings.filter((t) => t !== btn.dataset.id);
      save();
      toast('Du är avanmäld');
      render();
    },
    'cancel-pause'() {
      state.pause = null;
      save();
      toast('Du är tillgänglig igen');
      go('/tillganglighet');
    },
    'cal-open'(a) { openCal(a.dataset.mode); go(a.getAttribute('href').slice(1)); },
    'cal-len'(btn) { cal.len = Number(btn.dataset.len); render(); },
    'cal-day'(btn) { cal.start = btn.dataset.date; render(); },
    'cal-month'(btn) {
      const d = Number(btn.dataset.dir);
      cal.month = new Date(cal.month.getFullYear(), cal.month.getMonth() + d, 1);
      render();
    },
    'cal-reason'(btn) { cal.reason = cal.reason === btn.dataset.value ? null : btn.dataset.value; render(); },
    'time-mode'(btn) { cal.allDay = btn.dataset.allday === '1'; render(); },
    'save-avail'() {
      state.availability = { days: calRange(), allDay: cal.allDay, from: cal.from, to: cal.to };
      save();
      go('/tillganglighet/sparad');
    },
    'save-pause'() {
      const r = calRange();
      if (!r.length) return;
      state.pause = { start: r[0], end: r[r.length - 1], reason: cal.reason };
      save();
      go('/tillganglighet/pausad');
    }
  };

  const forms = {
    reg1(f, d) {
      const v = (k) => String(d.get(k) || '').trim();
      const name = v('name'), phone = v('phone'), email = v('email'), city = v('city');
      const errors = {};
      if (!name) errors.name = 'Skriv ditt namn';
      if (!phone) errors.phone = 'Skriv ett telefonnummer';
      else if (!validPhone(phone)) errors.phone = 'Telefonnumret verkar för kort';
      if (!email) errors.email = 'Skriv din e-postadress';
      else if (!validEmail(email)) errors.email = 'Kontrollera e-postadressen, t.ex. namn@exempel.se';
      if (!city) errors.city = 'Skriv vilken ort du bor i';
      if (!showErrors(f, errors)) return;
      Object.assign(state.user, { name, phone, email, city });
      state.source = 'form';
      save();
      go('/registrera/2');
    },
    reg2(f, d) {
      const skills = Array.from(f.querySelectorAll('[data-skill][aria-pressed="true"]')).map((b) => b.dataset.skill);
      const v = (k) => String(d.get(k) || '').trim();
      const license = v('license'), languages = v('languages'), day = v('day'), from = v('from'), to = v('to');
      const errors = {};
      if (!skills.length) errors.skills = 'Välj minst en kompetens';
      if (!license) errors.license = 'Välj körkort, eller Inget';
      if (!languages) errors.languages = 'Skriv vilka språk du talar';
      if (!day) errors.day = 'Välj en dag';
      if (!from) errors.from = 'Välj starttid';
      if (!to) errors.to = 'Välj sluttid';
      else if (from && to <= from) errors.to = 'Sluttiden måste vara efter starttiden';
      if (!showErrors(f, errors)) return;
      Object.assign(state.user, { skills, license, languages });
      state.availability = { days: [day], allDay: false, from, to };
      state.reg2Done = true;
      save();
      go('/registrera/3');
    },
    skills(f, d) {
      const skills = Array.from(f.querySelectorAll('[data-skill][aria-pressed="true"]')).map((b) => b.dataset.skill);
      if (!skills.length) { toast('Välj minst en kompetens'); return; }
      Object.assign(state.user, { skills, license: String(d.get('license')), languages: String(d.get('languages') || '').trim() });
      save();
      toast('Ändringarna skickas till samordnaren för granskning');
      go('/profil');
    },
    org(f, d) {
      const v = (k) => String(d.get(k) || '').trim();
      const errors = {};
      if (!v('org')) errors.org = 'Skriv organisationens namn';
      if (!v('contact')) errors.contact = 'Skriv en kontaktperson';
      if (!v('email')) errors.email = 'Skriv en e-postadress';
      else if (!validEmail(v('email'))) errors.email = 'Kontrollera e-postadressen';
      if (!v('resources')) errors.resources = 'Beskriv vad ni kan bidra med';
      if (!showErrors(f, errors)) return;
      state.lastOrg = v('org');
      save();
      go('/organisation/skickad');
    },
    cancel() {
      setSync({ annaStatus: 'declined' });
      toast('Samordnaren har fått besked');
      go('/uppdrag/nej');
    },
    feedback() {
      toast('Tack! Din återkoppling är skickad');
      go('/hem');
    },
    chat(f, d) { sendChat(String(d.get('msg') || '')); }
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a || a.disabled) return;
    const fn = actions[a.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(a, e);
  });

  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = forms[f.dataset.form];
    if (fn) fn(f, new FormData(f));
  });

  function clearFieldError(target) {
    const wrap = target.closest && target.closest('.has-error');
    if (!wrap) return;
    wrap.classList.remove('has-error');
    const err = wrap.querySelector('.field-error');
    if (err) err.remove();
    const ctrl = wrap.querySelector('[aria-invalid]');
    if (ctrl) ctrl.removeAttribute('aria-invalid');
  }
  document.addEventListener('input', (e) => clearFieldError(e.target));
  document.addEventListener('click', (e) => { if (e.target.closest('.toggle')) clearFieldError(e.target); });

  document.addEventListener('change', (e) => {
    clearFieldError(e.target);
    const t = e.target.closest('[data-change]');
    if (!t) return;
    if (t.dataset.change === 'time-from') cal.from = t.value;
    if (t.dataset.change === 'time-to') cal.to = t.value;
    render();
  });

  el.fab.addEventListener('click', () => {
    const open = !el.demo.classList.contains('is-open');
    el.demo.classList.toggle('is-open', open);
    el.fab.setAttribute('aria-expanded', String(open));
  });

  // Ändringar från Sambandsportalen (eller en annan flik) slår igenom direkt.
  window.addEventListener('storage', (e) => {
    if (e.key !== SYNC_KEY && e.key !== STORE_KEY) return;
    const before = status();
    sync = readJson(SYNC_KEY, DEFAULT_SYNC);
    if (e.key === STORE_KEY) state = readJson(STORE_KEY, DEFAULT_STATE);
    const after = status();
    if (before !== after && state.registered) {
      if (after === 'requested') toast('Ny uppdragsförfrågan från samordnaren');
      if (after === 'onsite') toast('Platsansvarig har skannat in dig');
      if (after === 'noshow') toast('Samordnaren har markerat dig som ej närvarande');
    }
    if (currentPath() === '/ai/samtal' && call.phase !== 'idle') { renderDemo(); return; }
    if (after === 'onsite' && before === 'accepted' && currentPath() === '/id') { go('/uppdrag/pa-plats'); return; }
    render();
  });

  window.addEventListener('hashchange', render);
  render();
})();
