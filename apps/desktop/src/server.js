'use strict'

const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const path = require('path')

const QRCode = require('qrcode')
const { WebSocketServer } = require('ws')

const PUBLIC_DIR = path.join(__dirname, '..', 'public')
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

// Local HTTP + WS API translating browser requests into session.call(). Bound
// to 127.0.0.1 and gated by a random token (query param or header) so an
// unrelated page/tab open in the same browser can't silently hit it — this
// server can send DMs on the user's behalf.
//
// Started before pairing completes so the browser can render the pairing QR
// (state.invite) live; state.session is null until the phone approves, at
// which point state emits 'change' and every session-backed endpoint below
// starts working.
function startServer ({ state, onLogout, port = 0 }) {
  const token = crypto.randomBytes(16).toString('hex')

  function authorized (req, url) {
    return req.headers['x-peuple-token'] === token || url.searchParams.get('token') === token
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')

    if (url.pathname === '/' || (!url.pathname.startsWith('/api/') && !url.pathname.includes('.'))) {
      return serveStatic('/index.html', res)
    }
    if (url.pathname.startsWith('/') && MIME[path.extname(url.pathname)]) {
      return serveStatic(url.pathname, res)
    }

    if (!authorized(req, url)) {
      res.writeHead(401, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ error: 'missing or invalid token' }))
    }

    try {
      if (url.pathname === '/api/pairing' && req.method === 'GET') {
        if (state.session) return json(res, { phase: 'ready' })
        const qr = state.invite
          ? await QRCode.toString(state.invite, { type: 'svg', margin: 2, errorCorrectionLevel: 'H' })
          : null
        return json(res, { phase: state.phase, invite: state.invite, qr })
      }

      if (!state.session) {
        res.writeHead(409, { 'content-type': 'application/json' })
        return res.end(JSON.stringify({ error: 'not paired yet' }))
      }
      const session = state.session

      if (url.pathname === '/api/logout' && req.method === 'POST') {
        // Fire-and-forget: logout+re-pairing can take up to 90s waiting for
        // a scan, so don't hold the request open for it. The browser watches
        // state via /api/pairing + the WS 'pairing' push, same as first-run.
        onLogout()
        return json(res, { ok: true })
      }
      if (url.pathname === '/api/profile' && req.method === 'GET') {
        return json(res, await session.getProfile())
      }
      if (url.pathname === '/api/contacts' && req.method === 'GET') {
        return json(res, await session.listContacts())
      }
      if (url.pathname === '/api/timeline' && req.method === 'GET') {
        return json(res, await session.getTimeline())
      }
      if (url.pathname === '/api/post' && req.method === 'POST') {
        const body = await readJson(req)
        return json(res, await session.createPost(body.text))
      }
      if (url.pathname === '/api/media' && req.method === 'GET') {
        const author = url.searchParams.get('author')
        const feedId = url.searchParams.get('feedId')
        const mime = url.searchParams.get('mime') || 'application/octet-stream'
        let blob
        try {
          blob = JSON.parse(url.searchParams.get('blob'))
        } catch {
          res.writeHead(400, { 'content-type': 'application/json' })
          return res.end(JSON.stringify({ error: 'invalid blob reference' }))
        }
        const { data } = await session.getMedia({
          author,
          feedId: feedId === 'public' ? 'public' : Number(feedId),
          blob
        })
        res.writeHead(200, { 'content-type': mime, 'cache-control': 'private, max-age=3600' })
        return res.end(Buffer.from(data, 'base64'))
      }
      if (url.pathname === '/api/spaces' && req.method === 'GET') {
        return json(res, await session.listSpaces())
      }
      if (url.pathname === '/api/space-posts' && req.method === 'GET') {
        return json(res, await session.getSpacePosts(url.searchParams.get('spaceId')))
      }
      if (url.pathname === '/api/space-post' && req.method === 'POST') {
        const body = await readJson(req)
        return json(res, await session.createSpacePost(body.spaceId, body.text))
      }
      if (url.pathname === '/api/chats' && req.method === 'GET') {
        return json(res, await session.listChats())
      }
      if (url.pathname === '/api/messages' && req.method === 'GET') {
        const withKey = url.searchParams.get('with')
        return json(res, await session.getMessages(withKey))
      }
      if (url.pathname === '/api/send' && req.method === 'POST') {
        const body = await readJson(req)
        return json(res, await session.sendMessage(body.to, body.text))
      }
      if (url.pathname === '/api/mark-read' && req.method === 'POST') {
        const body = await readJson(req)
        return json(res, await session.markRead(body.with))
      }
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'not found' }))
    } catch (err) {
      res.writeHead(500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: err.message }))
    }
  })

  const wss = new WebSocketServer({ noServer: true })
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname !== '/ws' || !authorized(req, url)) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })

  const forward = (event) => {
    const payload = JSON.stringify(event)
    for (const ws of wss.clients) {
      if (ws.readyState === ws.OPEN) ws.send(payload)
    }
  }

  let wiredSession = null
  function syncState () {
    if (state.session && state.session !== wiredSession) {
      wiredSession = state.session
      wiredSession.on('event', (event) => forward({ type: 'event', event }))
      wiredSession.on('status', (status) => forward({ type: 'status', status }))
    }
    forward({ type: 'pairing', phase: state.phase, invite: state.invite })
  }
  state.on('change', syncState)
  syncState()

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const actualPort = server.address().port
      resolve({ server, port: actualPort, token, url: `http://127.0.0.1:${actualPort}/?token=${token}` })
    })
  })
}

function serveStatic (pathname, res) {
  const filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname)
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403)
    return res.end()
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404)
      return res.end('not found')
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' })
    res.end(data)
  })
}

function json (res, payload) {
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify(payload))
}

function readJson (req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

module.exports = { startServer }
