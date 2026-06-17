const STORAGE_KEY = 'ai-chat-conversations';
const ACTIVE_KEY = 'ai-chat-active';

let conversations = [];
let activeId = null;
let isSending = false;

function loadData() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    conversations = data ? JSON.parse(data) : [];
    activeId = localStorage.getItem(ACTIVE_KEY);
  } catch {
    conversations = [];
    activeId = null;
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  if (activeId) {
    localStorage.setItem(ACTIVE_KEY, activeId);
  } else {
    localStorage.removeItem(ACTIVE_KEY);
  }
}

function getActiveConversation() {
  return conversations.find(c => c.id === activeId) || null;
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function formatTime(ts) {
  const d = new Date(ts);
  const pad = n => n.toString().padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function newChat() {
  const conv = {
    id: generateId(),
    title: 'New chat',
    messages: [],
    createdAt: Date.now()
  };
  conversations.unshift(conv);
  activeId = conv.id;
  saveData();
  render();
  renderMessages();
  document.getElementById('userInput').focus();
}

function deleteChat(id, e) {
  e.stopPropagation();
  const idx = conversations.findIndex(c => c.id === id);
  if (idx === -1) return;
  conversations.splice(idx, 1);
  if (activeId === id) {
    const remaining = conversations.filter(c => c.messages.length > 0);
    activeId = remaining.length > 0 ? remaining[remaining.length - 1].id : (conversations.length > 0 ? conversations[0].id : null);
  }
  saveData();
  render();
  if (activeId) {
    renderMessages();
  } else {
    showWelcome();
  }
}

function startRename(id) {
  const item = document.querySelector(`.conversation-item[data-id="${id}"]`);
  if (!item) return;
  const span = item.querySelector('.chat-title');
  if (!span) return;
  const conv = conversations.find(c => c.id === id);
  if (!conv) return;

  const input = document.createElement('input');
  input.className = 'chat-rename-input';
  input.type = 'text';
  input.value = conv.customTitle ? conv.title : '';
  input.placeholder = getChatTitle(conv);
  input.setAttribute('autofocus', '');

  span.replaceWith(input);
  input.focus();
  input.select();

  function finish(save) {
    const val = input.value.trim();
    if (save && val) {
      conv.customTitle = true;
      conv.title = val;
      saveData();
      render();
      renderMessages();
    } else {
      render();
    }
  }

  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { finish(true); }
    else if (e.key === 'Escape') { finish(false); }
  });

  input.addEventListener('blur', () => finish(true));
}

function selectChat(id) {
  activeId = id;
  saveData();
  render();
  renderMessages();
}

function getChatTitle(c) {
  if (c.customTitle) return c.title;
  if (c.messages.length > 0) {
    const t = c.messages[0].content;
    return t.length > 40 ? t.slice(0, 40) + '...' : t;
  }
  return 'New chat';
}

function render() {
  const container = document.getElementById('conversations');
  const convs = conversations.length > 0 ? conversations : [];
  container.innerHTML = convs.map(c => {
    const title = getChatTitle(c);
    const isActive = c.id === activeId;
    return `
      <div class="conversation-item ${isActive ? 'active' : ''}" draggable="true" data-id="${c.id}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span class="chat-title">${escapeHtml(title)}</span>
        <button class="delete-btn" onclick="deleteChat('${c.id}', event)" title="Delete chat">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `;
  }).join('');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showWelcome() {
  document.getElementById('welcome').style.display = 'flex';
  document.getElementById('messages').style.display = 'none';
}

function renderMessages() {
  const conv = getActiveConversation();
  const welcomeEl = document.getElementById('welcome');
  const messagesEl = document.getElementById('messages');

  if (!conv || conv.messages.length === 0) {
    welcomeEl.style.display = 'flex';
    messagesEl.style.display = 'none';
    return;
  }

  welcomeEl.style.display = 'none';
  messagesEl.style.display = 'block';
  messagesEl.innerHTML = conv.messages.map((msg, i) => `
    <div class="message ${msg.role}">
      <div class="message-avatar">${msg.role === 'user' ? 'U' : 'AI'}</div>
      <div class="message-content">${escapeHtml(msg.content)}</div>
      <button class="copy-btn" onclick="copyMessage(${i})" title="Copy">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
      </button>
    </div>
  `).join('');
  scrollToBottom();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    const el = document.getElementById('messages');
    if (el) el.scrollTop = el.scrollHeight;
  });
}

function addMessage(role, content) {
  let conv = getActiveConversation();
  if (!conv) {
    newChat();
    conv = getActiveConversation();
  }
  conv.messages.push({ role, content });
  if (role === 'user' && conv.messages.length === 1 && !conv.customTitle) {
    conv.title = content.slice(0, 60);
  }
  saveData();
  render();
  renderMessages();
}

function showTypingIndicator() {
  const messagesEl = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'message assistant';
  div.id = 'typingMessage';
  div.innerHTML = `
    <div class="message-avatar">AI</div>
    <div class="message-content">
      <div class="typing-indicator">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  messagesEl.appendChild(div);
  scrollToBottom();
}

function removeTypingIndicator() {
  const el = document.getElementById('typingMessage');
  if (el) el.remove();
}

function generateAIResponse(userMessage) {
  const responses = [
    "That's a great question! Let me help you with that.",
    "Here's what I understand from your message. I'd be happy to assist.",
    "I've analyzed your request. Here's my response based on the information provided.",
    "Thanks for reaching out! Let me provide some useful information.",
    "I see what you're asking. Let me break this down for you.",
    "That's an interesting topic. Here's my perspective on it.",
    "Sure, I can help with that! Here's what I recommend.",
    "I understand your question. Let me share some relevant insights.",
    "Great question! Here's a detailed explanation.",
    "Let me think about this carefully. Here's my response."
  ];
  return responses[Math.floor(Math.random() * responses.length)];
}

function streamAIResponse(userMessage) {
  const fullResponse = generateAIResponse(userMessage);
  let conv = getActiveConversation();
  if (!conv) return;

  const messagesEl = document.getElementById('messages');
  const msgDiv = document.createElement('div');
  msgDiv.className = 'message assistant';
  msgDiv.id = 'streamingMessage';
  msgDiv.innerHTML = `
    <div class="message-avatar">AI</div>
    <div class="message-content" id="streamingContent"></div>
  `;
  messagesEl.appendChild(msgDiv);
  scrollToBottom();

  const contentEl = document.getElementById('streamingContent');
  let index = 0;

  function typeChar() {
    if (index < fullResponse.length) {
      contentEl.textContent += fullResponse[index];
      index++;
      scrollToBottom();
      setTimeout(typeChar, 20 + Math.random() * 20);
    } else {
      contentEl.id = '';
      msgDiv.id = '';
      conv.messages.push({ role: 'assistant', content: fullResponse });
      saveData();
      render();
      isSending = false;
      updateSendButton();
    }
  }

  typeChar();
}

async function sendMessage() {
  const input = document.getElementById('userInput');
  const text = input.value.trim();
  if (!text || isSending) return;

  input.value = '';
  input.style.height = 'auto';
  isSending = true;
  updateSendButton();

  addMessage('user', text);
  showTypingIndicator();

  // Simulate network delay
  await new Promise(r => setTimeout(r, 600 + Math.random() * 400));

  removeTypingIndicator();
  streamAIResponse(text);
}

function updateSendButton() {
  document.getElementById('sendBtn').disabled = isSending;
}

function autoResize(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
}

function handleKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function copyMessage(index) {
  const conv = getActiveConversation();
  if (!conv || !conv.messages[index]) return;
  navigator.clipboard.writeText(conv.messages[index].content).catch(() => {});
}

function toggleTheme() {
  document.body.classList.toggle('light');
  const isLight = document.body.classList.contains('light');
  document.getElementById('themeLabel').textContent = isLight ? 'Light mode' : 'Dark mode';
  document.getElementById('themeIcon').innerHTML = isLight
    ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  localStorage.setItem('ai-chat-theme', isLight ? 'light' : 'dark');
}

function loadTheme() {
  const theme = localStorage.getItem('ai-chat-theme');
  if (theme === 'light') {
    document.body.classList.add('light');
    document.getElementById('themeLabel').textContent = 'Light mode';
    document.getElementById('themeIcon').innerHTML = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
  }
}

// Conversation reorder via drag & drop
let dragSrcId = null;

function initDragReorder() {
  const container = document.getElementById('conversations');

  container.addEventListener('click', e => {
    const item = e.target.closest('.conversation-item');
    if (!item) return;
    if (e.target.closest('.delete-btn')) return;
    if (e.target.closest('.chat-rename-input')) return;
    const id = item.dataset.id;
    if (activeId === id) return;
    container.querySelectorAll('.conversation-item').forEach(el => {
      el.classList.toggle('active', el.dataset.id === id);
    });
    activeId = id;
    saveData();
    renderMessages();
  });

  container.addEventListener('dblclick', e => {
    const item = e.target.closest('.conversation-item');
    if (!item) return;
    if (e.target.closest('.delete-btn')) return;
    startRename(item.dataset.id);
  });

  container.addEventListener('dragstart', e => {
    const item = e.target.closest('.conversation-item');
    if (!item) return;
    dragSrcId = item.dataset.id;
    item.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.dataset.id);
  });

  container.addEventListener('dragend', e => {
    const item = e.target.closest('.conversation-item');
    if (item) item.classList.remove('dragging');
    container.querySelectorAll('.conversation-item').forEach(el => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    dragSrcId = null;
  });

  container.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const target = e.target.closest('.conversation-item');
    if (!target || target.dataset.id === dragSrcId) return;

    const rect = target.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const isAbove = e.clientY < midY;

    container.querySelectorAll('.conversation-item').forEach(el => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    target.classList.add(isAbove ? 'drag-over-top' : 'drag-over-bottom');
  });

  container.addEventListener('dragleave', e => {
    const target = e.target.closest('.conversation-item');
    if (target) {
      target.classList.remove('drag-over-top', 'drag-over-bottom');
    }
  });

  container.addEventListener('drop', e => {
    e.preventDefault();
    const target = e.target.closest('.conversation-item');
    if (!target || target.dataset.id === dragSrcId) return;

    const fromIdx = conversations.findIndex(c => c.id === dragSrcId);
    const toIdx = conversations.findIndex(c => c.id === target.dataset.id);
    if (fromIdx === -1 || toIdx === -1) return;

    const rect = target.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const insertAfter = e.clientY > midY;

    const [moved] = conversations.splice(fromIdx, 1);
    const adjustedToIdx = conversations.findIndex(c => c.id === target.dataset.id);
    const insertIdx = insertAfter ? adjustedToIdx + 1 : adjustedToIdx;
    conversations.splice(insertIdx, 0, moved);

    container.querySelectorAll('.conversation-item').forEach(el => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    dragSrcId = null;

    saveData();
    render();
  });
}

// Sidebar resize
const SIDEBAR_MIN = 180;
const SIDEBAR_MAX_RATIO = 0.5;

function initResize() {
  const handle = document.getElementById('resizeHandle');
  const sidebar = document.querySelector('.sidebar');
  let startX, startWidth;

  function onMouseDown(e) {
    startX = e.clientX;
    startWidth = sidebar.getBoundingClientRect().width;
    handle.classList.add('active');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  function onMouseMove(e) {
    const delta = e.clientX - startX;
    let newWidth = startWidth + delta;
    const maxWidth = window.innerWidth * SIDEBAR_MAX_RATIO;
    newWidth = Math.max(SIDEBAR_MIN, Math.min(maxWidth, newWidth));
    sidebar.style.width = newWidth + 'px';
    sidebar.style.flexShrink = '0';
  }

  function onMouseUp() {
    handle.classList.remove('active');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    const w = sidebar.getBoundingClientRect().width;
    localStorage.setItem('ai-chat-sidebar-width', Math.round(w));
  }

  handle.addEventListener('mousedown', onMouseDown);
}

function loadSidebarWidth() {
  const w = localStorage.getItem('ai-chat-sidebar-width');
  if (w) {
    const sidebar = document.querySelector('.sidebar');
    sidebar.style.width = w + 'px';
    sidebar.style.flexShrink = '0';
  }
}

// Mobile sidebar toggle
function toggleMobileSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  sidebar.classList.toggle('open');
  backdrop.classList.toggle('open');
}

// Close mobile sidebar on conversation select
const origSelectChat = selectChat;
selectChat = function(id) {
  origSelectChat(id);
  if (window.innerWidth <= 768) {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  }
};

// Init
loadData();
loadTheme();
loadSidebarWidth();
initResize();
initDragReorder();
if (activeId) {
  render();
  renderMessages();
} else {
  newChat();
}
