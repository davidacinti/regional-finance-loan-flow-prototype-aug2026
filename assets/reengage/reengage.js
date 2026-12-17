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
  // Before the first text code the customer has no session to come back to. A link then starts the flow over
  // (affiliate landing, or confirm phone). After it, a link opens Re-entry, the code, then the screen they left.
  const PRE_CODE = ['confirmPhone', 'knownConfirm', 'sms', 'offerCode', 'prequalLanding', 'pqOpt3', 'pqDesign3', 'reentry', 'blank', 'rsEnded', 'rsSurvey'];
  const RESUME_PAGE = { review: 'review', ready: 'ready', checking: 'ready' };
  const PAGE_NAME = { confirmPhone: 'Confirm phone', knownConfirm: 'Confirm phone', sms: 'the text code', offerCode: 'Offer code', reentry: 'Re-entry', review: 'Review details', ready: 'Check offers', checking: 'Check offers', prequalLanding: 'Affiliate offer' };
  const STEP = { LD: 'Affiliate offer', P1: 'Prequal offer page', DS03: 'Bank link', DS04: 'Final credit check' };
  const CODE = { LD: 'Lane D', P1: 'DS-01', DS03: 'DS-03', DS04: 'DS-04' };
  const RANK = { LD: 0, P1: 1, DS03: 2, DS04: 3 };
  // One-tap drop-offs: the flow to start and the pages to walk through before leaving.
  const PICKS = [['LD', 'prequal', ['prequalLanding'], 'Affiliate offer'], ['P1', 'known', ['offer'], 'Offer page'], ['DS03', 'known', ['offer', 'bankIntro'], 'Bank link'], ['DS04', 'known', ['offer', 'bankIntro', 'bankSuccess', 'credit'], 'Credit check']];
  const CHIPS = [2, 5, 10, 14, 25, 30];
  const TIMES = [['09:30', 'Morning'], ['14:10', 'Afternoon'], ['19:45', 'Evening'], ['22:30', 'Late night']];
  const KEYNAME = { T1: 'Text 1', T2: 'Text 2', T3: 'Text 3', T4: 'Text 4', T5: 'Text 5', E1: 'Email 1', E2: 'Email 2', E3: 'Email 3', CALL: 'Decagon AI call', SURVEY: 'Survey email' };
  const keyName = m => (m.human ? 'Agent call' : (KEYNAME[m.key] || m.key)) + (m.short ? ' (short)' : '');
  const fdt = t => E.fwd(E.dayOf(t)) + ', ' + E.fday(E.dayOf(t)) + ' · ' + E.ftime(t);
  const today = () => { const d = new Date(); return E.dnum(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); };
  const fname = () => (S.customer && S.customer.firstName) || 'Jordan';
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const docked = () => matchMedia('(min-width:1200px)').matches;

  let R = fresh(), timer = null;
  let simOn = /[?&]sim=1/.test(location.search) || sessionStorage.getItem('rf-sim') === '1';
  function setSim(v, openPanel) {
    simOn = v; if (v) sessionStorage.setItem('rf-sim', '1'); else sessionStorage.removeItem('rf-sim');
    stopPlay();
    if (!v) { R = fresh(R); S.rsResume = null; S.rsCredit = false; if (S.page === 'rsEnded' || S.page === 'rsSurvey') S.page = 'blank'; render(false); }
    R.open = v && openPanel !== false; paint();
  }
  function fresh(keep) {
    const k = keep || { daysLeft: 25, at: '14:10', endOk: false, rules: { shortRunway: true, holidays: true, lastChance: true }, details: false, open: docked() };
    return { daysLeft: k.daysLeft, at: k.at, endOk: k.endOk, rules: k.rules, details: k.details, open: k.open, pick: null,
      start: null, clock: null, prev: null, events: [], away: false, view: null, out: null };
  }
  const source = () => S.pq ? 'affiliate' : 'mailer';
  // Lead contact rules (index.html RF_CONTACT, from the lead-contact-rules nugget): for an affiliate customer who leaves
  // before accepting Regional's terms (the Affiliate offer journey, Lane D), the affiliate decides which channels may go.
  const contact = () => S.pq && typeof window.rfContact === 'function' ? window.rfContact(S.channel) : null;
  const contactKey = () => { const c = contact(); return c ? c.ch + ':' + c.flag : ''; };
  const chName = k => ((window.rfChannelNames ? window.rfChannelNames() : []).find(x => x[0] === k) || [k, k])[1];
  function allowed(c) {
    if (!c) return 'every channel';
    const M = c.may, a = [];
    if (M.text === 'yes') a.push('texts'); if (M.email === 'yes') a.push('emails');
    if (M.ai === 'yes') a.push('Decagon AI calls'); else if (M.human === 'yes') a.push('agent calls');
    return a.length === 3 ? 'every channel' : !a.length ? 'no reach-outs' : a.length === 1 ? a[0] + ' only' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  }
  function compute() {
    if (R.start == null) { R.out = null; return; }
    const d0 = E.dayOf(R.start);
    const sc = { source: source(), endDateIsLastDay: R.endOk, rules: R.rules, events: R.events.map(e => ({ type: e.type, step: e.step, t: e.t })) };
    const end = d0 + R.daysLeft + (R.endOk ? 0 : 1);
    if (sc.source === 'affiliate') { sc.offerDate = E.dstr(end - 30); sc.windowDays = 30; } else sc.endDate = E.dstr(end);
    E.SAMPLE.FirstName = fname();
    if (typeof money === 'function') E.SAMPLE.OfferAmount = money(S.pq ? S.amount : 15000).replace(/\.00$/, '');
    R.out = E.run(sc); R.ckey = contactKey();
    const c = contact();
    if (c) {
      const M = c.may, keep = [];
      R.out.sent.forEach(m => {
        if (m.step !== 'LD') { keep.push(m); return; }
        const ok = m.ch === 'text' ? M.text : m.ch === 'email' ? M.email : M.ai === 'yes' ? 'yes' : M.human === 'yes' ? 'human' : M.ai;
        if (ok === 'yes' || ok === 'human') { if (ok === 'human') m.human = true; keep.push(m); return; }
        R.out.skipped.push(Object.assign({}, m, { at: m.t, rule: 'Lead contact rules', why: (ok === 'unconfirmed' ? 'Not confirmed for ' : 'Not allowed for ') + chName(c.ch) + ' leads before they accept Regional’s terms' + (c.flag ? ' (restrict contact flag)' : '') }));
      });
      R.out.sent = keep;
    }
  }
  const sent = () => R.out ? R.out.sent.filter(m => m.t <= R.clock) : [];
  const later = () => R.out ? R.out.sent.filter(m => m.t > R.clock) : [];
  const furthest = () => R.events.filter(e => e.type === 'stop').reduce((a, e) => (a && RANK[a] >= RANK[e.step]) ? a : e.step, null);
  const lastStop = () => R.events.filter(e => e.type === 'stop').slice(-1)[0];
  const stopped = () => R.events.find(e => ['booked', 'optout'].includes(e.type));
  const ended = () => R.out && E.dayOf(R.clock) > R.out.last;
  function journey() {
    const ps = R.out ? R.out.log.filter(e => e.type === 'stop' && /Cadence /.test(e.note)) : [];
    const j = ps[ps.length - 1];
    return j ? { t: j.t, step: j.step, n: ps.length } : { t: R.start, step: (lastStop() || {}).step, n: 1 };
  }
  // Contact rules that changed a message's timing, in a few words.
  const hold = m => { const mv = (m.moves || []).slice(-1)[0] || ''; return /rule 7/.test(mv) ? 'held for quiet hours' : /rule 8/.test(mv) ? mv.replace(' (rule 8)', '').replace('Moved', 'moved') : m.exception ? 'second ' + m.ch + ' today: it answers the customer' : ''; };
  const after = (t, t0) => { const dd = E.dayOf(t) - E.dayOf(t0), mn = t - t0; return dd > 0 ? pl(dd, 'day') + ' after leaving' : mn < 60 ? mn + ' min after leaving' : pl(Math.round(mn / 60), 'hr') + ' after leaving'; };
  const when = t => { const dd = E.dayOf(t) - E.dayOf(R.clock); return (dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : E.fwd(E.dayOf(t)) + ', ' + E.fday(E.dayOf(t))) + ' at ' + E.ftime(t); };
  const left = dl => dl > 1 ? dl + ' days left on the offer' : dl === 1 ? '1 day left on the offer' : dl === 0 ? 'last day of the offer' : 'the offer has ended';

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
    if (S.flow && (PRE_OFFER.includes(p) || p)) return p === 'blank' ? { ok: false, why: '' } : { ok: true, step: S.pq && !R.coded ? 'LD' : 'P1' };
    return { ok: false, why: '' };
  }

  // ---- customer actions ----
  function dropOff() {
    const w = here(); if (!w.ok) return;
    stopPlay();
    if (R.start == null) { const [hh, mm] = R.at.split(':').map(Number); R.start = R.clock = today() * DAY + hh * 60 + mm; }
    else if (R.events.length && R.events[R.events.length - 1].t >= R.clock) R.clock += 10;
    R.events.push({ type: 'stop', step: w.step, t: R.clock, page: S.page, coded: !!R.coded });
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
  // New days left: with one drop-off so far, start that journey over; later, keep what the customer did.
  function setDays(n) {
    stopPlay(); R.daysLeft = n;
    if (R.start == null) { paint(); return; }
    if (R.events.length === 1) { R.clock = R.prev = R.start; R.view = null; }
    compute(); paint();
  }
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
  // Where a link takes the customer: the first screen, and the screen the code step hands them to.
  function route() {
    const step = furthest(), st = R.events.filter(e => e.type === 'stop' && e.step === step).slice(-1)[0] || {};
    if (!R.coded) return { step, first: step === 'LD' || S.pq ? 'prequalLanding' : 'confirmPhone', resume: null, path: [step === 'LD' || S.pq ? 'Affiliate offer' : 'Confirm phone', 'Text code', 'Review details'] };
    const resume = RESUME_PAGE[st.page] || RESUME[step] || 'offer';
    return { step, first: 'reentry', resume, path: ['Re-entry', 'Text code', PAGE_NAME[resume] || STEP[step]] };
  }
  const pathHtml = () => { if (R.start == null || ended() || stopped()) return ''; const r = route(); return '<p class="rs-path"><b>The link opens</b> ' + r.path.map(h).join(' <i class="bi bi-chevron-right" aria-hidden="true"></i> ') + (R.coded ? '' : '<br><small>No code entered yet, so the flow starts over</small>') + '</p>'; };
  function openLink(m) {
    stopPlay(); R.away = false; R.view = null;
    if (m.key === 'SURVEY') { S.page = 'rsSurvey'; S.rsAnswer = null; render(); return; }
    R.events.push({ type: 'visit', t: R.clock });
    compute();
    if (ended()) { S.page = 'rsEnded'; render(); return; }
    const r = route();
    S.sms = false; S.hist = []; S.rsResume = r.resume; S.rsCredit = r.step === 'DS04'; if (r.step === 'DS04') S.bank = true;
    go(r.first, false);
  }

  // ---- render hooks: custom pages, resume after the code, booked, resets, start-screen card ----
  const baseRender = render;
  render = function (shouldScroll = true) {
    if (S.page === 'blank' && R.start != null) { stopPlay(); R = fresh(R); }
    if (S.page === 'rsEnded' || S.page === 'rsSurvey') { baseRender(shouldScroll); app.innerHTML = S.page === 'rsEnded' ? endedPage() : surveyPage(); wireApp(); paint(); return; }
    baseRender(shouldScroll);
    if (S.flow && !PRE_CODE.includes(S.page) && !/^aff:/.test(String(S.page))) R.coded = true;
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
    if (!simOn) {
      ['rs-docked', 'rs-open', 'rs-is-away'].forEach(c => document.body.classList.remove(c));
      if (phoneEl) phoneEl.classList.remove('rs-away');
      const w0 = here();
      fab.innerHTML = w0.ok ? '<button type="button" class="rs-fab-drop" data-rs-drop><i class="bi bi-box-arrow-left" aria-hidden="true"></i><span>Drop off here<small>' + (w0.step === 'LD' && contact() ? 'Starts the Affiliate offer journey: ' + allowed(contact()) : 'Starts the ' + STEP[w0.step] + ' journey') + '</small></span></button>' : '';
      panelEl.hidden = true; panelEl.innerHTML = ''; lock.hidden = true;
      wireUi(); return;
    }
    panelEl.hidden = false;
    if (R.start != null && R.ckey !== contactKey()) compute();
    document.body.classList.toggle('rs-docked', docked());
    document.body.classList.toggle('rs-open', !!R.open);
    if (phoneEl) phoneEl.classList.toggle('rs-away', !!R.away);
    document.body.classList.toggle('rs-is-away', !!R.away);
    const w = here(), canLeave = !w.ok && R.start != null && !R.away;
    fab.innerHTML = R.away ? '' : w.ok ? '<button type="button" class="rs-fab-drop" data-rs-drop><i class="bi bi-box-arrow-left" aria-hidden="true"></i><span>Drop off here<small>' + (R.start == null && w.step === 'LD' && contact() ? 'Starts the Affiliate offer journey: ' + allowed(contact()) : R.out && !ended() && RANK[journey().step] >= RANK[w.step] ? 'The ' + STEP[journey().step] + ' journey keeps going' : 'Starts the ' + STEP[w.step] + ' journey') + '</small></span></button>'
      : canLeave ? '<button type="button" class="rs-fab-drop" data-rs-leave><i class="bi bi-phone" aria-hidden="true"></i><span>Close the app<small>Back to the phone</small></span></button>' : '';
    panelEl.innerHTML = panelHtml(w);
    lock.hidden = !R.away;
    if (R.away) lock.innerHTML = lockHtml();
    wireUi();
    const cur = panelEl.querySelector('.rs-cur'); if (cur && timer) cur.scrollIntoView({ block: 'nearest' });
    const sc = R.away && !R.view && lock.querySelector('.rs-screen'); if (sc && lock.querySelector('.rs-notif.fresh')) sc.scrollTop = sc.scrollHeight;
  }
  addEventListener('resize', () => { if (docked() !== document.body.classList.contains('rs-docked')) paint(); });

  function controls(dark) {
    const nxt = later()[0] && !stopped(), cls = 'rs-ctl' + (dark ? ' dark' : '');
    if (nxt || timer) return '<div class="' + cls + '"><button type="button" class="rs-play" data-rs-play><i class="bi ' + (timer ? 'bi-pause-fill' : 'bi-play-fill') + '" aria-hidden="true"></i> ' + (timer ? 'Pause' : 'Play') + '</button>' +
      '<button type="button" data-rs-next' + (timer ? ' disabled' : '') + '>Next message <i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>';
    if (R.start != null && !stopped() && !ended()) return '<div class="' + cls + ' one"><button type="button" class="rs-play" data-rs-day>Next day <i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>';
    return '';
  }
  // Which channels the Affiliate offer journey may use: set by the affiliate (lead-contact-rules nugget, Dec 7 2026).
  function contactHtml() {
    if (typeof window.rfContact !== 'function') return '';
    const k = S.pq ? S.channel : (localStorage.getItem('rf-v1-prequal-channel') || 'moneylion'), c = window.rfContact(k), M = { yes: '<em class="y">Yes</em>', no: '<em class="n">No</em>', unconfirmed: '<em class="u">Not confirmed</em>' };
    const opts = (window.rfChannelNames ? window.rfChannelNames() : []).map(x => '<option value="' + x[0] + '"' + (x[0] === k ? ' selected' : '') + '>' + h(x[0] === 'direct' ? 'Regional email or text' : x[1]) + '</option>').join('');
    return '<div class="rs-contact"><label><span>Affiliate (Affiliate offer drop-off)</span><select data-rs-aff>' + opts + '</select></label>' +
      '<p><b>Restrict contact flag: ' + (c.flag ? 'on' : 'off') + '.</b> ' + h(c.rule.why) + '.</p>' +
      (c.rule.flag === 'some' ? '<label class="rs-check"><input type="checkbox" data-rs-flag' + (c.flag ? ' checked' : '') + '> This lead has the flag</label>' : '') +
      '<table><caption>Before ' + h(fname()) + ' accepts Regional’s terms</caption><tr><th>Text</th><th>Email</th><th>Decagon call</th><th>Agent call</th></tr><tr><td>' + M[c.may.text] + '</td><td>' + M[c.may.email] + '</td><td>' + M[c.may.ai] + '</td><td>' + M[c.may.human] + '</td></tr></table>' +
      '<p class="rs-dim">Once ' + h(fname()) + ' requests the text code on the landing, every channel is open. So only the Affiliate offer journey follows this table. Not confirmed means the simulator doesn’t send it.</p></div>';
  }
  function chipsHtml(dark) {
    return '<div class="rs-chips' + (dark ? ' dark' : '') + '" role="group" aria-label="Days left on the offer when ' + h(fname()) + ' first leaves">' +
      CHIPS.map(n => '<button type="button" data-rs-days="' + n + '" aria-pressed="' + (R.daysLeft === n) + '"' + (R.daysLeft === n ? ' class="on"' : '') + '>' + n + '</button>').join('') + '<span>days left</span></div>';
  }
  // The dock's offer timeline: the last 30 days of the offer, then 3 days after it ends (the survey). The numbers under the
  // line pick how many days were left when the customer first leaves. Dots are this offer's messages (filled = arrived).
  function timelineHtml() {
    // The line runs from the day the customer first left to just past the offer end (the survey goes 2 days after),
    // so a short runway fills the line instead of crowding into its last quarter.
    const last = R.out.last, base = E.dayOf(R.start), span = Math.max(3, last + 3 - base), X = t => Math.max(0, Math.min(100, (t / DAY - base) / span * 100)).toFixed(2) + '%';
    const j = journey(), endX = X((last + 1) * DAY);
    const dots = R.out.sent.map(m => '<i class="rs-tl-dot ' + m.ch + (m.t <= R.clock ? ' done' : '') + (m.t <= j.t ? ' old' : '') + '" style="left:' + X(m.t) + '" title="' + h(keyName(m) + ', ' + E.fday(E.dayOf(m.t))) + '"></i>').join('');
    const drops = R.events.filter(e => e.type !== 'visit').map(e => '<i class="rs-tl-drop" style="left:' + X(e.t) + '" title="' + h(e.type === 'stop' ? 'Left at ' + STEP[e.step] : e.type) + '"></i>').join('');
    const visits = R.events.filter(e => e.type === 'visit').map(e => '<i class="rs-tl-visit" style="left:' + X(e.t) + '" title="Came back"></i>').join('');
    const dl = last - E.dayOf(R.clock), dayN = E.dayOf(R.clock) - base + 1;
    const top = '<div class="rs-tl-top"><b>' + (stopped() ? 'Messages stopped' : 'Day ' + dayN) + '</b><span>' + (dl < 0 ? 'Offer ended ' + E.fday(last) : left(dl)) + '</span></div>';
    const ticks = CHIPS.slice().reverse().map(n => '<button type="button" class="rs-tl-tick' + (R.daysLeft === n ? ' on' : '') + '" data-rs-days="' + n + '" aria-pressed="' + (R.daysLeft === n) + '" aria-label="' + n + ' days left when ' + h(fname()) + ' leaves">' + n + '</button>').join('');
    return '<div class="rs-tl">' + top +
      '<div class="rs-tl-bar"><span class="rs-tl-line"></span><span class="rs-tl-start">Left ' + E.fday(base) + '</span><span class="rs-tl-after" style="left:' + endX + '"></span><span class="rs-tl-end" style="left:' + endX + '">Ends ' + E.fday(last) + '</span>' +
      drops + visits + dots + '<i class="rs-tl-now" style="left:' + X(R.clock) + '"></i></div></div>';
  }
  function panelHtml(w) {
    const pickBtns = PICKS.map(p => '<button type="button" class="rs-pick' + (R.pick === p[0] ? ' on' : '') + '" data-rs-pick="' + p[0] + '"><b>' + p[3] + '</b><span>' + CODE[p[0]] + '</span></button>').join('');
    const sel = (attr, opts, val) => '<select ' + attr + '>' + opts.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    let html = '<header class="rs-head"><div><h2>Re-engagement simulator</h2></div><button type="button" class="rs-close" data-rs-close>Close simulator</button>' + '<button type="button" class="rs-x" data-rs-toggle aria-label="Close">×</button>' + '</header>' +
      '<section class="rs-sec"><h3 class="rs-h">1 · Where does ' + h(fname()) + ' leave the app?</h3><div class="rs-picks">' + pickBtns + '</div>' +
      '<p class="rs-hint">Or tap <b>Drop off here</b> on any step in the app.' + (w.ok || R.away || !w.why ? '' : ' ' + h(w.why)) + '</p></section>' +
      '<section class="rs-sec"><h3 class="rs-h">2 · How many days are left on the offer?</h3>' + chipsHtml(false) + '</section>';
    const more = '<details class="rs-setup"' + (R.moreOpen ? ' open' : '') + ' data-rs-more><summary>More settings</summary><div class="rs-opts"><label><span>Time ' + h(fname()) + ' leaves</span>' + sel('data-rs-at', TIMES, R.at) + '</label></div>' +
      contactHtml() + rulesHtml() + '</details>';
    if (R.start == null) return html + more;
    const all = { text: 0, email: 0, call: 0 };
    R.out.sent.forEach(m => all[m.ch]++);
    const first = E.dayOf(R.start), lastMsg = R.out.sent.length ? E.dayOf(R.out.sent[R.out.sent.length - 1].t) : first;
    const sum = !R.out.sent.length ? 'Nothing goes out: ' + h(allowed(contact())) + ' for this lead until they accept Regional’s terms.'
      : (stopped() ? h(fname()) + ' ' + (stopped().type === 'booked' ? 'booked the loan' : 'replied STOP') + ', so messages stopped. In all: ' : ended() ? 'In all, ' + h(fname()) + ' got ' : 'If ' + h(fname()) + ' does nothing: ') + '<b>' + pl(all.text, 'text') + ', ' + pl(all.email, 'email') + ' and ' + pl(all.call, 'call') + '</b> over ' + pl(lastMsg - first + 1, 'day') + '.';
    return html + '<section class="rs-sec"><div class="rs-h-row"><h3 class="rs-h">3 · What ' + h(fname()) + ' gets</h3><label class="rs-mini"><input type="checkbox" data-rs-details' + (R.details ? ' checked' : '') + '> Why</label></div>' +
      '<p class="rs-sum">' + sum + '</p>' + daysHtml() + (!stopped() ? '<button type="button" class="rs-link" data-rs-optout>' + h(fname()) + ' replies STOP</button>' : '') + '</section>' + more;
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
      if (it.ev) { const e = it.ev; out.push('<li class="rs-it ev"><i class="bi ' + (e.type === 'stop' ? 'bi-box-arrow-left' : e.type === 'visit' ? 'bi-arrow-return-right' : e.type === 'booked' ? 'bi-check-circle' : 'bi-slash-circle') + '"></i><span class="rs-tm">' + E.ftime(e.t) + '</span><span class="rs-tx"><b>' + (e.type === 'stop' ? 'Drops off at ' + STEP[e.step] + (/Rule 1 · progress/.test(e.note) ? ' · new journey' : '') : e.type === 'visit' ? 'Taps a link and comes back' : e.type === 'booked' ? 'Books the loan' : 'Replies STOP') + '</b>' + (R.details ? '<small>' + h(e.note) + '</small>' : '') + '</span></li>'); continue; }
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
    return '<div class="rs-rules"><span class="rs-sub">Rule switches</span>' + chk('shortRunway', 'Short runway (rule 6)') + chk('holidays', 'Holidays (rule 8)') + chk('lastChance', 'Last chance on return (rule 5)') +
      '<label class="rs-check"><input type="checkbox" data-rs-endok' + (R.endOk ? ' checked' : '') + '> Aliya confirms the offer is still good on its end date</label></div>';
  }

  // The phone while the customer is away: a lock screen that collects every message as it arrives.
  function lockHtml() {
    const ms = sent(), d = E.dayOf(R.clock), dt = new Date(d * 864e5);
    const long = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dt.getUTCDay()] + ', ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][dt.getUTCMonth()] + ' ' + dt.getUTCDate();
    const dl = R.out.last - d, j = journey();
    const dock = '<div class="rs-dock">' + timelineHtml() + controls(true) + (R.open ? '' : '<button type="button" class="rs-dock-link" data-rs-toggle>Full list and settings</button>') + '</div>';
    // Only this journey's messages: a step forward starts a new journey, so the screen starts fresh.
    const plan = R.out.sent.filter(m => m.t > j.t), mine = ms.filter(m => m.t > j.t);
    let body;
    if (R.view === 'texts') body = threadHtml(ms.filter(m => m.ch === 'text'));
    else if (R.view && R.view.email) body = emailHtml(ms.find(m => m.id === R.view.email));
    else if (R.view && R.view.call) body = callHtml(ms.find(m => m.id === R.view.call));
    else {
      const nx = later()[0], nxs = nx ? later().filter(m => m.t === nx.t) : [];
      const ct = j.step === 'LD' ? contact() : null;
      const line = stopped() ? h(fname()) + (stopped().type === 'booked' ? ' booked the loan · messages stopped' : ' replied STOP · messages stopped')
        : h(fname()) + (j.n > 1 ? ' left again, at ' : ' left at ') + (PAGE_NAME[(lastStop() || {}).page] || STEP[j.step]) + ' · ' + (dl < 0 ? 'offer ended ' : 'offer ends ') + E.fday(R.out.last);
      const limit = ct && allowed(ct) !== 'every channel' ? '<p class="rs-ls-limit">' + h(chName(ct.ch)) + ' lead: ' + h(allowed(ct)) + ' until ' + h(fname()) + ' accepts Regional’s terms</p>' : '';
      const ico = m => m.ch === 'text' ? ['rs-app-text', 'bi-chat-fill'] : m.ch === 'email' ? ['rs-app-mail', 'bi-envelope-fill'] : ['rs-app-call', 'bi-telephone-fill'];
      const notes = mine.map(m => {
        const isNew = R.prev != null && m.t > R.prev, tag = hold(m), a = ico(m);
        const txt = m.ch === 'text' ? h(m.body) : m.ch === 'email' ? '<b>' + h(m.email[0]) + '</b> ' + h(m.email[1]) : m.human ? 'A Regional agent called about the offer.' : 'Decagon AI agent. It hands off to a live agent if answered.';
        return '<button type="button" class="rs-notif' + (isNew ? ' fresh' : '') + (m === mine[mine.length - 1] ? '' : ' mini') + '" data-rs-msg="' + m.id + '"><span class="rs-app ' + a[0] + '"><i class="bi ' + a[1] + '"></i><em class="rs-num">' + (plan.indexOf(m) + 1) + '</em></span><span class="rs-n">' +
          '<span class="rs-n-head"><b>' + (m.ch === 'call' ? 'Missed call · ' : '') + keyName(m) + '</b><em>' + after(m.t, j.t).replace(' after leaving', ' later') + '</em></span>' +
          (tag ? '<span class="rs-n-tag">' + h(tag) + '</span>' : '') + '<span class="rs-n-text">' + txt + '</span></span></button>';
      }).join('');
      const nxt = !stopped() && nx && dl >= 0 ? '<div class="rs-notif rs-ghost"><span class="rs-app ' + ico(nx)[0] + '"><i class="bi ' + ico(nx)[1] + '"></i></span><span class="rs-n"><span class="rs-n-head"><b>Next: ' + nxs.map(keyName).join(' and ') + '</b><em>' + h(when(nx.t)) + '</em></span>' + (hold(nx) ? '<span class="rs-n-tag">' + h(hold(nx)) + '</span>' : '') + '</span></div>' : '';
      body = '<div class="rs-ls"><div class="rs-ls-top"><div class="rs-ls-date">' + long + '</div><div class="rs-ls-time">' + E.ftime(R.clock).replace(/(am|pm)$/, '') + '</div></div>' +
        '<p class="rs-ls-line"><i class="bi bi-box-arrow-left" aria-hidden="true"></i> ' + line + '</p>' + limit +
        (notes || nxt ? '<div class="rs-notifs">' + notes + nxt + '</div>' : '') +
        (!mine.length ? '<p class="rs-ls-empty">' + (!plan.length ? 'Nothing will arrive. Tap <b>+1 day</b> to watch the offer run out.' : 'Press <b>Play</b> to see what Regional sends.') + '</p>' : '') + '</div>';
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
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back aria-label="Back"><i class="bi bi-chevron-left"></i></button><span class="rs-avatar">RF</span><b>Regional Finance</b></div><div class="rs-thread">' + items + '</div>' + pathHtml() + '<p class="rs-note">Tap a link to come back. Only STOP and HELP get a reply.</p></div>';
  }
  function emailHtml(m) {
    if (!m) return '';
    const [subj, pre, head, cta] = m.email;
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back><i class="bi bi-chevron-left"></i> Inbox</button></div>' +
      '<div class="rs-mail-meta"><b>Regional Finance</b><em>' + fdt(m.t) + '</em><h4>' + h(subj) + '</h4><p>' + h(pre) + '</p></div>' +
      '<div class="rs-mail-card"><img src="assets/rf-logo.svg" alt="Regional Finance" class="rs-mail-logo"><h5>' + h(head) + '</h5>' +
      (m.key === 'SURVEY' ? '<p>Tap below to answer. It takes 10 seconds.</p>' : '<p>Pick up right where you left off. It only takes a few minutes, 100% online.</p>') +
      '<button type="button" class="rs-mail-btn" data-rs-link="' + m.id + '">' + h(cta) + '</button><p class="rs-mail-fine">Checking your offer won’t affect your credit score. You can unsubscribe at any time.</p></div>' + (m.key === 'SURVEY' ? '' : pathHtml()) + '</div>';
  }
  function callHtml(m) {
    if (!m) return '';
    const line = m.human ? 'A Regional agent called about the offer. ' + h(chName(S.channel)) + ' leads can get agent calls, but not automated ones, before they accept Regional’s terms.'
      : 'The Decagon AI agent called, together with Text 1. If ' + h(fname()) + ' answers, it hands the call to a live agent.';
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back><i class="bi bi-chevron-left"></i> Recents</button></div>' +
      '<div class="rs-call-card"><span class="rs-app rs-app-call big"><i class="bi bi-telephone-fill"></i></span><h4>Missed call</h4><p class="rs-dim">Regional Finance · ' + fdt(m.t) + '</p><p class="rs-call-line">' + line + '</p>' +
      (m.human ? '' : '<p class="rs-dim rs-call-note">Until Decagon is live, agents make this call the next morning.</p>') + '</div></div>';
  }

  function wireUi() {
    const on = (sel, fn) => document.querySelectorAll(sel).forEach(x => x.onclick = e => { e.preventDefault(); fn(x, e); });
    const msg = id => R.out && R.out.sent.find(y => y.id === +id);
    on('[data-rs-toggle]', () => { R.open = !R.open; paint(); });
    on('[data-rs-open]', () => setSim(true));
    on('[data-rs-close]', () => setSim(false));
    on('[data-rs-drop]', () => { if (!simOn) setSim(true, false); dropOff(); });
    on('[data-rs-pick]', x => quick(x.dataset.rsPick));
    on('[data-rs-optout]', () => optOut());
    const mo = panelEl.querySelector('[data-rs-more]'); if (mo) mo.ontoggle = () => { R.moreOpen = mo.open; };
    on('[data-rs-leave]', () => leave());
    on('[data-rs-play]', () => play());
    on('[data-rs-next]', () => { stopPlay(); nextMsg(); });
    on('[data-rs-day]', () => { stopPlay(); advance(R.clock + DAY); });
    on('[data-rs-msg]', x => { const m = msg(x.dataset.rsMsg); if (m) openMsg(m); });
    on('[data-rs-back]', () => { R.view = null; paint(); });
    on('[data-rs-link]', x => { const m = msg(x.dataset.rsLink); if (m) openLink(m); });
    on('[data-rs-days]', x => setDays(+x.dataset.rsDays));
    const at = panelEl.querySelector('[data-rs-at]'); if (at) at.onchange = () => { R.at = at.value; replay(); };
    const det = panelEl.querySelector('[data-rs-details]'); if (det) det.onchange = () => { R.details = det.checked; paint(); };
    const sync = () => { if (typeof syncControls === 'function') syncControls(); };
    const af = panelEl.querySelector('[data-rs-aff]'); if (af) af.onchange = () => { stopPlay(); window.rfSetChannel(af.value); if (R.start == null || S.pq || R.pick === 'LD') quick('LD'); else paint(); sync(); };
    const fl = panelEl.querySelector('[data-rs-flag]'); if (fl) fl.onchange = () => { stopPlay(); window.rfRestrict = fl.checked; sync(); paint(); };
    const ok = panelEl.querySelector('[data-rs-endok]'); if (ok) ok.onchange = () => { R.endOk = ok.checked; compute(); paint(); };
    panelEl.querySelectorAll('[data-rs-rule]').forEach(x => x.onchange = () => { R.rules[x.dataset.rsRule] = x.checked; compute(); paint(); });
  }
  render(false);
})();
