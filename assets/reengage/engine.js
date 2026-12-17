// Aliya V1 re-engagement journey: rules engine (source of truth: the V1 journey panel on FigJam board HrUfgZej4y0QEPx1bnif1Q). Mirrors the 10 rules in the
// "V1 · Flexible re-engagement journey" panel on the Figma board.
const SIM = (() => {
  const STEPS = {
    LD:   { rank: 0, name: 'Affiliate offer', code: 'Lane D' },
    P1:   { rank: 1, name: 'Prequal offer page', code: 'DS-01' },
    DS03: { rank: 2, name: 'Bank link', code: 'DS-03' },
    DS04: { rank: 3, name: 'Final credit check', code: 'DS-04' },
  };
  const OPTOUT = ' Reply STOP to opt out. Msg&data rates may apply.';
  const TEXTS = {
    LD: {
      T1: ['One click away', "Regional Finance: {FirstName}, your pre-qualified offer is one click away: [link]"],
      T2: ['No credit impact', "Regional Finance: {FirstName}, checking your options won't impact your credit score. Easy application, fast decision, 100% online: [link]"],
      T3: ['Fast funding', "Regional Finance: {FirstName}, get funded in minutes when eligible. Your pre-qualified offer is still saved: [link]"],
      T4: ['Offer ends soon', "Regional Finance: {FirstName}, your pre-qualified offer ends {ApplyBy}. You're minutes away. See your options before it's gone: [link]"],
      T4S: ['Offer ends soon (first text)', "Regional Finance: {FirstName}, your offer ends {ApplyBy}. See your options: [link]"],
    },
    P1: {
      T1: ['Lock it in', "Regional Finance: {FirstName}, you're pre-qualified! Lock in your offer: [link]"],
      T2: ['Find your payment', "Regional Finance: {FirstName}, compare amounts and terms and see your monthly payment. Your credit score won't be affected: [link]"],
      T3: ['3 steps left', "Regional Finance: {FirstName}, your offer is saved. Lock it in, and you're 3 quick steps from finishing: [link]"],
      T4: ['Offer ends soon', "Regional Finance: {FirstName}, your pre-qualified offer ends {ApplyBy}. Lock it in before it's gone: [link]"],
      T4S: ['Offer ends soon (first text)', "Regional Finance: {FirstName}, your offer ends {ApplyBy}. Lock it in: [link]"],
    },
    DS03: {
      T1: ['Almost there', "Regional Finance: {FirstName}, you're almost there! Verify your bank to keep going: [link]"],
      T2: ['Under a minute', "Regional Finance: {FirstName}, verifying your bank usually takes under a minute, and your sign-in is never shared with us: [link]"],
      T3: ['Final terms', "Regional Finance: {FirstName}, verifying your bank locks in your final loan terms. Pick the checking account where you get paid: [link]"],
      T4: ['Offer ends soon', "Regional Finance: {FirstName}, your offer ends {ApplyBy}. You're almost there. Verify your bank to keep it: [link]"],
      T5: ['Ends today', "Regional Finance: {FirstName}, your offer ends today. Verify your bank now to finalize your offer: [link]"],
      T4S: ['Offer ends soon (first text)', "Regional Finance: {FirstName}, your offer ends {ApplyBy}. Verify your bank: [link]"],
      T5S: ['Ends today (first text)', "Regional Finance: {FirstName}, your offer ends today. Verify your bank: [link]"],
    },
    DS04: {
      T1: ['Last step', "Regional Finance: {FirstName}, you're one last step from your decision: [link]"],
      T2: ['Fast decision', "Regional Finance: {FirstName}, finish your last step for a fast decision. Eligible customers can get funded in minutes: [link]"],
      T3: ['Hard part done', "Regional Finance: {FirstName}, you've done the hard part. Only your credit check is left before your decision: [link]"],
      T4: ['Offer ends soon', "Regional Finance: {FirstName}, your offer ends {ApplyBy}, and you're one step from your decision. Finish now: [link]"],
      T5: ['Ends today', "Regional Finance: {FirstName}, your offer ends today. One step left to your decision. Finish now: [link]"],
      T4S: ['Offer ends soon (first text)', "Regional Finance: {FirstName}, your offer ends {ApplyBy}. Finish your last step: [link]"],
      T5S: ['Ends today (first text)', "Regional Finance: {FirstName}, your offer ends today. Finish your last step: [link]"],
    },
  };
  const EMAILS = {
    LD: {
      E1: ["{FirstName}, you're minutes away from your offer", 'See your options in one click', "You're minutes away from your offer.", 'See my options'],
      E2: ['Will checking my offer hurt my credit?', 'Short answer: no', "Checking won't impact your credit score.", 'See my options'],
      E3: ['{FirstName}, your offer ends {ApplyBy}', "You're still minutes away", 'Your offer ends {ApplyBy}.', 'See my options'],
    },
    P1: {
      E1: ["{FirstName}, you're pre-qualified", 'Lock in your offer', "Congratulations! You're pre-qualified for up to {OfferAmount}.", 'Lock in my offer'],
      E2: ['Find a monthly payment that fits', 'Try any amount and term. Nothing is final.', 'You choose the amount and term.', 'Lock in my offer'],
      E3: ['{FirstName}, your offer ends {ApplyBy}', "Lock it in before it's gone", 'Your offer ends {ApplyBy}.', 'Lock in my offer'],
    },
    DS03: {
      E1: ["{FirstName}, you're almost there", 'Verify your bank to finalize your offer', "You're almost there.", 'Verify my bank'],
      E2: ['Is verifying my bank safe? Yes.', 'Your sign-in is encrypted and never shared', 'Your bank sign-in stays private.', 'Verify my bank'],
      E3: ['{FirstName}, your offer ends {ApplyBy}', "You're almost there", 'Your offer ends {ApplyBy}.', 'Verify my bank'],
    },
    DS04: {
      E1: ['{FirstName}, one last step to your decision', 'Finish your credit check', 'One last step: your credit check.', 'Finish my application'],
      E2: ['What happens at the last step', 'A quick answer before you finish', 'What does the credit check do?', 'Finish my application'],
      E3: ['{FirstName}, your offer ends {ApplyBy}', "You're one step from your decision", 'Your offer ends {ApplyBy}.', 'Finish my application'],
    },
  };
  // Today's live feedback survey email (board "Feedback survey" cards). The board doesn't record its subject line.
  const SURVEY = ['Share your feedback', 'Your experience matters to us', 'Hi {FirstName},', 'Share Your Feedback'];

  // Federal holidays, actual and observed dates
  const HOLIDAYS = {
    '2026-01-01': "New Year's Day", '2026-01-19': 'Martin Luther King Jr. Day', '2026-02-16': "Presidents' Day",
    '2026-05-25': 'Memorial Day', '2026-06-19': 'Juneteenth', '2026-07-03': 'Independence Day (observed)',
    '2026-07-04': 'Independence Day', '2026-09-07': 'Labor Day', '2026-10-12': 'Columbus Day',
    '2026-11-11': 'Veterans Day', '2026-11-26': 'Thanksgiving', '2026-12-25': 'Christmas',
    '2027-01-01': "New Year's Day", '2027-01-18': 'Martin Luther King Jr. Day', '2027-02-15': "Presidents' Day",
    '2027-05-31': 'Memorial Day', '2027-06-18': 'Juneteenth (observed)', '2027-06-19': 'Juneteenth',
    '2027-07-04': 'Independence Day', '2027-07-05': 'Independence Day (observed)', '2027-09-06': 'Labor Day',
    '2027-10-11': 'Columbus Day', '2027-11-11': 'Veterans Day', '2027-11-25': 'Thanksgiving',
    '2027-12-24': 'Christmas (observed)', '2027-12-25': 'Christmas',
  };

  // ---- dates as day numbers and minute stamps (no time zones) ----
  const DAY = 1440;
  const dnum = s => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
  const tnum = s => dnum(s) * DAY + (+s.slice(11, 13) || 0) * 60 + (+s.slice(14, 16) || 0);
  const dstr = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const WD = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
  const fday = d => { const x = new Date(d * 864e5); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); };
  const fwd = d => WD[new Date(d * 864e5).getUTCDay()];
  const ftime = t => { const m = ((t % DAY) + DAY) % DAY, h = Math.floor(m / 60), mi = m % 60; return (h % 12 || 12) + ':' + String(mi).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); };
  const dayOf = t => Math.floor(t / DAY);
  const holidayName = d => HOLIDAYS[dstr(d)] || null;

  const SAMPLE = { FirstName: 'Jennifer', OfferAmount: '$5,000', link: 'regionalfinance.com/r/a1b2c3' };
  const fill = (s, last) => s.replace(/\{FirstName\}/g, SAMPLE.FirstName).replace(/\{ApplyBy\}/g, fday(last))
    .replace(/\{OfferAmount\}/g, SAMPLE.OfferAmount).replace(/\[link\]/g, SAMPLE.link);

  const PRI = { T1: 9, E1: 9, CALL: 9, T5: 7, T4: 6, E3: 5, SURVEY: 5, T2: 2, E2: 2, T3: 2 };
  const CH = k => k === 'CALL' ? 'call' : (k[0] === 'T' ? 'text' : 'email');

  function run(sc) {
    const R = Object.assign({ shortRunway: true, holidays: true, responsiveException: true, lastChance: true }, sc.rules || {});
    const end = sc.source === 'affiliate' ? dnum(sc.offerDate) + (+sc.windowDays || 30) : dnum(sc.endDate);
    const last = sc.endDateIsLastDay ? end : end - 1;
    const events = (sc.events || []).map((e, i) => ({ ...e, i, t: e.t != null ? e.t : tnum(e.at) })).sort((a, b) => a.t - b.t || a.i - b.i);
    let pending = [], seq = 0;
    const sent = [], skipped = [], log = [];
    const st = { step: null, stopped: null, offerSent: {}, lcUsed: false, lineSeen: null, survey: false, drops: 0 };
    const isHol = d => R.holidays && !!holidayName(d);
    const add = m => { m.id = ++seq; m.ch = CH(m.key); m.pr = PRI[m.key] + (m.resp ? 10 : 0); m.planned = m.t; m.moves = []; pending.push(m); };
    let curT = 0;
    const skip = (m, why, rule, at) => skipped.push({ ...m, why, rule, at: at != null ? at : m.t });
    const daysLeft = t => last - dayOf(t);

    function cadence(e, S, drop) {
      const d0 = dayOf(e.t), dl = last - d0, ahm = Math.min(Math.max(e.t % DAY, 9 * 60), 19 * 60 + 30);
      if (R.lastChance && dl <= 3) return lastChance(e, S, drop, 'Rule 5 · last chance: back with ' + dl + ' day' + (dl === 1 ? '' : 's') + ' left');
      const short = R.shortRunway && dl <= 10;
      const tag = short ? 'Rule 6 · short runway' : 'Cadence';
      add({ key: 'T1', step: S, t: e.t + 30, resp: true, drop, why: 'Text 1, 30 minutes after the drop-off', qoff: 0 });
      add({ key: 'CALL', step: S, t: e.t + 30, resp: true, drop, why: 'Decagon AI call with Text 1', qoff: 0 });
      add({ key: 'E1', step: S, t: e.t + 60, resp: true, drop, why: 'Email 1, an hour after the drop-off', qoff: 30 });
      add({ key: 'T2', step: S, t: (d0 + 1) * DAY + ahm, drop, why: 'Day 1, at the hour they were active' });
      if (!short) {
        add({ key: 'E2', step: S, t: (d0 + 2) * DAY + ahm, drop, why: 'Day 2' });
        add({ key: 'T3', step: S, t: (d0 + 4) * DAY + ahm, drop, why: 'Day 4' });
      } else {
        skipped.push({ key: 'E2', ch: 'email', step: S, drop, at: (d0 + 2) * DAY + ahm, why: 'Skipped: ' + dl + ' days left at the drop-off', rule: 'Rule 6' });
        skipped.push({ key: 'T3', ch: 'text', step: S, drop, at: (d0 + 4) * DAY + ahm, why: 'Skipped: ' + dl + ' days left at the drop-off', rule: 'Rule 6' });
      }
      const e3 = Math.max((last - 7) * DAY + 600, short ? (d0 + 2) * DAY + ahm : -Infinity);
      if (e3 > e.t) add({ key: 'E3', step: S, t: e3, drop, why: short && e3 > (last - 7) * DAY + 600 ? 'Day 2, because 7 days left had passed (rule 6)' : '7 days left (rule 4)' });
      const t4 = (last - 3) * DAY + 600;
      if (t4 > e.t) add({ key: 'T4', step: S, t: t4, drop, why: '3 days left (rule 4)' });
      if (S === 'DS03' || S === 'DS04') { const t5 = last * DAY + 540; if (t5 > e.t + 30) add({ key: 'T5', step: S, t: t5, drop, why: 'Last day, 9am (rule 4)' }); }
      return tag;
    }
    function lastChance(e, S, drop, why) {
      st.lcUsed = true;
      add({ key: 'T4', step: S, t: e.t + 30, resp: true, lc: true, drop, why, qoff: 0 });
      add({ key: 'CALL', step: S, t: e.t + 30, resp: true, lc: true, drop, why: 'Decagon AI call with the last-chance text', qoff: 0 });
      add({ key: 'E3', step: S, t: e.t + 60, resp: true, lc: true, drop, why, qoff: 30 });
      if (S === 'DS03' || S === 'DS04') { const t5 = last * DAY + 540; if (t5 > e.t + 30) add({ key: 'T5', step: S, t: t5, drop, why: 'Last day, 9am (rule 4)' }); }
      return 'Rule 5 · last chance';
    }
    function cancelAll(why, rule, keepSurvey) {
      for (const m of pending) if (!(keepSurvey && m.key === 'SURVEY')) skip(m, why, rule, curT);
      pending = keepSurvey ? pending.filter(m => m.key === 'SURVEY') : [];
    }

    function doEvent(e) {
      const dl = daysLeft(e.t); curT = e.t;
      const entry = { t: e.t, type: e.type, step: e.step, dl, note: '' };
      log.push(entry);
      if (st.stopped) { entry.note = 'Nothing: messages stopped (' + st.stopped + ')'; return; }
      if (['booked', 'declined', 'withdrawn', 'optout'].includes(e.type)) {
        st.stopped = e.type; cancelAll('Stopped: ' + e.type, 'Rule 10', false);
        entry.note = 'Rule 10 · stop everything'; return;
      }
      if (dl < 0) { entry.note = 'Offer has ended. The link should land on an offer-ended page.'; return; }
      const progress = e.type === 'stop' && (st.step === null || STEPS[e.step].rank > STEPS[st.step].rank);
      if (progress) {
        if (st.step !== null) cancelAll('Cancelled: progress to ' + STEPS[e.step].code, 'Rule 1', true);
        st.step = e.step; st.drops++;
        const label = String.fromCharCode(64 + st.drops);
        entry.note = (st.drops > 1 ? 'Rule 1 · progress, ' : '') + 'Cadence ' + label + ', ' + STEPS[e.step].code + ' · ' + cadence(e, e.step, label);
        if (!st.survey) { st.survey = true; add({ key: 'SURVEY', step: e.step, t: (last + 2) * DAY + 600, why: 'Day 2 after the offer ends (rule 10)' }); }
      } else {
        if (st.step === null) { entry.note = 'No drop-off yet'; return; }
        if (R.lastChance && dl <= 3 && !st.lcUsed) entry.note = lastChance(e, st.step, 'LC', 'Rule 5 · last chance: back with ' + dl + ' day' + (dl === 1 ? '' : 's') + ' left');
        else entry.note = 'Rule 2 · no progress, so the current cadence carries on' + (st.lcUsed && dl <= 3 ? ' (last chance already used)' : '');
      }
    }

    function trySend(m) {
      const d = dayOf(m.t);
      if (st.stopped) { skip(m, 'Stopped: ' + st.stopped, 'Rule 10'); return; }
      if (m.key !== 'SURVEY' && d > last) { skip(m, 'After the offer ends', 'Rule 3'); return; }
      if (isHol(d) && m.ch === 'call') { skip(m, 'Holiday (' + holidayName(d) + '): no live agents for the handoff', 'Rule 8'); return; }
      if (isHol(d) && !m.resp) {
        const nt = m.t + DAY;
        if (m.key !== 'SURVEY' && dayOf(nt) > last) { skip(m, 'Holiday (' + holidayName(d) + '), and the offer ends before the next day', 'Rule 8'); return; }
        m.moves.push('Moved off ' + holidayName(d) + ' (rule 8)'); m.t = nt; pending.push(m); return;
      }
      const mm = m.t % DAY;
      if (mm < 540 || mm >= 1200) {
        const nd = mm < 540 ? d : d + 1, nt = nd * DAY + 540 + (m.qoff || 0);
        if (m.key !== 'SURVEY' && nd > last) { skip(m, 'Outside 9am to 8pm, and the offer ends before the next morning', 'Rule 7'); return; }
        m.moves.push('Moved to ' + ftime(nt) + (nd > d ? ' next day' : '') + ': outside 9am to 8pm (rule 7)'); m.t = nt; pending.push(m); return;
      }
      if (m.ch !== 'call') {
        const today = sent.filter(s => s.ch === m.ch && dayOf(s.t) === d);
        const rival = pending.find(p => p !== m && p.ch === m.ch && dayOf(p.t) === d && p.pr > m.pr);
        if (rival && !m.resp) { skip(m, 'Same day as ' + rival.key + ', which is closer to the offer end', 'Rule 7'); return; }
        if (today.length) {
          if (m.resp && R.responsiveException) m.exception = 'Second ' + m.ch + ' today: allowed because it answers something the customer just did';
          else { skip(m, 'A ' + m.ch + ' already went out today (' + today[0].key + ')', 'Rule 7'); return; }
        }
      }
      if (['E3', 'T4', 'T5'].includes(m.key) && !m.lc && st.offerSent[m.key]) { skip(m, m.key + ' already went out for this offer', 'Rule 4'); return; }
      if (m.ch === 'text') {
        let tk = m.key;
        const need = st.lineSeen === null || m.t - st.lineSeen >= 30 * DAY;
        if (need && TEXTS[m.step][tk + 'S'] && fill(TEXTS[m.step][tk][1], last).length + OPTOUT.length > 160) { tk += 'S'; m.short = true; }
        const body = fill(TEXTS[m.step][tk][1], last);
        m.body = body; m.len = body.length; m.tk = tk;
        if (need) {
          if (body.length + OPTOUT.length <= 160) { m.line = true; m.len += OPTOUT.length; st.lineSeen = m.t; }
          else m.lineMissing = true;
        }
        m.title = TEXTS[m.step][tk][0];
      }
      if (m.ch === 'email') {
        const src = m.key === 'SURVEY' ? SURVEY : EMAILS[m.step][m.key];
        m.email = src.map(s => fill(s, last));
      }
      if (['E3', 'T4', 'T5'].includes(m.key)) st.offerSent[m.key] = true;
      m.dl = last - d;
      sent.push(m);
    }

    // event-driven loop
    let ei = 0, guard = 0;
    while ((ei < events.length || pending.length) && guard++ < 5000) {
      pending.sort((a, b) => a.t - b.t || b.pr - a.pr);
      const nm = pending[0], ne = events[ei];
      if (ne && (!nm || ne.t <= nm.t)) { doEvent(ne); ei++; continue; }
      pending.shift(); trySend(nm);
    }
    sent.sort((a, b) => a.t - b.t);
    return { last, end, sent, skipped, log, issues: check(sent, log, last), totals: totals(sent) };
  }

  function totals(sent) {
    const c = { text: 0, email: 0, call: 0 };
    for (const m of sent) c[m.ch]++;
    return c;
  }

  // Invariants every run should meet. Each issue: [type, detail]
  const ISSUE_TYPES = {
    twoTexts: 'Two texts on one day',
    twoEmails: 'Two emails on one day',
    afterEnd: 'Sent after the offer ended',
    holiday: 'Sent on a federal holiday',
    quiet: 'Sent outside 9am to 8pm',
    order: 'Reassurance after an offer-end message',
    noLine: 'Opt-out line needed but no room',
    slowFirst: 'First text more than 16 hours after a drop-off',
    noFirst: 'Drop-off with no first text',
    twoTextsOK: 'Allowed: second text answers a new drop-off',
    twoEmailsOK: 'Allowed: second email answers a new drop-off',
    noFirstLate: 'Expected: drop-off after 7:30pm on the last day gets no text',
  };
  const INFO = new Set(['twoTextsOK', 'twoEmailsOK', 'noFirstLate']);
  function check(sent, log, last) {
    const out = [];
    const by = {};
    for (const m of sent) { const k = m.ch + dayOf(m.t); (by[k] = by[k] || []).push(m); }
    for (const k in by) {
      const arr = by[k]; if (arr.length < 2 || arr[0].ch === 'call') continue;
      const allowed = arr.slice(1).every(m => m.exception);
      out.push([(arr[0].ch === 'text' ? 'twoTexts' : 'twoEmails') + (allowed ? 'OK' : ''), fday(dayOf(arr[0].t)) + ': ' + arr.map(m => m.key + (m.exception ? ' (answers the customer)' : '')).join(' and ')]);
    }
    const urgentBy = {};
    for (const m of sent) {
      const d = dayOf(m.t), mm = m.t % DAY;
      if (m.key !== 'SURVEY' && d > last) out.push(['afterEnd', m.key + ' on ' + fday(d)]);
      if (holidayName(d) && !m.resp && m.key !== 'SURVEY') out.push(['holiday', m.key + ' on ' + fday(d)]);
      if (mm < 540 || mm >= 1200) out.push(['quiet', m.key + ' at ' + ftime(m.t)]);
      const urgent = urgentBy[m.drop];
      if (['E3', 'T4', 'T5'].includes(m.key)) { if (urgent === undefined) urgentBy[m.drop] = d; }
      else if (urgent !== undefined && d > urgent && ['T2', 'T3', 'E2'].includes(m.key)) out.push(['order', m.key + ' on ' + fday(d) + ' after an offer-end message']);
      if (m.lineMissing) out.push(['noLine', m.key + ' on ' + fday(d) + ' is the first text in 30 days but has no room for the line']);
    }
    for (const e of log) {
      if (!/Cadence|last chance/.test(e.note) || /no progress/.test(e.note)) continue;
      const first = sent.find(m => m.ch === 'text' && m.t >= e.t);
      if (!first) out.push([e.t % DAY >= 19 * 60 + 30 && dayOf(e.t) === last ? 'noFirstLate' : 'noFirst', fday(dayOf(e.t)) + ' ' + ftime(e.t) + ' drop-off']);
      else if (first.t - e.t > 16 * 60) out.push(['slowFirst', fday(dayOf(e.t)) + ' drop-off, first text ' + fday(dayOf(first.t)) + ' ' + ftime(first.t)]);
    }
    return out;
  }

  // QA sweep: many journeys against the rules
  function sweep(opts = {}) {
    const endDate = opts.endDate || '2027-01-01';
    const last = dnum(endDate) - 1;
    const hours = ['08:15', '14:10', '19:45', '21:30'];
    const back = ['09:30', '14:00', '20:30'];
    const res = {}; let runs = 0;
    const note = (type, detail, sc) => { const r = res[type] = res[type] || { n: 0, ex: null }; r.n++; if (!r.ex) r.ex = { detail, sc }; };
    const go = sc => { runs++; const o = run(sc); const seen = new Set(); for (const [t, d] of o.issues) { if (seen.has(t)) continue; seen.add(t); note(t, d, sc); } };
    const at = (d, h) => dstr(d) + ' ' + h;
    for (let dl0 = 0; dl0 <= 31; dl0++) {
      const d0 = last - dl0;
      for (const h of hours) {
        const base = { source: 'mailer', endDate, rules: opts.rules, events: [{ at: at(d0, h), type: 'stop', step: 'P1' }] };
        go(base);
        for (let g = 1; g <= dl0 + 1; g++) for (const b of back) {
          go({ ...base, events: [...base.events, { at: at(d0 + g, b), type: 'stop', step: 'DS03' }] });
          go({ ...base, events: [...base.events, { at: at(d0 + g, b), type: 'visit' }] });
          if (g + 2 <= dl0 + 1) go({ ...base, events: [...base.events, { at: at(d0 + g, b), type: 'stop', step: 'DS03' }, { at: at(d0 + g + 2, '11:00'), type: 'stop', step: 'DS04' }] });
        }
      }
    }
    return { runs, res, types: ISSUE_TYPES };
  }

  return { run, sweep, INFO, SAMPLE, PRI, STEPS, TEXTS, EMAILS, SURVEY, OPTOUT, HOLIDAYS, ISSUE_TYPES, dnum, dstr, fday, fwd, ftime, dayOf, holidayName, fill, DAY };
})();
if (typeof module !== 'undefined') module.exports = SIM;
