'use strict'

// Command IDs for bare-rpc between the React Native shell and the Bare core.
// Requests flow UI -> core, except EVENT which flows core -> UI.
const Commands = {
  // lifecycle / identity
  INIT: 1,
  CREATE_IDENTITY: 2,
  RECOVER_IDENTITY: 3,
  GET_PROFILE: 4,
  SET_PROFILE: 5,

  // contacts & pairing
  CREATE_INVITE: 10,
  ACCEPT_INVITE: 11,
  LIST_CONTACTS: 12,
  REMOVE_CONTACT: 13,

  // content feed
  CREATE_POST: 20,
  GET_TIMELINE: 21,
  GET_MEDIA: 22,

  // direct messages
  SEND_DM: 30,
  GET_MESSAGES: 31,
  LIST_CHATS: 32,
  MARK_READ: 33,
  EDIT_DM: 34,
  DELETE_DM: 35,
  DELETE_DM_FOR_ME: 36,
  REACT_DM: 37,
  STAR_MESSAGE: 38,
  GET_DM_MEDIA: 39,

  // spaces (forums)
  CREATE_SPACE: 40,
  JOIN_SPACE: 41,
  LIST_SPACES: 42,
  LEAVE_SPACE: 43,
  CREATE_SPACE_POST: 44,
  GET_SPACE_POSTS: 45,
  SPACE_INVITE: 46,
  INVITE_CONTACTS_TO_SPACE: 47,
  LIST_SPACE_INVITES: 48,
  RESPOND_SPACE_INVITE: 49,

  // company subscriptions
  SUBSCRIBE: 50,
  UNSUBSCRIBE: 51,
  LIST_SUBSCRIPTIONS: 52,
  ENABLE_PUBLIC_FEED: 53,
  CREATE_PUBLIC_POST: 54,
  GET_PUBLIC_SHARE: 55,

  // browser auth: device delegation
  AUTHORIZE_DEVICE: 60,
  LIST_DEVICES: 61,
  REVOKE_DEVICE: 62,
  ACCEPT_DEVICE_PAIRING: 63,

  // moderation
  REPORT_USER: 70,

  // spaces: roles & moderation
  SET_SPACE_ROLE: 71,
  LIST_SPACE_MEMBERS: 72,
  REMOVE_SPACE_POST: 73,

  // core -> UI push
  EVENT: 100
}

// Event kinds carried in the EVENT command payload.
const Events = {
  READY: 'ready',
  CONTACT_ADDED: 'contact-added',
  CONTACT_REMOVED: 'contact-removed',
  POST_RECEIVED: 'post-received',
  MESSAGE_RECEIVED: 'message-received',
  MESSAGE_UPDATED: 'message-updated',
  SPACE_POST: 'space-post',
  SPACE_UPDATED: 'space-updated',
  SPACE_INVITE_RECEIVED: 'space-invite-received',
  SPACE_ROLE_UPDATED: 'space-role-updated',
  SPACE_POST_REMOVED: 'space-post-removed',
  PEER_STATUS: 'peer-status',
  ERROR: 'error'
}

const b4a = require('b4a')

function encode (payload) {
  return b4a.from(JSON.stringify(payload === undefined ? null : payload))
}

function decode (buffer) {
  if (!buffer || buffer.length === 0) return null
  return JSON.parse(b4a.toString(buffer))
}

module.exports = { Commands, Events, encode, decode }
