// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// The sample chats in the README's pictures (run.js). setupDemo runs inside the
// app's page (page.evaluate), so it uses only what the page has: the app's own
// state (S) and drawing functions. Nothing here is a real person's data.

function setupDemo({ scene, desktop }) {
  /* global S, el, renderChat, renderSidebar, renderSelectors, updateModelButton, applyLanguage */
  const now = Date.now();
  const hour = 3600e3;
  const assistants = S.settings.assistants;
  const byName = (n) => (assistants.find((a) => a.name === n) || assistants[0]).id;
  const big = { provider: 'ollama', model: 'qwen3.5:27b' };
  const viaPc = { provider: 'computer', model: 'qwen3.5:27b' };
  const onPhone = { provider: 'onDevice', model: 'Qwen3-4B-Q4_K_M' };
  const hermes = { provider: 'hermes', model: 'hermes-agent' };
  const pcStats = { device: 'GPU', tokens: 418, ms: 13900 };
  const phoneStats = { device: 'GPU (OpenCL, Adreno 750)', engine: 'llama.cpp', tokens: 96, ms: 7400 };

  for (const id of ['ollama', 'onDevice', 'computer', 'hermes']) {
    S.settings.providers[id] = { ...(S.settings.providers[id] || {}), enabled: true };
    delete S.modelErrors[id];
  }
  S.models = desktop
    ? { ollama: ['qwen3.5:27b', 'gemma3:12b', 'llama3.2'], hermes: ['hermes-agent'] }
    : { onDevice: ['Qwen3-4B-Q4_K_M', 'google_gemma-3-1b-it-Q4_K_M'], computer: ['qwen3.5:27b', 'gemma3:12b'] };
  S.settings.memory = [
    '- Name is Sara',
    '- Works as a front-end developer in Riyadh',
    '- Prefers short, practical answers',
    '- Speaks Arabic and English',
    '- Planning a family trip to AlUla in December'
  ].join('\n');

  const msg = (role, content, extra = {}) => ({ id: Math.random().toString(36).slice(2), role, content, createdAt: now - hour, ...extra });
  const chats = {
    code: {
      title: 'Debounce a search box', assistantId: byName('Code Buddy'), model: desktop ? big : viaPc,
      messages: [
        msg('user', 'Write a debounce for a search box in JavaScript, so it doesn\'t send a request on every keystroke.'),
        msg('assistant', 'Here\'s a small `debounce` that waits until typing pauses for 300 ms:\n\n```js\nfunction debounce(fn, wait = 300) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), wait);\n  };\n}\n\nconst search = debounce((q) =>\n  fetch(`/api/search?q=${encodeURIComponent(q)}`), 300);\ninput.addEventListener(\'input\', (e) => search(e.target.value));\n```\n\nEach keystroke restarts the timer, so the request goes out only once the user stops typing.',
          { model: desktop ? big : viaPc, stats: pcStats })
      ]
    },
    trip: {
      title: 'Packing for AlUla', assistantId: byName('Assistant'), model: viaPc,
      messages: [
        msg('user', 'What should I pack for a 3-day trip to AlUla in December?'),
        msg('assistant', 'December in AlUla is mild by day (around 22 °C) and cold at night (down to 8 °C).\n\n**Clothes**\n- Light layers for the day, a warm jacket for the evening\n- Comfortable shoes for Hegra and the canyons\n\n**Also bring**\n- Sunglasses, sunscreen and a hat\n- A power bank for long days out\n- Your Hegra tour bookings\n\nWant a checklist you can tick off?',
          { model: viaPc, stats: { device: 'GPU', tokens: 214, ms: 7100 } })
      ]
    },
    cafe: {
      title: 'Launch plan for the café', assistantId: byName('Assistant'), model: desktop ? big : onPhone,
      messages: [
        msg('user', 'Help me plan the launch week for our new café.'),
        msg('assistant', '**Launch week plan**\n\n1. **Soft opening (Mon–Tue).** Invite neighbours and friends, and test the menu and the till.\n2. **Opening day (Thu).** A free first coffee for the first 100 guests.\n3. **Weekend.** A loyalty card: the 6th coffee is on us.',
          { model: big, stats: pcStats }),
        msg('user', 'Turn the weekend into a short checklist.'),
        msg('assistant', '**Weekend checklist**\n- Print 300 loyalty cards\n- Book the musician for Friday\n- Extra milk and pastries for Saturday\n- Post the menu on Thursday night',
          { model: onPhone, stats: phoneStats })
      ]
    },
    hermes: {
      title: 'Clean up my disk', assistantId: byName('Assistant'), model: hermes,
      messages: [
        msg('user', 'My disk is almost full. Find what\'s taking space and clean it up safely.')
      ]
    }
  };
  const tools = [
    { emoji: '🔎', label: 'du -sh ~/* | sort -h', status: 'done' },
    { emoji: '📂', label: 'List ~/Downloads by size', status: 'done' },
    { emoji: '🧹', label: 'Find old build caches', status: 'done' }
  ];
  const command = 'rm -rf ~/projects/*/node_modules/.cache ~/.cache/pip';
  if (scene === 'hermes-ask') {
    chats.hermes.messages.push(msg('assistant', '', {
      model: hermes, pending: true, tools,
      approvals: [{ id: 'a1', state: 'pending', title: 'Delete 14.2 GB of old build caches', description: 'They are rebuilt automatically when a project needs them.', command, choices: ['once', 'session', 'always', 'deny'] }]
    }));
  } else {
    chats.hermes.messages.push(msg('assistant', 'Done. I freed **14.2 GB**:\n- Old build caches: 11.8 GB\n- The pip cache: 2.4 GB\n\nYou now have 61 GB free.', {
      model: hermes, tools, approvals: [{ id: 'a1', state: 'once', title: 'Delete 14.2 GB of old build caches', command }]
    }));
  }
  if (scene === 'arabic') {
    chats.arabic = {
      title: 'رحلة نهاية الأسبوع إلى العلا', assistantId: byName('Assistant'), model: big,
      messages: [
        msg('user', 'خطط لي رحلة نهاية أسبوع إلى العلا'),
        msg('assistant', '**اليوم الأول: التاريخ والطبيعة**\n- الصباح: زيارة الحِجر، أول موقع سعودي في قائمة التراث العالمي.\n- العصر: جبل الفيل وقت الغروب.\n\n**اليوم الثاني: تجارب لا تُنسى**\n- الصباح: جولة في البلدة القديمة.\n- المساء: عشاء تحت النجوم.\n\nتبي أضيف لك الأماكن اللي تحتاج حجز مسبق؟', { model: big, stats: pcStats })
      ]
    };
  }

  const list = [
    ...(scene === 'arabic' ? [['arabic', 0]] : []),
    ['code', 1], ['trip', 2], ['cafe', 3], ['hermes', 5],
    ['pdf', 26, 'Summary of a PDF report'], ['email', 30, 'Email to the team'], ['gift', 150, 'Ideas for a birthday gift']
  ];
  S.chats = list.map(([id, h, title]) => ({ id, title: title || chats[id].title, updatedAt: now - h * hour }));
  for (const [id, c] of Object.entries(chats)) S.cache.set(id, { id, createdAt: now - 2 * hour, updatedAt: now - hour, ...c });

  const current = { code: 'code', trip: 'trip', 'cafe-pc': 'cafe', 'cafe-phone': 'cafe', 'hermes-ask': 'hermes', 'hermes-done': 'hermes', arabic: 'arabic' }[scene];
  S.current = current ? S.cache.get(current) : null;
  if (scene === 'arabic') {
    S.settings.language = 'ar';
    applyLanguage({ redraw: false });
  }
  renderChat();
  renderSidebar();
  renderSelectors();
  // The model in use on this device, picked from the list.
  const want = { code: desktop ? big : viaPc, trip: viaPc, 'cafe-pc': big, 'cafe-phone': onPhone, 'hermes-ask': hermes, 'hermes-done': hermes, arabic: big }[scene];
  const key = want && `${want.provider}::${want.model}`;
  if (key && [...el.modelSelect.options].some((o) => o.value === key)) {
    el.modelSelect.value = key;
    if (typeof updateModelButton === 'function') updateModelButton();
  }
  el.input.value = '';
  if (desktop) {
    // A computer's wording (the phone build says "this phone").
    el.search.placeholder = scene === 'arabic' ? el.search.placeholder : 'Search all chats (Ctrl+K)';
    el.hint.textContent = 'Enter to send · Shift+Enter for a new line · every chat is saved automatically';
  }
  const m = document.getElementById('messages');
  m.scrollTop = /^(hermes-ask|cafe-phone)$/.test(scene) ? m.scrollHeight : 0;
  // No "go to the end" button in a still picture.
  const jump = document.getElementById('jumpBtn');
  if (jump) jump.hidden = true;
}

module.exports = { setupDemo };
