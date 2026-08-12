// z32 public keys of blind peer mirrors (see infra/blind-peer). Content is
// end-to-end encrypted; blind peers only ever store ciphertext. Set via env:
//   EXPO_PUBLIC_BLIND_PEER_KEYS=key1,key2
const raw: string = process.env.EXPO_PUBLIC_BLIND_PEER_KEYS ?? ''

export const BLIND_PEER_KEYS: string[] = raw
  .split(',')
  .map((k: string) => k.trim())
  .filter(Boolean)

// Share card (see core/lib/subscriptions.js's parseShareCard) for the
// official Peuple moderation identity. New identities auto-subscribe to it
// (see docs/phase-2-ux.md's moderation section) — it's a normal, opt-out-able
// Subscription under the hood, just one whose "posts" are ban records
// instead of content. No live server call: subscribing only needs this
// static card, the same way EXPO_PUBLIC_BLIND_PEER_KEYS works above.
//
// DEV PLACEHOLDER — this keypair was generated locally for development and
// is not held by any real moderation team. Replace with a production card
// (and rotate this dev seed out of use) before shipping. Set via env:
//   EXPO_PUBLIC_OFFICIAL_BLOCKLIST_CARD=peuple-co:...
export const OFFICIAL_BLOCKLIST_CARD: string =
  process.env.EXPO_PUBLIC_OFFICIAL_BLOCKLIST_CARD ??
  'peuple-co:xct8cet4grsnrhdicjsg1a4mcih1rqtnxjh8g5unpa5gq3jupjtgo4doqjisg75fgp3zn75x8yh8kpdocf4dnamkci3uehuxq7zgnhmkqohdq7mpg7z1rmbnp3os43jn8etfy3miqbsgkenpp71gkhubqtws65tyfb1gk7tyqbsgna5fpbzsa3dfqew1rmbnpp1z1et4rjzsqa58qe5swqdncftsw55kcfidn3udcoasn4jsqiugs3jiqwhsk45mgf3uo43iqi3se3dmcahg4hmuph5s6etcrjtga55nqpfsk6jn8etdnhmipj3zqhdeqe5grc54qp3d14mkcr3zrqmjgiws155ugp18yqm8qb4gs4dqq7zzrc5nqjoswqjupiudg53nxw'

// Giphy's search API — only used for the GIF *picker* (browsing/searching
// thumbnails). The GIF you actually send never touches Giphy again after
// that: it's downloaded once and sent through the same encrypted P2P media
// pipeline as a photo, same as a company share card, no fallback baked in
// here since it's a real API key you must obtain yourself (free, via
// developers.giphy.com). Get one at https://developers.giphy.com/dashboard
// and set via env:
//   EXPO_PUBLIC_GIPHY_API_KEY=...
export const GIPHY_API_KEY: string = process.env.EXPO_PUBLIC_GIPHY_API_KEY ?? ''
