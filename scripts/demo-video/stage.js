// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// The demo video, scene by scene. render(t) draws the moment t seconds in:
// the headline, where the computer and the phone are, and what the real app in
// each shows (sample chats, a message being typed, a reply appearing word by
// word, Hermes asking and being allowed). record.js calls it for every frame,
// so the video is exact and smooth whatever the machine. Nothing here is a
// real person's data.

/* global window, document */
(function () {
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const lerp = (a, b, p) => a + (b - a) * p;

  // ---- the app in each frame -------------------------------------------------
  const apps = {};
  function app(id) {
    if (apps[id]) return apps[id];
    const w = $(id).contentWindow;
    // The app's own state and drawing functions (top-level names in its script).
    const A = w.eval('({ S, el, renderChat, renderSidebar, renderSelectors, updateModelButton, applyLanguage, openSelectSheet })');
    const style = w.document.createElement('style');
    style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }';
    w.document.head.append(style);
    A.w = w;
    A.desktop = id === 'd';
    A.S.settings.replyStyle = 'words';
    for (const p of ['ollama', 'onDevice', 'computer', 'hermes']) {
      A.S.settings.providers[p] = { ...(A.S.settings.providers[p] || {}), enabled: true };
      delete A.S.modelErrors[p];
    }
    A.S.models = A.desktop
      ? { ollama: ['qwen3.5:27b', 'gemma3:12b'], hermes: ['hermes-agent'] }
      : { onDevice: ['Qwen3-4B-Q4_K_M', 'google_gemma-3-1b-it-Q4_K_M'], computer: ['qwen3.5:27b', 'gemma3:12b'], hermes: ['hermes-agent'] };
    apps[id] = A;
    return A;
  }
  const now = Date.now();
  const ASSIST = () => app('d').S.settings.assistants[0].id;
  const TITLES = [['cafe', 'Launch plan for the café', 0], ['trip', 'Packing for AlUla', 1], ['bday', 'Birthday message', 2], ['media', 'Update the media server', 3], ['web', 'New cafés in Riyadh', 4], ['report', 'Q4 report summary', 5], ['ar', 'رحلة نهاية الأسبوع إلى العلا', 6], ['email', 'Email to the team', 30]];
  function theme(A, dark) {
    if (dark) A.w.document.documentElement.dataset.theme = 'dark';
    else A.w.document.documentElement.dataset.theme = 'light';
  }
  // Show a chat: its messages as they are at this moment.
  function show(A, { id, title, model, messages, pick, scroll = 'bottom', typing = '' }) {
    const S = A.S;
    S.chats = TITLES.map(([cid, t, h]) => ({ id: cid, title: t, updatedAt: now - h * 3600e3 }));
    const chat = S.cache.get(id) || { id, title, createdAt: now, updatedAt: now, assistantId: ASSIST(), messages: [] };
    chat.title = title;
    chat.model = model;
    chat.messages = messages;
    S.cache.set(id, chat);
    S.current = chat;
    A.renderChat();
    A.renderSidebar();
    A.renderSelectors();
    const key = `${(pick || model).provider}::${(pick || model).model}`;
    if ([...A.el.modelSelect.options].some((o) => o.value === key)) { A.el.modelSelect.value = key; A.updateModelButton(); }
    A.el.input.value = typing;
    if (A.desktop) {
      A.el.search.placeholder = 'Search all chats (Ctrl+K)';
      A.el.hint.textContent = 'Enter to send · Shift+Enter for a new line · every chat is saved automatically';
    }
    const jump = A.w.document.getElementById('jumpBtn');
    if (jump) jump.hidden = true;
    const m = A.w.document.getElementById('messages');
    m.scrollTop = scroll === 'bottom' ? m.scrollHeight : 0;
  }
  const msg = (id, role, content, extra = {}) => ({ id, role, content, createdAt: now - 60e3, ...extra });
  // A reply as it is p of the way through: word by word, finished at 1.
  function partial(text, p) {
    if (p >= 1) return text;
    const parts = text.split(/(\s+)/);
    let out = parts.slice(0, Math.max(1, Math.floor(parts.length * clamp(p)))).join('');
    // Bold that's still being written shows without its ** marks.
    if ((out.match(/\*\*/g) || []).length % 2) out = out.replace(/\*\*(?!.*\*\*)/s, '');
    return out;
  }
  const typed = (text, p) => text.slice(0, Math.round(text.length * clamp(p)));
  function reply(id, text, p, model, stats, extra = {}) {
    return msg(id, 'assistant', partial(text, p), { model, ...(p >= 1 ? { stats } : { pending: true }), ...extra });
  }

  // ---- layers ------------------------------------------------------------------
  function place(id, { x = 0, y = 0, s = 1, o = 1 }) {
    const e = $(id);
    e.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    e.style.opacity = o;
    e.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
  }
  const hide = (id) => place(id, { o: 0 });
  // Fades in at the start of a scene and out at its end.
  const inOut = (lt, dur, a = 0.45, b = 0.3) => ease(lt / a) * (1 - ease((lt - (dur - b)) / b));
  function title(html, lt, dur, pos) {
    const t = $('title');
    if (t.dataset.html !== html) { t.innerHTML = html; t.dataset.html = html; }
    const o = inOut(lt, dur);
    place('title', { x: pos ? pos.x - 140 : 0, y: (pos ? pos.y - 70 : 0) + (1 - ease(lt / 0.6)) * 24, o });
  }
  function center(html, lt, dur) {
    const c = $('center');
    if (c.dataset.html !== html) { c.innerHTML = html; c.dataset.html = html; }
    place('center', { y: (1 - ease(lt / 0.7)) * 30, o: inOut(lt, dur, 0.6, 0.4) });
    c.querySelectorAll('.chip').forEach((chip, i) => { chip.style.opacity = ease((lt - 0.5 - i * 0.18) / 0.4); chip.style.transform = `translateY(${(1 - ease((lt - 0.5 - i * 0.18) / 0.4)) * 16}px)`; });
  }
  const BOTH = { desk: { x: 140, y: 250, s: 0.82 }, phone: { x: 1390, y: 165, s: 0.95 } };
  const DESK = { x: 352, y: 245, s: 0.93 };
  const PHONE = { x: 1180, y: 105, s: 1 };
  function enter(id, pos, lt, dur, from = 40) {
    const o = inOut(lt, dur, 0.5, 0.3);
    place(id, { x: pos.x, y: pos.y + (1 - ease(lt / 0.6)) * from, s: pos.s, o });
  }
  // A finger press on a button inside the phone.
  function press(selector, lt, at) {
    const A = app('p');
    const b = A.w.document.querySelector(selector);
    const k = lt - at;
    if (!b || k < -0.25 || k > 0.45) { hide('press'); return; }
    const r = b.getBoundingClientRect();
    const s = curPhone.s;
    const x = curPhone.x + (12 + r.left + r.width / 2) * s - 23;
    const y = curPhone.y + (12 + 40 + r.top + r.height / 2) * s - 23;
    place('press', { x, y, s: k < 0 ? 1.15 : 0.85, o: k < 0 ? ease((k + 0.25) / 0.25) : 1 - ease((k - 0.2) / 0.25) });
  }
  let curPhone = BOTH.phone;

  // ---- the scenes ----------------------------------------------------------------
  const big = { provider: 'ollama', model: 'qwen3.5:27b' };
  const viaPc = { provider: 'computer', model: 'qwen3.5:27b' };
  const onPhone = { provider: 'onDevice', model: 'Qwen3-4B-Q4_K_M' };
  const hermes = { provider: 'hermes', model: 'hermes-agent' };
  const pcStats = { device: 'GPU', tokens: 412, ms: 13700 };
  const phoneStats = { device: 'GPU (OpenCL, Adreno 750)', engine: 'llama.cpp', tokens: 88, ms: 6600 };
  const LOGO = '<img class="logo" src="/demo-video/icon.png" alt="">';
  const BRAND = '<div class="brand">Najwa <span class="ai">AI</span></div>';

  const CAFE_Q = 'Help me plan the launch week for our new café.';
  const CAFE_A = '**Launch week plan**\n\n1. **Soft opening (Mon–Tue).** Invite neighbours and friends, and test the menu.\n2. **Opening day (Thu).** A free first coffee for the first 100 guests.\n3. **Weekend.** A loyalty card: the 6th coffee is on us.\n\nWant a checklist for the weekend?';
  const TRIP_Q = 'What should I pack for 3 days in AlUla in December?';
  const TRIP_A = 'December in AlUla is mild by day (about 22 °C) and cold at night (down to 8 °C).\n\n**Pack**\n- Light layers and a warm jacket\n- Comfortable shoes for Hegra\n- Sunglasses, sunscreen and a hat\n- A power bank for long days out';
  const BDAY_Q = 'Write a short birthday message for my mom.';
  const BDAY_A = 'Happy birthday, Mom! 🌷\n\nThank you for every early morning, every kind word and every prayer. You make our home feel like home.\n\nI love you, today and always.';
  const MEDIA_Q = 'Update my media server containers.';
  const MEDIA_A = 'Done. All **6 containers** are updated and running:\n- Jellyfin 10.11\n- Sonarr and Radarr\n- The download client\n\nNothing else was changed.';
  const WEB_Q = 'Find three new specialty cafés in Riyadh and what people like about them.';
  const WEB_A = 'Here are three that opened this year:\n\n1. **Grain & Hearth (Al Olaya).** Single-origin pour-overs; people love the quiet upstairs.\n2. **Nakheel Roasters (Hittin).** Roasted in-house; known for the cardamom latte.\n3. **Bloom Corner (Diriyah).** A garden terrace; busy at sunset.\n\nWant opening hours for each?';
  const REPORT_Q = 'Summarize this report and explain the chart.';
  const REPORT_A = '**Q4 in short**\n- Revenue up **18%**, led by online orders\n- Costs flat, so margins grew to 24%\n- December was the best month of the year\n\n**The chart** shows sales by month: steady through October, then a sharp climb in November and December with the holiday season.';
  const AR_Q = 'خطط لي رحلة نهاية أسبوع إلى العلا';
  const AR_A = '**اليوم الأول: التاريخ والطبيعة**\n- الصباح: زيارة الحِجر، أول موقع سعودي في قائمة التراث العالمي.\n- العصر: جبل الفيل وقت الغروب.\n\n**اليوم الثاني: تجارب لا تُنسى**\n- الصباح: جولة في البلدة القديمة.\n- المساء: عشاء تحت النجوم.';

  let chart = null;
  function chartPicture() {
    if (chart) return chart;
    const c = document.createElement('canvas');
    c.width = 480; c.height = 300;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 480, 300);
    g.fillStyle = '#141414'; g.font = '600 20px Inter, sans-serif'; g.fillText('Sales by month (SAR k)', 24, 36);
    const v = [42, 45, 44, 48, 47, 50, 52, 51, 55, 57, 74, 92];
    v.forEach((x, i) => { g.fillStyle = i >= 10 ? '#e07f86' : '#22355c'; const h = x * 2.3; g.fillRect(28 + i * 37, 270 - h, 24, h); });
    chart = c.toDataURL('image/png');
    return chart;
  }

  const SCENES = [
    { dur: 3.2, frame(lt, dur) {
      hide('title'); hide('desk'); hide('phone'); hide('press');
      center(`${LOGO}${BRAND}<div class="tag">Your private AI, <b>on every device you own.</b></div>`, lt, dur);
    } },
    { dur: 6.8, frame(lt, dur) {
      hide('center'); hide('press'); curPhone = BOTH.phone;
      title('<h1>One chat. Every device.<span class="two">Any model on each.</span></h1>', lt, dur);
      const d = app('d'); const p = app('p');
      $('desk').classList.remove('dark'); $('phone').classList.remove('dark'); theme(d, false); theme(p, false);
      enter('desk', BOTH.desk, lt, dur); enter('phone', BOTH.phone, lt, dur, 60);
      const sent = lt >= 2.1;
      const q = sent ? [msg('c1', 'user', CAFE_Q)] : [];
      const a = (lt0) => (lt >= lt0 ? [reply('c2', CAFE_A, (lt - lt0) / 2.8, big, pcStats)] : []);
      show(d, { id: 'cafe', title: 'Launch plan for the café', model: big, messages: [...q, ...a(2.4)], typing: sent ? '' : typed(CAFE_Q, (lt - 0.6) / 1.4) });
      show(p, { id: 'cafe', title: 'Launch plan for the café', model: onPhone, pick: onPhone, messages: [...(lt >= 2.4 ? q : []), ...a(2.8)] });
    } },
    { dur: 5.6, sheet: true, frame(lt, dur) {
      hide('center'); hide('desk'); curPhone = PHONE;
      title('<h1>Your computer\'s big models.<span class="two">In your pocket.</span></h1><p>Encrypted, on your Wi-Fi or anywhere with Tailscale. Nothing to set up on the phone.</p>', lt, dur, { x: 140, y: 330 });
      const p = app('p');
      $('phone').classList.remove('dark'); theme(p, false);
      enter('phone', PHONE, lt, dur, 60);
      const chosen = lt >= 2.0;
      const doc = p.w.document;
      if (lt < 0.6 || chosen) {
        const open = doc.querySelector('dialog.modal');
        if (open) open.remove();
      }
      show(p, { id: 'trip', title: 'Packing for AlUla', model: chosen ? viaPc : onPhone, pick: chosen ? viaPc : onPhone,
        messages: lt >= 2.3 ? [msg('t1', 'user', TRIP_Q), ...(lt >= 2.6 ? [reply('t2', TRIP_A, (lt - 2.6) / 2.5, viaPc, { device: 'GPU', tokens: 214, ms: 7100 })] : [])] : [] });
      if (lt >= 0.6 && !chosen) {
        if (!doc.querySelector('dialog.modal')) p.openSelectSheet(p.el.modelSelect, 'Choose a model');
        const row = [...doc.querySelectorAll('dialog.modal .pick-row')].find((b) => b.textContent.trim() === 'qwen3.5:27b' && b.closest('.pick-group[aria-label*="computer" i]'));
        if (row) row.style.background = lt >= 1.55 ? 'var(--bg-active)' : '';
        press('dialog.modal .pick-group[aria-label*="computer" i] .pick-row', lt, 1.6);
      } else hide('press');
    } },
    { dur: 4.6, frame(lt, dur) {
      hide('center'); hide('desk'); hide('press'); curPhone = PHONE;
      title('<h1>Or run AI on your phone.<span class="two">No internet needed.</span></h1><div class="chipline"><span class="chip">✈️ Works offline</span><span class="chip">⚡ On the phone\'s GPU</span></div>', lt, dur, { x: 140, y: 330 });
      const p = app('p');
      $('phone').classList.add('dark'); theme(p, true);
      enter('phone', PHONE, lt, dur, 60);
      show(p, { id: 'bday', title: 'Birthday message', model: onPhone, pick: onPhone,
        messages: [msg('b1', 'user', BDAY_Q), ...(lt >= 0.7 ? [reply('b2', BDAY_A, (lt - 0.7) / 3.2, onPhone, phoneStats)] : [])] });
    } },
    { dur: 6.6, frame(lt, dur) {
      hide('center'); curPhone = BOTH.phone;
      title('<h1>Hermes Agent, in a real app.<span class="two">Allow anything risky with a tap.</span></h1>', lt, dur);
      const d = app('d'); const p = app('p');
      $('desk').classList.add('dark'); $('phone').classList.add('dark'); theme(d, true); theme(p, true);
      enter('desk', BOTH.desk, lt, dur); enter('phone', BOTH.phone, lt, dur, 60);
      const step = (emoji, label, a, b) => (lt >= a ? [{ emoji, label, status: lt >= b ? 'done' : 'running' }] : []);
      const tools = [...step('🔎', 'docker compose ps', 0.5, 1.1), ...step('⬇️', 'docker compose pull', 1.1, 1.9), ...step('🔁', 'docker compose up -d', 3.7, 4.4)];
      const approvals = lt >= 1.9 ? [{ id: 'ap', state: lt >= 3.6 ? 'once' : 'pending', title: 'Recreate the containers with the new images', description: 'The running containers stop for a few seconds.', command: 'docker compose up -d', choices: ['once', 'session', 'always', 'deny'] }] : [];
      const done = lt >= 4.5;
      const answer = msg('m2', 'assistant', done ? partial(MEDIA_A, (lt - 4.5) / 1.7) : '', { model: hermes, tools, approvals, pending: !(done && lt >= 6.2), agentStatus: lt < 1.9 ? 'Working…' : '' });
      const chat = { id: 'media', title: 'Update the media server', model: hermes, messages: [msg('m1', 'user', MEDIA_Q), ...(lt >= 0.3 ? [answer] : [])] };
      show(d, chat);
      show(p, chat);
      press('.approval-buttons .btn.primary', lt, 3.35);
    } },
    { dur: 5.0, frame(lt, dur) {
      hide('center'); hide('phone'); hide('press');
      title('<h1>It reads the web for you.<span class="two">Searches, opens pages, answers.</span></h1>', lt, dur);
      const d = app('d');
      $('desk').classList.remove('dark'); theme(d, false);
      enter('desk', DESK, lt, dur);
      const step = (emoji, label, a, b) => (lt >= a ? [{ emoji, label, status: lt >= b ? 'done' : 'running' }] : []);
      const tools = [...step('🔎', 'Searching the web: new specialty cafés Riyadh 2026', 0.5, 1.2), ...step('🌐', 'Opening timeoutriyadh.com', 1.2, 1.8), ...step('📸', 'Looking at a screenshot of the page', 1.8, 2.4)];
      const text = lt >= 2.5 ? partial(WEB_A, (lt - 2.5) / 2.2) : '';
      show(d, { id: 'web', title: 'New cafés in Riyadh', model: big, messages: [msg('w1', 'user', WEB_Q), ...(lt >= 0.3 ? [msg('w2', 'assistant', text, { model: big, tools, pending: lt < 4.7, ...(lt >= 4.7 ? { stats: pcStats } : {}) })] : [])] });
    } },
    { dur: 5.0, frame(lt, dur) {
      hide('center'); hide('phone'); hide('press');
      title('<h1>Files, PDFs and pictures.<span class="two">Read on your device.</span></h1>', lt, dur);
      const d = app('d');
      $('desk').classList.remove('dark'); theme(d, false);
      enter('desk', DESK, lt, dur);
      const user = msg('r1', 'user', REPORT_Q, { files: [{ name: 'Q4-sales-report.pdf', text: 'Q4 sales report…', size: 482000 }], images: [chartPicture()] });
      show(d, { id: 'report', title: 'Q4 report summary', model: big, scroll: lt < 1.6 ? 'top' : 'bottom',
        messages: lt >= 0.35 ? [user, ...(lt >= 0.9 ? [reply('r2', REPORT_A, (lt - 0.9) / 3.6, big, pcStats)] : [])] : [] });
    } },
    { dur: 4.4, frame(lt, dur) {
      hide('title'); hide('desk'); hide('phone'); hide('press');
      center('<h1 style="margin:0;font-size:70px;line-height:1.1;font-weight:750;letter-spacing:-.025em">Everything you\'d want.<span style="display:block;color:#f7b7a8">Nothing you wouldn\'t.</span></h1>' +
        '<div class="chipline"><span class="chip">🎙 Talk instead of typing</span><span class="chip">🔊 Replies read aloud</span><span class="chip">🧠 Memory across chats</span><span class="chip">🔌 GitHub &amp; MCP connectors</span><span class="chip">🔒 End-to-end encrypted sync</span><span class="chip">⬆️ Updates itself</span><span class="chip">🚫 No ads · No tracking</span></div>', lt, dur);
    } },
    { dur: 4.4, enter() {
      const d = app('d');
      d.S.settings.language = 'ar';
      d.applyLanguage({ redraw: false });
    }, frame(lt, dur) {
      hide('center'); hide('phone'); hide('press');
      title('<h1>In Arabic or English.<span class="two">The whole app, right to left.</span></h1>', lt, dur);
      const d = app('d');
      $('desk').classList.remove('dark'); theme(d, false);
      enter('desk', DESK, lt, dur);
      show(d, { id: 'ar', title: 'رحلة نهاية الأسبوع إلى العلا', model: big, messages: [msg('a1', 'user', AR_Q), ...(lt >= 0.5 ? [reply('a2', AR_A, (lt - 0.5) / 3.2, big, pcStats)] : [])] });
    } },
    { dur: 4.4, frame(lt, dur) {
      hide('title'); hide('desk'); hide('phone'); hide('press');
      center(`${LOGO}${BRAND}<div class="tag">Android · iPhone · Windows · macOS · Linux</div><div class="url">bandar9994.github.io</div><div class="small">Free for personal use · by Bandar Altariqi</div>`, lt, dur + 1);
    } }
  ];
  const DURATION = SCENES.reduce((n, s) => n + s.dur, 0);

  let current = -1;
  function render(t) {
    let start = 0;
    for (let i = 0; i < SCENES.length; i++) {
      const s = SCENES[i];
      if (t < start + s.dur || i === SCENES.length - 1) {
        if (i !== current) { current = i; if (s.enter) s.enter(); }
        // A list opened on the phone belongs to its own scene only.
        if (!s.sheet && apps.p) apps.p.w.document.querySelectorAll('dialog.modal').forEach((m) => m.remove());
        s.frame(t - start, s.dur);
        return;
      }
      start += s.dur;
    }
  }
  function ready() {
    return ['d', 'p'].every((id) => { try { return !!$(id).contentWindow.eval('typeof S !== "undefined" && S.settings && S.info'); } catch { return false; } });
  }
  window.Demo = { render, ready, DURATION };
})();
