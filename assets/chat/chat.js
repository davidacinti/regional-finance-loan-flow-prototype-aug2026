// Help chat: a light, rule-based assistant inside the phone. It answers common questions about the
// application from a fixed list, suggests questions for the page the customer is on, and sends anyone
// who wants a person to Customer Service. It runs in the browser only and sends nothing anywhere.
(() => {
  const PHONE = '(844) 303-3980', TEL = 'tel:+18443033980';
  const phoneEl = document.querySelector('.phone');
  if (!phoneEl || typeof S === 'undefined') return;
  const h = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Answers. Wording follows what the prototype's own pages and emails already say.
  const KB = {
    credit: { q: 'Will this affect my credit score?', k: /\bcredit\b|score|hard pull|soft pull|inquiry/,
      a: 'Checking your offer won\'t affect your credit score. The final credit check before your loan is approved can.' },
    rate: { q: 'Where do I see my rate and payment?', k: /\b(apr|rate|interest|fee|payment amount|monthly payment|cost)\b/,
      a: 'Your rate, fee and monthly payment are on your offer, before you sign anything. A different amount or term can change them.' },
    change: { q: 'Can I change the amount or term?', k: /change|amount|term|borrow (more|less)|lower|higher|how much/,
      a: 'Yes. On your offer, tap Loan Proceeds or Term to change them. Your monthly payment updates as you go.' },
    expire: { q: 'How long is my offer good for?', k: /expire|how long.*(offer|good|valid)|deadline|valid|apply.by|offer end/,
      a: 'Your offer is good until the date shown on it. After that, you\'d need to apply again.' },
    later: { q: 'Can I finish later?', k: /later|come back|save|finish another time|left off|resume|continue/,
      a: 'Yes. Tap the link in our latest email or text and enter the code we send to your phone. You\'ll pick up where you left off.' },
    bankWhy: { q: 'Why do I need to link my bank?', k: /why.*(bank|link)|link.*bank|connect.*bank|verify.*bank|bank.*(verify|link|connect)/,
      a: 'Linking your bank confirms your income and the account we send your money to. It usually takes about a minute.' },
    bankSafe: { q: 'Is linking my bank safe?', k: /safe|secure|security|plaid|password|sign.?in|share my|privacy|data/,
      a: 'Yes. We use Plaid to connect your bank. You sign in with your bank, and Regional Finance never sees your username or password.' },
    bankMissing: { q: 'My bank isn\'t listed', k: /not listed|isn.?t listed|can.?t find|cannot find|no online banking|don.?t (have|use) online|bank (missing|not there)/,
      a: 'Try searching by your bank\'s full name. If it still isn\'t there, or you don\'t use online banking, call us at ' + PHONE + ' and we\'ll help.' },
    money: { q: 'When will I get my money?', k: /when.*(money|funds|paid|deposit)|how (long|fast|soon)|same day|instant|funding|deposit/,
      a: 'Most borrowers get their funds the same day when the loan is approved and the agreement is signed by 5:30 PM ET on a business day. Instant funding is available for eligible bank accounts.' },
    sign: { q: 'How do I sign my loan?', k: /sign|agreement|e.?sign|contract|docs?|documents?/,
      a: 'Choose your funding account, then review and e-sign your loan agreement. It takes a few minutes, all online.' },
    pay: { q: 'How do I make payments?', k: /make (a )?payment|pay (my|the)? ?(loan|bill)?|first payment|due date|balance|account|app\b/,
      a: 'Create your online account or download the Regional Finance app. You can make payments, check your balance and turn on autopay.' },
    autopay: { q: 'What is autopay?', k: /auto.?pay|automatic/,
      a: 'Autopay makes each payment on its due date, so you never miss one. Turning it on can also lower your rate, as shown on your offer.' },
    human: { q: 'Talk to a person', k: /\b(human|person|agent|representative|someone|real person|speak|talk|call|phone|number)\b/, human: true,
      a: 'Our team can help. Call Customer Service at ' + PHONE + '.' }
  };
  const ORDER = ['human', 'credit', 'bankMissing', 'bankSafe', 'bankWhy', 'expire', 'later', 'money', 'sign', 'autopay', 'pay', 'change', 'rate'];

  // Suggested questions for the page the customer is on.
  const TOPICS = [
    [/^bank/, ['bankWhy', 'bankSafe', 'bankMissing', 'later']],
    [/^(credit|checking|processing|review)$/, ['credit', 'money', 'later']],
    [/^(funding|sign|ready|save)$/, ['money', 'sign', 'autopay', 'later']],
    [/^funded$/, ['pay', 'autopay', 'money']],
    [/./, ['credit', 'change', 'expire', 'later']]
  ];
  const suggest = () => (TOPICS.find(t => t[0].test(S.page || '')) || TOPICS[TOPICS.length - 1])[1];

  const C = { open: false, log: [] };
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'rc-btn'; btn.setAttribute('aria-label', 'Open help chat');
  btn.innerHTML = '<i class="bi bi-chat-dots-fill" aria-hidden="true"></i> Help';
  phoneEl.appendChild(btn);
  const sheet = document.createElement('section');
  sheet.className = 'rc-sheet'; sheet.setAttribute('aria-label', 'Help chat'); sheet.hidden = true;
  document.body.appendChild(sheet);

  const bot = (text, extra) => C.log.push(Object.assign({ who: 'bot', text }, extra || {}));
  const answer = id => { const e = KB[id]; bot(e.a, { call: !!e.human, chips: e.human ? [] : null }); };
  function reply(text) {
    const t = text.toLowerCase();
    const id = ORDER.find(k => KB[k].k.test(t));
    if (id) answer(id);
    else bot('I\'m not sure I can answer that one. You can ask another way, or talk to a person at ' + PHONE + '.', { call: true });
  }
  function ask(text, id) {
    C.log.push({ who: 'me', text });
    C.typing = true; paint();
    setTimeout(() => { C.typing = false; if (id) answer(id); else reply(text); paint(); }, 550);
  }

  // The sheet covers the part of the phone that is on screen.
  function place() {
    const r = phoneEl.getBoundingClientRect(), top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight);
    Object.assign(sheet.style, { left: r.left + 'px', width: r.width + 'px', top: top + 'px', height: Math.max(bottom - top, 320) + 'px' });
  }
  function paint() {
    if (!C.open) { sheet.hidden = true; return; }
    sheet.hidden = false; place();
    const last = C.log[C.log.length - 1];
    const chips = (last && last.chips) || suggest().filter(id => !C.log.some(m => m.who === 'me' && m.text === KB[id].q));
    sheet.innerHTML = '<header class="rc-head"><span class="rc-av" aria-hidden="true"><i class="bi bi-chat-dots-fill"></i></span><span><b>Regional Finance</b><em>Virtual assistant</em></span><button type="button" class="rc-x" data-rc-close aria-label="Close chat"><i class="bi bi-x-lg"></i></button></header>' +
      '<div class="rc-log" aria-live="polite">' + C.log.map(m => '<div class="rc-msg ' + m.who + '"><p>' + h(m.text) + '</p>' + (m.call ? '<a class="rc-call" href="' + TEL + '"><i class="bi bi-telephone-fill" aria-hidden="true"></i> Call ' + PHONE + '</a>' : '') + '</div>').join('') +
      (C.typing ? '<div class="rc-msg bot rc-typing"><p><i></i><i></i><i></i></p></div>' : '') + '</div>' +
      '<div class="rc-chips">' + chips.map(id => '<button type="button" data-rc-ask="' + id + '">' + h(KB[id].q) + '</button>').join('') +
      (chips.includes('human') || (last && last.call) ? '' : '<button type="button" class="rc-person" data-rc-ask="human"><i class="bi bi-person-fill" aria-hidden="true"></i> Talk to a person</button>') + '</div>' +
      '<form class="rc-form"><input type="text" name="q" placeholder="Type your question" autocomplete="off" aria-label="Your question"><button type="submit" aria-label="Send"><i class="bi bi-send-fill"></i></button></form>' +
      '<p class="rc-note">Automated help. For a person, call <a href="' + TEL + '">' + PHONE + '</a>.</p>';
    const log = sheet.querySelector('.rc-log'); log.scrollTop = log.scrollHeight;
    sheet.querySelector('[data-rc-close]').onclick = () => { C.open = false; paint(); btn.focus(); };
    sheet.querySelectorAll('[data-rc-ask]').forEach(b => b.onclick = () => ask(KB[b.dataset.rcAsk].q, b.dataset.rcAsk));
    const form = sheet.querySelector('.rc-form'), input = form.q;
    form.onsubmit = e => { e.preventDefault(); const v = input.value.trim(); if (v) ask(v); };
    if (!C.typing) input.focus({ preventScroll: true });
  }
  btn.onclick = () => {
    C.open = true;
    if (!C.log.length) bot('Hi! I can answer questions about your loan application. What can I help with?');
    paint();
  };

  // Show the button only on Regional's own pages: not on a partner's page or the start screen,
  // and not on the re-engagement lock screen.
  function sync() {
    const off = !S.page || S.page === 'blank' || phoneEl.classList.contains('page-prequal') || phoneEl.classList.contains('rs-away') || /^(rs|aff)/.test(S.page);
    btn.hidden = off;
    if (off && C.open) { C.open = false; paint(); }
  }
  const prev = window.render;
  if (typeof prev === 'function') window.render = function () { const r = prev.apply(this, arguments); sync(); return r; };
  new MutationObserver(sync).observe(phoneEl, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => C.open && place());
  addEventListener('scroll', () => C.open && place(), { passive: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && C.open) { C.open = false; paint(); } });
  sync();
})();
