'use strict'

const hypercoreCrypto = require('hypercore-crypto')
const b4a = require('b4a')

const deviceStore = require('./device-store')
const { pairWithPhone } = require('./pairing')
const { DesktopSession, Events } = require('./session')
const { startServer } = require('./server')
const { DesktopState } = require('./state')

// Loads a stored pairing or runs a fresh one, then connects and publishes
// the session into `state`. Re-entrant by design — called once at startup
// and again after logout, since deviceStore.clear() + state.reset() leave
// things in exactly the pre-pairing state this function already handles.
async function pairAndConnect (state) {
  let stored = deviceStore.load()

  if (!stored) {
    console.log('No paired device found. Open the URL above and scan the QR')
    console.log('from the Peuple app on your phone -> You -> Linked devices -> Scan.')
    const { deviceKeyPair, delegation, phonePublicKeyHex } = await pairWithPhone({
      onCode: (invite) => {
        state.setInvite(invite)
        console.log('\nWaiting for the phone to approve (up to 90s)...')
      }
    })
    stored = {
      deviceSecretKeyHex: b4a.toString(deviceKeyPair.secretKey, 'hex'),
      devicePublicKeyHex: b4a.toString(deviceKeyPair.publicKey, 'hex'),
      delegation,
      phonePublicKeyHex
    }
    deviceStore.save(stored)
    console.log(`Paired as "${delegation.name}".`)
  }

  const deviceKeyPair = {
    publicKey: b4a.from(stored.devicePublicKeyHex, 'hex'),
    secretKey: b4a.from(stored.deviceSecretKeyHex, 'hex')
  }
  // Sanity-check the stored keypair is actually a valid pair, not corrupted storage.
  if (!hypercoreCrypto.validateKeyPair(deviceKeyPair)) {
    throw new Error(`Corrupt device store at ${deviceStore.STORE_FILE} — delete it and re-pair.`)
  }

  const session = new DesktopSession({ deviceKeyPair, phonePublicKeyHex: stored.phonePublicKeyHex })

  session.on('status', ({ connected, hint }) => {
    if (hint) {
      console.warn(hint)
      return
    }
    console.log(connected ? 'Connected to phone.' : 'Disconnected from phone — will retry automatically.')
  })
  session.on('event', (event) => {
    if (event.kind === Events.MESSAGE_RECEIVED) {
      console.log(`New message from ${event.data.from}: ${event.data.text}`)
    }
  })

  state.setSession(session)
}

async function logout (state) {
  if (state.session) await state.session.destroy().catch(() => {})
  deviceStore.clear()
  state.reset()
  console.log('\nLogged out. Waiting for a new pairing scan...')
  await pairAndConnect(state)
}

async function main () {
  const state = new DesktopState()

  // Start serving immediately — the pairing QR (once generated) and the
  // full app (once paired) are both served off the same `state` object, so
  // the browser can be open and watching before pairing even starts.
  const { url } = await startServer({
    state,
    onLogout: () => logout(state).catch((err) => console.error('Re-pairing after logout failed:', err))
  })
  console.log(`\nPeuple desktop running. Open:\n\n  ${url}\n`)

  await pairAndConnect(state)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
