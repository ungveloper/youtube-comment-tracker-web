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


/**
 * Strict foreground-poll events. Being absent from IndexedDB, or just having
 * a date within the last day, is NOT proof of a newly posted comment.
 * The first successful poll establishes the baseline (checkedAfter=0).
 */
export const LIVE_ACTIVITY_WINDOW_MS = 5 * 60 * 1000;
export function verifiedNewViewerEvents(previous, incoming, channelId, checkedAfter, now = Date.now()) {
  if (!Number.isFinite(checkedAfter) || checkedAfter <= 0 || checkedAfter > now ||
      !incoming?.top || !Array.isArray(incoming.replies) || !channelId) return [];
  const floor = Math.max(checkedAfter, now - LIVE_ACTIVITY_WINDOW_MS);
  const isNew = comment => {
    if (!comment?.id || !comment.authorChannelId || comment.authorChannelId === channelId) return false;
    const posted = Date.parse(comment.publishedAt);
    return Number.isFinite(posted) && posted > floor && posted <= now + 5000;
  };
  const events = [];
  if (!previous && isNew(incoming.top)) {
    events.push({id: incoming.top.id, threadId: incoming.id, publishedAt: incoming.top.publishedAt});
  }
  const existing = new Set((previous?.replies || []).filter(Boolean).map(reply => reply.id));
  for (const reply of incoming.replies) {
    if (!existing.has(reply?.id) && isNew(reply)) {
      events.push({id: reply.id, threadId: incoming.id, publishedAt: reply.publishedAt});
    }
  }
  return events;
}
