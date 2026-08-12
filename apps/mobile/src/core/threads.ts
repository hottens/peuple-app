// Replies carry a threadId pointing at the post they reply to. Screens that
// read a timeline page group them client-side rather than via a dedicated
// RPC — see docs/phase-2-ux.md's "In-thread replies" section. Generic over
// Post and SpacePost, which share this shape structurally but otherwise
// live in very different places (personal feed vs. a Space's Autobase).
// Returns the full reply lists (not just counts) since heat-sort needs each
// reply's own createdAt, not just how many there are.
export function groupReplies<T extends { id: string; threadId: string | null; createdAt: number }>(
  items: T[]
): { roots: T[]; repliesByRoot: Map<string, T[]> } {
  const repliesByRoot = new Map<string, T[]>()
  for (const p of items) {
    if (!p.threadId) continue
    const list = repliesByRoot.get(p.threadId)
    if (list) list.push(p)
    else repliesByRoot.set(p.threadId, [p])
  }
  return { roots: items.filter((p) => !p.threadId), repliesByRoot }
}
