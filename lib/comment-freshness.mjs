/**
 * A cache miss is not proof that a YouTube comment was written recently.
 * Only notify for newly observed viewer activity that is also recently published.
 */
export const NEW_ACTIVITY_WINDOW_MS = 24 * 60 * 60 * 1000;

export function recentlyPublished(publishedAt, now = Date.now()) {
  if (typeof publishedAt !== 'string' || !publishedAt.trim()) return false;
  const time = Date.parse(publishedAt);
  return Number.isFinite(time) && time <= now + 5 * 60 * 1000 && time >= now - NEW_ACTIVITY_WINDOW_MS;
}

export function hasFreshViewerActivity(previous, incoming, channelId, now = Date.now()) {
  if (!incoming || !incoming.top || !Array.isArray(incoming.replies)) return false;
  if (!previous) {
    return incoming.top.authorChannelId !== channelId && recentlyPublished(incoming.top.publishedAt, now)
      || incoming.replies.some(reply => reply && reply.authorChannelId !== channelId && recentlyPublished(reply.publishedAt, now));
  }
  const oldReplies = new Set((Array.isArray(previous.replies) ? previous.replies : []).filter(Boolean).map(reply => reply.id));
  return incoming.replies.some(reply => reply && !oldReplies.has(reply.id)
    && reply.authorChannelId !== channelId && recentlyPublished(reply.publishedAt, now));
}
