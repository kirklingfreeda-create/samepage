(() => {
  const onLibrary = /\/library\/?$/.test(location.pathname) || document.querySelector('.layout .nav[data-view="history"]');
  if (!onLibrary || document.querySelector('.recommend') || document.querySelector('.post-title')) return;

  const STATE_KEY = 'samepage-space-tour-v1';
  const COMPLETE_KEY = 'samepage-space-tour-complete-v1';
  const DISMISS_KEY = 'samepage-space-tour-dismissed-v1';
  const PENDING_KEY = 'samepage-space-tour-pending-v1';
  const READING_COMPLETE_KEY = 'samepage-full-tour-complete-v1';
  const PROMPT_1 = '这些随记里，哪一句最像今天的心情？';
  const PROMPT_2 = '帮我按时间线写成一篇短一点的日记。';
  const params = new URLSearchParams(location.search);
  const force = params.get('spaceTour') === '1' || params.get('tour') === 'space';
  const stepsTotal = 11;

  const readState = () => {
    try { return JSON.parse(sessionStorage.getItem(STATE_KEY) || 'null'); } catch { return null; }
  };
  const writeState = () => {
    try { sessionStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* Tour still works for this page view. */ }
  };
  const clearState = () => {
    try { sessionStorage.removeItem(STATE_KEY); } catch { /* Ignore disabled storage. */ }
  };
  const clearPending = () => {
    try { sessionStorage.removeItem(PENDING_KEY); } catch { /* Ignore disabled storage. */ }
  };

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'sp-tour-launcher';
  launcher.setAttribute('aria-label', '从即聊即记开始完整功能引导');
  launcher.title = '从即聊即记开始，再衔接到书友空间';
  launcher.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.25a8.75 8.75 0 1 0 8.75 8.75A8.76 8.76 0 0 0 12 3.25Zm0 15.6a6.85 6.85 0 1 1 6.85-6.85A6.86 6.86 0 0 1 12 18.85Zm-.05-10.9a2.55 2.55 0 0 0-2.57 2.43h1.9a.67.67 0 1 1 1.34.02c0 .42-.24.65-.76 1.02-.7.5-1.21 1.1-1.21 2.13v.35h1.9v-.28c0-.53.19-.78.74-1.19.62-.46 1.23-1.05 1.23-2.04a2.5 2.5 0 0 0-2.57-2.44Zm-.01 7.1a1.05 1.05 0 1 0 0 2.1 1.05 1.05 0 0 0 0-2.1Z"/></svg><span>完整引导</span>';
  launcher.addEventListener('click', () => {
    try {
      localStorage.removeItem(READING_COMPLETE_KEY);
      localStorage.removeItem('samepage-full-tour-dismissed-v1');
      localStorage.removeItem(COMPLETE_KEY);
      localStorage.removeItem(DISMISS_KEY);
      sessionStorage.removeItem('samepage-full-tour-v1');
      sessionStorage.removeItem(STATE_KEY);
      sessionStorage.removeItem(PENDING_KEY);
    } catch { /* Restart still navigates to the plaza tour. */ }
    location.href = '/?tour=1';
  });
  document.body.append(launcher);

  let pending = false;
  try { pending = sessionStorage.getItem(PENDING_KEY) === '1'; } catch { pending = false; }
  if (force) {
    try {
      localStorage.removeItem(COMPLETE_KEY);
      localStorage.removeItem(DISMISS_KEY);
    } catch { /* Ignore disabled storage. */ }
    clearState();
    clearPending();
    pending = true;
    params.delete('spaceTour');
    params.delete('tour');
    const next = `${location.pathname}${params.toString() ? `?${params}` : ''}${location.hash || ''}`;
    history.replaceState(history.state, '', next);
  }

  let state = readState();
  if (!state?.active) {
    let dismissed = false;
    try { dismissed = localStorage.getItem(COMPLETE_KEY) === '1' || localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* First-run tour. */ }
    if (!pending && dismissed) {
      launcher.hidden = false;
      return;
    }
    if (!pending && !force) {
      launcher.hidden = false;
      return;
    }
    state = { active: true, step: 0, sub: 0, recording: params.get('record') === '1' };
    writeState();
    clearPending();
  }
  launcher.hidden = true;
  document.body.classList.toggle('sp-tour-recording', !!state.recording);

  const card = document.createElement('aside');
  card.className = 'sp-tour-card';
  card.setAttribute('aria-label', '书友空间功能引导');
  card.setAttribute('aria-live', 'polite');
  card.setAttribute('role', 'region');
  const progress = document.createElement('span');
  progress.className = 'sp-tour-progress';
  const title = document.createElement('strong');
  title.className = 'sp-tour-title';
  const copy = document.createElement('p');
  copy.className = 'sp-tour-copy';
  const actions = document.createElement('div');
  actions.className = 'sp-tour-actions';
  const skipButton = document.createElement('button');
  skipButton.type = 'button';
  skipButton.className = 'sp-tour-skip';
  skipButton.textContent = '跳过本项';
  const endButton = document.createElement('button');
  endButton.type = 'button';
  endButton.className = 'sp-tour-end';
  endButton.textContent = '结束引导';
  const exampleButton = document.createElement('button');
  exampleButton.type = 'button';
  exampleButton.className = 'sp-tour-example';
  exampleButton.textContent = '填入示例';
  actions.append(exampleButton, skipButton, endButton);
  card.append(progress, title, copy, actions);
  const cursor = document.createElement('span');
  cursor.className = 'sp-tour-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M5 2.5c1.1 0 2 .9 2 2v11.2l1.2-1.4c.8-.9 2.2-1 3.1-.2l.4.4.6-.4c1-.7 2.3-.4 3 .5l.3.5.5-.2c1.1-.5 2.4 0 2.8 1.2l2.2 6.1c1.4 4-1 7.8-5.3 8.7l-1.7.4c-3.2.7-6.5-.5-8.5-3.1L2.2 22c-.7-.9-.5-2.2.4-2.9.8-.6 1.9-.5 2.5.2V4.5c0-1.1.9-2 1.9-2Z" fill="#fff" stroke="#124f9b" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  document.body.append(card, cursor);

  let currentTarget = null;
  let intervalId = 0;
  let bodyObserver = null;
  let renderFrame = 0;

  const currentView = () => {
    if (document.querySelector('.desktop-chat')) return 'work';
    if (document.querySelector('.desktop-journal')) return 'editor';
    if (document.querySelector('.browse-content')) return 'history';
    if (document.querySelector('.library-content')) return 'library';
    return 'unknown';
  };
  const choosing = () => !!document.querySelector('[data-action="confirm-selection"], [data-action="skip-selection"]');
  const noteBoxes = () => [...document.querySelectorAll('[data-material]:not(:disabled), [data-note]:not(:disabled)')];
  const checkedNotes = () => noteBoxes().filter((node) => node.checked);
  const userBubbles = () => [...document.querySelectorAll('#chat .msg.user')];
  const hasDraft = () => !!document.querySelector('.journal-draft-pane:not([hidden]) .draft-body, .journal-draft-preview');

  const fillPrompt = (text) => {
    const input = document.getElementById('message');
    if (!input || input.disabled) return false;
    input.focus({ preventScroll: true });
    if (!input.value.trim()) {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  };
  const archiveChat = () => document.querySelector('.browse-content [data-archive-chat]:not([data-archive-quote])');
  const archiveModal = () => document.querySelector('dialog.archive-chat-dialog[open]');
  const articleDetailClose = () => document.querySelector('#overlay:not(.hidden) [data-action="detail-back"]');

  const copyForStep = () => {
    const step = state.step;
    const sub = state.sub || 0;
    if (step === 0) return ['欢迎来到书友空间', '前面「即聊即记」记下的内容会汇到这里。接下来走完浏览库、日记库和整理对话。'];
    if (step === 1) return ['打开浏览库', '点左侧「浏览库」，回看打开过的文章与关联随记。'];
    if (step === 2) {
      if (currentView() !== 'history') return ['先打开浏览库', '点左侧「浏览库」。'];
      if (sub === 1) return ['回到浏览库', '看完原文或原对话后，点「返回记录」继续。'];
      if (archiveChat()) return ['回看完整阅读对话', '点文章卡片上的「查看原对话」，或从原文引用「定位对话位置」。看完后返回记录。'];
      return ['回看一篇阅读记录', '有记录时可点开文章。空库时可跳过，进入日记库看看如何开始整理。'];
    }
    if (step === 3) return ['切换到日记库', '点左侧「日记库」。日历、随记和日记都在这里。'];
    if (step === 4) {
      if (currentView() !== 'library') return ['打开日记库', '点左侧「日记库」。'];
      return ['和书友开始整理', '点「和书友聊聊」或「整理这一天」，进入整理对话。'];
    }
    if (step === 5) {
      if (currentView() !== 'work') return ['进入整理对话', '在日记库点「和书友聊聊」。'];
      if (!noteBoxes().length) return ['先开始整理对话', '这一天没有可选随记。可切换「全部历史」，也可以点「不选随记，直接聊」。'];
      if (sub === 0) return ['勾选随记素材', '按文章浏览随记。可以单选、全选当前文章，或切换「全部历史」找素材。'];
      return ['确认开始整理', '点「用这 N 条开始整理」。也可以「不选随记，直接聊」。'];
    }
    if (step === 6) {
      if (currentView() !== 'work' || choosing()) return ['先确认随记', '勾选随记后点「用这 N 条开始整理」，再来对话。'];
      if (sub === 0) return ['说一句今天的感受', '自己输入，或点「填入示例」，再发送。'];
      return ['告诉书友你想怎样整理', '可以聊聊语气、篇幅或顺序。输入自己的要求，或填入第二句示例。'];
    }
    if (step === 7) {
      if (currentView() !== 'work') return ['回到整理页', '继续点右上角「整理成日记」。'];
      return ['整理成日记', '点右上角「整理成日记」。书友会根据素材和刚才两句话生成草稿。'];
    }
    if (step === 8) {
      if (currentView() !== 'work') return ['回到整理页', '草稿出来后，先体验原文入口。'];
      if (!hasDraft()) return ['等待草稿出现', '生成后右侧会出现日记草稿，再体验「展开原文」。'];
      return ['展开原文对照草稿', '点「展开原文」，右侧可并排查看原文和草稿。没有可用原文时，可以跳过这一步。'];
    }
    if (step === 9) {
      if (currentView() !== 'work') return ['回到整理页', '回到对话后点「保存到日记库」。'];
      if (!hasDraft()) return ['先生成草稿', '点「整理成日记」生成草稿，再保存。'];
      return ['保存到日记库', '草稿满意后，点「保存到日记库」。确认后才会真正写入。'];
    }
    if (step === 10) {
      if (document.querySelector('[data-action="detail-back"], .ticket-close, [data-action="download-share"]')) {
        return ['阅读纪念卡', '保存成功会弹出纪念卡。可保存图片，或点关闭继续。之后也可从日记回到「随聊随记」。'];
      }
      return ['保存后的日记', '日记已写入日记库。需要时仍可从整理页或原文回到「随聊随记」共读。'];
    }
    return ['完整旅程体验完成', '你已经从「即聊即记」走到「书友空间」：选随记、聊两句、整理成日记，再熟悉原文与纪念卡。'];
  };

  const queryTarget = () => {
    const step = state.step;
    const sub = state.sub || 0;
    if (step === 0) return null;
    if (step === 1) return document.querySelector('.nav[data-view="history"]');
    if (step === 2) {
      if (currentView() !== 'history') return document.querySelector('.nav[data-view="history"]');
      if (sub === 1) return archiveModal()?.querySelector('[data-archive-close]') || articleDetailClose();
      return archiveChat() || document.querySelector('.browse-content .archive-title, .browse-content .item, .browse-content h1');
    }
    if (step === 3) return document.querySelector('.nav[data-view="library"]');
    if (step === 4) {
      if (currentView() !== 'library') return document.querySelector('.nav[data-view="library"]');
      return document.getElementById('hero-start') || document.querySelector('[data-action="start"]') || document.querySelector('.ai-hero .primary');
    }
    if (step === 5) {
      if (currentView() !== 'work') return document.getElementById('hero-start') || document.querySelector('[data-action="start"]');
      if (sub === 0) return noteBoxes()[0] || document.querySelector('[data-action="skip-selection"], .materials');
      return document.querySelector('[data-action="confirm-selection"]') || document.getElementById('material-confirm') || document.querySelector('[data-action="skip-selection"]');
    }
    if (step === 6) {
      if (choosing()) return document.querySelector('[data-action="confirm-selection"]') || document.getElementById('material-confirm');
      if (sub === 0) return document.querySelector('[data-action="send"]') || document.getElementById('message');
      return document.querySelector('[data-action="send"]') || document.getElementById('message');
    }
    if (step === 7) return document.querySelector('[data-action="generate"]');
    if (step === 8) {
      if (!hasDraft()) return document.querySelector('[data-action="generate"]');
      return document.querySelector('[data-action="toggle-source"]') || document.querySelector('[data-action="preview-excerpt"]') || document.querySelector('[data-action="open-source"]');
    }
    if (step === 9) {
      if (!hasDraft()) return document.querySelector('[data-action="generate"]');
      return document.querySelector('.journal-draft-pane [data-action="save"], .journal-draft-preview [data-action="edit-draft"], [data-action="save"]');
    }
    if (step === 10) {
      return document.querySelector('[data-action="download-share"]')
        || document.querySelector('[data-action="detail-back"], .ticket-close')
        || document.querySelector('[data-action="mode-note"], [data-action="return-article"]')
        || document.querySelector('.directory-entry.is-active, .directory-entry[aria-pressed="true"]')
        || document.querySelector('.brand');
    }
    return document.querySelector('.brand');
  };

  const isVisible = (node) => !!node && node.isConnected && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden' && !node.closest('[hidden]');

  const place = () => {
    if (!card.isConnected) return;
    // Soft auto-progress when DOM already satisfies the step.
    if (state.step === 5 && state.sub === 0 && currentView() === 'work' && checkedNotes().length) {
      state.sub = 1;
      writeState();
    }
    if (state.step === 5 && currentView() === 'work' && !choosing()) {
      state.step = 6;
      state.sub = 0;
      writeState();
    }
    if (state.step === 6 && state.sub === 0 && userBubbles().length >= 1) {
      state.sub = 1;
      writeState();
    }
    if (state.step === 6 && state.sub === 1 && userBubbles().length >= 2) {
      state.step = 7;
      state.sub = 0;
      writeState();
    }
    // If draft already exists (e.g. user clicked 整理成日记 early), catch up.
    if (state.step === 6 && hasDraft()) {
      state.step = 8;
      state.sub = 0;
      writeState();
    }
    if (state.step === 7 && hasDraft()) {
      state.step = 8;
      state.sub = 0;
      writeState();
    }
    // Save leaves work view — move on once memorial card appears.
    if (state.step === 9 && document.querySelector('[data-action="download-share"], .ticket-close, [aria-label="阅读纪念卡"], canvas#share-canvas')) {
      state.step = 10;
      state.sub = 0;
      writeState();
    }

    const previousTarget = currentTarget;
    currentTarget = queryTarget();
    if (currentTarget !== previousTarget) previousTarget?.classList.remove('sp-tour-target');
    const [heading, message] = copyForStep();
    const isComplete = state.step >= stepsTotal;
    const progressLabel = isComplete ? '书友空间 · 已完成' : `书友空间 · ${state.step + 1} / ${stepsTotal}`;
    if (progress.textContent !== progressLabel) progress.textContent = progressLabel;
    if (title.textContent !== heading) title.textContent = heading;
    if (copy.textContent !== message) copy.textContent = message;
    card.dataset.step = String(state.step);
    card.dataset.sub = String(state.sub || 0);
    exampleButton.hidden = !(state.step === 6 && currentView() === 'work' && !choosing());
    skipButton.hidden = false;
    skipButton.textContent = isComplete ? '从即聊即记再来一次' : state.step === 0 ? '开始体验' : '跳过本项';
    endButton.textContent = isComplete ? '完成' : '结束引导';

    if (isVisible(currentTarget)) {
      if (currentTarget !== previousTarget && !document.activeElement?.matches('input, textarea, [contenteditable="true"]')) {
        currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      }
      currentTarget.classList.add('sp-tour-target');
      const rect = currentTarget.getBoundingClientRect();
      cursor.hidden = false;
      cursor.style.left = `${Math.max(8, Math.min(innerWidth - 36, rect.left + Math.min(rect.width * 0.72, rect.width - 12)))}px`;
      cursor.style.top = `${Math.max(8, Math.min(innerHeight - 40, rect.top + Math.min(rect.height * 0.55, 34)))}px`;
      card.classList.remove('sp-tour-centered');
      const box = card.getBoundingClientRect();
      const clampLeft = (value) => Math.max(12, Math.min(innerWidth - box.width - 12, value));
      const clampTop = (value) => Math.max(12, Math.min(innerHeight - box.height - 12, value));
      const centerLeft = clampLeft(rect.left + rect.width / 2 - box.width / 2);
      let top = rect.bottom + 16;
      if (top + box.height > innerHeight - 12) top = rect.top - box.height - 16;
      card.style.left = `${centerLeft}px`;
      card.style.top = `${clampTop(Math.max(12, top))}px`;
    } else {
      cursor.hidden = true;
      card.classList.add('sp-tour-centered');
      card.style.left = `${Math.max(12, (innerWidth - Math.min(360, innerWidth - 24)) / 2)}px`;
      card.style.top = `${Math.max(84, Math.min(innerHeight - card.offsetHeight - 20, innerHeight * 0.28))}px`;
    }
  };

  const render = () => {
    if (renderFrame || !card.isConnected) return;
    renderFrame = requestAnimationFrame(() => { renderFrame = 0; place(); });
  };
  const advance = () => {
    state.step += 1;
    state.sub = 0;
    writeState();
    render();
  };
  const finish = (markComplete = false) => {
    try {
      if (markComplete) {
        localStorage.setItem(COMPLETE_KEY, '1');
        localStorage.removeItem(DISMISS_KEY);
      } else {
        localStorage.setItem(DISMISS_KEY, '1');
      }
    } catch { /* Ignore disabled storage. */ }
    state.active = false;
    state.step = -1;
    document.body.classList.remove('sp-tour-recording');
    clearState();
    clearPending();
    currentTarget?.classList.remove('sp-tour-target');
    if (intervalId) clearInterval(intervalId);
    bodyObserver?.disconnect();
    card.remove();
    cursor.remove();
    launcher.hidden = false;
  };

  skipButton.addEventListener('click', () => {
    if (state.step >= stepsTotal) {
      location.href = `/?tour=1${state.recording ? '&record=1' : ''}`;
      return;
    }
    advance();
  });
  exampleButton.addEventListener('click', () => fillPrompt(state.sub === 0 ? PROMPT_1 : PROMPT_2));
  endButton.addEventListener('click', () => {
    finish(state.step >= stepsTotal);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && card.isConnected && card.contains(document.activeElement)) finish(false);
  });

  document.addEventListener('click', (event) => {
    if (!state.active) return;
    if (event.target.closest('.sp-tour-card, .sp-tour-launcher, .sp-tour-actions')) return;
    const historyNav = event.target.closest('.nav[data-view="history"]');
    const libraryNav = event.target.closest('.nav[data-view="library"]');
    const start = event.target.closest('#hero-start, [data-action="start"]');
    const selectAll = event.target.closest('[data-action="select-all"], [data-action="material-all"]');
    const confirm = event.target.closest('[data-action="confirm-selection"], #material-confirm');
    const skipSel = event.target.closest('[data-action="skip-selection"]');
    const send = event.target.closest('[data-action="send"]');
    const generate = event.target.closest('[data-action="generate"]');
    const save = event.target.closest('[data-action="save"]');
    const original = event.target.closest('[data-action="toggle-source"], [data-action="preview-excerpt"], [data-action="open-source"]');
    const companion = event.target.closest('[data-action="mode-note"], [data-action="return-article"]');
    const browseItem = event.target.closest('.browse-content .archive-title, .browse-content .item, .browse-content [data-archive-chat]');
    const brand = event.target.closest('.brand, .nav-label');
    const noteChoice = event.target.closest('[data-archive-select], [data-material], [data-note], .note-choice');

    if (state.step === 0 && (brand || historyNav || libraryNav)) { advance(); return; }
    if (state.step === 1 && historyNav) { advance(); return; }
    if (state.step === 2) {
      if (historyNav) { render(); return; }
      if (browseItem) { state.sub = 1; writeState(); render(); }
      else if (state.sub === 1 && event.target.closest('#overlay [data-action="detail-back"]')) advance();
      return;
    }
    if (state.step === 3 && libraryNav) { advance(); return; }
    if (state.step === 4) {
      if (libraryNav) { render(); return; }
      if (start) {
        advance();
        setTimeout(render, 400);
      }
      return;
    }
    if (state.step === 5) {
      if (start) { setTimeout(render, 400); return; }
      if (state.sub === 0 && (noteChoice || selectAll)) {
        setTimeout(() => {
          if (checkedNotes().length) {
            state.sub = 1;
            writeState();
            render();
          }
        }, 30);
        return;
      }
      if (confirm || skipSel) render();
      return;
    }
    if (state.step === 6) {
      if (confirm || skipSel || send) render();
      return;
    }
    if (state.step === 7 && generate) {
      setTimeout(render, 500);
      return;
    }
    if (state.step === 8 && (original || generate)) {
      if (original) advance();
      else setTimeout(render, 400);
      return;
    }
    if (state.step === 9 && (save || generate || hasDraft())) {
      if (save) {
        // Wait for samepage:space-journal-saved / editor+纪念卡 to appear.
        setTimeout(render, 400);
      } else render();
      return;
    }
    if (state.step === 10) {
      const closeShare = event.target.closest('[data-action="detail-back"], .ticket-close, [data-action="download-share"]');
      if (closeShare || companion) advance();
    }
  }, true);

  document.addEventListener('change', (event) => {
    if (!state.active || state.step !== 5 || state.sub !== 0) return;
    if (!event.target.matches?.('[data-material], [data-note]')) return;
    if (checkedNotes().length) {
      state.sub = 1;
      writeState();
      render();
    }
  }, true);

  document.addEventListener('samepage:space-journal-generated', () => {
    if (state.step === 7) {
      state.step = 8;
      state.sub = 0;
      writeState();
      render();
    }
  });
  document.addEventListener('samepage:space-journal-saved', () => {
    if (state.step >= 8 && state.step <= 9) {
      state.step = 10;
      state.sub = 0;
      writeState();
      render();
    }
  });

  document.addEventListener('close', (event) => {
    if (state.step === 2 && state.sub === 1 && event.target.matches?.('dialog.archive-chat-dialog')) advance();
  }, true);
  window.addEventListener('resize', render, { passive: true });
  window.addEventListener('scroll', render, { passive: true });
  bodyObserver = new MutationObserver((changes) => {
    if (changes.some(({target}) => !card.contains(target) && target !== cursor)) render();
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });
  intervalId = setInterval(() => {
    if (card.isConnected) render();
  }, 700);
  render();
})();
