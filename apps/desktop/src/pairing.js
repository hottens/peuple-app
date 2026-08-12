'use strict'

const hypercoreCrypto = require('hypercore-crypto')
const b4a = require('b4a')
const crypto = require('@peuple/core/lib/crypto')
const { runPairing } = require('@peuple/core/lib/pairing')

// Laptop side of the device-pairing handshake: generate an ephemeral device
// keypair, show an invite code (same format as a contact invite), and wait
// for the phone to scan/paste it and deliver a signed delegation.
async function pairWithPhone ({ bootstrap, onCode } = {}) {
  const deviceKeyPair = hypercoreCrypto.keyPair()
  const { invite, secret } = crypto.createInvite(deviceKeyPair.publicKey)

  const { listening, done } = runPairing({
    bootstrap,
    secret,
    keyPair: deviceKeyPair,
    isInviter: true,
    makeLocalInfo: () => ({ publicKey: b4a.toString(deviceKeyPair.publicKey, 'hex') })
  })

  await listening
  if (onCode) onCode(invite)

  const remote = await done // { publicKey: phoneIdentityHex, delegation }
  return { deviceKeyPair, delegation: remote.delegation, phonePublicKeyHex: remote.publicKey }
}

module.exports = { pairWithPhone }
