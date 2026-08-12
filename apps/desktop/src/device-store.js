'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')

const STORE_DIR = path.join(os.homedir(), '.peuple-desktop')
const STORE_FILE = path.join(STORE_DIR, 'device-store.json')

// Persists this laptop's device identity + delegation once paired, so it can
// reconnect without redoing the handshake. Never holds the master seed —
// only a self-generated ephemeral device keypair and what the phone handed
// back during pairing.
function load () {
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'))
  } catch {
    return null
  }
}

function save (data) {
  fs.mkdirSync(STORE_DIR, { recursive: true })
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2))
}

function clear () {
  fs.rmSync(STORE_FILE, { force: true })
}

module.exports = { load, save, clear, STORE_FILE }
