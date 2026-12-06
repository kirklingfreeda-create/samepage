(() => {
  const article = '如何提升身上能量？';
  const original = '我做的每件事都是“对”的，都是为了提升自己，为什么反而越来越累，像一块一直在放电的电池？';
  const example = '这句让我想到，休息时我也总觉得自己该做点什么。';
  const reply = '也许你累的地方，不只是事情太多，而是连休息也变成了待办。读到这句时，你最想给自己留出怎样的一小段空白？';
  const closing = '我想试着给今天留十分钟空白，不要求这十分钟有什么成果。';
  const chapters = ['阅读划线', '和书友聊', '回看记录', '整理日记', '保存分享'];
  const state = { step: 0, unlocked: 0 };
  const stage = document.querySelector('#stage');
  const cue = document.querySelector('#cue');
  const dialog = document.querySelector('#detail');
  const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
  const button = (action, label, style = 'primary', enabled = true) => `<button class="${style}" type="button" data-action="${action}"${enabled ? '' : ' disabled'}>${label}</button>`;
  const reset = () => Object.assign(state, { step: 0, unlocked: 0, selecting: false, marked: false, typed: '', sent: '', viewed: false,
    checks: [false, false], organizing: false, draftReady: false, journalTitle: '给自己留十分钟空白', journalText: '', saved: null, complete: false });
  const count = () => state.checks.filter(Boolean).length;
  const canContinue = () => [state.marked, Boolean(state.sent), state.viewed, state.draftReady, Boolean(state.saved) && !state.complete][state.step];
  const bubble = (name, text, classes = '') => `<div class="bubble ${classes}"><small>${name}</small>${safe(text)}</div>`;
  const companion = () => `<div class="panel-heading"><span class="avatar" aria-hidden="true">S</span><div><strong>SamePage 书友</strong><p>陪伴阅读浮窗</p></div></div>
    <div class="tabs"><strong>即聊即记</strong><span>浏览</span><span>日记</span></div>`;

  function articleView() {
    const writing = state.step === 1;
    const markControls = state.marked
      ? '<span class="hint">已高亮并记入随记</span>'
      : button('choose-quote', '选择这句话', 'secondary') + button('mark', '高亮并记下', 'primary', state.selecting);
    const composer = state.sent ? '' : `<form class="compose" id="demo-chat">
      <span class="source-chip">引用原文 · ${safe(original)}</span>
      <textarea id="chat-input" aria-label="给书友发送消息" placeholder="说说你读到这里的感受…" maxlength="280">${safe(state.typed)}</textarea>
      <div class="compose-actions">${button('example', '填入示例', 'link')}<button type="submit" class="primary" ${state.typed.trim() ? '' : 'disabled'}>发送</button></div>
    </form>`;
    return `<article class="article"><span class="page-tag">本地演示专栏</span><h2>${article}</h2><p class="byline">SamePage 演示文章</p>
      <p class="body-copy">一个朋友约我喝茶。他是我认识的人里最自律的一类，五点起床，跑步、读书、复盘，日程表精确到分钟。</p>
      <p class="body-copy">可那天他坐在对面，整个人像被抽干了的海绵。他说：</p>
      <blockquote id="sample-quote" class="quote ${state.marked ? 'marked' : state.selecting ? 'active' : ''}" ${writing ? '' : 'tabindex="0" aria-label="可选择的原文"'}>${original}</blockquote>
      <p class="body-copy">我给他续上一杯茶，问了一个问题：这张日程表里，有没有一件事是你做了以后觉得更有力气的？</p>
      <div class="article-actions">${writing ? '<span class="hint">当前引用会跟随这次阅读对话</span>' : markControls}</div></article>
      <aside class="panel" aria-label="书友浮窗">${companion()}
      <div class="messages">${bubble('书友', writing ? '这句话让我停了一下。你读到这里时，想到了什么？' : '嗨，我是你的阅读书友。遇到想留下的话，可以划下来，也可以和我聊聊。')}
      ${state.sent && writing ? bubble('我', state.sent, 'user') + bubble('书友', reply) : ''}</div>
      ${writing ? composer : '<div class="panel-note">高亮原文后，它会和这篇文章一起保存在阅读记录里。</div>'}</aside>`;
  }

  const sidenav = view => `<aside class="sidenav" aria-label="我的阅读空间"><span class="nav-caption">我的阅读空间</span>
    ${view === 'history' ? '<strong>浏览库</strong><span>日记库</span>' : '<span>浏览库</span><strong>日记库</strong>'}</aside>`;

  function historyView() {
    return `${sidenav('history')}<section class="screen"><div class="screen-header"><div><span class="page-tag">我的阅读空间</span><h2>浏览库</h2><p>回看读过的文章、划下的原句和当时聊过的话。</p></div></div>
      <article class="record"><div class="record-top"><div><h3>${article}</h3><small>演示文章 · 今天读过 · 1 条原文引用</small></div>
      ${button('original-chat', '查看原对话', 'secondary')}</div>
      <div class="excerpts"><div class="excerpt"><div><small>原文引用</small>${original}</div>${button('locate-chat', '定位对话位置', 'link')}</div>
      <div class="excerpt"><div><small>我的阅读想法</small>${safe(state.sent || example)}</div></div></div></article>
      <div class="empty-note">原对话按这篇文章保存，可以回看完整上下文。</div></section>`;
  }

  function materialView() {
    const material = (id, category, text) => `<label class="material"><input type="checkbox" data-material="${id}" ${state.checks[id] ? 'checked' : ''} ${state.organizing ? 'disabled' : ''}>
      <span><small>${category}</small>${safe(text)}</span></label>`;
    return `${sidenav('journal')}<section class="screen"><div class="screen-header"><div><span class="page-tag">日记库 / 整理素材</span><h2>整理这次阅读</h2><p>只把你勾选的内容带入这次整理。</p></div></div>
      <div class="workspace"><section><h3>选择随记</h3><p class="hint">${article}</p>${material(0,'原文引用',original)}${material(1,'我的阅读想法',state.sent || example)}
      ${state.organizing ? `<p class="hint">已加入 ${count()} 条素材</p>` : button('organize', `用这 ${count()} 条开始整理`, 'primary', count() > 0)}</section>
      <section aria-label="整理对话">${companion()}${state.organizing ? `<div class="messages">${bubble('书友', '素材已经备好。我们可以先留下一份草稿，再慢慢改成你的话。')}</div>
      ${state.draftReady ? '<div class="empty-note">草稿已生成。下一步可以修改并保存。</div>' : button('generate', '整理成日记')}` : '<p>先选随记，再和书友整理。</p>'}</section></div></section>`;
  }

  function journalView() {
    const saved = state.saved;
    return `${sidenav('journal')}<section class="screen"><div class="screen-header"><div><span class="page-tag">日记库 / 日记草稿</span><h2>${saved ? '今天的日记已保存' : '编辑并保存日记'}</h2><p>草稿可以修改，确认后才会出现在演示日记库。</p></div></div>
      <div class="editor-grid"><form id="journal-form" class="editor"><h3>我的日记</h3>
      <label>标题<input name="journal-title" aria-label="日记标题" value="${safe(state.journalTitle)}" maxlength="50" required></label>
      <label>正文<textarea name="journal-text" aria-label="日记正文" maxlength="600" required>${safe(state.journalText)}</textarea></label>
      <button type="submit" class="primary" ${state.journalTitle.trim() && state.journalText.trim() ? '' : 'disabled'}>${saved ? '更新日记' : '保存到日记库'}</button></form>
      <aside class="saved-pane"><h3>阅读纪念卡</h3>${saved ? `<div class="bookmark"><small class="eyebrow">SamePage · 阅读纪念</small><h3>${safe(saved.title)}</h3><p>${safe(saved.text)}</p></div>${button('download', '下载纪念卡', 'secondary')}` : '<div class="empty-note">保存日记后，即可预览和下载纪念卡。</div>'}</aside></div></section>`;
  }

  function guidance() {
    switch (state.step) {
      case 0: return state.marked ? ['这句话已经记下', '进入下一步，试着和书友说句感受。'] : state.selecting ? ['高亮并记下', '点「高亮并记下」，把这句原文收进随记。'] : ['从一句原文开始', '拖选蓝色引用框里的句子，或点「选择这句话」。'];
      case 1: return state.sent ? ['书友已回复', '进入浏览库，回看这篇文章和刚才的对话。'] : ['聊一句读后感', '写一句话并发送。录屏时也可以点「填入示例」。'];
      case 2: return state.viewed ? ['找到当时的阅读对话', '关闭对话后，点下一步，拿这条随记整理日记。'] : ['查看原对话', '在文章卡片上点「查看原对话」；也可从原文直接定位消息。'];
      case 3: return state.draftReady ? ['草稿已准备好', '下一步可以把草稿改成自己的表达，再保存。'] : state.organizing ? ['整理成日记', '点「整理成日记」，把选中的随记收成一份草稿。'] : ['挑选这次的整理素材', '勾选原文或想法，再点「用这几条开始整理」。'];
      default: return state.complete ? ['你已走完一次从读到记', '可以下载纪念卡，或点「从头开始」重录。'] : state.saved ? ['日记已保存', '可以下载纪念卡，再点「完成引导」收尾。'] : ['确认自己的日记', '改改标题或正文，再点「保存到日记库」。'];
    }
  }

  function render() {
    document.querySelector('#chapters').innerHTML = chapters.map((label, step) => `<button type="button" class="chapter" data-step="${step}" ${step === state.step ? 'aria-current="step"' : ''} ${step > state.unlocked ? 'disabled' : ''}><span class="index">0${step+1}</span>${label}</button>`).join('');
    stage.className = `stage ${state.step < 2 ? 'reader-stage' : 'library-stage'}`;
    stage.innerHTML = state.step < 2 ? articleView() : [historyView, materialView, journalView][state.step - 2]();
    const [title, text] = guidance();
    cue.innerHTML = `<span class="cue-count">0${state.step + 1} / 05</span><div><strong${state.step === 0 && !state.marked && !state.selecting ? ' role="heading" aria-level="2"' : ''}>${title}</strong><p>${text}</p></div>`;
    document.querySelector('[data-action="previous"]').disabled = state.step === 0;
    const next = document.querySelector('[data-action="next"]');
    next.disabled = !canContinue();
    next.textContent = state.complete ? '已完成' : state.step === chapters.length - 1 ? '完成引导' : '下一步';
  }

  function go(step) {
    if (step < 0 || step > state.unlocked || step === state.step) return;
    state.step = step;
    render();
    const heading = stage.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function showChat(locate) {
    state.viewed = true;
    render();
    document.querySelector('#detail-title').textContent = locate ? '定位对话位置' : '原始阅读对话';
    document.querySelector('#detail-body').innerHTML = `<p>${article} · 今天的阅读会话</p><div class="messages">
      ${bubble('书友', '这句话让我停了一下。你读到这里时，想到了什么？')}
      ${bubble('我', state.sent, locate ? 'user target' : 'user')}${bubble('书友', reply)}</div>`;
    dialog.dataset.returnAction = locate ? 'locate-chat' : 'original-chat';
    dialog.showModal();
    if (locate) dialog.querySelector('.target')?.scrollIntoView({ block: 'nearest' });
  }

  function downloadBookmark() {
    if (!state.saved) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720; canvas.height = 940;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#eaf2ff'; ctx.fillRect(0, 0, 720, 940);
    ctx.fillStyle = '#175fd3'; ctx.fillRect(55, 55, 610, 7);
    ctx.font = 'bold 27px Microsoft YaHei'; ctx.fillText('SamePage · 阅读纪念', 62, 115);
    const write = (text, top, size, leading, rows) => {
      let y = top;
      for (const paragraph of text.split('\n')) {
        let line = '';
        for (const character of paragraph) {
          if (ctx.measureText(line + character).width > 588) {
            if (!rows--) return y;
            ctx.fillText(line, 62, y); y += leading; line = '';
          }
          line += character;
        }
        if (!rows--) return y;
        ctx.fillText(line, 62, y); y += leading;
      }
      return y + size;
    };
    ctx.fillStyle = '#163a66'; ctx.font = 'bold 46px Microsoft YaHei';
    const bodyTop = write(state.saved.title, 215, 46, 63, 3) + 33;
    ctx.font = '27px Microsoft YaHei'; write(state.saved.text, bodyTop, 27, 43, 11);
    ctx.font = '22px Microsoft YaHei'; ctx.fillText('从读到记 · 新手引导演示', 62, 873);
    const link = document.createElement('a');
    link.download = 'SamePage-阅读纪念卡.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  const announce = text => { document.querySelector('#announcement').textContent = text; };
  const actions = {
    reset() { reset(); render(); announce('引导已从头开始'); },
    async fullscreen() {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
      catch { announce('当前浏览器没有开启网页全屏'); }
    },
    previous() { go(state.step - 1); },
    next() {
      if (!canContinue()) return;
      if (state.step === chapters.length - 1) { state.complete = true; render(); announce('新手引导已完成'); return; }
      state.unlocked = Math.max(state.unlocked, state.step + 1);
      go(state.step + 1);
    },
    'choose-quote'() { if (!state.marked) { state.selecting = true; render(); } },
    mark() { if (state.selecting) { state.marked = true; render(); announce('高亮已保存'); } },
    example() {
      state.typed = example;
      const input = document.querySelector('#chat-input');
      input.value = example;
      input.form.querySelector('[type="submit"]').disabled = false;
      input.focus();
    },
    'original-chat'() { showChat(false); },
    'locate-chat'() { showChat(true); },
    organize() { if (count()) { state.organizing = true; render(); } },
    generate() {
      if (!state.organizing) return;
      const parts = [];
      if (state.checks[0]) parts.push('今天读到那句“像一块一直在放电的电池”，读到这里我停了一下。');
      if (state.checks[1]) parts.push(`我当时记下的想法是「${state.sent}」。`);
      state.journalText = [...parts, closing].join('\n\n');
      state.draftReady = true;
      render(); announce('日记草稿已生成');
    },
    download: downloadBookmark,
  };

  document.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control || control.disabled) return;
    if (control.dataset.step !== undefined) go(Number(control.dataset.step));
    else actions[control.dataset.action]?.();
  });
  stage.addEventListener('pointerup', event => {
    if (state.step !== 0 || state.marked || !event.target.closest('#sample-quote')) return;
    const selection = window.getSelection();
    const quote = document.querySelector('#sample-quote');
    if (selection && !selection.isCollapsed && quote.contains(selection.anchorNode) && quote.contains(selection.focusNode)) actions['choose-quote']();
  });
  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, button, [contenteditable]')) return;
    if (event.target.id === 'sample-quote' && event.key === 'Enter') actions['choose-quote']();
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      actions[event.key === 'ArrowRight' ? 'next' : 'previous']();
    }
  });
  stage.addEventListener('input', event => {
    const field = event.target;
    if (field.id === 'chat-input') {
      state.typed = field.value;
      field.form.querySelector('[type="submit"]').disabled = !state.typed.trim();
    } else if (field.name === 'journal-title' || field.name === 'journal-text') {
      state.journalTitle = field.form.elements['journal-title'].value;
      state.journalText = field.form.elements['journal-text'].value;
      field.form.querySelector('[type="submit"]').disabled = !(state.journalTitle.trim() && state.journalText.trim());
    }
  });
  stage.addEventListener('change', event => {
    if (event.target.dataset.material === undefined) return;
    const id = event.target.dataset.material;
    state.checks[id] = event.target.checked;
    render();
    stage.querySelector(`[data-material="${id}"]`).focus({ preventScroll: true });
  });
  stage.addEventListener('submit', event => {
    event.preventDefault();
    if (event.target.id === 'demo-chat' && state.typed.trim()) { state.sent = state.typed.trim(); render(); announce('书友已经回复'); }
    if (event.target.id === 'journal-form' && state.journalTitle.trim() && state.journalText.trim()) {
      state.saved = { title: state.journalTitle.trim(), text: state.journalText.trim() };
      render(); announce('日记已保存到演示日记库');
    }
  });
  dialog.addEventListener('close', () => stage.querySelector(`[data-action="${dialog.dataset.returnAction}"]`)?.focus({ preventScroll: true }));
  document.addEventListener('fullscreenchange', () => {
    document.querySelector('[data-action="fullscreen"]').textContent = document.fullscreenElement ? '退出全屏' : '全屏录制';
  });
  reset();
  render();
})();
