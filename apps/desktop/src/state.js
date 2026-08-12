'use strict'

const { EventEmitter } = require('events')

// Shared mutable state between the pairing handshake and the HTTP/WS server,
// so the server can be started immediately (before a phone is paired) and
// the browser can watch pairing progress instead of the process needing to
// finish pairing before anything is servable.
class DesktopState extends EventEmitter {
  constructor () {
    super()
    this.phase = 'pairing' // 'pairing' | 'ready'
    this.invite = null
    this.session = null
  }

  setInvite (invite) {
    this.invite = invite
    this.emit('change')
  }

  setSession (session) {
    this.session = session
    this.phase = 'ready'
    this.invite = null
    this.emit('change')
  }

  // Drops back to the pairing screen (used by logout). Does not touch the
  // session itself — the caller destroys it first so its connection is
  // actually torn down, not just forgotten here.
  reset () {
    this.session = null
    this.phase = 'pairing'
    this.invite = null
    this.emit('change')
  }
}

module.exports = { DesktopState }
