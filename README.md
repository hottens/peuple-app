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

## Using the desktop app

The desktop companion lets you read and reply to DMs from a laptop, authenticated by
your phone, without your identity key ever leaving it. You don't need to build from
source for this — grab the packaged release:

1. **Have Peuple set up on your phone first** (the desktop app authenticates through
   an existing phone identity, it can't create one).
2. Download the latest release: [github.com/hottens/peuple/releases](https://github.com/hottens/peuple/releases)
   (`peuple-desktop-vX.Y.Z.zip` — macOS, Linux and Windows in one archive).
3. Unzip it. Requires [Node.js](https://nodejs.org) 22+ — nothing else to install.
4. Run the launcher: double-click `start.sh` (macOS/Linux) or `start.bat` (Windows) —
   or `./start.sh` from a terminal.
5. It prints a local URL, e.g. `http://127.0.0.1:PORT/?token=...`. Open it in your
   browser.
6. On your phone: **Peuple → You → Linked devices → Scan**, and scan the QR code
   shown in the browser.
7. Approve the pairing on your phone. The browser session is scoped (e.g. read
   feed, send DMs — never key management) and expires; revoke it any time from
   the same **Linked devices** screen.
8. Chat from the browser. Closing the terminal/window ends the session; your
   messages and keys stay exactly where they were — on your phone.

### Building from source instead

```sh
git clone https://github.com/hottens/peuple.git
cd peuple
npm install
```

What actually works after that clone, honestly:

- **`packages/rpc`** — installs and runs standalone: `cd packages/rpc && npm test`.
- **`apps/mobile`** — installs and typechecks (`cd apps/mobile && npm run typecheck`),
  but the app won't run end to end: it loads the P2P core at runtime as a bundled
  Bare worklet, which isn't in this repo.
- **`apps/desktop`** — `npm install` fails here: `package.json` depends on
  `@peuple/core`, which is private and not published to npm. Use the release
  download above instead — it's the same source, already built with the private
  core included.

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

The [desktop releases](https://github.com/hottens/peuple/releases) are built from the
private monorepo (where `@peuple/core` exists), then bundled and minified with esbuild
before publishing — the release ships working software, not readable core source.

## License

MIT — see [LICENSE](LICENSE).
