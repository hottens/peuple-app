import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { Worklet } from 'react-native-bare-kit'
import RPC from 'bare-rpc'
import { Commands, Events, encode, decode } from '@peuple/rpc'
import type {
  Chat,
  Contact,
  CreateIdentityResponse,
  DeviceDelegation,
  EventPayload,
  InitResponse,
  Message,
  Post,
  Profile,
  Role,
  Space,
  SpaceInvite,
  SpaceMember,
  SpacePost,
  Subscription
} from '@peuple/rpc'

// Produced by `pnpm bundle:core` → apps/mobile/assets/app.bundle (binary bare-pack).
// Loaded as a Metro asset so Hermes never has to embed a multi-MB string literal.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const bundleModule = require('../../assets/app.bundle') as number

type EventHandler = (event: EventPayload) => void

export type ReportReason = 'spam' | 'harassment' | 'csam' | 'other'

async function loadBundle (): Promise<Uint8Array> {
  const [asset] = await Asset.loadAsync(bundleModule)
  const uri = asset.localUri ?? asset.uri
  if (!uri) {
    throw new Error(
      'Worklet bundle asset missing. Run `pnpm bundle:core` before building the app.'
    )
  }
  const bytes = new Uint8Array(await new File(uri).arrayBuffer())
  if (bytes.byteLength < 32) {
    throw new Error(
      'Worklet bundle empty. Run `pnpm bundle:core` before building the app.'
    )
  }
  return bytes
}

// Thin, typed client over the Bare worklet IPC channel. This is the only
// place the UI talks to the P2P core.
export class CoreClient {
  private worklet: Worklet
  private rpc: any
  private handlers = new Set<EventHandler>()

  private constructor (source: Uint8Array) {
    this.worklet = new Worklet()
    try {
      // Filename extension *must* be .bundle (react-native-bare-kit contract).
      this.worklet.start('/app.bundle', source)
    } catch (err: any) {
      throw new Error(`Worklet failed to start: ${err?.message || String(err)}`)
    }
    this.rpc = new RPC(this.worklet.IPC, (req: any) => {
      if (req.command === Commands.EVENT) {
        const event = decode<EventPayload>(req.data)
        if (event) for (const handler of this.handlers) handler(event)
      }
    })
  }

  /** Async factory — loads the packed Bare bundle from the app asset catalog. */
  static async create (): Promise<CoreClient> {
    const source = await loadBundle()
    return new CoreClient(source)
  }

  suspend(): void {
    try {
      this.worklet.suspend()
    } catch {}
  }

  resume(): void {
    try {
      this.worklet.resume()
    } catch {}
  }

  onEvent(handler: EventHandler): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  private async call<T>(command: number, payload?: unknown): Promise<T> {
    const req = this.rpc.request(command)
    req.send(encode(payload ?? null))
    const raw = await req.reply()
    const res = decode<T & { error?: string }>(raw)
    if (res && typeof res === 'object' && 'error' in res && res.error) {
      throw new Error(res.error)
    }
    return res as T
  }

  // ---- identity ----
  init(
    storageDir: string,
    seed: string | null,
    blindPeerKeys: string[],
    officialBlocklistCard: string
  ): Promise<InitResponse> {
    return this.call(Commands.INIT, {
      storageDir,
      seed: seed ?? undefined,
      blindPeerKeys,
      officialBlocklistCard
    })
  }

  createIdentity(name: string): Promise<CreateIdentityResponse> {
    return this.call(Commands.CREATE_IDENTITY, { name })
  }

  recoverIdentity(mnemonic: string): Promise<{ seed: string; profile: Profile | null }> {
    return this.call(Commands.RECOVER_IDENTITY, { mnemonic })
  }

  getProfile(): Promise<Profile | null> {
    return this.call(Commands.GET_PROFILE)
  }

  setProfile(profile: { name: string; about?: string; avatar?: string | null }): Promise<Profile> {
    return this.call(Commands.SET_PROFILE, profile)
  }

  // ---- contacts ----
  createInvite(): Promise<{ invite: string }> {
    return this.call(Commands.CREATE_INVITE)
  }

  acceptInvite(invite: string): Promise<Contact> {
    return this.call(Commands.ACCEPT_INVITE, { invite })
  }

  listContacts(): Promise<Contact[]> {
    return this.call(Commands.LIST_CONTACTS)
  }

  removeContact(publicKey: string): Promise<void> {
    return this.call(Commands.REMOVE_CONTACT, { publicKey })
  }

  // ---- content ----
  createPost(post: {
    text: string
    media?: { mime: string; data: string }[]
    threadId?: string | null
  }): Promise<Post> {
    return this.call(Commands.CREATE_POST, post)
  }

  getTimeline(limit = 50): Promise<Post[]> {
    return this.call(Commands.GET_TIMELINE, { limit })
  }

  getMedia(ref: { author: string; feedId: number | 'public'; blob: unknown }): Promise<{ data: string }> {
    return this.call(Commands.GET_MEDIA, ref)
  }

  // ---- spaces ----
  createSpace(opts: { name: string; isPrivate?: boolean }): Promise<Space> {
    return this.call(Commands.CREATE_SPACE, opts)
  }

  joinSpace(invite: string): Promise<Space> {
    return this.call(Commands.JOIN_SPACE, { invite })
  }

  listSpaces(): Promise<Space[]> {
    return this.call(Commands.LIST_SPACES)
  }

  leaveSpace(spaceId: string): Promise<void> {
    return this.call(Commands.LEAVE_SPACE, { spaceId })
  }

  createSpacePost(opts: {
    spaceId: string
    text: string
    threadId?: string | null
    media?: { mime: string; data: string }[]
  }): Promise<SpacePost> {
    return this.call(Commands.CREATE_SPACE_POST, opts)
  }

  getSpacePosts(spaceId: string, limit = 100): Promise<SpacePost[]> {
    return this.call(Commands.GET_SPACE_POSTS, { spaceId, limit })
  }

  spaceInvite(spaceId: string): Promise<{ invite: string }> {
    return this.call(Commands.SPACE_INVITE, { spaceId })
  }

  inviteContactsToSpace(spaceId: string, publicKeys: string[]): Promise<{ sent: string[] }> {
    return this.call(Commands.INVITE_CONTACTS_TO_SPACE, { spaceId, publicKeys })
  }

  listSpaceInvites(): Promise<SpaceInvite[]> {
    return this.call(Commands.LIST_SPACE_INVITES)
  }

  respondSpaceInvite(id: string, accept: boolean): Promise<Space | null> {
    return this.call(Commands.RESPOND_SPACE_INVITE, { id, accept })
  }

  /** Proposes a role change; the core silently drops it if the caller isn't
   * permitted — see Space.myRole and packages/rpc's Role doc comments. */
  setSpaceRole(opts: { spaceId: string; target: string; role: Role }): Promise<void> {
    return this.call(Commands.SET_SPACE_ROLE, opts)
  }

  listSpaceMembers(spaceId: string): Promise<SpaceMember[]> {
    return this.call(Commands.LIST_SPACE_MEMBERS, { spaceId })
  }

  removeSpacePost(opts: { spaceId: string; postId: string }): Promise<void> {
    return this.call(Commands.REMOVE_SPACE_POST, opts)
  }

  // ---- company subscriptions ----
  subscribe(card: string): Promise<Subscription> {
    return this.call(Commands.SUBSCRIBE, { card })
  }

  unsubscribe(publicKey: string): Promise<void> {
    return this.call(Commands.UNSUBSCRIBE, { publicKey })
  }

  listSubscriptions(): Promise<Subscription[]> {
    return this.call(Commands.LIST_SUBSCRIPTIONS)
  }

  enablePublicFeed(): Promise<{ shareCard: string }> {
    return this.call(Commands.ENABLE_PUBLIC_FEED)
  }

  createPublicPost(post: { text: string; media?: { mime: string; data: string }[] }): Promise<Post> {
    return this.call(Commands.CREATE_PUBLIC_POST, post)
  }

  getPublicShare(): Promise<{ enabled: boolean; shareCard: string | null }> {
    return this.call(Commands.GET_PUBLIC_SHARE)
  }

  // ---- browser auth: device delegation ----
  authorizeDevice(opts: { devicePublicKey: string; name?: string; scopes?: string[]; ttlMs?: number }): Promise<DeviceDelegation> {
    return this.call(Commands.AUTHORIZE_DEVICE, opts)
  }

  listDevices(): Promise<DeviceDelegation[]> {
    return this.call(Commands.LIST_DEVICES)
  }

  revokeDevice(publicKey: string): Promise<void> {
    return this.call(Commands.REVOKE_DEVICE, { publicKey })
  }

  acceptDevicePairing(opts: { invite: string; name?: string; scopes?: string[]; ttlMs?: number }): Promise<DeviceDelegation> {
    return this.call(Commands.ACCEPT_DEVICE_PAIRING, opts)
  }

  // ---- moderation ----
  /** One-way — resolves once the moderation intake acks receipt, rejects if it's unreachable. */
  reportUser(opts: { publicKey: string; reason: ReportReason; contextId?: string }): Promise<void> {
    return this.call(Commands.REPORT_USER, opts)
  }

  // ---- messaging ----
  sendMessage(
    to: string,
    text: string,
    opts?: { replyTo?: string | null; media?: { mime: string; data: string }[] }
  ): Promise<Message> {
    return this.call(Commands.SEND_DM, { to, text, replyTo: opts?.replyTo ?? null, media: opts?.media ?? [] })
  }

  getMessages(withKey: string, limit = 100): Promise<Message[]> {
    return this.call(Commands.GET_MESSAGES, { with: withKey, limit })
  }

  /** `fromMe` picks which side's blobs core to read from — see core/lib/dms.js. */
  getDmMedia(withKey: string, opts: { fromMe: boolean; blob: unknown }): Promise<{ data: string }> {
    return this.call(Commands.GET_DM_MEDIA, { with: withKey, fromMe: opts.fromMe, blob: opts.blob })
  }

  listChats(): Promise<Chat[]> {
    return this.call(Commands.LIST_CHATS)
  }

  markRead(withKey: string): Promise<void> {
    return this.call(Commands.MARK_READ, { with: withKey, timestamp: Date.now() })
  }

  editMessage(withKey: string, messageId: string, text: string): Promise<void> {
    return this.call(Commands.EDIT_DM, { with: withKey, messageId, text })
  }

  /** `forEveryone: false` (default) only hides it in this account's own view. */
  deleteMessage(withKey: string, messageId: string, opts?: { forEveryone?: boolean }): Promise<void> {
    return this.call(
      opts?.forEveryone ? Commands.DELETE_DM : Commands.DELETE_DM_FOR_ME,
      { with: withKey, messageId }
    )
  }

  reactToMessage(withKey: string, messageId: string, emoji: string, opts?: { remove?: boolean }): Promise<void> {
    return this.call(Commands.REACT_DM, { with: withKey, messageId, emoji, remove: opts?.remove ?? false })
  }

  starMessage(messageId: string, starred = true): Promise<void> {
    return this.call(Commands.STAR_MESSAGE, { messageId, starred })
  }
}

export { Events }
