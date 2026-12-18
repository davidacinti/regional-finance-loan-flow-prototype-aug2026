// RE-ENGAGEMENT SIMULATOR (Dec 17 2026). Pick a drop-off (or tap "Drop off here" anywhere in the app), press Play, and
// feel the V1 re-engagement journey arrive on the customer's phone: texts, emails and Decagon AI calls, in time-lapse.
// Every text and email link opens the Re-entry screen ("Let's take you back where you left off"); after the text code
// the customer lands back on the furthest step they reached. The rules live in engine.js, which mirrors the
// "V1 · Flexible re-engagement journey" panel on the FigJam board HrUfgZej4y0QEPx1bnif1Q.
(function () {
  if (typeof SIM === 'undefined' || typeof render !== 'function') return;
  const E = SIM, DAY = E.DAY;
  const h = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGE_STEP = { offer: 'P1', bankIntro: 'DS03', bankConsent: 'DS03', bankPick: 'DS03', bankLogin: 'DS03', bankConnecting: 'DS03', bankSuccess: 'DS04', credit: 'DS04', funding: 'P4', sign: 'P4' };
  const PRE_OFFER = ['confirmPhone', 'sms', 'review', 'knownConfirm', 'ready', 'checking', 'prequalLanding', 'reentry', 'offerCode', 'pqOpt3', 'pqDesign3', 'save', 'emailOtp'];
  const LATER = ['processing'];
  const RESUME = { P1: 'offer', DS03: 'bankIntro', DS04: 'credit', P4: 'funding' };
  // Before the first text code the customer has no session to come back to. A link then starts the flow over
  // (affiliate landing, or confirm phone). After it, a link opens Re-entry, the code, then the screen they left.
  const PRE_CODE = ['confirmPhone', 'knownConfirm', 'sms', 'offerCode', 'prequalLanding', 'pqOpt3', 'pqDesign3', 'reentry', 'blank', 'rsEnded', 'rsSurvey', 'rsAccount'];
  const RESUME_PAGE = { review: 'review', ready: 'ready', checking: 'ready', funding: 'funding', sign: 'sign' };
  const PAGE_NAME = { confirmPhone: 'Confirm phone', knownConfirm: 'Confirm phone', sms: 'the text code', offerCode: 'Offer code', reentry: 'Re-entry', review: 'Review details', ready: 'Check offers', checking: 'Check offers', prequalLanding: 'Affiliate offer', funding: 'Choose funding', sign: 'Review and sign', funded: 'Funded' };
  const STEP = { LD: 'Affiliate offer', P1: 'Prequal offer page', DS03: 'Bank link', DS04: 'Final credit check', P4: 'Approval', ONB: 'Onboarding' };
  const CODE = { LD: 'Lane D', P1: 'DS-01', DS03: 'DS-03', DS04: 'DS-04', P4: 'P4', ONB: 'DS-08' };
  const RANK = { LD: 0, P1: 1, DS03: 2, DS04: 3, P4: 4, ONB: 5 };
  // One-tap drop-offs: the flow to start and the pages to walk through before leaving.
  const PICKS = [['LD', 'prequal', ['prequalLanding'], 'Affiliate offer'], ['P1', 'known', ['offer'], 'Offer page'], ['DS03', 'known', ['offer', 'bankIntro'], 'Bank link'], ['DS04', 'known', ['offer', 'bankIntro', 'bankSuccess', 'credit'], 'Credit check'], ['P4', 'known', ['offer', 'bankIntro', 'bankSuccess', 'credit', 'funding'], 'Approved'], ['ONB', 'known', ['offer', 'bankIntro', 'bankSuccess', 'credit', 'funding', 'sign', 'funded'], 'Funded']];
  const CHIPS = [2, 5, 10, 14, 25, 30];
  const TIMES = [['09:30', 'Morning'], ['14:10', 'Afternoon'], ['19:45', 'Evening'], ['22:30', 'Late night']];
  const KEYNAME = { T1: 'Text 1', T2: 'Text 2', T3: 'Text 3', T4: 'Text 4', T5: 'Text 5', E1: 'Email 1', E2: 'Email 2', E3: 'Email 3', CALL: 'Decagon AI call', SURVEY: 'Feedback email' };
  const keyName = m => (m.human ? 'Agent call' : (m.name || KEYNAME[m.key] || m.key)) + (m.short ? ' (short)' : '');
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
    if (!v) { R = fresh(R); S.rsResume = null; S.rsCredit = false; if (S.page === 'rsEnded' || S.page === 'rsSurvey' || S.page === 'rsAccount') S.page = 'blank'; render(false); }
    R.open = false; paint();
  }
  function fresh(keep) {
    const k = keep || { daysLeft: 25, at: '14:10', endOk: false, rules: { shortRunway: true, holidays: true, lastChance: true }, details: false, open: false };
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
  // P4 and onboarding are fixed schedules, built here instead of in the rules engine.
  // P4: today's live approval email (board "Approval email · P4"): +30 min, then days 1, 3, 10, 17 and 24 at 10am,
  // until the customer reaches the last screen. The approval expires 30 days after the hard pull.
  // ONB: board "V1 · Onboarding campaign · DS-08". First payment 33 days after funding. No calls.
  const CUSTOM = ['P4', 'ONB'];
  const customStops = () => R.events.filter(e => e.type === 'stop' && CUSTOM.includes(e.step));
  const customStop = () => customStops().slice(-1)[0];
  const atD = (d, hh) => d * DAY + hh * 60;
  const payAmt = () => { try { return typeof monthly === 'function' ? String(monthly()) : ''; } catch (e) { return ''; } };
  function campaign(cs) {
    const t0 = cs.t, d0 = E.dayOf(t0), list = [];
    const add = (t, o) => list.push(Object.assign({ id: 9000 + list.length + (cs.step === 'ONB' ? 100 : 0), t, step: cs.step, custom: true, key: cs.step }, o));
    if (cs.step === 'P4') {
      const exp = (x => (+x.slice(5, 7)) + '/' + (+x.slice(8, 10)) + '/' + x.slice(0, 4))(E.dstr(d0 + 30));
      // Matches the live creative on the board ("Approval email · P4").
      const em = { ch: 'email', name: 'Approval email', email: ['Your loan is approved!', 'You’ve got our approval. Now give us yours.', '', 'Review and sign'], fine: 'Service email to facilitate your loan application. Regional Management Corp, 979 Batesville Road, Greer, SC. Loans made by Column N.A. or a Regional Finance affiliate.',
        rich: [['h', 'You’ve got our approval. Now give us yours.'], ['p', 'Hi ' + fname() + ','], ['p', 'Great news! Your loan has been approved. Follow the two steps below to access your funds.'], ['exp', 'Expires ' + exp], ['btn'], ['p', 'Just two easy steps to finalize your loan:'], ['steps', [['Choose your funding account', 'Select where you’d like your funds deposited.'], ['Sign & get funded', 'E-sign your agreement and your funds are on the way.']]], ['btn']] };
      add(t0 + 30, Object.assign({ why: 'Today’s approval email · 30 min after approval' }, em));
      [1, 3, 10, 17, 24].forEach(n => add(atD(d0 + n, 10), Object.assign({ why: 'Today’s approval email · day ' + n }, em)));
      // New (Dec 17 2026): production sends a feedback email after a booked loan and after an expired offer, but not after an expired approval.
      add(atD(d0 + 32, 10), { ch: 'email', key: 'SURVEY', name: 'Feedback email', email: E.SURVEY.map(x => x.replace('{FirstName}', fname())), why: 'New, not sent today · 2 days after the approval expires' });
      return { msgs: list, last: d0 + 30 };
    }
    const due = d0 + 33, ap = !!S.autopay, amt = payAmt(), dd = E.fday(due), link = E.SAMPLE.link;
    const first = 'Your first payment' + (amt ? ' of ' + amt : '') + ' is due on ' + dd + '.';
    const T = (t, body, title, why, line) => add(t, { ch: 'text', body: 'Regional Finance: ' + fname() + ', ' + body.replace('{DueDate}', dd) + ' ' + link, title, why, line: !!line });
    const M = (t, subj, pre, copy, why, cta) => add(t, { ch: 'email', email: [subj, pre, subj, cta || 'Create your account'], copy, why, fine: 'Create your account at myaccount.regionalfinance.com or in the Regional Finance app.' });
    const ready = ' Create your online account and turn on autopay, and your payments are made automatically, with no trip to the branch.';
    if (ap) {
      M(t0 + 60, 'Welcome to Regional Finance!', 'Your autopay is set up.', 'Your autopay is set up, so your payments will be made automatically on their due dates. Your next step is to create your online account or download the Regional Finance app. You’ll be able to check your balance, make an extra payment and manage your autopay anytime.', 'Day 0 welcome · autopay');
      T(atD(due - 5, 10), 'autopay makes your first payment {DueDate}. Details:', 'Autopay is set', '5 days before the first due date', true);
      M(atD(due - 5, 10), 'Your first payment is coming up', 'Autopay makes it on ' + dd + '.', 'Your first autopay payment' + (amt ? ' of ' + amt : '') + ' will be made on ' + dd + '. You don’t need to do anything. Create your online account or download the app to check your balance anytime.', '5 days before the first due date');
    } else {
      M(t0 + 60, 'Welcome to Regional Finance!', first, first + ' Your next step is to create your online account or download the Regional Finance app. You’ll be able to make payments, check your balance and set up autopay so you never miss a payment.', 'Day 0 welcome');
      T(atD(d0 + 3, 10), 'your first payment is due {DueDate}. Turn on autopay:', 'Turn on autopay', 'About day 3', true);
      M(atD(d0 + 3, 10), 'Get ready for your first payment', first, first + ready, 'About day 3');
      T(atD(d0 + 14, 10), 'set up autopay once, and every payment goes out on its due date. Your first is due {DueDate}:', 'Never miss a payment', 'About day 14');
      M(atD(d0 + 14, 10), 'Never miss a payment', first, first + ready, 'About day 14 · day 3 email, new subject');
      T(atD(due - 5, 10), 'your first payment is due {DueDate}. Pay online in a few minutes, and turn on autopay while you\'re there:', 'Pay online', '5 days before the first due date');
      M(atD(due - 5, 10), 'Your first payment is coming up', first, first + ' The easiest way to pay is online or in the Regional Finance app. While you’re there, you can turn on autopay so you never miss a payment.', '5 days before the first due date');
      T(atD(due - 1, 10), 'your first payment is due tomorrow. Pay online in a few minutes:', 'Due tomorrow', '1 day before the first due date');
      M(atD(due - 1, 10), 'Your first payment is due tomorrow', first, first + ' You can pay in a few minutes online or in the Regional Finance app.', '1 day before the first due date', 'Sign in or create your account');
    }
    const n = { text: 0, email: 0 }; list.forEach(m => { m.name = (m.ch === 'text' ? 'Text ' : 'Email ') + (++n[m.ch]); });
    // Today's live feedback email after a booked loan (board "Feedback survey · loan booked").
    add(atD(d0 + 2, 10), { ch: 'email', key: 'SURVEY', name: 'Feedback email', email: E.SURVEY.map(x => x.replace('{FirstName}', fname())), why: 'Today’s feedback email · 2 days after the loan is booked' });
    list.sort((a, b) => a.t - b.t);
    return { msgs: list, last: due };
  }
  function compute() {
    if (R.start == null) { R.out = null; return; }
    const cst = customStops(), cut = cst.length ? cst[0].t : Infinity;
    const evs = R.events.filter(e => e.t < cut && !(e.type === 'stop' && CUSTOM.includes(e.step)) && e.type !== 'enrolled');
    if (evs.some(e => e.type === 'stop')) computeEngine(evs); else { R.out = { sent: [], skipped: [], log: [], last: E.dayOf(R.start) + R.daysLeft }; R.ckey = contactKey(); }
    if (!cst.length) return;
    const out = R.out;
    out.sent = out.sent.filter(m => m.t < cut); out.skipped = out.skipped.filter(m => (m.at || m.t) < cut); out.log = out.log.filter(e => e.t < cut);
    cst.forEach((cs, i) => {
      const nextT = i + 1 < cst.length ? cst[i + 1].t : Infinity, c = campaign(cs);
      const stopAt = m => R.events.find(e => e.t < m.t && (e.type === 'optout' || (e.t >= cs.t && ((cs.step === 'P4' && e.type === 'booked') || (cs.step === 'ONB' && e.type === 'enrolled' && !S.autopay && m.key !== 'SURVEY')))));
      c.msgs.forEach(m => { if (m.t >= nextT) return; const st = stopAt(m); if (st) out.skipped.push(Object.assign({}, m, { at: m.t, rule: 'Stop', why: st.type === 'optout' ? 'Replied STOP' : st.type === 'booked' ? 'Reached the last screen' : 'Created an account and turned on autopay' })); else out.sent.push(m); });
      out.log.push({ type: 'stop', step: cs.step, t: cs.t, note: 'Cadence ' + cs.step + ' starts' });
      if (i === cst.length - 1) { out.last = c.last; out.kind = cs.step; }
    });
    R.events.forEach(e => { if (e.t >= cut && e.type !== 'stop') out.log.push({ type: e.type, t: e.t, note: '' }); });
    out.sent.sort((a, b) => a.t - b.t); out.log.sort((a, b) => a.t - b.t);
  }
  function computeEngine(events) {
    const d0 = E.dayOf(R.start);
    const sc = { source: source(), endDateIsLastDay: R.endOk, rules: R.rules, events: events.map(e => ({ type: e.type, step: e.step, t: e.t })) };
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
  const stopped = () => { const cs = customStop(), onb = cs && cs.step === 'ONB'; return R.events.find(e => e.type === 'optout' || (e.type === 'booked' && !onb) || (e.type === 'enrolled' && onb && !S.autopay)); };
  const stopWord = e => e.type === 'booked' ? 'booked the loan' : e.type === 'enrolled' ? 'turned on autopay' : 'replied STOP';
  // What the clock runs to: the offer, the approval (P4) or the first payment (onboarding).
  const kind = () => (R.out && R.out.kind) || '';
  const ended = () => R.out && E.dayOf(R.clock) > R.out.last;
  function journey() {
    const ps = R.out ? R.out.log.filter(e => e.type === 'stop' && /Cadence /.test(e.note)) : [];
    const j = ps[ps.length - 1];
    return j ? { t: j.t, step: j.step, n: ps.length } : { t: R.start, step: (lastStop() || {}).step, n: 1 };
  }
  // Contact rules that changed a message's timing, in a few words.
  const hold = m => { const mv = (m.moves || []).slice(-1)[0] || ''; return /rule 7/.test(mv) ? 'held for quiet hours' : /rule 8/.test(mv) ? mv.replace(' (rule 8)', '').replace('Moved', 'moved') : ''; };
  const after = (t, t0) => { const dd = E.dayOf(t) - E.dayOf(t0), mn = t - t0; return dd > 0 ? pl(dd, 'day') + ' after leaving' : mn < 60 ? mn + ' min after leaving' : pl(Math.round(mn / 60), 'hr') + ' after leaving'; };
  const when = t => { const dd = E.dayOf(t) - E.dayOf(R.clock); return (dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : E.fwd(E.dayOf(t)) + ', ' + E.fday(E.dayOf(t))) + ' at ' + E.ftime(t); };
  const left = dl => kind() === 'ONB' ? (dl > 1 ? dl + ' days to the first payment' : dl === 1 ? 'First payment due tomorrow' : dl === 0 ? 'First payment due today' : 'First payment was due') : (n => dl > 1 ? dl + ' days left on the ' + n : dl === 1 ? '1 day left on the ' + n : dl === 0 ? 'last day of the ' + n : 'the ' + n + ' has ended')(kind() === 'P4' ? 'approval' : 'offer');
  const endWord = past => kind() === 'ONB' ? (past ? 'first payment was due ' : 'first payment due ') : kind() === 'P4' ? (past ? 'approval expired ' : 'approval expires ') : (past ? 'offer ended ' : 'offer ends ');

  // Where is the customer, and can they drop off here?
  function here() {
    const p = String(S.page || '');
    if (p === 'rsEnded' || p === 'rsSurvey' || p === 'rsAccount') return { ok: false, why: '' };
    const cs = customStop();
    if (p === 'funded') return cs && cs.step === 'ONB' ? { ok: false, why: 'Onboarding is running.' } : { ok: true, step: 'ONB' };
    if (stopped()) return { ok: false, why: h(fname()) + ' ' + stopWord(stopped()) + '. Messages stopped.' };
    if (LATER.includes(p)) return { ok: false, why: 'The hard pull is running.' };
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
    R.open = false;
    compute(); paint(); top();
  }
  function quick(step) {
    const p = PICKS.find(x => x[0] === step); if (!p) return;
    stopPlay();
    const keep = { daysLeft: R.daysLeft, at: R.at, endOk: R.endOk, rules: R.rules, details: R.details, open: R.open };
    const ap = S.autopay;
    start(p[1]); R = fresh(keep); R.pick = step; if (step === 'ONB') S.autopay = ap;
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
  function optOut() { if (R.start == null || stopped()) return; stopPlay(); R.clock += 1; R.events.push({ type: 'optout', t: R.clock }); compute(); paint(); }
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
  const pathHtml = () => { if (kind() === 'ONB' && !stopped()) return '<p class="rs-path"><b>The link opens</b> Create your online account <i class="bi bi-chevron-right" aria-hidden="true"></i> Turn on autopay<br><small>myaccount.regionalfinance.com</small></p>'; if (R.start == null || ended() || stopped()) return ''; const r = route(); return '<p class="rs-path"><b>The link opens</b> ' + r.path.map(h).join(' <i class="bi bi-chevron-right" aria-hidden="true"></i> ') + (R.coded ? '' : '<br><small>No code entered yet, so the flow starts over</small>') + '</p>'; };
  // Previews of today's SurveyMonkey feedback surveys: booked applicants, and everyone who didn't book.
  const SURVEY_URL = { booked: 'https://www.surveymonkey.com/share/8512aa00-c4da-49a3-b600-6dc61508d0a4', notBooked: 'https://www.surveymonkey.com/share/5682766e-6328-4bab-abc5-d6b913548a46' };
  function openLink(m) {
    if (m.key === 'SURVEY') { window.open(m.step === 'ONB' ? SURVEY_URL.booked : SURVEY_URL.notBooked, '_blank', 'noopener'); return; }
    stopPlay(); R.away = false; R.view = null;
    R.events.push({ type: 'visit', t: R.clock });
    compute();
    if (kind() === 'ONB') { S.page = 'rsAccount'; render(); return; }
    if (ended()) { S.page = 'rsEnded'; render(); return; }
    const r = route();
    S.sms = false; S.hist = []; S.rsResume = r.resume; S.rsCredit = r.step === 'DS04'; if (r.step === 'DS04') S.bank = true;
    go(r.first, false);
  }

  // ---- render hooks: custom pages, resume after the code, booked, resets, start-screen card ----
  const baseRender = render;
  render = function (shouldScroll = true) {
    if (S.page === 'blank' && R.start != null) { stopPlay(); R = fresh(R); }
    if (S.page === 'rsEnded' || S.page === 'rsSurvey' || S.page === 'rsAccount') { baseRender(shouldScroll); app.innerHTML = S.page === 'rsEnded' ? endedPage() : S.page === 'rsAccount' ? accountPage() : surveyPage(); wireApp(); paint(); return; }
    baseRender(shouldScroll);
    if (S.flow && !PRE_CODE.includes(S.page) && !/^aff:/.test(String(S.page))) R.coded = true;
    if (S.page === 'sms' && S.rsResume) app.querySelectorAll('[data-go]').forEach(b => { if (/verify/i.test(b.textContent)) b.dataset.go = S.rsResume; });
    if (S.rsResume && S.page === S.rsResume) { S.rsResume = null; setTimeout(() => { S.rsCredit = false; }); }
    if (S.page === 'funded' && R.start != null && !stopped() && !R.events.some(e => e.type === 'booked')) { R.events.push({ type: 'booked', t: R.clock + 5 }); compute(); }
    paint();
  };
  const baseStart = start;
  start = function (f) { stopPlay(); R = fresh(R); S.rsResume = null; S.rsCredit = false; baseStart(f); paint(); };

  function accountPage() {
    const due = R.out ? E.fday(R.out.last) : '', amt = payAmt();
    if (R.events.some(e => e.type === 'enrolled')) return '<div class="body center rs-page"><i class="bi bi-check-circle-fill rs-page-ok" aria-hidden="true"></i><h1 class="title">You’re all set, ' + h(fname()) + '</h1><p class="sub">' + (S.autopay ? 'Your online account is ready. Autopay makes your first payment on ' + h(due) + '.' : 'Autopay is on. Your first payment' + (amt ? ' of ' + h(amt) : '') + ' goes out on ' + h(due) + '.') + '</p></div>';
    return '<div class="body center rs-page"><p class="rs-acct-url"><i class="bi bi-lock-fill" aria-hidden="true"></i> myaccount.regionalfinance.com</p><h1 class="title">Create your<br>online account</h1><p class="sub">Make payments, check your balance and manage autopay. You’ll need your name, date of birth and the last 4 of your SSN.</p>' +
      (S.autopay ? '' : '<p class="rs-acct-ap"><i class="bi bi-toggle-on" aria-hidden="true"></i> Turn on autopay</p>') + '<button class="btn-main" data-rs-enroll>' + (S.autopay ? 'Create my account' : 'Create account and turn on autopay') + '</button></div>';
  }
  function endedPage() {
    if (kind() === 'P4') return '<div class="body center rs-page"><h1 class="title">Your loan approval<br>has expired</h1><p class="sub">Your approval was good through ' + h(E.fday(R.out.last)) + '. You can apply again, and checking your options won’t affect your credit score.</p><button class="btn-main" data-start="unknown">Check my options</button></div>';
    return '<div class="body center rs-page"><h1 class="title">Your pre-qualified<br>offer has ended</h1><p class="sub">Your offer was good through ' + h(R.out ? E.fday(R.out.last) : '') + '. You may still qualify for a loan, and checking your options won’t affect your credit score.</p>' +
      '<button class="btn-main" data-start="unknown">Check my options</button></div>';
  }
  function surveyPage() {
    if (S.rsAnswer) return '<div class="body center rs-page"><i class="bi bi-check-circle-fill rs-page-ok" aria-hidden="true"></i><h1 class="title">Thank you, ' + h(fname()) + '</h1><p class="sub">Your answer helps us make applying easier.</p></div>';
    const p4 = kind() === 'P4';
    if (kind() === 'ONB') return '<div class="body center rs-page"><h1 class="title">How easy was it<br>to get your loan?</h1><p class="sub">Your answer helps us make applying easier.</p><div class="rs-survey">' + ['Very easy', 'Easy', 'OK', 'Hard', 'Very hard'].map(o => '<button type="button" class="btn-alt" data-rs-answer="' + h(o) + '">' + h(o) + '</button>').join('') + '</div></div>';
    const opts = ["I didn't need the loan anymore", "The amount or payment didn't work for me", p4 ? "I wasn't sure about the loan agreement" : 'Linking my bank felt uncomfortable', 'I got a loan somewhere else', 'I ran out of time', 'Something else'];
    return '<div class="body center rs-page"><h1 class="title">What stopped you<br>from finishing' + (p4 ? ' your loan' : '') + '?</h1><p class="sub">One question. It takes 10 seconds.</p><div class="rs-survey">' +
      opts.map(o => '<button type="button" class="btn-alt" data-rs-answer="' + h(o) + '">' + h(o) + '</button>').join('') + '</div></div>';
  }
  function wireApp() {
    app.querySelectorAll('[data-start]').forEach(x => x.onclick = () => start(x.dataset.start));
    app.querySelectorAll('[data-rs-answer]').forEach(x => x.onclick = () => { S.rsAnswer = x.dataset.rsAnswer; render(); });
    app.querySelectorAll('[data-rs-enroll]').forEach(x => x.onclick = () => { R.events.push({ type: 'enrolled', t: R.clock }); compute(); render(); });
  }

  // ---- panel, floating buttons, phone lock screen ----
  const layout = document.querySelector('.layout') || document.body, phoneEl = document.querySelector('.phone');
  const panelEl = document.createElement('aside'); panelEl.className = 'rs-panel'; panelEl.setAttribute('aria-label', 'Re-engagement simulator'); layout.appendChild(panelEl);
  const fab = document.createElement('div'); fab.className = 'rs-fab'; document.body.appendChild(fab);
  const lock = document.createElement('div'); lock.className = 'rs-lock'; lock.hidden = true; if (phoneEl) phoneEl.appendChild(lock);

  function paint() {
    // The phone carries exactly one page class, the screen it shows (a leftover one restyles the screen).
    if (phoneEl) { Array.from(phoneEl.classList).forEach(c => { if (c.startsWith('page-') && c !== 'page-' + S.page) phoneEl.classList.remove(c); }); if (S.page) phoneEl.classList.add('page-' + S.page); }
    if (!simOn) {
      ['rs-docked', 'rs-open', 'rs-is-away'].forEach(c => document.body.classList.remove(c));
      if (phoneEl) phoneEl.classList.remove('rs-away');
      const w0 = here();
      fab.innerHTML = w0.ok ? dropBtn(w0) : '';
      panelEl.hidden = true; panelEl.innerHTML = ''; lock.hidden = true;
      wireUi(); return;
    }
    panelEl.hidden = false;
    if (R.start != null && R.ckey !== contactKey()) compute();
    document.body.classList.toggle('rs-docked', docked());
    if (!R.away) R.open = false;
    document.body.classList.toggle('rs-open', !!R.open);
    if (phoneEl) phoneEl.classList.toggle('rs-away', !!R.away);
    document.body.classList.toggle('rs-is-away', !!R.away);
    const w = here(), canLeave = !w.ok && R.start != null && !R.away;
    fab.innerHTML = R.away ? '' : w.ok ? dropBtn(w)
      : canLeave ? '<button type="button" class="rs-fab-drop" data-rs-leave><i class="bi bi-phone" aria-hidden="true"></i><span>Close the app<small>Back to the phone</small></span></button>' : '';
    panelEl.innerHTML = panelHtml(w);
    lock.hidden = !R.away;
    if (R.away) lock.innerHTML = lockHtml();
    wireUi();
    const cur = panelEl.querySelector('.rs-cur'); if (cur && timer) cur.scrollIntoView({ block: 'nearest' });
    const sc = R.away && !R.view && lock.querySelector('.rs-screen'); if (sc && lock.querySelector('.rs-notif.fresh')) sc.scrollTop = sc.scrollHeight;
  }
  addEventListener('resize', () => { if (docked() !== document.body.classList.contains('rs-docked')) paint(); });

  function dropBtn(w) {
    const b = (ic, t, sub) => '<button type="button" class="rs-fab-drop" data-rs-drop><i class="bi ' + ic + '" aria-hidden="true"></i><span>' + t + '<small>' + h(sub) + '</small></span></button>';
    if (w.step === 'ONB') return b('bi-check2-circle', 'Funded: start onboarding', 'Welcome to first payment · ' + (S.autopay ? 'autopay on' : 'no autopay'));
    const c = w.step === 'LD' ? contact() : null, live = R.start != null && R.out && !ended();
    const sub = live && RANK[journey().step] >= RANK[w.step] ? 'The ' + STEP[journey().step] + ' re-engagement keeps going'
      : c && allowed(c) === 'no reach-outs' ? 'No outreach allowed for ' + chName(c.ch) + ' leads'
      : c ? 'Starts the Affiliate offer re-engagement: ' + allowed(c)
      : w.step === 'P4' ? 'Starts today’s approval emails' : 'Starts the ' + STEP[w.step] + ' re-engagement';
    return b('bi-box-arrow-left', 'Drop off here', sub);
  }
  function controls(dark) {
    const nxt = later()[0] && !stopped(), cls = 'rs-ctl' + (dark ? ' dark' : '');
    if (nxt) return '<div class="' + cls + ' one"><button type="button" class="rs-play" data-rs-next>Next engagement <i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>';
    if (R.start != null && !stopped() && !ended()) return !R.out.sent.some(m => m.t > journey().t) ? '<div class="' + cls + ' one"><button type="button" class="rs-play" data-rs-skip>Skip to the ' + (kind() === 'ONB' ? 'first payment' : kind() === 'P4' ? 'approval end' : 'offer end') + ' <i class="bi bi-chevron-double-right" aria-hidden="true"></i></button></div>'
      : '<div class="' + cls + ' one"><button type="button" class="rs-play" data-rs-day>Next day <i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>';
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
    const top = '<div class="rs-tl-top"><b>' + (stopped() ? 'Messages stopped' : 'Day ' + dayN) + '</b><span>' + (dl < 0 ? (w => w[0].toUpperCase() + w.slice(1))(endWord(true)) + E.fday(last) : left(dl)) + '</span></div>';
    const ticks = CHIPS.slice().reverse().map(n => '<button type="button" class="rs-tl-tick' + (R.daysLeft === n ? ' on' : '') + '" data-rs-days="' + n + '" aria-pressed="' + (R.daysLeft === n) + '" aria-label="' + n + ' days left when ' + h(fname()) + ' leaves">' + n + '</button>').join('');
    return '<div class="rs-tl">' + top +
      '<div class="rs-tl-bar"><span class="rs-tl-line"></span><span class="rs-tl-start">' + (kind() === 'ONB' && customStops().length === 1 && !R.events.some(e => e.type === 'stop' && !CUSTOM.includes(e.step)) ? 'Funded ' : 'Left ') + E.fday(base) + '</span><span class="rs-tl-after" style="left:' + endX + '"></span><span class="rs-tl-end" style="left:' + endX + '">' + (kind() === 'ONB' ? 'Due ' : kind() === 'P4' ? 'Expires ' : 'Ends ') + E.fday(last) + '</span>' +
      drops + visits + dots + '<i class="rs-tl-now" style="left:' + X(R.clock) + '"></i></div></div>';
  }
  function panelHtml(w) {
    const sel = (attr, opts, val) => '<select ' + attr + '>' + opts.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    const head = '<header class="rs-head"><h2>Re-engagement</h2><button type="button" class="rs-x" data-rs-toggle aria-label="Hide">×</button></header>';
    const more = '<details class="rs-setup"' + (R.moreOpen ? ' open' : '') + ' data-rs-more><summary>More settings</summary><div class="rs-opts"><label><span>Time ' + h(fname()) + ' leaves</span>' + sel('data-rs-at', TIMES, R.at) + '</label></div>' +
      '<label class="rs-check"><input type="checkbox" data-rs-details' + (R.details ? ' checked' : '') + '> Show why each message goes</label>' +
      contactHtml() + rulesHtml() + '</details><button type="button" class="rs-off" data-rs-close>Turn off the simulator</button>';
    if (R.start == null) return head + '<section class="rs-sec rs-how"><ol>' +
      '<li>Go through any demo flow.</li><li>On the step where ' + h(fname()) + ' leaves, tap <b>Drop off here</b>.</li><li>Tap <b>Next engagement</b> to see each text, email and call arrive.</li></ol></section>' + more;
    const j = journey(), cs = customStop(), k = (cs || {}).step, dl = R.out.last - E.dayOf(R.clock);
    const who = k === 'ONB' ? h(fname()) + '’s loan is funded' : h(fname()) + ' left at ' + h(PAGE_NAME[(lastStop() || {}).page] || STEP[j.step]);
    const sub = STEP[j.step] + ' journey · ' + CODE[j.step] + ' · ' + endWord(dl < 0) + E.fday(R.out.last);
    const opt = k === 'P4' ? '<p class="rs-hint">Today’s approval email: 30 minutes after approval, then days 1, 3, 10, 17 and 24. Stops at the last screen. New: a feedback email 2 days after the approval expires.</p>'
      : k === 'ONB' ? '<label class="rs-check rs-ap"><input type="checkbox" data-rs-autopay' + (S.autopay ? ' checked' : '') + '> ' + h(fname()) + ' turned on autopay when signing</label>'
      : '<div class="rs-dl"><span>Days left on the offer</span>' + chipsHtml(false) + '</div>';
    const all = { text: 0, email: 0, call: 0 };
    R.out.sent.forEach(m => all[m.ch]++);
    const first = E.dayOf(R.start), lastMsg = R.out.sent.length ? E.dayOf(R.out.sent[R.out.sent.length - 1].t) : first;
    const sum = !R.out.sent.length && !stopped() ? 'Nothing goes out: ' + h(allowed(contact())) + ' for this lead until they accept Regional’s terms.'
      : (stopped() ? h(fname()) + ' ' + stopWord(stopped()) + ', so messages stopped. In all: ' : ended() ? 'In all, ' + h(fname()) + ' got ' : 'If ' + h(fname()) + ' does nothing: ') + '<b>' + pl(all.text, 'text') + ', ' + pl(all.email, 'email') + ' and ' + pl(all.call, 'call') + '</b> over ' + pl(lastMsg - first + 1, 'day') + '.';
    return head + '<section class="rs-sec rs-st"><p class="rs-st-who"><i class="bi ' + (k === 'ONB' ? 'bi-check-circle' : 'bi-box-arrow-left') + '" aria-hidden="true"></i>' + who + '</p><p class="rs-st-sub">' + h(sub) + '</p>' + opt + '</section>' +
      '<section class="rs-sec"><h3 class="rs-h">What ' + h(fname()) + ' gets</h3><p class="rs-sum">' + sum + '</p>' + daysHtml() +
      (!stopped() ? '<button type="button" class="rs-link" data-rs-optout>' + h(fname()) + ' replies STOP</button>' : '') + '</section>' + more;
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
      if (it.ev) { const e = it.ev; out.push('<li class="rs-it ev"><i class="bi ' + (e.type === 'stop' ? 'bi-box-arrow-left' : e.type === 'visit' ? 'bi-arrow-return-right' : e.type === 'booked' || e.type === 'enrolled' ? 'bi-check-circle' : 'bi-slash-circle') + '"></i><span class="rs-tm">' + E.ftime(e.t) + '</span><span class="rs-tx"><b>' + (e.type === 'stop' ? (e.step === 'ONB' ? 'Loan funded · onboarding starts' : e.step === 'P4' ? 'Approved · leaves before signing' : 'Drops off at ' + STEP[e.step] + (/Rule 1 · progress/.test(e.note) ? ' · new journey' : '')) : e.type === 'visit' ? 'Taps a link and comes back' : e.type === 'booked' ? 'Books the loan' : e.type === 'enrolled' ? 'Creates an online account' + (S.autopay ? '' : ' and turns on autopay') : 'Replies STOP') + '</b>' + (R.details ? '<small>' + h(e.note) + '</small>' : '') + '</span></li>'); continue; }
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
      const line = stopped() ? h(fname()) + ' ' + stopWord(stopped()) + ' · messages stopped'
        : j.step === 'ONB' ? h(fname()) + '’s loan is funded · ' + endWord(dl < 0) + E.fday(R.out.last)
        : h(fname()) + (j.n > 1 && j.step !== 'P4' ? ' left again, at ' : ' left at ') + (PAGE_NAME[(lastStop() || {}).page] || STEP[j.step]) + ' · ' + endWord(dl < 0) + E.fday(R.out.last);
      const none = !!ct && allowed(ct) === 'no reach-outs';
      const limit = ct && !none && allowed(ct) !== 'every channel' ? '<p class="rs-ls-limit">' + h(chName(ct.ch)) + ' lead: ' + h(allowed(ct)) + ' until ' + h(fname()) + ' accepts Regional’s terms</p>' : '';
      const ico = m => m.ch === 'text' ? ['rs-app-text', 'bi-chat-fill'] : m.ch === 'email' ? ['rs-app-mail', 'bi-envelope-fill'] : ['rs-app-call', 'bi-telephone-fill'];
      const pv = (m, soon) => m.ch === 'text' ? h(m.body) : m.ch === 'email' ? '<b>' + h(m.email[0]) + '</b> ' + h(m.email[1]) : m.human ? 'A Regional agent ' + (soon ? 'calls' : 'called') + ' about the offer.' : 'Decagon AI agent. It hands off to a live agent if answered.';
      const lastT = mine.length ? mine[mine.length - 1].t : null;
      // A small grey gap between notifications that arrive at different times, such as +23 hrs.
      const gap = d => { const n = d < 60 ? d : d < 1440 ? Math.round(d / 60) : Math.round(d / 1440), u = d < 60 ? 'min' : d < 1440 ? 'hr' : 'day'; return '+' + n + ' ' + u + (n === 1 || u === 'min' ? '' : 's'); };
      const notes = mine.map((m, i) => {
        const isNew = R.prev != null && m.t > R.prev, tag = hold(m), a = ico(m), txt = pv(m);
        return (i && m.t > mine[i - 1].t ? '<span class="rs-gap">' + gap(m.t - mine[i - 1].t) + '</span>' : '') + '<button type="button" class="rs-notif' + (isNew ? ' fresh' : '') + (m.t === lastT ? '' : ' mini') + '" data-rs-msg="' + m.id + '"><span class="rs-app ' + a[0] + '"><i class="bi ' + a[1] + '"></i><em class="rs-num">' + (plan.indexOf(m) + 1) + '</em></span><span class="rs-n">' +
          '<span class="rs-n-head"><b>' + (m.ch === 'call' ? 'Missed call · ' : '') + keyName(m) + '</b><em>' + after(m.t, j.t).replace(' after leaving', ' later') + '</em></span>' +
          (tag ? '<span class="rs-n-tag">' + h(tag) + '</span>' : '') + '<span class="rs-n-text">' + txt + '</span></span></button>';
      }).join('');
      const nxt = !stopped() && nx && dl >= 0 ? '<div class="rs-notif rs-ghost"><span class="rs-app ' + ico(nx)[0] + '"><i class="bi ' + ico(nx)[1] + '"></i></span><span class="rs-n"><span class="rs-n-head"><b>Next: ' + nxs.map(keyName).join(' and ') + '</b><em>' + h(when(nx.t)) + '</em></span>' + (hold(nx) ? '<span class="rs-n-tag">' + h(hold(nx)) + '</span>' : '') + nxs.map(m => '<span class="rs-n-text rs-n-pv">' + (nxs.length > 1 ? '<i>' + keyName(m) + '</i> ' : '') + pv(m, true) + '</span>').join('') + '</span></div>' : '';
      body = '<div class="rs-ls"><div class="rs-ls-top"><div class="rs-ls-date">' + long + '</div><div class="rs-ls-time">' + E.ftime(R.clock).replace(/(am|pm)$/, '') + '</div></div>' +
        '<p class="rs-ls-line"><i class="bi ' + (j.step === 'ONB' && !stopped() ? 'bi-check-circle' : 'bi-box-arrow-left') + '" aria-hidden="true"></i> ' + line + '</p>' + limit +
        (notes || nxt ? '<div class="rs-notifs">' + notes + nxt + '</div>' : '') +
        (!mine.length ? (none && !plan.length ? '<div class="rs-none"><span class="rs-none-ic"><i class="bi bi-bell-slash-fill" aria-hidden="true"></i></span><b>No outreach for this lead</b><p>' + h(chName(ct.ch)) + ' doesn’t let Regional text, email or call its leads until they accept Regional’s terms. ' + h(fname()) + ' comes back only on their own.</p>' +
            '<div class="rs-none-ch"><span><i class="bi bi-chat-fill" aria-hidden="true"></i>Texts off</span><span><i class="bi bi-envelope-fill" aria-hidden="true"></i>Emails off</span><span><i class="bi bi-telephone-fill" aria-hidden="true"></i>Calls off</span></div></div>'
          : '<p class="rs-ls-empty">' + (!plan.length ? 'Nothing more arrives before the ' + (kind() === 'ONB' ? 'first payment' : kind() === 'P4' ? 'approval ends' : 'offer ends') + '.' : 'Tap <b>Next engagement</b> to see what Regional sends.') + '</p>') : '') + '</div>';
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
    const rich = m.rich || (m.key === 'SURVEY' ? SURVEY_RICH() : null), fine = m.fine || 'If you’d rather not receive our emails, you can unsubscribe at any time.';
    return '<div class="rs-app-view"><div class="rs-bar"><button type="button" data-rs-back><i class="bi bi-chevron-left"></i> Inbox</button></div>' +
      '<div class="rs-mail-meta"><b>Regional Finance</b><em>' + fdt(m.t) + '</em><h4>' + h(subj) + '</h4><p>' + h(pre) + '</p></div>' +
      (rich ? '<div class="rs-mail-card rs-rich"><img src="assets/rf-logo.svg" alt="Regional Finance" class="rs-mail-logo">' + richHtml(rich, m, cta) + '<p class="rs-mail-fine">' + h(fine) + '</p></div>' : '<div class="rs-mail-card"><img src="assets/rf-logo.svg" alt="Regional Finance" class="rs-mail-logo"><h5>' + h(head) + '</h5>' +
      (m.copy ? '<p>' + h(m.copy) + '</p>' : m.key === 'SURVEY' ? '<p>Tap below to answer. It takes 10 seconds.</p>' : '<p>Pick up right where you left off. It only takes a few minutes, 100% online.</p>') +
      '<button type="button" class="rs-mail-btn" data-rs-link="' + m.id + '">' + h(cta) + '</button><p class="rs-mail-fine">' + h(m.fine || 'Checking your offer won’t affect your credit score. You can unsubscribe at any time.') + '</p></div>') + (m.key === 'SURVEY' ? '' : pathHtml()) + '</div>';
  }
  // The live feedback survey email, as on the board's "Feedback survey" cards.
  const SURVEY_RICH = () => [['p', 'Hi ' + fname() + ','], ['p', 'Your experience matters to us here at Regional Finance, and we’re constantly looking for ways to improve it.'], ['p', 'We’d appreciate it if you could take a few minutes to share your thoughts on our application process. Your feedback helps us improve by understanding what matters most to our customers.'], ['link'], ['p', 'Thank you for helping us get better.'], ['p', 'The Regional Finance Team'], ['p', 'Regional Finance values feedback from our customers to improve our products, services, and experience. While we monitor survey responses, we don’t service accounts through them.']];
  function richHtml(rich, m, cta) {
    return rich.map(([k, v]) => k === 'h' ? '<h5>' + h(v) + '</h5>' : k === 'p' ? '<p>' + h(v) + '</p>' : k === 'exp' ? '<span class="rs-mail-exp">' + h(v) + '</span>'
      : k === 'btn' ? '<button type="button" class="rs-mail-btn" data-rs-link="' + m.id + '">' + h(cta) + '</button>'
      : k === 'link' ? '<button type="button" class="rs-mail-link" data-rs-link="' + m.id + '">' + h(cta) + ' <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></button><small class="rs-mail-src">Opens the ' + (m.step === 'ONB' ? 'booked applicants' : 'not booked') + ' survey in SurveyMonkey</small>'
      : '<ol class="rs-mail-steps">' + v.map(x => '<li><i class="bi bi-patch-check-fill" aria-hidden="true"></i><span><b>' + h(x[0]) + '</b>' + h(x[1]) + '</span></li>').join('') + '</ol>').join('');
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
    on('[data-rs-open]', () => { setSim(true); start('known'); });
    on('[data-rs-close]', () => setSim(false));
    on('[data-rs-drop]', () => { if (!simOn) setSim(true, false); dropOff(); });
    on('[data-rs-pick]', x => quick(x.dataset.rsPick));
    on('[data-rs-optout]', () => optOut());
    const mo = panelEl.querySelector('[data-rs-more]'); if (mo) mo.ontoggle = () => { R.moreOpen = mo.open; };
    on('[data-rs-leave]', () => leave());
    on('[data-rs-play]', () => play());
    on('[data-rs-next]', () => { stopPlay(); nextMsg(); });
    on('[data-rs-day]', () => { stopPlay(); advance(R.clock + DAY); });
    on('[data-rs-skip]', () => { stopPlay(); advance(atD(R.out.last + 1, 9)); });
    const apb = panelEl.querySelector('[data-rs-autopay]'); if (apb) apb.onchange = () => { stopPlay(); S.autopay = apb.checked; compute(); paint(); };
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
