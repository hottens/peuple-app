# Peuple — client + RPC seam

The client-side portion of [Peuple](https://peuple.eu), a peer-to-peer social app: identity,
feed, DMs, Spaces, subscriptions and device linking, with no company server holding the
data. Published here, under MIT, for portfolio purposes.

## What's in this repo

| Path | What it is |
| --- | --- |
| `apps/mobile` | The Expo (React Native) app — all UI, no P2P logic of its own |
| `apps/desktop` | A minimal desktop companion — DMs from a laptop, authenticated via a scoped device delegation from the phone |
| `packages/rpc` | The typed RPC command surface shared between the UI and the P2P core |

## What's not in this repo

The P2P core (`@peuple/core`) — identity, contact pairing, encrypted feeds/DMs/Spaces,
Hypercore/Autobase/Hyperswarm wiring, key derivation — is a separate, private package.
`apps/desktop` depends on it directly (`require('@peuple/core/...')`), and `apps/mobile`
loads it at runtime as a bundled [Bare](https://docs.pears.com/building-blocks/bare)
worklet. That means this repo is meant to be read, not built standalone — `@peuple/core`
won't resolve via `pnpm install` here.

The RPC command surface in `packages/rpc` documents the full shape of the seam between
the UI and the core (every command, event and payload type), even without the core
implementation itself.

## License

MIT — see [LICENSE](LICENSE).
