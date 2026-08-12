import { Paths } from 'expo-file-system'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { AppState } from 'react-native'

import type { EventPayload, Profile, SpaceInvite } from '@peuple/rpc'

import { CoreClient, Events } from './client'
import { BLIND_PEER_KEYS, OFFICIAL_BLOCKLIST_CARD } from './config'
import { loadSeed, saveIdentity } from './secure'

export type CoreStatus = 'booting' | 'no-identity' | 'ready' | 'error'

interface CoreState {
  status: CoreStatus
  /** set alongside status='error' — the underlying error message, for display and debugging */
  errorMessage: string | null
  /** re-runs the boot sequence from scratch; only meaningful while status='error' */
  retryBoot: () => void
  profile: Profile | null
  /** bumped whenever the core pushes new data; screens re-query on change */
  version: number
  /** sum of unread counts across all chats, kept in sync with incoming DMs */
  unreadTotal: number
  /** pending Space invites received via direct contact-select, not yet accepted/rejected */
  spaceInvites: SpaceInvite[]
  /** null while the worklet is starting or if start failed */
  client: CoreClient | null
  createIdentity: (name: string) => Promise<string>
  recoverIdentity: (mnemonic: string) => Promise<void>
  refreshProfile: () => Promise<void>
  /** re-sum unread counts; call after markRead since that doesn't push an event */
  refreshUnread: () => Promise<void>
  /** re-fetch pending space invites; call after accept/reject since that doesn't push an event */
  refreshSpaceInvites: () => Promise<void>
}

const CoreContext = createContext<CoreState | null>(null)

function storageDir(): string {
  return `${Paths.document.uri.replace('file://', '')}/peuple-core`
}

export function CoreProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<CoreClient | null>(null)
  const [status, setStatus] = useState<CoreStatus>('booting')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [bootAttempt, setBootAttempt] = useState(0)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [version, setVersion] = useState(0)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [spaceInvites, setSpaceInvites] = useState<SpaceInvite[]>([])

  const retryBoot = useCallback(() => {
    setStatus('booting')
    setErrorMessage(null)
    setBootAttempt((n) => n + 1)
  }, [])

  // Start the worklet off the first render path so a missing/corrupt bundle
  // surfaces as status=error instead of aborting during render when possible.
  // Re-runs whenever bootAttempt changes (see retryBoot) — most boot failures
  // (a transient swarm/dht hiccup, a corestore lock not yet released from the
  // previous process) are one-off, so retrying in place beats forcing a full
  // app restart.
  useEffect(() => {
    let cancelled = false

    ;(async () => {
      let instance: CoreClient
      try {
        instance = await CoreClient.create()
      } catch (err) {
        console.warn('worklet start failed', err)
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : String(err))
          setStatus('error')
        }
        return
      }
      if (cancelled) return
      setClient(instance)

      try {
        const seed = await loadSeed()
        const res = await instance.init(storageDir(), seed, BLIND_PEER_KEYS, OFFICIAL_BLOCKLIST_CARD)
        if (cancelled) return
        setProfile(res.profile)
        setStatus(res.hasIdentity ? 'ready' : 'no-identity')
      } catch (err) {
        console.warn('core boot failed', err)
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : String(err))
          setStatus('error')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [bootAttempt])

  useEffect(() => {
    if (!client) return
    return client.onEvent((event: EventPayload) => {
      if (event.kind === Events.ERROR) console.warn('core error', event.data)
      setVersion((v) => v + 1)
    })
  }, [client])

  const refreshUnread = useCallback(async () => {
    if (!client) return
    const chats = await client.listChats().catch(() => [])
    setUnreadTotal(chats.reduce((sum, c) => sum + c.unread, 0))
  }, [client])

  const refreshSpaceInvites = useCallback(async () => {
    if (!client) return
    setSpaceInvites(await client.listSpaceInvites().catch(() => []))
  }, [client])

  useEffect(() => {
    if (status !== 'ready') return
    ;(async () => {
      await refreshUnread()
      await refreshSpaceInvites()
    })()
  }, [status, version, refreshUnread, refreshSpaceInvites])

  useEffect(() => {
    if (!client) return
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') client.suspend()
      else if (state === 'active') client.resume()
    })
    return () => sub.remove()
  }, [client])

  const createIdentity = useCallback(
    async (name: string) => {
      if (!client) throw new Error('Core not ready')
      const res = await client.createIdentity(name)
      await saveIdentity(res.seed, res.mnemonic)
      setProfile(res.profile)
      setStatus('ready')
      return res.mnemonic
    },
    [client]
  )

  const recoverIdentity = useCallback(
    async (mnemonic: string) => {
      if (!client) throw new Error('Core not ready')
      const res = await client.recoverIdentity(mnemonic)
      await saveIdentity(res.seed, mnemonic.trim().toLowerCase())
      setProfile(res.profile)
      setStatus('ready')
    },
    [client]
  )

  const refreshProfile = useCallback(async () => {
    if (!client) return
    setProfile(await client.getProfile())
  }, [client])

  const value = useMemo(
    () => ({
      status,
      errorMessage,
      retryBoot,
      profile,
      version,
      unreadTotal,
      spaceInvites,
      client,
      createIdentity,
      recoverIdentity,
      refreshProfile,
      refreshUnread,
      refreshSpaceInvites
    }),
    [
      status,
      errorMessage,
      retryBoot,
      profile,
      version,
      unreadTotal,
      spaceInvites,
      client,
      createIdentity,
      recoverIdentity,
      refreshProfile,
      refreshUnread,
      refreshSpaceInvites
    ]
  )

  return <CoreContext.Provider value={value}>{children}</CoreContext.Provider>
}

export function useCore(): CoreState {
  const ctx = useContext(CoreContext)
  if (!ctx) throw new Error('useCore must be used within CoreProvider')
  return ctx
}

/** Screens that require a live worklet use this. */
export function useCoreClient(): CoreClient {
  const { client, status } = useCore()
  if (!client) throw new Error(`Core client unavailable (status=${status})`)
  return client
}
