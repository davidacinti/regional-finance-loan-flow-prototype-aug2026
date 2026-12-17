// RE-ENGAGEMENT SIMULATOR (Dec 17 2026). Pick a drop-off (or tap "Drop off here" anywhere in the app), press Play, and
// feel the V1 re-engagement journey arrive on the customer's phone: texts, emails and Decagon AI calls, in time-lapse.
// Every text and email link opens the Re-entry screen ("Let's take you back where you left off"); after the text code
// the customer lands back on the furthest step they reached. The rules live in engine.js, which mirrors the
// "V1 · Flexible re-engagement journey" panel on the FigJam board HrUfgZej4y0QEPx1bnif1Q.
(function () {
  if (typeof SIM === 'undefined' || typeof render !== 'function') return;
  const E = SIM, DAY = E.DAY;
  const h = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGE_STEP = { offer: 'P1', bankIntro: 'DS03', bankPick: 'DS03', bankLogin: 'DS03', bankConnecting: 'DS03', bankSuccess: 'DS04', credit: 'DS04' };
  const PRE_OFFER = ['confirmPhone', 'sms', 'review', 'knownConfirm', 'ready', 'checking', 'prequalLanding', 'reentry', 'offerCode', 'pqOpt3', 'pqDesign3', 'save', 'emailOtp'];
  const LATER = ['processing', 'funding', 'sign'];
  const RESUME = { P1: 'offer', DS03: 'bankIntro', DS04: 'credit' };
  const STEP = { LD: 'Affiliate offer', P1: 'Prequal offer page', DS03: 'Bank link', DS04: 'Final credit check' };
  const CODE = { LD: 'Lane D', P1: 'DS-01', DS03: 'DS-03', DS04: 'DS-04' };
  const RANK = { LD: 0, P1: 1, DS03: 2, DS04: 3 };
  // One-tap drop-offs: the flow to start and the pages to walk through before leaving.
  const PICKS = [['LD', 'prequal', ['prequalLanding'], 'Affiliate offer'], ['P1', 'known', ['offer'], 'Offer page'], ['DS03', 'known', ['offer', 'bankIntro'], 'Bank link'], ['DS04', 'known', ['offer', 'bankIntro', 'bankSuccess', 'credit'], 'Credit check']];
  const DAYS = [[30, '30'], [25, '25 · typical'], [14, '14'], [10, '10 · short runway'], [5, '5'], [2, '2 · last chance']];
  const TIMES = [['09:30', 'Morning'], ['14:10', 'Afternoon'], ['19:45', 'Evening'], ['22:30', 'Late night']];
  const KEYNAME = { T1: 'Text 1', T2: 'Text 2', T3: 'Text 3', T4: 'Text 4', T5: 'Text 5', E1: 'Email 1', E2: 'Email 2', E3: 'Email 3', CALL: 'Decagon AI call', SURVEY: 'Survey email' };
  const keyName = m => (KEYNAME[m.key] || m.key) + (m.short ? ' (short)' : '');
  const fdt = t => E.fwd(E.dayOf(t)) + ', ' + E.fday(E.dayOf(t)) + ' · ' + E.ftime(t);
  const today = () => { const d = new Date(); return E.dnum(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); };
  const fname = () => (S.customer && S.customer.firstName) || 'Jordan';
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const docked = () => matchMedia('(min-width:1200px)').matches;

  let R = fresh(), timer = null;
  function fresh(keep) {
    const k = keep || { daysLeft: 25, at: '14:10', endOk: false, rules: { shortRunway: true, holidays: true, lastChance: true }, details: false, open: docked() };
    return { daysLeft: k.daysLeft, at: k.at, endOk: k.endOk, rules: k.rules, details: k.details, open: k.open, pick: null,
      start: null, clock: null, prev: null, events: [], away: false, view: null, out: null };
  }
  const source = () => S.pq ? 'affiliate' : 'mailer';
  function compute() {
    if (R.start == null) { R.out = null; return; }
    const d0 = E.dayOf(R.start);
    const sc = { source: source(), endDateIsLastDay: R.endOk, rules: R.rules, events: R.events.map(e => ({ type: e.type, step: e.step, t: e.t })) };
    if (sc.source === 'affiliate') { sc.offerDate = E.dstr(d0); sc.windowDays = 30; } else sc.endDate = E.dstr(d0 + R.daysLeft + (R.endOk ? 0 : 1));
    E.SAMPLE.FirstName = fname();
    if (typeof money === 'function') E.SAMPLE.OfferAmount = money(S.pq ? S.amount : 15000).replace(/\.00$/, '');
    R.out = E.run(sc);
  }
  const sent = () => R.out ? R.out.sent.filter(m => m.t <= R.clock) : [];
  const later = () => R.out ? R.out.sent.filter(m => m.t > R.clock) : [];
  const furthest = () => R.events.filter(e => e.type === 'stop').reduce((a, e) => (a && RANK[a] >= RANK[e.step]) ? a : e.step, null);
  const lastStop = () => R.events.filter(e => e.type === 'stop').slice(-1)[0];
  const stopped = () => R.events.find(e => ['booked', 'optout'].includes(e.type));
  const ended = () => R.out && E.dayOf(R.clock) > R.out.last;

  // Where is the customer, and can they drop off here?
  function here() {
    const p = String(S.page || '');
    if (p === 'rsEnded' || p === 'rsSurvey') return { ok: false, why: 'The offer has ended.' };
    if (stopped()) return { ok: false, why: stopped().type === 'booked' ? 'Loan booked. Messages stopped.' : 'Replied STOP. Messages stopped.' };
    if (p === 'funded') return { ok: false, why: 'Funded. Nothing to re-engage.' };
    if (LATER.includes(p)) return { ok: false, why: 'Approved to funded has no V1 messages yet.' };
    if (PAGE_STEP[p]) return { ok: true, step: PAGE_STEP[p] };
    if (/^aff:/.test(p)) return { ok: false, why: "Still on the partner's site. Regional can't message them yet." };
    if (S.flow === 'unknown') return { ok: false, why: 'New customers join the journey once they see an offer.' };
    if (S.flow && (PRE_OFFER.includes(p) || p)) return p === 'blank' ? { ok: false, why: '' } : { ok: true, step: S.pq ? 'LD' : 'P1' };
    return { ok: false, why: '' };
  }

  // ---- customer actions ----
  function dropOff() {
    const w = here(); if (!w.ok) return;
    stopPlay();
    if (R.start == null) { const [hh, mm] = R.at.split(':').map(Number); R.start = R.clock = today() * DAY + hh * 60 + mm; }
    else if (R.events.length && R.events[R.events.length - 1].t >= R.clock) R.clock += 10;
    R.events.push({ type: 'stop', step: w.step, t: R.clock });
    R.prev = R.clock; R.away = true; R.view = null;
    if (!docked()) R.open = false;
    compute(); paint(); top();
  }
  function quick(step) {
    const p = PICKS.find(x => x[0] === step); if (!p) return;
    stopPlay();
    const keep = { daysLeft: R.daysLeft, at: R.at, endOk: R.endOk, rules: R.rules, details: R.details, open: R.open };
    start(p[1]); R = fresh(keep); R.pick = step;
    p[2].forEach(pg => go(pg));
    dropOff();
  }
  function replay() { if (R.pick) quick(R.pick); else { compute(); paint(); } }
  function leave() { if (R.start == null) return; R.away = true; R.view = null; R.prev = R.clock; paint(); top(); }
  function optOut() { if (R.start == null || stopped()) return; stopPlay(); R.events.push({ type: 'optout', t: R.clock }); compute(); paint(); }
  function advance(to) { if (to <= R.clock) return; if (!R.away) { R.away = true; } R.prev = R.clock; R.clock = to; R.view = null; paint(); }
  function nextMsg() { const n = later()[0]; if (n && !stopped()) { advance(n.t); return true; } return false; }
  function play() {
    if (timer) { stopPlay(); paint(); return; }
    if (!nextMsg()) return;
    timer = setInterval(() => { if (!nextMsg()) { stopPlay(); paint(); } }, 1600);
    paint();
  }
  function stopPlay() { if (timer) { clearInterval(timer); timer = null; } }
  function top() { if (typeof scrollPrototypeTop === 'function') scrollPrototypeTop(); }
  function openMsg(m) {
    stopPlay();
    if (m.t > R.clock) advance(m.t); else if (!R.away) leave();
    R.view = m.ch === 'text' ? 'texts' : m.ch === 'email' ? { email: m.id } : { call: m.id };
    paint(); top();
  }
  function openLink(m) {
    stopPlay(); R.away = false; R.view = null;
    if (m.key === 'SURVEY') { S.page = 'rsSurvey'; S.rsAnswer = null; render(); return; }
    R.events.push({ type: 'visit', t: R.clock });
    compute();
    if (ended()) { S.page = 'rsEnded'; render(); return; }
    const step = furthest();
    S.sms = false; S.hist = [];
    if (step === 'LD') { S.rsResume = null; go('prequalLanding', false); return; }
    S.rsResume = RESUME[step]; S.rsCredit = step === 'DS04'; if (step === 'DS04') S.bank = true;
    go('reentry', false);
  }

  // ---- render hooks: custom pages, resume after the code, booked, resets, start-screen card ----
  const baseRender = render;
  render = function (shouldScroll = true) {
    if (S.page === 'blank' && R.start != null) { stopPlay(); R = fresh(R); }
    if (S.page === 'rsEnded' || S.page === 'rsSurvey') { baseRender(shouldScroll); app.innerHTML = S.page === 'rsEnded' ? endedPage() : surveyPage(); wireApp(); paint(); return; }
    baseRender(shouldScroll);
    if (S.page === 'blank') { const b = app.querySelector('.body'); if (b && !b.querySelector('[data-rs-open]')) b.insertAdjacentHTML('beforeend', '<div class="flow-choice rs-choice"><button class="btn-main" data-rs-open type="button"><i class="bi bi-broadcast" aria-hidden="true"></i> Re-engagement simulator</button><p>Drop off at any step and watch the texts, emails and Decagon AI calls play out on the phone.</p></div>'); }
    if (S.page === 'sms' && S.rsResume) app.querySelectorAll('[data-go]').forEach(b => { if (/verify/i.test(b.textContent)) b.dataset.go = S.rsResume; });
    if (S.rsResume && S.page === S.rsResume) { S.rsResume = null; setTimeout(() => { S.rsCredit = false; }); }
    if (S.page === 'funded' && R.start != null && !stopped()) { R.events.push({ type: 'booked', t: R.clock + 5 }); compute(); }
    paint();
  };
  const baseStart = start;
  start = function (f) { stopPlay(); R = fresh(R); S.rsResume = null; S.rsCredit = false; baseStart(f); paint(); };

  function endedPage() {
    return '<div class="body center rs-page"><h1 class="title">Your pre-qualified<br>offer has ended</h1><p class="sub">Your offer was good through ' + h(R.out ? E.fday(R.out.last) : '') + '. You may still qualify for a loan, and checking your options won’t affect your credit score.</p>' +
      '<button class="btn-main" data-start="unknown">Check my options</button></div>';
  }
  function surveyPage() {
    if (S.rsAnswer) return '<div class="body center rs-page"><i class="bi bi-check-circle-fill rs-page-ok" aria-hidden="true"></i><h1 class="title">Thank you, ' + h(fname()) + '</h1><p class="sub">Your answer helps us make applying easier.</p></div>';
    const opts = ["I didn't need the loan anymore", "The amount or payment didn't work for me", 'Linking my bank felt uncomfortable', 'I got a loan somewhere else', 'I ran out of time', 'Something else'];
    return '<div class="body center rs-page"><h1 class="title">What stopped you<br>from finishing?</h1><p class="sub">One question. It takes 10 seconds.</p><div class="rs-survey">' +
      opts.map(o => '<button type="button" class="btn-alt" data-rs-answer="' + h(o) + '">' + h(o) + '</button>').join('') + '</div></div>';
  }
  function wireApp() {
    app.querySelectorAll('[data-start]').forEach(x => x.onclick = () => start(x.dataset.start));
    app.querySelectorAll('[data-rs-answer]').forEach(x => x.onclick = () => { S.rsAnswer = x.dataset.rsAnswer; render(); });
  }

  // ---- panel, floating buttons, phone lock screen ----
  const layout = document.querySelector('.layout') || document.body, phoneEl = document.querySelector('.phone');
  const panelEl = document.createElement('aside'); panelEl.className = 'rs-panel'; panelEl.setAttribute('aria-label', 'Re-engagement simulator'); layout.appendChild(panelEl);
  const fab = document.createElement('div'); fab.className = 'rs-fab'; document.body.appendChild(fab);
  const lock = document.createElement('div'); lock.className = 'rs-lock'; lock.hidden = true; if (phoneEl) phoneEl.appendChild(lock);

  function paint() {
    document.body.classList.toggle('rs-docked', docked());
    document.body.classList.toggle('rs-open', !!R.open);
    if (phoneEl) phoneEl.classList.toggle('rs-away', !!R.away);
    document.body.classList.toggle('rs-is-away', !!R.away);
    const w = here(), canLeave = !w.ok && R.start != null && !R.away;
    fab.innerHTML = (R.away ? '' : w.ok ? '<button type="button" class="rs-fab-drop" data-rs-drop><i class="bi bi-box-arrow-left" aria-hidden="true"></i> Drop off here</button>'
      : canLeave ? '<button type="button" class="rs-fab-drop" data-rs-leave><i class="bi bi-phone" aria-hidden="true"></i> Close the app</button>' : '') +
      '<button type="button" class="rs-fab-toggle" data-rs-toggle aria-expanded="' + !!R.open + '"><i class="bi bi-broadcast" aria-hidden="true"></i> Re-engagement</button>';
    panelEl.innerHTML = panelHtml(w, canLeave);
    lock.hidden = !R.away;
    if (R.away) lock.innerHTML = lockHtml();
    wireUi();
    const cur = panelEl.querySelector('.rs-cur'); if (cur && timer) cur.scrollIntoView({ block: 'nearest' });
  }
  addEventListener('resize', () => { const d = docked(); if (d !== document.body.classList.contains('rs-docked')) { R.open = d; paint(); } });

  function controls(dark) {
    const nxt = later()[0] && !stopped(), dis = R.start == null ? ' disabled' : '';
    return '<div class="rs-ctl' + (dark ? ' dark' : '') + '"><button type="button" class="rs-play" data-rs-play' + (nxt || timer ? '' : ' disabled') + '><i class="bi ' + (timer ? 'bi-pause-fill' : 'bi-play-fill') + '" aria-hidden="true"></i> ' + (timer ? 'Pause' : 'Play') + '</button>' +
      '<button type="button" data-rs-next' + (nxt && !timer ? '' : ' disabled') + '>Next <i class="bi bi-chevron-right" aria-hidden="true"></i></button>' +
      '<button type="button" data-rs-day' + dis + (timer ? ' disabled' : '') + '>+1 day</button></div>';
  }
  function panelHtml(w, canLeave) {
    const pickBtns = PICKS.map(p => '<button type="button" class="rs-pick' + (R.pick === p[0] ? ' on' : '') + '" data-rs-pick="' + p[0] + '"><b>' + p[3] + '</b><span>' + CODE[p[0]] + '</span></button>').join('');
    const sel = (attr, opts, val) => '<select ' + attr + '>' + opts.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    const affiliate = R.start != null ? source() === 'affiliate' : R.pick === 'LD';
    let html = '<header class="rs-head"><div><span class="rs-eyebrow">V1 journey · board rules of Dec 17</span><h2>Re-engagement simulator</h2></div><button type="button" class="rs-x" data-rs-toggle aria-label="Close">×</button></header>' +
      '<section class="rs-sec"><h3 class="rs-h">1 · Where does ' + h(fname()) + ' drop off?</h3><div class="rs-picks">' + pickBtns + '</div>' +
      '<div class="rs-opts"><label><span>Days left on the offer</span>' + (affiliate ? '<em class="rs-fixed">30 · affiliate window</em>' : sel('data-rs-days', DAYS, R.daysLeft)) + '</label><label><span>Time of day</span>' + sel('data-rs-at', TIMES, R.at) + '</label></div>' +
      '<p class="rs-hint">Or go through the app and tap <b>Drop off here</b> on any step.' + (w.ok || R.away || !w.why ? '' : ' ' + h(w.why)) + '</p>' +
      (!R.away && w.ok && R.start != null ? '<button type="button" class="rs-drop" data-rs-drop><i class="bi bi-box-arrow-left" aria-hidden="true"></i> Drop off here: ' + STEP[w.step] + '</button>' : '') +
      (canLeave ? '<button type="button" class="rs-link" data-rs-leave>Close the app without dropping off</button>' : '') + '</section>';
    if (R.start == null) return html + rulesHtml();
    const dl = R.out.last - E.dayOf(R.clock), all = { text: 0, email: 0, call: 0 };
    R.out.sent.forEach(m => all[m.ch]++);
    const first = E.dayOf(R.start), lastMsg = R.out.sent.length ? E.dayOf(R.out.sent[R.out.sent.length - 1].t) : first;
    html += '<section class="rs-sec"><h3 class="rs-h">2 · Play it</h3><div class="rs-now"><div><span>Now</span><b>' + fdt(R.clock) + '</b></div><div><span>Offer</span><b>' + (dl < 0 ? 'Ended ' + E.fday(R.out.last) : dl + (dl === 1 ? ' day left' : ' days left')) + '</b></div></div>' +
      controls(false) +
      '<p class="rs-sum">' + (stopped() ? h(fname()) + ' ' + (stopped().type === 'booked' ? 'booked the loan' : 'replied STOP') + ', so messages stopped. In all: ' : ended() ? 'In all, ' + h(fname()) + ' got ' : 'If ' + h(fname()) + ' does nothing from here: ') + '<b>' + pl(all.text, 'text') + ', ' + pl(all.email, 'email') + ' and ' + pl(all.call, 'Decagon call') + '</b> over ' + (lastMsg - first + 1) + ' days.</p>' +
      (!stopped() ? '<button type="button" class="rs-link" data-rs-optout>Customer replies STOP</button>' : '') + '</section>';
    return html + '<section class="rs-sec"><div class="rs-h-row"><h3 class="rs-h">3 · Day by day</h3><label class="rs-mini"><input type="checkbox" data-rs-details' + (R.details ? ' checked' : '') + '> Show the rules</label></div>' + daysHtml() + '<p class="rs-hint">Tap a message to see it on the phone.</p></section>' + rulesHtml();
  }
  // One list for the whole journey: what already happened, and what's coming if the customer does nothing.
  function daysHtml() {
    const items = [];
    R.out.log.forEach(e => { if (e.t <= R.clock) items.push({ t: e.t, o: 0, ev: e }); });
    R.out.sent.forEach(m => items.push({ t: m.t, o: 1, m }));
    if (R.details) R.out.skipped.forEach(m => { if (m.at <= R.clock || m.rule !== 'Rule 1') items.push({ t: m.at, o: 2, sk: m }); });
    items.sort((a, b) => a.t - b.t || a.o - b.o);
    const nextT = (later()[0] || {}).t;
    let day = null; const out = [];
    for (const it of items) {
      const d = E.dayOf(it.t);
      if (d !== day) { day = d; const dl = R.out.last - d, hol = E.holidayName(d); out.push('<li class="rs-dh' + (d > E.dayOf(R.clock) ? ' fut' : '') + '"><b>' + E.fwd(d) + ', ' + E.fday(d) + '</b><span>' + (hol ? hol + ' · ' : '') + (dl > 0 ? dl + ' days left' : dl === 0 ? 'Last day of the offer' : 'Offer ended') + '</span></li>'); }
      if (it.ev) { const e = it.ev; out.push('<li class="rs-it ev"><i class="bi ' + (e.type === 'stop' ? 'bi-box-arrow-left' : e.type === 'visit' ? 'bi-arrow-return-right' : e.type === 'booked' ? 'bi-check-circle' : 'bi-slash-circle') + '"></i><span class="rs-tm">' + E.ftime(e.t) + '</span><span class="rs-tx"><b>' + (e.type === 'stop' ? 'Drops off at ' + STEP[e.step] : e.type === 'visit' ? 'Taps a link and comes back' : e.type === 'booked' ? 'Books the loan' : 'Replies STOP') + '</b>' + (R.details ? '<small>' + h(e.note) + '</small>' : '') + '</span></li>'); continue; }
      if (it.sk) { out.push('<li class="rs-it sk"><i class="bi bi-dash-circle"></i><span class="rs-tm">' + E.ftime(it.t) + '</span><span class="rs-tx"><b>' + keyName(it.sk) + ' skipped</b><small>' + h(it.sk.why) + ' (' + h(it.sk.rule) + ')</small></span></li>'); continue; }
      const m = it.m, done = m.t <= R.clock, ic = m.ch === 'text' ? 'bi-chat-fill' : m.ch === 'email' ? 'bi-envelope-fill' : 'bi-telephone-fill';
      const label = m.ch === 'text' ? m.title : m.ch === 'email' ? m.email[0] : 'Hands off to a live agent if answered';
      const why = [m.why].concat(m.moves || [], m.exception ? [m.exception] : [], m.line ? ['Opt-out line added'] : [], m.short ? ['Short version so the opt-out line fits'] : []).join(' · ');
      out.push('<li class="rs-it ' + m.ch + (done ? ' done' : ' fut') + (m.t === nextT ? ' rs-next' : '') + (done && R.prev != null && m.t > R.prev ? ' rs-cur' : '') + '"><i class="bi ' + ic + '"></i><span class="rs-tm">' + E.ftime(m.t) + '</span>' +
        '<button type="button" class="rs-tx" data-rs-msg="' + m.id + '"><b>' + keyName(m) + '</b><span>' + h(label) + '</span>' + (R.details ? '<small>' + h(why) + '</small>' : '') + '</button></li>');
    }
    return '<ul class="rs-days">' + out.join('') + '</ul>';
  }
  function rulesHtml() {
    const chk = (k, label) => '<label class="rs-check"><input type="checkbox" data-rs-rule="' + k + '"' + (R.rules[k] ? ' checked' : '') + '> ' + label + '</label>';
    return '<details class="rs-setup"><summary>Rule switches</summary>' + chk('shortRunway', 'Short runway (rule 6)') + chk('holidays', 'Holidays (rule 8)') + chk('lastChance', 'Last chance on return (rule 5)') +
      '<label class="rs-check"><input type="checkbox" data-rs-endok' + (R.endOk ? ' checked' : '') + '> Aliya confirms the offer is still good on its end date</label></details>';
  }

  // The phone while the customer is away: a lock screen that collects every message as it arrives.
  function lockHtml() {
    const ms = sent(), d = E.dayOf(R.clock), dt = new Date(d * 864e5);
    const long = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dt.getUTCDay()] + ', ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][dt.getUTCMonth()] + ' ' + dt.getUTCDate();
    const dl = R.out.last - d;
    const dock = '<div class="rs-dock"><p>' + (dl > 0 ? dl + ' days left on the offer' : dl === 0 ? 'Last day of the offer' : 'The offer has ended') + ' · tap a message, then its link, to come back</p>' + controls(true) + '</div>';
    let body;
    if (R.view === 'texts') body = threadHtml(ms.filter(m => m.ch === 'text'));
    else if (R.view && R.view.email) body = emailHtml(ms.find(m => m.id === R.view.email));
    else if (R.view && R.view.call) body = callHtml(ms.find(m => m.id === R.view.call));
    else {
      const last = lastStop();
      const notes = ms.slice().reverse().map(m => {
        const isNew = R.prev != null && m.t > R.prev;
        const a = m.ch === 'text' ? ['rs-app-text', 'bi-chat-fill', 'Messages'] : m.ch === 'email' ? ['rs-app-mail', 'bi-envelope-fill', 'Mail'] : ['rs-app-call', 'bi-telephone-fill', 'Phone'];
        const txt = m.ch === 'text' ? h(m.body) : m.ch === 'email' ? '<b>' + h(m.email[0]) + '</b><br>' + h(m.email[1]) : 'Decagon AI agent · hands off to a live agent if answered';
        return '<button type="button" class="rs-notif' + (isNew ? ' fresh' : '') + '" data-rs-msg="' + m.id + '"><span class="rs-app ' + a[0] + '"><i class="bi ' + a[1] + '"></i></span><span class="rs-n"><span class="rs-n-head"><b>' + (m.ch === 'call' ? 'Missed call · Regional Finance' : 'Regional Finance') + '</b><em>' + (E.dayOf(m.t) === d ? E.ftime(m.t) : E.fday(E.dayOf(m.t))) + '</em></span><span class="rs-n-text">' + txt + '</span></span></button>';
      }).join('');
      body = '<div class="rs-ls"><div class="rs-ls-top"><div class="rs-ls-date">' + long + '</div><div class="rs-ls-time">' + E.ftime(R.clock).replace(/(am|pm)$/, '') + '</div></div>' +
        (last ? '<p class="rs-ls-left"><i class="bi bi-box-arrow-left" aria-hidden="true"></i> ' + h(fname()) + ' left at ' + STEP[last.step] + ' · ' + E.fday(E.dayOf(last.t)) + ', ' + E.ftime(last.t) + '</p>' : '') +
        (notes ? '<div class="rs-notifs">' + notes + '</div>' : '<p class="rs-ls-empty">Nothing yet. Press Play.</p>') + '</div>';
    }
    return '<div class="rs-screen">' + body + '</div>' + dock;
  }
  function threadHtml(texts) {
    let day = null;
    const items = texts.map(m => {
      const d = E.dayOf(m.t), stamp = d !== day ? '<p class="rs-stamp">' + E.fwd(d) + ', ' + E.fday(d) + ' · ' + E.ftime(m.t) + '</p>' : '';
      day = d;
      const body = h(m.body).replace(h(E.SAMPLE.link), '<a href="#" data-rs-link="' + m.id + '">' + h(E.SAMPLE.link) + '</a>');
      return stamp + '<div class="rs-bubble">' + body + (m.line ? '<span class="rs-optout">' + h(E.OPTOUT) + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back aria-label="Back"><i class="bi bi-chevron-left"></i></button><span class="rs-avatar">RF</span><b>Regional Finance</b></div><div class="rs-thread">' + items + '</div><p class="rs-note">Tap a link to come back. Only STOP and HELP get a reply.</p></div>';
  }
  function emailHtml(m) {
    if (!m) return '';
    const [subj, pre, head, cta] = m.email;
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back><i class="bi bi-chevron-left"></i> Inbox</button></div>' +
      '<div class="rs-mail-meta"><b>Regional Finance</b><em>' + fdt(m.t) + '</em><h4>' + h(subj) + '</h4><p>' + h(pre) + '</p></div>' +
      '<div class="rs-mail-card"><img src="assets/rf-logo.svg" alt="Regional Finance" class="rs-mail-logo"><h5>' + h(head) + '</h5>' +
      (m.key === 'SURVEY' ? '<p>Tap below to answer. It takes 10 seconds.</p>' : '<p>Pick up right where you left off. It only takes a few minutes, 100% online.</p>') +
      '<button type="button" class="rs-mail-btn" data-rs-link="' + m.id + '">' + h(cta) + '</button><p class="rs-mail-fine">Checking your offer won’t affect your credit score. You can unsubscribe at any time.</p></div></div>';
  }
  function callHtml(m) {
    if (!m) return '';
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back><i class="bi bi-chevron-left"></i> Recents</button></div>' +
      '<div class="rs-call-card"><span class="rs-app rs-app-call big"><i class="bi bi-telephone-fill"></i></span><h4>Regional Finance</h4><p class="rs-dim">' + fdt(m.t) + ' · Decagon AI call</p>' +
      '<ol><li>The <b>Decagon AI agent</b> calls 30 minutes after the drop-off, together with Text 1.</li><li>If ' + h(fname()) + ' picks up, it hands the call to a <b>live agent</b> right away.</li><li>The link is already on the phone, so the agent helps finish online.</li></ol>' +
      '<p class="rs-dim">Until Decagon is set up, agents make this call the next morning, soonest end date first.</p></div></div>';
  }

  function wireUi() {
    const on = (sel, fn) => document.querySelectorAll(sel).forEach(x => x.onclick = e => { e.preventDefault(); fn(x, e); });
    const msg = id => R.out && R.out.sent.find(y => y.id === +id);
    on('[data-rs-toggle]', () => { R.open = !R.open; paint(); });
    on('[data-rs-open]', () => { R.open = true; paint(); });
    on('[data-rs-drop]', () => dropOff());
    on('[data-rs-pick]', x => quick(x.dataset.rsPick));
    on('[data-rs-optout]', () => optOut());
    on('[data-rs-leave]', () => leave());
    on('[data-rs-play]', () => play());
    on('[data-rs-next]', () => { stopPlay(); nextMsg(); });
    on('[data-rs-day]', () => { stopPlay(); advance(R.clock + DAY); });
    on('[data-rs-msg]', x => { const m = msg(x.dataset.rsMsg); if (m) openMsg(m); });
    on('[data-rs-back]', () => { R.view = null; paint(); });
    on('[data-rs-link]', x => { const m = msg(x.dataset.rsLink); if (m) openLink(m); });
    const days = panelEl.querySelector('[data-rs-days]'); if (days) days.onchange = () => { R.daysLeft = +days.value; replay(); };
    const at = panelEl.querySelector('[data-rs-at]'); if (at) at.onchange = () => { R.at = at.value; replay(); };
    const det = panelEl.querySelector('[data-rs-details]'); if (det) det.onchange = () => { R.details = det.checked; paint(); };
    const ok = panelEl.querySelector('[data-rs-endok]'); if (ok) ok.onchange = () => { R.endOk = ok.checked; compute(); paint(); };
    panelEl.querySelectorAll('[data-rs-rule]').forEach(x => x.onchange = () => { R.rules[x.dataset.rsRule] = x.checked; compute(); paint(); });
  }
  render(false);
})();
