const token = new URLSearchParams(location.search).get('token')
const api = (path, opts = {}) =>
  fetch(path + (path.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token || ''), {
    ...opts,
    headers: { 'content-type': 'application/json', ...(opts.headers || {}) }
  }).then(async (r) => {
    const data = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(data.error || r.statusText)
    return data
  })

const $ = (id) => document.getElementById(id)
const statusEl = $('status')
const chatsEl = $('chats')
const threadEl = $('thread')
const draftEl = $('draft')
const sendEl = $('send')
const threadTitle = $('thread-title')
const chatList = $('chat-list')
const chatThread = $('chat-thread')

let currentChat = null
let currentSpace = null
let chats = []
let profile = null
let paired = false

function escapeHtml (s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

function initial (name) {
  return (name || '?').trim().slice(0, 1).toUpperCase()
}

function timeAgo (ts) {
  if (!ts) return ''
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  return `${Math.floor(s / 86400)}d`
}

// Outline icons, same 24px/2px-stroke family as the mobile app's Ionicons —
// hand-drawn as inline SVG since this is a plain static page, no icon
// library. `stroke="currentColor"` so each one inherits its surrounding
// text/accent color for free.
const ICON_PATHS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  business: '<path d="M3 10L12 4l9 6"/><line x1="5" y1="10" x2="5" y2="19"/><line x1="9" y1="10" x2="9" y2="19"/><line x1="15" y1="10" x2="15" y2="19"/><line x1="19" y1="10" x2="19" y2="19"/><line x1="3" y1="19" x2="21" y2="19"/><line x1="3" y1="21" x2="21" y2="21"/>',
  chat: '<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c2.3.4 4.5 2.2 4.5 5.8"/>',
  settings: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="14" cy="7" r="2"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="8" cy="12" r="2"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="16" cy="17" r="2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3c2.5 2.5 4 5.5 4 9s-1.5 6.5-4 9c-2.5-2.5-4-5.5-4-9s1.5-6.5 4-9z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  newspaper: '<path d="M4 4h13a2 2 0 0 1 2 2v13a1 1 0 0 1-1.7.7L15 17H6a2 2 0 0 1-2-2V4z"/><line x1="7" y1="8" x2="14" y2="8"/><line x1="7" y1="11" x2="14" y2="11"/><line x1="7" y1="14" x2="11" y2="14"/>',
  warning: '<path d="M12 3l10 18H2z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.3" r="0.6" fill="currentColor" stroke="none"/>'
}

function icon (name, size = 20) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`
}

function mediaUrl (post, media) {
  const params = new URLSearchParams({
    author: post.author,
    feedId: String(post.feedId),
    blob: JSON.stringify(media.blob),
    mime: media.mime,
    token: token || ''
  })
  return '/api/media?' + params.toString()
}

function renderMedia (post) {
  if (!post.media || !post.media.length) return ''
  return `<div class="post-media">${post.media.map((m) => (
    m.mime.startsWith('video/')
      ? `<video class="post-media-item" src="${mediaUrl(post, m)}" controls></video>`
      : `<img class="post-media-item" src="${mediaUrl(post, m)}" loading="lazy" alt="" />`
  )).join('')}</div>`
}

function empty (iconName, title, hint) {
  return `<div class="empty"><div class="emoji">${icon(iconName, 32)}</div><div>${escapeHtml(title)}</div><div style="margin-top:6px;font-size:13px">${escapeHtml(hint || '')}</div></div>`
}

// Staggered list entrance, same idea as ListRow's FadeInDown.delay(index*40ms)
// on mobile — capped at index 8 so a long list doesn't take forever to finish
// animating in. For DOM nodes built in a loop; template-string lists inline
// the equivalent class/style attributes directly instead.
function staggerIn (el, index) {
  el.classList.add('fade-in')
  el.style.animationDelay = `${Math.min(index, 8) * 40}ms`
}
function staggerAttrs (index) {
  return `class="fade-in" style="animation-delay:${Math.min(index, 8) * 40}ms"`
}

/* ---- pairing ---- */
async function checkPairing () {
  try {
    const status = await api('/api/pairing')
    if (status.phase === 'ready') {
      if (!paired) {
        paired = true
        $('pairing-screen').classList.add('hidden')
        $('shell').classList.remove('hidden')
        showView('feed')
      }
      return true
    }
    paired = false
    $('shell').classList.add('hidden')
    $('pairing-screen').classList.remove('hidden')
    $('pairing-qr').innerHTML = status.qr || ''
    return false
  } catch (err) {
    return false
  }
}

/* ---- navigation ---- */
function showView (name) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === name))
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.nav === name))
  if (name === 'feed') loadFeed()
  if (name === 'spaces') loadSpaces()
  if (name === 'chats') loadChats()
  if (name === 'people') loadPeople()
  if (name === 'you') loadYou()
}

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => showView(btn.dataset.nav))
})

function reloadActiveView () {
  const active = document.querySelector('.view.active')
  if (active) showView(active.dataset.view)
}

/* ---- feed ---- */
$('compose-toggle').onclick = () => $('compose-box').classList.toggle('hidden')

async function loadFeed () {
  const el = $('feed-list')
  try {
    const posts = await api('/api/timeline')
    if (!posts.length) {
      el.innerHTML = empty('newspaper', 'Nothing here yet', 'Share something, or add people on your phone.')
      return
    }
    el.innerHTML = posts.map((p, i) => `
      <article class="post" ${staggerAttrs(i)}>
        <div class="post-header">
          <div class="avatar">${escapeHtml(initial(p.authorName))}</div>
          <div><span class="author">${escapeHtml(p.authorName || 'Someone')}</span><span class="when">${timeAgo(p.createdAt)}</span></div>
        </div>
        <div class="body">${escapeHtml(p.text)}</div>
        ${renderMedia(p)}
      </article>
    `).join('')
  } catch (err) {
    el.innerHTML = empty('warning', 'Could not load feed', err.message)
  }
}

$('feed-send').onclick = async () => {
  const text = $('feed-draft').value.trim()
  if (!text) return
  $('feed-draft').value = ''
  $('compose-box').classList.add('hidden')
  await api('/api/post', { method: 'POST', body: JSON.stringify({ text }) })
  loadFeed()
}

/* ---- spaces ---- */
async function loadSpaces () {
  const el = $('spaces-list')
  $('space-detail').style.display = 'none'
  el.classList.remove('hidden')
  try {
    const spaces = await api('/api/spaces')
    if (!spaces.length) {
      el.innerHTML = empty('business', 'No spaces yet', 'Create or join a space from your phone.')
      return
    }
    el.innerHTML = ''
    spaces.forEach((space, i) => {
      const row = document.createElement('div')
      row.className = 'row'
      staggerIn(row, i)
      row.innerHTML = `
        <div class="avatar">${icon(space.private ? 'lock' : 'globe', 18)}</div>
        <div style="flex:1;min-width:0">
          <div class="title">${escapeHtml(space.name)}</div>
          <div class="meta">${space.private ? 'Private' : 'Public'}${space.posts ? ` · ${space.posts} posts` : ''}</div>
        </div>`
      row.onclick = () => openSpace(space)
      el.appendChild(row)
    })
  } catch (err) {
    el.innerHTML = empty('warning', 'Could not load spaces', err.message)
  }
}

async function openSpace (space) {
  currentSpace = space
  $('spaces-list').classList.add('hidden')
  const detail = $('space-detail')
  detail.classList.remove('hidden')
  detail.style.display = 'flex'
  $('space-title').textContent = space.name
  await loadSpacePosts()
}

async function loadSpacePosts () {
  if (!currentSpace) return
  const el = $('space-posts')
  try {
    const posts = await api('/api/space-posts?spaceId=' + encodeURIComponent(currentSpace.id))
    if (!posts.length) {
      el.innerHTML = empty('chat', 'No posts yet', 'Say hello to the space.')
      return
    }
    el.innerHTML = posts.map((p, i) => `
      <article class="post" ${staggerAttrs(i)}>
        <div class="post-header">
          <div class="avatar">${escapeHtml(initial(p.authorName))}</div>
          <div><span class="author">${escapeHtml(p.authorName || 'Someone')}</span><span class="when">${timeAgo(p.createdAt)}</span></div>
        </div>
        <div class="body">${escapeHtml(p.text)}</div>
      </article>
    `).join('')
  } catch (err) {
    el.innerHTML = empty('warning', 'Could not load posts', err.message)
  }
}

$('back-space').onclick = () => {
  currentSpace = null
  $('space-detail').style.display = 'none'
  $('spaces-list').classList.remove('hidden')
  loadSpaces()
}

$('space-send').onclick = async () => {
  const text = $('space-draft').value.trim()
  if (!text || !currentSpace) return
  $('space-draft').value = ''
  await api('/api/space-post', { method: 'POST', body: JSON.stringify({ spaceId: currentSpace.id, text }) })
  loadSpacePosts()
}
$('space-draft').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('space-send').click()
})

/* ---- chats ---- */
function setChatPane (open) {
  chatThread.classList.toggle('open', open)
  chatList.classList.toggle('behind', open)
}

function renderChats () {
  chatsEl.innerHTML = ''
  if (!chats.length) {
    chatsEl.innerHTML = empty('chat', 'No chats yet', 'Message someone from People, or start on your phone.')
    return
  }
  chats.forEach((chat, i) => {
    const row = document.createElement('div')
    row.className = 'row'
    staggerIn(row, i)
    row.innerHTML = `
      <div class="avatar">${escapeHtml(initial(chat.contact.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="title">${escapeHtml(chat.contact.name)}</div>
        <div class="meta">${escapeHtml(chat.lastMessage ? chat.lastMessage.text : '')}</div>
      </div>
      ${chat.unread ? `<span class="badge">${chat.unread}</span>` : ''}`
    row.onclick = () => openChat(chat.contact.publicKey, chat.contact.name)
    chatsEl.appendChild(row)
  })
}

async function loadChats () {
  try {
    chats = await api('/api/chats')
    renderChats()
  } catch (err) {
    chatsEl.innerHTML = empty('warning', 'Could not load chats', err.message)
  }
}

async function openChat (publicKey, name) {
  currentChat = publicKey
  draftEl.disabled = false
  sendEl.disabled = false
  threadTitle.textContent = name || 'Chat'
  setChatPane(true)
  const messages = await api('/api/messages?with=' + encodeURIComponent(publicKey))
  renderThread(messages)
  await api('/api/mark-read', { method: 'POST', body: JSON.stringify({ with: publicKey }) }).catch(() => {})
}

function renderThread (messages) {
  threadEl.innerHTML = ''
  for (const m of messages) {
    if (m.system) continue
    const bubble = document.createElement('div')
    bubble.className = 'bubble ' + (m.from === currentChat ? 'theirs' : 'mine')
    bubble.textContent = m.deleted ? 'Message deleted' : (m.text || '')
    threadEl.appendChild(bubble)
  }
  threadEl.scrollTop = threadEl.scrollHeight
}

$('back-chat').onclick = () => {
  currentChat = null
  draftEl.disabled = true
  sendEl.disabled = true
  threadTitle.textContent = 'Select a chat'
  threadEl.innerHTML = ''
  setChatPane(false)
  loadChats()
}

sendEl.onclick = async () => {
  const text = draftEl.value.trim()
  if (!text || !currentChat) return
  draftEl.value = ''
  await api('/api/send', { method: 'POST', body: JSON.stringify({ to: currentChat, text }) })
  openChat(currentChat, threadTitle.textContent)
}
draftEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendEl.click()
})

/* ---- people ---- */
async function loadPeople () {
  const el = $('people-list')
  try {
    const contacts = await api('/api/contacts')
    if (!contacts.length) {
      el.innerHTML = empty('people', 'No people yet', 'Add contacts from your phone.')
      return
    }
    el.innerHTML = ''
    contacts.forEach((c, i) => {
      const row = document.createElement('div')
      row.className = 'row'
      staggerIn(row, i)
      row.innerHTML = `
        <div class="avatar">${escapeHtml(initial(c.name))}</div>
        <div style="flex:1;min-width:0">
          <div class="title">${escapeHtml(c.name)}</div>
          <div class="meta">${escapeHtml(c.about || 'Tap to message')}</div>
        </div>`
      row.onclick = () => {
        showView('chats')
        openChat(c.publicKey, c.name)
      }
      el.appendChild(row)
    })
  } catch (err) {
    el.innerHTML = empty('warning', 'Could not load people', err.message)
  }
}

/* ---- you ---- */
async function loadYou () {
  const el = $('you-panel')
  try {
    profile = await api('/api/profile')
    el.innerHTML = `
      <div class="card" style="text-align:center">
        <div class="avatar" style="width:72px;height:72px;font-size:28px;margin:0 auto 12px">${escapeHtml(initial(profile.name))}</div>
        <div style="font-size:20px;font-weight:700">${escapeHtml(profile.name || '')}</div>
        <div style="color:var(--muted);margin-top:4px">${escapeHtml(profile.about || '')}</div>
      </div>
      <div class="card">
        <h2>Your address</h2>
        <p>${escapeHtml(profile.publicKey || '')}</p>
      </div>
      <div class="card">
        <h2>This device</h2>
        <p>Browsing through a scoped, revocable session. Pairing and revocation stay on your phone.</p>
        <button id="logout-btn" class="ghost-btn" style="margin-top:10px;padding:8px 0;text-align:left">Log out</button>
      </div>`
    wireLogout()
  } catch (err) {
    el.innerHTML = empty('warning', 'Could not load profile', err.message)
  }
}

function wireLogout () {
  const btn = $('logout-btn')
  if (!btn) return
  let confirming = false
  let resetTimer = null
  btn.onclick = async () => {
    if (!confirming) {
      confirming = true
      btn.textContent = 'Tap again to confirm'
      btn.style.color = '#e5484d'
      resetTimer = setTimeout(() => {
        confirming = false
        btn.textContent = 'Log out'
        btn.style.color = ''
      }, 4000)
      return
    }
    clearTimeout(resetTimer)
    btn.disabled = true
    btn.textContent = 'Logging out…'
    try {
      await api('/api/logout', { method: 'POST' })
      paired = false
      checkPairing()
    } catch (err) {
      btn.disabled = false
      btn.textContent = 'Log out'
      btn.style.color = ''
      confirming = false
    }
  }
}

/* ---- realtime ---- */
function connectWs () {
  const ws = new WebSocket(`ws://${location.host}/ws?token=${encodeURIComponent(token || '')}`)
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data)
    if (data.type === 'status') {
      if (data.status.hint) {
        statusEl.textContent = data.status.hint
        statusEl.className = ''
      } else {
        const wasConnected = statusEl.classList.contains('connected')
        statusEl.textContent = data.status.connected ? 'Connected to phone' : 'Disconnected — retrying…'
        statusEl.className = data.status.connected ? 'connected' : ''
        // The session object exists (and the pairing screen closes) before its
        // swarm connection actually finishes — the first view load can race
        // that and fail. Reload whatever's on screen once we know we're truly connected.
        if (data.status.connected && !wasConnected && paired) reloadActiveView()
      }
    }
    if (data.type === 'event') {
      const kind = data.event.kind
      if (kind === 'message-received') {
        loadChats()
        if (currentChat === data.event.data.from) openChat(currentChat, threadTitle.textContent)
      }
      if (kind === 'post-received' && $('view-feed').classList.contains('active')) loadFeed()
      if ((kind === 'space-post' || kind === 'space-updated') && $('view-spaces').classList.contains('active')) {
        if (currentSpace) loadSpacePosts()
        else loadSpaces()
      }
    }
    if (data.type === 'pairing') checkPairing()
  }
  ws.onclose = () => setTimeout(connectWs, 2000)
}

checkPairing()
connectWs()
