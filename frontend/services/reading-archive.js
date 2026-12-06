const archiveExpanded = new Map();
let archiveHistoryDate = '';
const archiveArticleKey = article => String(article.contentId || article.content_id || article.id);
const archiveQuote = note => ['highlight', 'quote'].includes(note.record_mode);
const archiveNoteTime = note => note.date ? `${note.date}T${note.time || ''}|${note.createdAt || ''}` : note.createdAt || '';
function archiveSummary(article, date = '') {
  const note = article.articleNote;
  if (!note) return null;
  if (!date) return note;
  const generated = note.generated_at && new Date(note.generated_at.replace(' ', 'T') + 'Z');
  if (generated && !Number.isNaN(generated.valueOf())) {
    const localDate = [generated.getFullYear(), generated.getMonth() + 1, generated.getDate()]
      .map(part => String(part).padStart(2, '0')).join('-');
    if (localDate <= date && note.summary) return note;
  }
  return null;
}

const archiveReadingTime = article => article.openedAt || (article.date ? `${article.date}T${article.time || ''}` : '');
const archiveIsLegacyConversation = note => note.readingDetail?.kind === 'conversation' || String(note.id).startsWith('conversation-');

function archiveCatalog() {
  const articles = new Map();
  const aliases = new Map();
  const ordered = desktopArticles().filter(article => article.id && article.title)
    .sort((a, b) => archiveReadingTime(b).localeCompare(archiveReadingTime(a)));
  for (const article of ordered) {
    const key = archiveArticleKey(article);
    if (!articles.has(key)) articles.set(key, article);
    else if (article.articleNote && !articles.get(key).articleNote) {
      articles.set(key, { ...articles.get(key), articleNote: article.articleNote });
    }
    for (const alias of [article.id, article.contentId, article.content_id]) {
      if (alias && !aliases.has(String(alias))) aliases.set(String(alias), key);
    }
  }
  for (const note of data.notes) {
    if (!note.article || !note.content_title || archiveIsLegacyConversation(note) || aliases.has(String(note.article))) continue;
    const key = String(note.article);
    aliases.set(key, key);
    articles.set(key, { id: key, contentId: key, title: note.content_title, url: note.content_url, isDemo: note.isDemo, archiveOnly: true });
  }
  return { articles, aliases };
}

function archiveArticleFor(note, catalog = null) {
  if (!note?.article || archiveIsLegacyConversation(note)) return null;
  const { articles, aliases } = catalog || archiveCatalog();
  return articles.get(aliases.get(String(note.article))) || null;
}

function archiveSessions(article, conversations = readingConversations, aliases = archiveCatalog().aliases) {
  const key = archiveArticleKey(article);
  return conversations.filter(conversation => {
    const sourceId = String(conversation.source?.id || '');
    return sourceId && (aliases.get(sourceId) || sourceId) === key &&
      conversation.messages?.some(message => message.role === 'user' && String(message.content || '').trim());
  });
}

function archiveGroups(notes, includeReading = false, catalog = archiveCatalog()) {
  const { articles, aliases } = catalog;
  const groups = new Map();
  if (includeReading) {
    for (const [key, article] of articles) {
      if (!article.archiveOnly) groups.set(key, { key, article, notes: [] });
    }
  }
  for (const note of notes) {
    if (!note.article || archiveIsLegacyConversation(note)) continue;
    const key = aliases.get(String(note.article));
    if (!key || (includeReading && !groups.has(key))) continue;
    if (!groups.has(key)) groups.set(key, { key, article: articles.get(key), notes: [] });
    groups.get(key).notes.push(note);
  }
  for (const group of groups.values()) {
    group.notes.sort((a, b) => archiveNoteTime(a).localeCompare(archiveNoteTime(b)) ||
      (a.creationOrder || 0) - (b.creationOrder || 0));
    group.stamp = includeReading ? archiveReadingTime(group.article) : archiveNoteTime(group.notes.at(-1));
  }
  return [...groups.values()].sort((a, b) => b.stamp.localeCompare(a.stamp));
}

function archiveSearch(note, article, text) {
  const haystack = [note?.text, note?.original_text, article?.title, article?.author, note?.date].join(' ').toLowerCase();
  return text.trim().toLowerCase().split(/\s+/).every(term => haystack.includes(term));
}

function archiveNoteMessageLinks(note, sessions = null) {
  if (!note.sourceMessageIds?.length) return [];
  if (!sessions) {
    const article = archiveArticleFor(note);
    if (!article) return [];
    sessions = archiveSessions(article);
  }
  const ids = new Set(note.sourceMessageIds);
  return sessions.flatMap(session => session.messages.filter(message => ids.has(message.id))
    .map(message => ({ sessionId: session.sessionId, messageId: message.id, createdAt: message.createdAt })));
}

function archiveNoteType(note) {
  if (!archiveQuote(note)) return '随记';
  return note.quoteLinks?.length ? '原文引用' : '原文高亮';
}

function archiveMaterialType(note) {
  return `<span class="archive-material-type">${esc(archiveNoteType(note))}</span>`;
}

function archiveNoteMarkup(note, key, sessions = null) {
  const quote = archiveQuote(note);
  const links = quote ? note.quoteLinks || [] : [];
  const hasSourceMessage = !quote && archiveNoteMessageLinks(note, sessions).length;
  const label = archiveNoteType(note);
  const time = [note.date ? dateText(note.date) : '', note.time].filter(Boolean).join(' ');
  return `<div class="archive-note${quote ? ' archive-quote' : ''}">
    <div><span class="archive-meta">${label}${time ? ` · ${esc(time)}` : ''}${demoRecordLabel(note)}</span>
    <p>${esc(quote ? note.original_text || note.text : note.text)}</p></div>
    ${links.length ? `<button type="button" class="archive-link" data-archive-chat="${esc(key)}" data-archive-quote="${esc(note.id)}">定位对话位置${links.length > 1 ? ` · ${links.length} 次` : ''}</button>` : ''}
    ${!quote ? `<div class="archive-actions"><button type="button" class="archive-link" data-detail="note:${esc(note.id)}">查看原记录</button>${hasSourceMessage ? `<button type="button" class="archive-link" data-archive-chat="${esc(key)}" data-archive-quote="${esc(note.id)}">查看原对话片段</button>` : ''}</div>` : ''}
  </div>`;
}

function archiveCard(group, scope, aliases) {
  const { article, notes, key } = group;
  const sessions = archiveSessions(article, readingConversations, aliases);
  const count = notes.filter(archiveQuote).length;
  const stamp = scope === 'history' ? article : notes.at(-1);
  const stampText = [stamp?.date && dateText(stamp.date), stamp?.time].filter(Boolean).join(' ');
  const detailsKey = `${scope}:${key}`;
  const summary = archiveSummary(article, scope === 'history' ? archiveHistoryDate : calendarDate);
  const summaryHtml = summary?.summary
    ? `<div class="archive-ai-note"><small>✦ 书友整理</small><p>${esc(summary.summary)}</p></div>`
    : ['pending', 'running'].includes(summary?.status)
      ? '<div class="archive-ai-note"><small>✦ 书友正在整理…</small></div>' : '';
  return `<article class="archive-article">
    <div class="archive-head"><div>
      <h3>${article.archiveOnly ? esc(article.title) : `<button type="button" class="archive-title" data-detail="article:${esc(article.id)}">${esc(article.title)}</button>`}</h3>
      <div class="archive-meta">${[article.author, stampText, `${count} 条原文引用`].filter(Boolean).map(esc).join(' · ')}${demoRecordLabel(article)}</div>
    </div><div class="archive-actions">
      ${originalControl(null, article)}
      ${sessions.length ? `<button type="button" class="archive-link" data-archive-chat="${esc(key)}">查看原对话</button>` : ''}
    </div></div>
    ${summaryHtml}
    ${notes.length ? `<details class="archive-details" data-archive-expanded="${esc(detailsKey)}" ${archiveExpanded.get(detailsKey) === false ? '' : 'open'}>
      <summary>${count ? `原文引用 · ${count} 条` : '阅读随记'}${notes.length > count && count ? ` · 随记 ${notes.length - count} 条` : ''}</summary>
      <div class="archive-notes">${notes.map(note => archiveNoteMarkup(note, key, sessions)).join('')}</div>
    </details>` : ''}
  </article>`;
}

function renderArchivedHistory() {
  const sourceNotes = archiveHistoryDate ? data.notes.filter(note => note.date === archiveHistoryDate) : data.notes;
  const catalog = archiveCatalog();
  const groups = archiveGroups(sourceNotes, true, catalog).flatMap(group => {
    if (archiveHistoryDate && group.article.date !== archiveHistoryDate && !group.notes.length) return [];
    if (!query.trim() || archiveSearch(null, group.article, query) || String(group.article.text || '').toLowerCase().includes(query.trim().toLowerCase())) return [group];
    const notes = group.notes.filter(note => archiveSearch(note, group.article, query));
    return notes.length ? [{ ...group, notes }] : [];
  });
  return groups.length ? groups.map(group => archiveCard(group, 'history', catalog.aliases)).join('') : archiveEmpty('没有找到阅读记录', '试试其他关键词，或去专栏广场开始阅读。');
}

function archiveEmpty(title, hint) {
  return `<div class="empty">${icon('book')}<h3>${esc(title)}</h3><p>${esc(hint)}</p></div>`;
}

function renderArchivedLibrary(rows) {
  const catalog = archiveCatalog();
  const noteRows = rows.filter(row => row.kind === 'note');
  const notes = archiveGroups(noteRows, false, catalog);
  const standaloneNotes = noteRows.filter(note =>
    !archiveIsLegacyConversation(note) && !archiveArticleFor(note, catalog)
  );
  if (filter !== 'journal') {
    const existing = new Set(notes.map(group => group.key));
    for (const [key, article] of catalog.articles) {
      const summary = archiveSummary(article, calendarDate);
      if (existing.has(key) || (!summary?.summary && !['pending', 'running'].includes(summary?.status))) continue;
      if (calendarDate && article.date !== calendarDate) continue;
      if (!archiveSearch(null, article, query) && !String(summary.summary || '').toLowerCase().includes(query.trim().toLowerCase())) continue;
      notes.push({ key, article, notes: [], stamp: archiveReadingTime(article) });
    }
  }
  const journals = rows.filter(row => row.kind === 'journal');
  if (!notes.length && !standaloneNotes.length && !journals.length) {
    return archiveEmpty(calendarDate ? '这一天没有符合条件的记录' : filter === 'journal' ? '还没有日记' : '还没有符合条件的阅读随记',
      query || calendarDate ? '试试其他关键词，或切换筛选条件。' : '阅读时标记原文，或保存你想留下的对话片段。');
  }
  const records = [
    ...notes.map(group => ({ stamp: group.stamp, html: archiveCard(group, 'library', catalog.aliases) })),
    ...standaloneNotes.map(note => ({ stamp: archiveNoteTime(note), html: entryRow(note) })),
    ...journals.map(journal => ({ stamp: `${journal.date}T${journal.time || ''}`, html: `<div class="archive-journal-date">${esc(dateText(journal.date))}</div>${entryRow(journal)}` })),
  ];
  return records.sort((a, b) => b.stamp.localeCompare(a.stamp)).map(record => record.html).join('');
}

function renderArchiveChoices(rows, scope, selected, committed, renderNote) {
  return archiveGroups(rows).map(({ key, article, notes }) => {
    const detailsKey = `choices:${scope}:${key}`;
    const selectable = notes.filter(note => !committed.includes(note.id));
    const all = notes.every(note => selected.includes(note.id) || committed.includes(note.id));
    const some = notes.some(note => selected.includes(note.id) || committed.includes(note.id));
    return `<section class="archive-choice"><label class="archive-choice-select">
      <input type="checkbox" data-archive-select="${esc(key)}" data-archive-scope="${esc(scope)}" ${all ? 'checked' : ''} ${some && !all ? 'data-partial' : ''} ${selectable.length ? '' : 'disabled'} aria-label="全选《${esc(article.title)}》当前素材">
      <span>选中本篇素材</span></label>
      <details data-archive-expanded="${esc(detailsKey)}" ${archiveExpanded.get(detailsKey) === false ? '' : 'open'}>
        <summary>${esc(article.title)} <small>${notes.length} 条</small></summary>
        <div>${notes.map(renderNote).join('')}</div>
      </details></section>`;
  }).join('');
}

function syncArchiveChecks(container) {
  container?.querySelectorAll('[data-archive-select][data-partial]').forEach(input => { input.indeterminate = true; });
}

async function openArchiveChat(trigger, article, links = []) {
  const dialog = document.createElement('dialog');
  dialog.className = 'archive-chat-dialog';
  dialog.setAttribute('aria-label', '原始阅读对话');
  dialog.innerHTML = `<header><div><span class="archive-meta">原始阅读对话</span><h2>${esc(article.title)}</h2></div><button type="button" class="archive-link" data-archive-close>返回记录</button></header><div class="archive-chat-tools"></div><div class="archive-chat-body" aria-live="polite"><p>正在读取原对话…</p></div>`;
  document.body.append(dialog);
  dialog.addEventListener('close', () => { dialog.remove(); trigger?.focus({ preventScroll: true }); }, { once: true });
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  dialog.querySelector('[data-archive-close]').onclick = () => dialog.close();
  dialog.showModal();
  const body = dialog.querySelector('.archive-chat-body');
  const tools = dialog.querySelector('.archive-chat-tools');
  let sessions;
  try {
    const result = await libraryRequest('/api/conversations');
    sessions = archiveSessions(article, result.conversations || []);
  } catch {
    body.innerHTML = '<p role="status">原始对话暂时无法读取，请返回后重试。</p>';
    return;
  }
  if (!dialog.open) return;
  if (!sessions.length) {
    body.innerHTML = '<p role="status">原始阅读对话已删除或不可用。</p>';
    return;
  }
  const display = (sessionId, messageId = '') => {
    const session = sessions.find(item => item.sessionId === sessionId);
    if (!session) {
      body.innerHTML = '<p role="status">该引用对应的原始会话已删除或不可用。</p>';
      return;
    }
    const hasTarget = session.messages.some(message => message.id === messageId);
    body.innerHTML = `${messageId && !hasTarget ? '<p role="status">此处的原始消息已删除或不可用。</p>' : ''}<div class="chat-transcript chat-bubbles">${session.messages.map(message => `<div class="chat-bubble ${message.role === 'user' ? 'user' : 'assistant'}" data-archive-message="${esc(message.id)}" tabindex="-1"><span class="who">${message.role === 'user' ? '我' : '阅读书友'}</span><p>${esc(message.content)}</p></div>`).join('')}</div>`;
    body.scrollTop = 0;
    if (messageId && hasTarget) requestAnimationFrame(() => {
      const message = [...body.querySelectorAll('[data-archive-message]')].find(element => element.dataset.archiveMessage === messageId);
      if (!message?.isConnected) return;
      body.scrollTop = message.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 24;
      message.classList.add('archive-target');
      message.focus({ preventScroll: true });
    });
  };
  const selectMarkup = (label, items, format) => `<label>${label}<select aria-label="${label}">${items.map((item, index) => `<option value="${index}">${esc(format(item, index))}</option>`).join('')}</select></label>`;
  const dateLabel = stamp => String(stamp || '').replace('T', ' ').slice(0, 16);
  if (links.length) {
    if (links.length > 1) tools.insertAdjacentHTML('beforeend', selectMarkup('引用位置', links,
      (link, index) => `第 ${index + 1} 次${link.createdAt ? ` · ${dateLabel(link.createdAt)}` : ''}`));
    const select = tools.querySelector('select');
    if (select) select.onchange = () => display(links[select.value].sessionId, links[select.value].messageId);
    display(links[0].sessionId, links[0].messageId);
  } else {
    if (sessions.length > 1) tools.insertAdjacentHTML('beforeend', selectMarkup('阅读会话', sessions,
      (session, index) => `${dateLabel(session.startedAt)} · 第 ${index + 1} 次`));
    const select = tools.querySelector('select');
    if (select) select.onchange = () => display(sessions[select.value].sessionId);
    display(sessions[0].sessionId);
  }
}

document.addEventListener('toggle', event => {
  const details = event.target;
  if (details.isConnected && details.dataset?.archiveExpanded) archiveExpanded.set(details.dataset.archiveExpanded, details.open);
}, true);

document.addEventListener('click', event => {
  const button = event.target.closest('[data-archive-chat]');
  if (!button) return;
  const article = archiveCatalog().articles.get(button.dataset.archiveChat);
  const note = data.notes.find(item => item.id === button.dataset.archiveQuote);
  if (article) {
    const links = note ? archiveQuote(note) ? note.quoteLinks : archiveNoteMessageLinks(note) : undefined;
    openArchiveChat(button, article, links);
  }
});

document.addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'archive-history-date') { archiveHistoryDate = input.value; renderList(); return; }
  if (!input.matches('[data-archive-select]') || !work) return;
  const scope = input.dataset.archiveScope;
  const rows = scope === 'references' ? refMatches() : materialMatches();
  const selection = scope === 'references' || !work.choosing ? 'pendingRefs' : 'selected';
  const group = archiveGroups(rows).find(item => item.key === input.dataset.archiveSelect);
  const ids = (group?.notes || []).filter(note => selection === 'selected' || !work.selected.includes(note.id)).map(note => note.id);
  work[selection] = input.checked ? [...new Set([...work[selection], ...ids])] : work[selection].filter(id => !ids.includes(id));
  if (scope === 'references') renderRefResults();
  else updateMaterials();
  const replacement = [...document.querySelectorAll('[data-archive-select]')].find(item => item.dataset.archiveSelect === input.dataset.archiveSelect && item.dataset.archiveScope === scope);
  replacement?.focus({ preventScroll: true });
});
