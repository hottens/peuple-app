/** Command IDs for bare-rpc between the React Native shell and the Bare core. */
export declare const Commands: {
  readonly INIT: 1
  readonly CREATE_IDENTITY: 2
  readonly RECOVER_IDENTITY: 3
  readonly GET_PROFILE: 4
  readonly SET_PROFILE: 5
  readonly CREATE_INVITE: 10
  readonly ACCEPT_INVITE: 11
  readonly LIST_CONTACTS: 12
  readonly REMOVE_CONTACT: 13
  readonly CREATE_POST: 20
  readonly GET_TIMELINE: 21
  readonly GET_MEDIA: 22
  readonly SEND_DM: 30
  readonly GET_MESSAGES: 31
  readonly LIST_CHATS: 32
  readonly MARK_READ: 33
  readonly EDIT_DM: 34
  readonly DELETE_DM: 35
  readonly DELETE_DM_FOR_ME: 36
  readonly REACT_DM: 37
  readonly STAR_MESSAGE: 38
  readonly GET_DM_MEDIA: 39
  readonly CREATE_SPACE: 40
  readonly JOIN_SPACE: 41
  readonly LIST_SPACES: 42
  readonly LEAVE_SPACE: 43
  readonly CREATE_SPACE_POST: 44
  readonly GET_SPACE_POSTS: 45
  readonly SPACE_INVITE: 46
  readonly INVITE_CONTACTS_TO_SPACE: 47
  readonly LIST_SPACE_INVITES: 48
  readonly RESPOND_SPACE_INVITE: 49
  readonly SUBSCRIBE: 50
  readonly UNSUBSCRIBE: 51
  readonly LIST_SUBSCRIPTIONS: 52
  readonly ENABLE_PUBLIC_FEED: 53
  readonly CREATE_PUBLIC_POST: 54
  readonly GET_PUBLIC_SHARE: 55
  readonly AUTHORIZE_DEVICE: 60
  readonly LIST_DEVICES: 61
  readonly REVOKE_DEVICE: 62
  readonly ACCEPT_DEVICE_PAIRING: 63
  readonly REPORT_USER: 70
  readonly SET_SPACE_ROLE: 71
  readonly LIST_SPACE_MEMBERS: 72
  readonly REMOVE_SPACE_POST: 73
  readonly EVENT: 100
}

export declare const Events: {
  readonly READY: 'ready'
  readonly CONTACT_ADDED: 'contact-added'
  readonly CONTACT_REMOVED: 'contact-removed'
  readonly POST_RECEIVED: 'post-received'
  readonly MESSAGE_RECEIVED: 'message-received'
  readonly MESSAGE_UPDATED: 'message-updated'
  readonly SPACE_POST: 'space-post'
  readonly SPACE_UPDATED: 'space-updated'
  readonly SPACE_INVITE_RECEIVED: 'space-invite-received'
  readonly SPACE_ROLE_UPDATED: 'space-role-updated'
  readonly SPACE_POST_REMOVED: 'space-post-removed'
  readonly PEER_STATUS: 'peer-status'
  readonly ERROR: 'error'
}

export declare function encode(payload: unknown): Uint8Array
export declare function decode<T = unknown>(buffer: Uint8Array | null | undefined): T | null

// ---- Payload shapes (single source of truth for the seam) ----

export interface Profile {
  publicKey: string
  name: string
  about: string
  /** data URI or null */
  avatar: string | null
}

export interface Contact {
  publicKey: string
  name: string
  about: string
  avatar: string | null
  addedAt: number
  online?: boolean
}

export interface MediaRef {
  /** opaque hyperblobs id within the feed's media core */
  blob: unknown
  mime: string
  bytes: number
}

export interface Post {
  id: string
  author: string
  authorName: string
  /** feed epoch the post belongs to, or 'public' for company feeds */
  feedId: number | 'public'
  text: string
  media: MediaRef[]
  createdAt: number
  /** true for posts from company subscriptions (opt-in sponsored content) */
  subscribed?: boolean
  /** id of the post this one replies to, or null for a root/top-level post */
  threadId: string | null
}

/** Role ladder, lowest to highest authority. Enforced cryptographically
 * inside core/lib/spaces.js's apply() — never trust a role value that
 * didn't come back from the core (e.g. don't let the UI infer its own). */
export type Role = 'banned' | 'guest' | 'member' | 'trusted' | 'moderator' | 'admin' | 'owner'

export interface Space {
  id: string
  name: string
  private: boolean
  creator: boolean
  writable: boolean
  posts: number
  joinedAt: number
  /** Caller's own role in this space, as seen by the local replica. */
  myRole: Role
  /** Caller's own Autobase writer key for this space — NOT the global
   * identity key. This is the value to pass as `target` when calling
   * setSpaceRole on yourself (e.g. accepting/testing your own role). */
  myPubkey: string | null
}

export interface SpaceMember {
  /** Autobase writer key, scoped to this space — not the global identity
   * key. This is what setSpaceRole's `target` and removeSpacePost act on. */
  pubkey: string
  role: Role
  authorName?: string
}

/** Space post media rides inline (base64 data URI material), not a lazy
 * blob reference — see core/lib/spaces.js's post() for why multi-writer
 * Spaces can't reuse the Feed/DM companion-blobs-core pattern. */
export interface InlineMediaRef {
  mime: string
  data: string
  bytes: number
}

export interface SpacePost {
  id: string
  threadId: string | null
  text: string
  media: InlineMediaRef[]
  author: string
  authorName: string
  createdAt: number
}

export interface SpaceInvite {
  id: string
  spaceId: string
  spaceName: string
  private: boolean
  /** inviter's public key */
  from: string
  fromName: string
  receivedAt: number
}

export interface Subscription {
  publicKey: string
  name: string
  key: string
  blobsKey: string
  addedAt: number
}

export interface DeviceDelegation {
  v: number
  identity: string
  device: string
  name: string
  scopes: string[]
  issuedAt: number
  expiresAt: number
  signature: string
  revokedAt?: number
}

export interface Message {
  id: string
  from: string
  to: string
  text: string
  media: MediaRef[]
  sentAt: number
  /** system messages carry key rotations etc. and are not rendered as chat bubbles */
  system?: boolean
  /** id of the message this one replies to, if any */
  replyTo: string | null
  /** true once the sender has changed this message's text after sending */
  edited?: boolean
  /** true if the sender deleted this message for everyone; text is cleared */
  deleted?: boolean
  /** true once the recipient's device has acknowledged receipt (delivery tick; there is no read receipt) */
  delivered?: boolean
  /** emoji -> public keys of everyone who reacted with it */
  reactions?: Record<string, string[]>
  /** true if the local user starred this message (local-only, synced across their own devices via the account log) */
  starred?: boolean
}

export interface Chat {
  contact: Contact
  lastMessage: Message | null
  unread: number
}

export interface InitRequest {
  storageDir: string
  /** hex-encoded 32-byte master seed, absent on first launch */
  seed?: string
  /** z32 public keys of blind peer mirrors */
  blindPeerKeys?: string[]
  /** share card for the official moderation blocklist Subscription; a new identity auto-subscribes to it */
  officialBlocklistCard?: string
}

export interface InitResponse {
  hasIdentity: boolean
  profile: Profile | null
}

export interface CreateIdentityRequest {
  name: string
}

export interface CreateIdentityResponse {
  mnemonic: string
  seed: string
  profile: Profile
}

export interface EventPayload<T = unknown> {
  kind: (typeof Events)[keyof typeof Events]
  data: T
}
