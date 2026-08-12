'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { Commands, Events, encode, decode } = require('..')

test('command ids are unique', () => {
  const ids = Object.values(Commands)
  assert.equal(new Set(ids).size, ids.length)
})

test('event kinds are unique', () => {
  const kinds = Object.values(Events)
  assert.equal(new Set(kinds).size, kinds.length)
})

test('encode/decode round-trips JSON payloads', () => {
  const payload = { a: 1, b: 'héllo 🕊️', c: [null, true], d: { nested: 2 } }
  assert.deepEqual(decode(encode(payload)), payload)
})

test('decode handles empty and undefined payloads', () => {
  assert.equal(decode(encode(undefined)), null)
  assert.equal(decode(null), null)
  assert.equal(decode(new Uint8Array(0)), null)
})
