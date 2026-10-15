/**
 * Comment data can come from older IndexedDB snapshots, a partial YouTube response,
 * or another tab. Never assume every item is a complete Thread at runtime.
 * Drop unusable root threads and invalid individual replies before dereferencing IDs.
 */
function usableComment(value) {
  return value !== null && typeof value === 'object' &&
    typeof value.id === 'string' && value.id.length > 0;
}

function usableThreads(input) {
  if (!Array.isArray(input)) return [];
  return input.flatMap(thread => {
    if (thread === null || typeof thread !== 'object' ||
        typeof thread.id !== 'string' || !thread.id ||
        typeof thread.videoId !== 'string' || !thread.videoId ||
        !usableComment(thread.top)) return [];

    const original = Array.isArray(thread.replies) ? thread.replies : [];
    const replies = original.filter(usableComment);
    if (Array.isArray(thread.replies) && replies.length === original.length) return [thread];
    const count = Number.isFinite(thread.totalReplyCount) && thread.totalReplyCount >= 0
      ? thread.totalReplyCount : original.length;
    return [{...thread, replies,
      totalReplyCount: Math.max(0, count - (original.length - replies.length))}];
  });
}

function removeReplies(thread, ignoredIds) {
  const replies = thread.replies.filter(reply => !ignoredIds.has(reply.id));
  if (replies.length === thread.replies.length) return thread;
  return {...thread, replies,
    totalReplyCount: Math.max(0, thread.totalReplyCount - (thread.replies.length - replies.length)),
    checkedAt: Date.now()};
}

/** Keep successfully moderated comments out of snapshots and in-flight fetches. */
export function withoutModerated(threads, ignoredIds) {
  return usableThreads(threads)
    .filter(thread => !ignoredIds.has(thread.id) && !ignoredIds.has(thread.top.id))
    .map(thread => removeReplies(thread, ignoredIds));
}

/** Hide a viewer reply or the entire original-comment thread without crashing on stale data. */
export function removeModerated(threads, commentId, parentId) {
  const usable = usableThreads(threads);
  if (!parentId) return usable.filter(thread => thread.id !== commentId && thread.top.id !== commentId);
  return usable.map(thread => {
    if (thread.id !== parentId && thread.top.id !== parentId) return thread;
    return removeReplies(thread, new Set([commentId]));
  });
}
