'use strict'

const EventEmitter = require('events')
const Hyperswarm = require('hyperswarm')
const RPC = require('bare-rpc')
const b4a = require('b4a')
const { Commands, Events, encode, decode } = require('@peuple/rpc')
const crypto = require('@peuple/core/lib/crypto')

// Mirrors apps/mobile/src/core/client.ts's call()/onEvent() shape, but
// backed by a live Hyperswarm connection to the phone instead of the local
// Bare<->RN IPC pipe. Reconnects automatically whenever the phone is
// reachable; emits 'status' with { connected } on every transition.
class DesktopSession extends EventEmitter {
  constructor ({ deviceKeyPair, phonePublicKeyHex, bootstrap }) {
    super()
    this.deviceKeyPair = deviceKeyPair
    this.phonePublicKeyBuf = b4a.from(phonePublicKeyHex, 'hex')
    this.bootstrap = bootstrap
    this.rpc = null
    this._destroyed = false
    this._reconnecting = false

    // Bumped on every connect and reset on any RPC call that actually gets a
    // reply. If the phone is instantly rejecting us (revoked/expired
    // delegation), connections cycle open->closed without ever completing a
    // call — surfaced as a hint rather than a certainty, since we can't
    // reliably tell "revoked" apart from a transient network blip from here.
    this._rapidReconnects = 0

    this._openSwarm()

    // Hyperswarm's own background re-lookup only fires every ~10-12min by
    // default, and in practice a long-lived discovery session can go stale
    // (stops finding the peer at all) after the phone cycles through several
    // reconnects — confirmed a fresh Hyperswarm instance reconnects instantly
    // where refreshing the existing one didn't. So instead of nudging the
    // existing discovery, fully tear down and recreate the swarm on a short
    // timer while disconnected — heavier, but the thing actually proven to work.
    this._watchdog = setInterval(() => {
      if (!this.rpc) this._reconnect()
    }, 20000)
    this._watchdog.unref?.()
  }

  _openSwarm () {
    this.swarm = new Hyperswarm({ keyPair: this.deviceKeyPair, bootstrap: this.bootstrap })
    this.swarm.on('connection', (conn) => {
      if (!b4a.equals(conn.remotePublicKey, this.phonePublicKeyBuf)) {
        conn.destroy()
        return
      }

      this.rpc = new RPC(conn, (req) => {
        if (req.command !== Commands.EVENT) return
        const event = decode(req.data)
        if (event) this.emit('event', event)
      })
      this.emit('status', { connected: true })
      this._rapidReconnects++
      if (this._rapidReconnects === 3) {
        this.emit('status', {
          connected: true,
          hint: 'Reconnecting repeatedly without success — the phone may have revoked this device. Re-pair if this continues.'
        })
      }

      conn.on('close', () => {
        this.rpc = null
        this.emit('status', { connected: false })
      })
      conn.on('error', () => {})
    })

    this.swarm.join(crypto.deviceSessionTopic(this.phonePublicKeyBuf), { client: true, server: false })
  }

  async _reconnect () {
    if (this._destroyed || this._reconnecting) return
    this._reconnecting = true
    const old = this.swarm
    try {
      this._openSwarm()
    } finally {
      this._reconnecting = false
    }
    await old.destroy().catch(() => {})
  }

  async call (command, payload) {
    if (!this.rpc) throw new Error('Not connected to phone')
    const req = this.rpc.request(command)
    req.send(encode(payload ?? null))
    const raw = await req.reply()
    this._rapidReconnects = 0 // a real reply means the session is genuinely alive
    const res = decode(raw)
    if (res && typeof res === 'object' && 'error' in res && res.error) {
      throw new Error(res.error)
    }
    return res
  }

  getProfile () {
    return this.call(Commands.GET_PROFILE)
  }

  listContacts () {
    return this.call(Commands.LIST_CONTACTS)
  }

  getTimeline (limit = 50) {
    return this.call(Commands.GET_TIMELINE, { limit })
  }

  createPost (text) {
    return this.call(Commands.CREATE_POST, { text })
  }

  listSpaces () {
    return this.call(Commands.LIST_SPACES)
  }

  getSpacePosts (spaceId, limit = 50) {
    return this.call(Commands.GET_SPACE_POSTS, { spaceId, limit })
  }

  getMedia ({ author, feedId, blob }) {
    return this.call(Commands.GET_MEDIA, { author, feedId, blob })
  }

  createSpacePost (spaceId, text) {
    return this.call(Commands.CREATE_SPACE_POST, { spaceId, text })
  }

  sendMessage (to, text) {
    return this.call(Commands.SEND_DM, { to, text })
  }

  getMessages (withKey, limit = 100) {
    return this.call(Commands.GET_MESSAGES, { with: withKey, limit })
  }

  listChats () {
    return this.call(Commands.LIST_CHATS)
  }

  markRead (withKey) {
    return this.call(Commands.MARK_READ, { with: withKey, timestamp: Date.now() })
  }

  async destroy () {
    this._destroyed = true
    clearInterval(this._watchdog)
    await this.swarm.destroy().catch(() => {})
  }
}

module.exports = { DesktopSession, Events }
